import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  console.log("=== CREATE-SUBSCRIPTION FUNCTION CALLED ===");
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) {
      return new Response(JSON.stringify({ error: "STRIPE_SECRET_KEY not configured" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    // First, let's see what prices actually exist in Stripe
    console.log("Listing all prices in Stripe...");
    const allPrices = await stripe.prices.list({ limit: 10 });
    console.log("Stripe prices:", allPrices.data.map(p => ({ id: p.id, amount: p.unit_amount, interval: p.recurring?.interval })));

    const { priceId } = await req.json();
    console.log("Requested price ID:", priceId);

    // Check if the requested price exists
    try {
      const price = await stripe.prices.retrieve(priceId);
      console.log("Price found:", { id: price.id, amount: price.unit_amount, interval: price.recurring?.interval });
    } catch (priceError) {
      console.log("Price not found in Stripe:", priceError.message);
      return new Response(JSON.stringify({ 
        error: `Price '${priceId}' does not exist in Stripe`,
        availablePrices: allPrices.data.map(p => ({ id: p.id, amount: p.unit_amount, interval: p.recurring?.interval }))
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: "Price validation passed",
      requestedPrice: priceId,
      availablePrices: allPrices.data.map(p => ({ id: p.id, amount: p.unit_amount, interval: p.recurring?.interval }))
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("ERROR:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});