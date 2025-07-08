import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[ZAPIER-WEBHOOK] ${step}${detailsStr}`);
};

interface ZapierData {
  webhook_url: string;
  event_type: string;
  data: Record<string, any>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Zapier webhook trigger received");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Authorization required");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !userData.user) {
      throw new Error("Invalid authentication");
    }

    const { webhook_url, event_type, data }: ZapierData = await req.json();
    
    if (!webhook_url || !event_type) {
      throw new Error("webhook_url and event_type are required");
    }

    // Validate webhook URL format
    if (!webhook_url.startsWith('https://hooks.zapier.com/')) {
      throw new Error("Invalid Zapier webhook URL");
    }

    const webhookPayload = {
      user_id: userData.user.id,
      user_email: userData.user.email,
      event_type,
      timestamp: new Date().toISOString(),
      app_name: "Inverso",
      data: data || {}
    };

    logStep("Sending data to Zapier", { 
      webhook_url: webhook_url.substring(0, 50) + "...",
      event_type,
      user_id: userData.user.id
    });

    // Send to Zapier webhook
    const zapierResponse = await fetch(webhook_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(webhookPayload),
    });

    if (!zapierResponse.ok) {
      logStep("Zapier webhook failed", { 
        status: zapierResponse.status,
        statusText: zapierResponse.statusText 
      });
      throw new Error(`Zapier webhook failed: ${zapierResponse.status} ${zapierResponse.statusText}`);
    }

    // Log the webhook trigger for analytics
    await supabaseClient
      .from('zapier_triggers')
      .insert({
        user_id: userData.user.id,
        webhook_url: webhook_url,
        event_type,
        payload_data: webhookPayload,
        success: true,
        created_at: new Date().toISOString(),
      });

    logStep("Zapier webhook triggered successfully", { event_type });

    return new Response(JSON.stringify({ 
      success: true,
      message: "Zapier webhook triggered successfully" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in zapier-webhook", { message: errorMessage });
    
    // Try to log failed attempt
    try {
      const supabaseClient = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        { auth: { persistSession: false } }
      );
      
      const { webhook_url, event_type } = await req.json();
      await supabaseClient
        .from('zapier_triggers')
        .insert({
          webhook_url: webhook_url || "unknown",
          event_type: event_type || "unknown",
          success: false,
          error_message: errorMessage,
          created_at: new Date().toISOString(),
        });
    } catch (logError) {
      logStep("Failed to log error", { logError });
    }

    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});