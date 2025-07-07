import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  console.log("=== MINIMAL CREATE-SUBSCRIPTION FUNCTION CALLED ===");
  console.log("Method:", req.method);
  console.log("URL:", req.url);
  
  if (req.method === "OPTIONS") {
    console.log("Returning CORS preflight response");
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Function executing...");
    
    // Check if Stripe key exists
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    console.log("Stripe key check:", { hasKey: !!stripeKey, keyPrefix: stripeKey?.substring(0, 7) });
    
    if (!stripeKey) {
      console.log("ERROR: No Stripe key found");
      return new Response(JSON.stringify({ 
        error: "STRIPE_SECRET_KEY is not configured in Edge Function secrets" 
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      });
    }

    console.log("Function completed successfully");
    return new Response(JSON.stringify({ 
      success: true, 
      message: "Function is working, Stripe key is configured" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("ERROR in function:", error);
    return new Response(JSON.stringify({ 
      error: error.message || "Unknown error" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});