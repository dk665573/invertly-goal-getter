import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-SUBSCRIPTION] ${step}${detailsStr}`);
};

serve(async (req) => {
  console.log("=== CREATE-SUBSCRIPTION FUNCTION CALLED ===");
  console.log("Method:", req.method);
  
  if (req.method === "OPTIONS") {
    console.log("Returning CORS preflight response");
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    // Check Stripe key first
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    logStep("Stripe key check", { hasKey: !!stripeKey });
    if (!stripeKey) {
      logStep("ERROR: STRIPE_SECRET_KEY is not set");
      return new Response(JSON.stringify({ error: "STRIPE_SECRET_KEY is not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    logStep("Stripe client initialized");
    
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );
    logStep("Supabase client initialized");

    // Check authorization header
    const authHeader = req.headers.get("Authorization");
    logStep("Auth header check", { hasAuthHeader: !!authHeader });
    if (!authHeader) {
      logStep("ERROR: No authorization header provided");
      return new Response(JSON.stringify({ error: "No authorization header provided" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    // Get user
    const token = authHeader.replace("Bearer ", "");
    logStep("Getting user with token");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    logStep("User lookup result", { hasUser: !!userData?.user, error: userError?.message });
    if (userError) {
      logStep("ERROR: Authentication error", { error: userError.message });
      return new Response(JSON.stringify({ error: `Authentication error: ${userError.message}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    
    const user = userData.user;
    if (!user?.email) {
      logStep("ERROR: User not authenticated or email not available");
      return new Response(JSON.stringify({ error: "User not authenticated or email not available" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    logStep("User authenticated", { userId: user.id, email: user.email });

    // Get request body
    let requestBody;
    try {
      requestBody = await req.json();
      logStep("Request body parsed", requestBody);
    } catch (bodyError) {
      logStep("ERROR: Failed to parse request body", { error: bodyError.message });
      return new Response(JSON.stringify({ error: `Failed to parse request body: ${bodyError.message}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const { priceId } = requestBody;
    if (!priceId) {
      logStep("ERROR: Price ID is required");
      return new Response(JSON.stringify({ error: "Price ID is required" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }
    logStep("Request data", { priceId, userEmail: user.email });

    // Get or create customer
    logStep("Looking up Stripe customer", { email: user.email });
    let customer;
    try {
      const existingCustomers = await stripe.customers.list({ email: user.email, limit: 1 });
      logStep("Customer lookup result", { foundCustomers: existingCustomers.data.length });
      
      if (existingCustomers.data.length > 0) {
        customer = existingCustomers.data[0];
        logStep("Existing customer found", { customerId: customer.id });
      } else {
        logStep("Creating new customer");
        customer = await stripe.customers.create({
          email: user.email,
          metadata: { supabase_user_id: user.id }
        });
        logStep("New customer created", { customerId: customer.id });

        // Store customer in database
        logStep("Storing customer in database");
        const { error: dbError } = await supabaseClient.from("customers").upsert({
          user_id: user.id,
          stripe_customer_id: customer.id,
          email: user.email
        });
        if (dbError) {
          logStep("ERROR: Failed to store customer in database", { error: dbError.message });
          return new Response(JSON.stringify({ error: `Failed to store customer: ${dbError.message}` }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
            status: 500,
          });
        }
        logStep("Customer stored in database");
      }
    } catch (stripeError) {
      logStep("ERROR: Stripe customer operation failed", { error: stripeError.message });
      return new Response(JSON.stringify({ error: `Stripe customer operation failed: ${stripeError.message}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    // Create checkout session
    logStep("Creating checkout session", { customerId: customer.id, priceId });
    let session;
    try {
      session = await stripe.checkout.sessions.create({
        customer: customer.id,
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "subscription",
        success_url: `${req.headers.get("origin")}/?success=true`,
        cancel_url: `${req.headers.get("origin")}/?canceled=true`,
        metadata: {
          user_id: user.id,
          price_id: priceId
        }
      });
      logStep("Checkout session created successfully", { sessionId: session.id, url: session.url });
    } catch (checkoutError) {
      logStep("ERROR: Failed to create checkout session", { error: checkoutError.message });
      return new Response(JSON.stringify({ error: `Failed to create checkout session: ${checkoutError.message}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in create-subscription", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});