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

  try {
    logStep("Webhook received");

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
      } catch (err) {
        logStep("Webhook signature verification failed", { error: err.message });
        return new Response(`Webhook Error: ${err.message}`, { status: 400 });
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

          // Update subscriber record
          await supabaseClient.from("subscribers").upsert({
            email: customer.email,
            stripe_customer_id: customer.id,
            subscribed: true,
            subscription_tier: subscriptionTier,
            subscription_end: new Date(subscription.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }, { onConflict: 'email' });

          logStep("Updated subscriber record", { email: customer.email, tier: subscriptionTier });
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

        await supabaseClient.from("subscribers").upsert({
          email: customer.email,
          stripe_customer_id: customer.id,
          subscribed: isActive,
          subscription_tier: subscriptionTier,
          subscription_end: subscriptionEnd,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'email' });

        logStep("Updated subscriber for subscription change", { 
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

        // Mark as cancelled but preserve all historical data
        await supabaseClient.from("subscribers").upsert({
          email: customer.email,
          stripe_customer_id: customer.id,
          subscribed: false, // Mark as inactive
          subscription_tier: null, // Remove active tier but keep historical record
          subscription_end: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : new Date().toISOString(),
          updated_at: new Date().toISOString(),
          // Note: We preserve user_id and other historical data
        }, { onConflict: 'email' });

        logStep("Updated subscriber record for cancellation - data preserved", { 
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
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in stripe-webhook", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});