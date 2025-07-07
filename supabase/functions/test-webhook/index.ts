import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[TEST-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Test webhook function called", { 
      method: req.method,
      url: req.url,
      timestamp: new Date().toISOString()
    });

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Test database connection
    const { data, error } = await supabaseClient
      .from('subscribers')
      .select('count(*)')
      .single();

    logStep("Database test", { data, error });

    // Test creating a test record
    const testResult = await supabaseClient
      .from('subscribers')
      .upsert({
        email: 'test-webhook@example.com',
        subscribed: false,
        updated_at: new Date().toISOString()
      }, { onConflict: 'email' });

    logStep("Test record creation", testResult);

    return new Response(JSON.stringify({ 
      success: true,
      message: "Test webhook working",
      timestamp: new Date().toISOString(),
      database_accessible: !error
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in test webhook", { message: errorMessage });
    return new Response(JSON.stringify({ 
      error: errorMessage,
      timestamp: new Date().toISOString()
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});