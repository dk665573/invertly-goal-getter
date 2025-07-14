import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("=== DEBUG STRIPE FUNCTION STARTED ===");
    
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    console.log("Stripe key exists:", !!stripeKey);
    console.log("Stripe key prefix:", stripeKey?.substring(0, 7) + "...");

    if (!stripeKey) {
      return new Response(JSON.stringify({ 
        error: "STRIPE_SECRET_KEY not configured",
        hasKey: false 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    // Test basic Stripe connectivity
    console.log("Testing Stripe connectivity...");
    
    // List all products
    const products = await stripe.products.list({ limit: 10 });
    console.log("Products found:", products.data.length);
    
    // List all prices
    const prices = await stripe.prices.list({ limit: 10 });
    console.log("Prices found:", prices.data.length);
    
    const debug_info = {
      stripe_key_configured: true,
      stripe_key_prefix: stripeKey.substring(0, 7) + "...",
      products_count: products.data.length,
      prices_count: prices.data.length,
      products: products.data.map(p => ({
        id: p.id,
        name: p.name,
        active: p.active,
        created: new Date(p.created * 1000).toISOString()
      })),
      prices: prices.data.map(p => ({
        id: p.id,
        product: p.product,
        unit_amount: p.unit_amount,
        currency: p.currency,
        interval: p.recurring?.interval,
        active: p.active,
        created: new Date(p.created * 1000).toISOString()
      })),
    };

    console.log("Debug info:", debug_info);

    return new Response(JSON.stringify(debug_info), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("ERROR in debug-stripe:", error);
    return new Response(JSON.stringify({ 
      error: error.message,
      stripe_accessible: false
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});