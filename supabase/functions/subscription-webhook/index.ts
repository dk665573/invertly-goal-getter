import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[SUBSCRIPTION-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // STRIPE FUNCTIONALITY DISABLED - Return early to prevent processing
  return new Response(JSON.stringify({ 
    message: "Subscription webhook functionality has been disabled",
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
    
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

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
      event = JSON.parse(body);
      logStep("Webhook processed without signature verification (testing mode)");
    }

    logStep("Processing event", { type: event.type, id: event.id });

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Subscription event", { 
          subscriptionId: subscription.id, 
          customerId: subscription.customer,
          status: subscription.status 
        });

        // Get customer details
        const customer = await stripe.customers.retrieve(subscription.customer as string) as Stripe.Customer;
        
        // Find user by customer ID or email
        let user_id = null;
        if (customer.metadata?.supabase_user_id) {
          user_id = customer.metadata.supabase_user_id;
        } else if (customer.email) {
          const { data: profile } = await supabaseClient
            .from('profiles')
            .select('id')
            .eq('email', customer.email)
            .single();
          user_id = profile?.id;
        }

        // Ensure customer record exists
        await supabaseClient.from("customers").upsert({
          user_id: user_id,
          stripe_customer_id: customer.id,
          email: customer.email || ''
        });

        // Upsert subscription
        await supabaseClient.from("subscriptions").upsert({
          user_id: user_id,
          stripe_subscription_id: subscription.id,
          stripe_customer_id: customer.id,
          status: subscription.status,
          price_id: subscription.items.data[0]?.price.id,
          quantity: subscription.items.data[0]?.quantity || 1,
          cancel_at_period_end: subscription.cancel_at_period_end,
          created: new Date(subscription.created * 1000).toISOString(),
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
          ended_at: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : null,
          cancel_at: subscription.cancel_at ? new Date(subscription.cancel_at * 1000).toISOString() : null,
          canceled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
          trial_start: subscription.trial_start ? new Date(subscription.trial_start * 1000).toISOString() : null,
          trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
          metadata: subscription.metadata || {}
        });

        logStep("Subscription synced", { subscriptionId: subscription.id, status: subscription.status });
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Subscription deleted", { subscriptionId: subscription.id });

        await supabaseClient
          .from("subscriptions")
          .update({
            status: 'canceled',
            ended_at: subscription.ended_at ? new Date(subscription.ended_at * 1000).toISOString() : new Date().toISOString(),
            canceled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : new Date().toISOString()
          })
          .eq('stripe_subscription_id', subscription.id);

        logStep("Subscription marked as canceled", { subscriptionId: subscription.id });
        break;
      }

      case 'product.created':
      case 'product.updated': {
        const product = event.data.object as Stripe.Product;
        logStep("Product event", { productId: product.id, name: product.name });

        await supabaseClient.from("products").upsert({
          id: product.id,
          active: product.active,
          name: product.name,
          description: product.description,
          image: product.images?.[0],
          metadata: product.metadata || {}
        });

        logStep("Product synced", { productId: product.id });
        break;
      }

      case 'price.created':
      case 'price.updated': {
        const price = event.data.object as Stripe.Price;
        logStep("Price event", { priceId: price.id, productId: price.product });

        await supabaseClient.from("prices").upsert({
          id: price.id,
          product_id: price.product as string,
          active: price.active,
          description: price.nickname,
          unit_amount: price.unit_amount,
          currency: price.currency,
          type: price.type,
          interval: price.recurring?.interval,
          interval_count: price.recurring?.interval_count,
          trial_period_days: price.recurring?.trial_period_days,
          metadata: price.metadata || {}
        });

        logStep("Price synced", { priceId: price.id });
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
    logStep("ERROR in subscription-webhook", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});