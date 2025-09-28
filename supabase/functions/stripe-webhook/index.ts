import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // STRIPE FUNCTIONALITY DISABLED - Return early to prevent processing
  return new Response(JSON.stringify({ 
    message: "Stripe webhook functionality has been disabled",
    received: false 
  }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });

  try {
    logStep("Webhook received", { 
      method: req.method,
      headers: Object.fromEntries(req.headers.entries()),
      url: req.url 
    });

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    
    if (!stripeKey) {
      throw new Error("STRIPE_SECRET_KEY is not set");
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const signature = req.headers.get("stripe-signature");
    const body = await req.text();

    let event: Stripe.Event;

    if (webhookSecret && signature) {
      try {
        event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
        logStep("Webhook signature verified");
      } catch (err: any) {
        logStep("Webhook signature verification failed", { error: err?.message || String(err) });
        return new Response(`Webhook Error: ${err?.message || String(err)}`, { status: 400 });
      }
    } else {
      // For testing without webhook secret
      event = JSON.parse(body);
      logStep("Webhook processed without signature verification (testing mode)");
    }

    logStep("Processing event", { type: event.type, id: event.id });

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        logStep("Checkout session completed", { sessionId: session.id, customerId: session.customer });
        
        if (session.mode === 'subscription' && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
          const customer = await stripe.customers.retrieve(session.customer as string) as Stripe.Customer;
          
          logStep("Subscription created", { 
            subscriptionId: subscription.id, 
            customerId: customer.id,
            customerEmail: customer.email 
          });

          // Determine subscription tier from price
          const price = subscription.items.data[0].price;
          const amount = price.unit_amount || 0;
          let subscriptionTier = 'monthly';
          
          if (price.recurring?.interval === 'year') {
            subscriptionTier = 'annual';
          } else if (amount >= 999) {
            subscriptionTier = 'annual';
          } else {
            subscriptionTier = 'monthly';
          }

          // Get user_id from customer email - try multiple approaches
          let userId = null;
          
          // First, try to find user in profiles table
          const { data: profileData } = await supabaseClient
            .from('profiles')
            .select('id')
            .eq('email', customer.email)
            .single();

          if (profileData?.id) {
            userId = profileData?.id;
            logStep("Found user via profiles table", { userId, email: customer.email });
          } else {
            // Fallback: get user from auth.users directly
            const { data: authUsers } = await supabaseClient.auth.admin.listUsers();
            const authUser = authUsers.users.find(u => u.email === customer.email);
            if (authUser) {
              userId = authUser?.id;
              logStep("Found user via auth.users", { userId, email: customer.email });
            } else {
              logStep("User not found for email", { email: customer.email });
            }
          }

          // Create detailed subscription record
          await supabaseClient.from("subscriptions").insert({
            user_id: userId,
            stripe_subscription_id: subscription.id,
            stripe_customer_id: customer.id,
            status: subscription.status,
            price_id: price.id,
            quantity: subscription.quantity || 1,
            cancel_at_period_end: subscription.cancel_at_period_end,
            created: new Date(subscription.created * 1000).toISOString(),
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            trial_start: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
            trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
            metadata: {
              stripe_price_id: price.id,
              created_via: 'checkout_session',
              plan_type: subscriptionTier
            }
          });

          logStep("Subscription record created successfully", { 
            subscriptionId: subscription.id,
            userId: userId,
            email: customer.email 
          });

          // Send welcome email
          try {
            await supabaseClient.functions.invoke('send-subscription-email', {
              body: {
                email: customer.email,
                type: 'subscription_created',
                plan: subscriptionTier,
                amount: amount,
                currency: price.currency,
                period_end: new Date(subscription.current_period_end * 1000).toISOString()
              }
            });
            logStep("Welcome email sent", { email: customer.email });
          } catch (emailError) {
            logStep("Failed to send welcome email", { error: emailError });
          }

          logStep("Created subscription record and updated subscriber", { 
            email: customer.email, 
            tier: subscriptionTier,
            subscriptionId: subscription.id
          });
        }
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const customer = await stripe.customers.retrieve(subscription.customer as string) as Stripe.Customer;
        
        logStep("Subscription updated", { 
          subscriptionId: subscription.id,
          status: subscription.status,
          customerId: customer.id 
        });

        const isActive = subscription.status === 'active';
        let subscriptionTier = null;
        let subscriptionEnd = null;

        if (isActive) {
          const price = subscription.items.data[0].price;
          const amount = price.unit_amount || 0;
          
          if (price.recurring?.interval === 'year') {
            subscriptionTier = 'annual';
          } else if (amount >= 999) {
            subscriptionTier = 'annual';
          } else {
            subscriptionTier = 'monthly';
          }
          
          subscriptionEnd = new Date(subscription.current_period_end * 1000).toISOString();
        }

        // Update detailed subscription record
        await supabaseClient.from("subscriptions").upsert({
          stripe_subscription_id: subscription.id,
          stripe_customer_id: customer.id,
          status: subscription.status,
          price_id: subscription.items.data[0].price.id,
          quantity: subscription.quantity || 1,
          cancel_at_period_end: subscription.cancel_at_period_end,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          canceled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
          metadata: {
            updated_via: 'webhook_update',
            plan_type: subscriptionTier
          }
        }, { onConflict: 'stripe_subscription_id' });

        logStep("Subscription record updated successfully", { 
          subscriptionId: subscription.id,
          status: subscription.status,
          isActive 
        });

        // Send update email for active subscriptions
        if (isActive && subscriptionTier) {
          try {
            await supabaseClient.functions.invoke('send-subscription-email', {
              body: {
                email: customer.email,
                type: 'subscription_updated',
                plan: subscriptionTier,
                amount: subscription.items.data[0].price.unit_amount || 0,
                currency: subscription.items.data[0].price.currency,
                period_end: subscriptionEnd
              }
            });
            logStep("Update email sent", { email: customer.email });
          } catch (emailError) {
            logStep("Failed to send update email", { error: emailError });
          }
        }

        logStep("Updated subscription record and subscriber for subscription change", { 
          email: customer.email, 
          subscribed: isActive, 
          tier: subscriptionTier 
        });
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const customer = await stripe.customers.retrieve(subscription.customer as string) as Stripe.Customer;
        
        logStep("Subscription ended/cancelled", { 
          subscriptionId: subscription.id,
          customerId: customer.id,
          cancelledAt: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
          endedAt: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : null
        });

        // Update detailed subscription record to mark as cancelled
        await supabaseClient.from("subscriptions").upsert({
          stripe_subscription_id: subscription.id,
          stripe_customer_id: customer.id,
          status: 'canceled',
          cancelled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : new Date().toISOString(),
          metadata: {
            cancelled_via: 'webhook_deleted'
          }
        }, { onConflict: 'stripe_subscription_id' });

        logStep("Subscription cancellation processed", { 
          subscriptionId: subscription.id,
          customerId: customer.id 
        });

        // Send cancellation email
        try {
          await supabaseClient.functions.invoke('send-subscription-email', {
            body: {
              email: customer.email,
              type: 'subscription_cancelled',
              plan: 'premium',
              period_end: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : new Date().toISOString()
            }
          });
          logStep("Cancellation email sent", { email: customer.email });
        } catch (emailError) {
          logStep("Failed to send cancellation email", { error: emailError });
        }

        logStep("Updated subscription and subscriber records for cancellation - data preserved", { 
          email: customer.email,
          endDate: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : new Date().toISOString()
        });
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
        break;
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = (error as Error)?.message || String(error);
    logStep("ERROR in stripe-webhook", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});