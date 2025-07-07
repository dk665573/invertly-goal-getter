import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  console.log("=== TEST FUNCTION CALLED ===");
  
  if (req.method === "OPTIONS") {
    console.log("OPTIONS request received");
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Test function executing successfully");
    return new Response(JSON.stringify({ success: true, message: "Test function works" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Test function error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});