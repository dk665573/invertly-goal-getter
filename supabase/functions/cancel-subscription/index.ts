import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CANCEL-SUBSCRIPTION] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      logStep("ERROR: STRIPE_SECRET_KEY not found");
      throw new Error("STRIPE_SECRET_KEY is not set");
    }
    logStep("Stripe key verified");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      logStep("ERROR: No authorization header");
      throw new Error("No authorization header provided");
    }
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    logStep("Authenticating user with token");
    
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) {
      logStep("ERROR: Authentication failed", { error: userError.message });
      throw new Error(`Authentication error: ${userError.message}`);
    }
    const user = userData.user;
    if (!user?.email) {
      logStep("ERROR: User not authenticated or email not available");
      throw new Error("User not authenticated or email not available");
    }
    logStep("User authenticated", { userId: user.id, email: user.email });

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    // First, find existing customer
    logStep("Looking for existing Stripe customer");
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    
    if (customers.data.length === 0) {
      logStep("ERROR: No customer found");
      throw new Error("No Stripe customer found for this user");
    }

    const customerId = customers.data[0].id;
    logStep("Found existing Stripe customer", { customerId });

    // Find active subscriptions
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "active",
      limit: 10,
    });

    logStep("Subscription search results", { 
      customerId, 
      activeCount: subscriptions.data.length,
      subscriptions: subscriptions.data.map((s: any) => ({ 
        id: s.id, 
        status: s.status,
        created: s.created,
        current_period_end: s.current_period_end
      }))
    });

    if (subscriptions.data.length === 0) {
      // Check for all subscriptions (including inactive ones)
      const allSubscriptions = await stripe.subscriptions.list({
        customer: customerId,
        limit: 10,
      });
      
      logStep("All subscriptions for customer", { 
        totalCount: allSubscriptions.data.length,
        subscriptions: allSubscriptions.data.map((s: any) => ({ 
          id: s.id, 
          status: s.status,
          created: s.created
        }))
      });

      if (allSubscriptions.data.length === 0) {
        logStep("ERROR: No subscriptions found at all");
        throw new Error("No subscription found for this customer. The subscription may not exist in Stripe or may have been already cancelled.");
      } else {
        logStep("ERROR: No active subscriptions found");
        throw new Error(`No active subscription found. Found ${allSubscriptions.data.length} inactive subscription(s). Current statuses: ${allSubscriptions.data.map((s: any) => s.status).join(', ')}`);
      }
    }

    logStep("Found active subscriptions", { count: subscriptions.data.length });

    // Cancel all active subscriptions at period end (preserves data and access until period ends)
    const cancelPromises = subscriptions.data.map((subscription: any) => {
      logStep("Cancelling subscription at period end", { 
        subscriptionId: subscription.id,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString()
      });
      return stripe.subscriptions.update(subscription.id, {
        cancel_at_period_end: true,
        metadata: {
          cancelled_by: 'user',
          cancelled_at: new Date().toISOString()
        }
      });
    });

    const cancelledSubscriptions = await Promise.all(cancelPromises);
    logStep("All subscriptions marked for cancellation at period end", { 
      cancelledCount: cancelledSubscriptions.length,
      periodEnds: cancelledSubscriptions.map((s: any) => new Date(s.current_period_end * 1000).toISOString())
    });

    // Update Supabase subscriber record - preserve data but mark as cancelled
    const latestSubscription = cancelledSubscriptions[0];
    await supabaseClient.from("subscribers").upsert({
      email: user.email,
      user_id: user.id,
      stripe_customer_id: customerId,
      subscribed: false, // Mark as not subscribed
      subscription_tier: null, // Remove active tier
      subscription_end: new Date(latestSubscription.current_period_end * 1000).toISOString(), // Keep end date for reference
      updated_at: new Date().toISOString(),
    }, { onConflict: 'email' });

    logStep("Updated database with cancellation status - data preserved", {
      accessUntil: new Date(latestSubscription.current_period_end * 1000).toISOString()
    });

    return new Response(JSON.stringify({ 
      success: true,
      message: "Subscription cancelled successfully. Access continues until period end.",
      accessUntil: new Date(latestSubscription.current_period_end * 1000).toISOString(),
      details: "Your subscription data and history have been preserved."
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in cancel-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});