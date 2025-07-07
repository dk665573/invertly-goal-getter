import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[GET-SUBSCRIPTION] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    
    const user = userData.user;
    if (!user?.id) throw new Error("User not authenticated");
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Always check Stripe directly for the most up-to-date subscription
    logStep("FORCE CHECKING STRIPE for most recent subscription", { email: user.email, userId: user.id });
    
    let isSubscribed = false;
    let subscriptionData = null;
    
    try {
      const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
      if (stripeKey) {
        const Stripe = (await import("https://esm.sh/stripe@14.21.0")).default;
        const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
        
        // Find customer by email
        const customers = await stripe.customers.list({ email: user.email, limit: 1 });
        if (customers.data.length > 0) {
          const customerId = customers.data[0].id;
          logStep("Found Stripe customer", { customerId });
          
          // Check for active subscriptions - get all active subscriptions and pick the most recent
          const subscriptions = await stripe.subscriptions.list({
            customer: customerId,
            status: "active",
            limit: 20, // Get more subscriptions to find the most recent
          });
          
          if (subscriptions.data.length > 0) {
            // Sort by created date to get the most recent subscription
            const sortedSubscriptions = subscriptions.data.sort((a, b) => b.created - a.created);
            const stripeSubscription = sortedSubscriptions[0];
            
            logStep("Found active Stripe subscription(s), using most recent", { 
              subscriptionId: stripeSubscription.id,
              totalFound: subscriptions.data.length,
              created: new Date(stripeSubscription.created * 1000).toISOString(),
              priceId: stripeSubscription.items.data[0].price.id,
              interval: stripeSubscription.items.data[0].price.recurring?.interval,
              amount: stripeSubscription.items.data[0].price.unit_amount
            });
            
            // Cancel/deactivate old subscriptions if there are multiple
            if (subscriptions.data.length > 1) {
              logStep("Multiple subscriptions found, canceling old ones");
              for (let i = 1; i < sortedSubscriptions.length; i++) {
                const oldSub = sortedSubscriptions[i];
                try {
                  await stripe.subscriptions.cancel(oldSub.id);
                  logStep("Canceled old subscription", { subscriptionId: oldSub.id });
                } catch (cancelError) {
                  logStep("Error canceling old subscription", { 
                    subscriptionId: oldSub.id, 
                    error: cancelError.message 
                  });
                }
              }
            }
            
            // Sync to database (this will overwrite the old one)
            const price = stripeSubscription.items.data[0].price;
            
            // Determine plan type based on price ID
            let planType = 'month'; // default
            if (price.id === 'price_1RiJT6JUUXKbQTEMwhrQXj5A') {
              planType = 'year';
            } else if (price.id === 'price_1RiJSmJUUXKbQTEMXYAKk8N2') {
              planType = 'month';
            }
            
            logStep("About to sync subscription to database", {
              priceId: price.id,
              interval: price.recurring?.interval,
              planType: planType,
              amount: price.unit_amount
            });
            
            await supabaseClient.from("subscriptions").upsert({
              user_id: user.id,
              stripe_subscription_id: stripeSubscription.id,
              stripe_customer_id: customerId,
              status: stripeSubscription.status,
              price_id: price.id,
              quantity: stripeSubscription.quantity || 1,
              cancel_at_period_end: stripeSubscription.cancel_at_period_end,
              created: new Date(stripeSubscription.created * 1000).toISOString(),
              current_period_start: new Date(stripeSubscription.current_period_start * 1000).toISOString(),
              current_period_end: new Date(stripeSubscription.current_period_end * 1000).toISOString(),
              trial_start: stripeSubscription.trial_start ? new Date(stripeSubscription.trial_start * 1000).toISOString() : null,
              trial_end: stripeSubscription.trial_end ? new Date(stripeSubscription.trial_end * 1000).toISOString() : null,
              metadata: {
                stripe_price_id: price.id,
                synced_via: 'get_subscription_direct',
                plan_type: planType
              }
            }, { onConflict: 'stripe_subscription_id' }); // Use stripe_subscription_id to ensure we update the right record
            
            logStep("Subscription upserted to database", { subscriptionId: stripeSubscription.id });
            
            // Re-query for the synced data - get the most recent one for this user
            const { data: syncedSubscriptions, error: syncError } = await supabaseClient
              .from('active_subscriptions')
              .select('*')
              .eq('user_id', user.id)
              .eq('status', 'active')
              .order('created', { ascending: false })
              .limit(1);
            
            logStep("Queried synced subscriptions", { 
              count: syncedSubscriptions?.length || 0, 
              error: syncError?.message,
              subscriptions: syncedSubscriptions 
            });
            
            const syncedSubscription = syncedSubscriptions?.[0];
            
            if (!syncedSubscription) {
              logStep("ERROR: No synced subscription found after upsert");
              throw new Error("Failed to sync subscription to database");
            }
            
            isSubscribed = true;
            subscriptionData = syncedSubscription;
            logStep("Successfully synced and retrieved most recent subscription", {
              interval: syncedSubscription?.interval,
              planType: planType,
              priceId: syncedSubscription?.price_id,
              subscriptionId: syncedSubscription?.stripe_subscription_id
            });
          } else {
            logStep("No active subscriptions found in Stripe");
          }
        } else {
          logStep("No Stripe customer found for this email");
        }
      } else {
        logStep("No Stripe key available");
      }
    } catch (stripeError) {
      logStep("Error checking Stripe directly", { error: stripeError.message });
      
      // Fallback to database if Stripe fails
      const { data: subscription, error } = await supabaseClient
        .from('active_subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .single();
        
      if (!error && subscription) {
        isSubscribed = true;
        subscriptionData = subscription;
        logStep("Fallback: using subscription from database");
      }
    }


    logStep("Final subscription status", { 
      isSubscribed, 
      subscriptionId: subscriptionData?.stripe_subscription_id,
      status: subscriptionData?.status,
      interval: subscriptionData?.interval,
      planType: subscriptionData?.interval || 'none'
    });

    return new Response(JSON.stringify({
      isSubscribed,
      subscription: subscriptionData || null,
      planType: subscriptionData?.interval || 'none'
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in get-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ 
      error: errorMessage,
      isSubscribed: false,
      subscription: null,
      planType: 'none'
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});