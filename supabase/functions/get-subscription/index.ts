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

    // Get active subscription with detailed sync from Stripe
    const { data: subscription, error } = await supabaseClient
      .from('active_subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single();

    let isSubscribed = !!subscription;
    let subscriptionData = subscription;

    // If no subscription found in DB, check Stripe directly and sync
    if (!subscription) {
      logStep("No subscription in DB, checking Stripe directly", { email: user.email });
      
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
            
            // Check for active subscriptions
            const subscriptions = await stripe.subscriptions.list({
              customer: customerId,
              status: "active",
              limit: 1,
            });
            
            if (subscriptions.data.length > 0) {
              const stripeSubscription = subscriptions.data[0];
              logStep("Found active Stripe subscription, syncing to DB", { 
                subscriptionId: stripeSubscription.id 
              });
              
              // Sync to database
              const price = stripeSubscription.items.data[0].price;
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
                  plan_type: price.recurring?.interval || 'month'
                }
              });
              
              // Re-query for the synced data
              const { data: syncedSubscription } = await supabaseClient
                .from('active_subscriptions')
                .select('*')
                .eq('user_id', user.id)
                .single();
              
              isSubscribed = true;
              subscriptionData = syncedSubscription;
              logStep("Successfully synced and retrieved subscription");
            }
          }
        }
      } catch (stripeError) {
        logStep("Error checking Stripe directly", { error: stripeError.message });
      }
    }

    if (error && error.code !== 'PGRST116') {
      logStep("Error fetching subscription", { error: error.message });
      throw error;
    }

    logStep("Final subscription status", { 
      isSubscribed, 
      subscriptionId: subscriptionData?.stripe_subscription_id,
      status: subscriptionData?.status,
      interval: subscriptionData?.interval 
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