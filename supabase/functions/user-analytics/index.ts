import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[USER-ANALYTICS] ${step}${detailsStr}`);
};

interface AnalyticsEvent {
  event_type: string;
  event_data?: Record<string, any>;
  user_agent?: string;
  referrer?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Analytics event received");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const authHeader = req.headers.get("Authorization");
    let userId = null;
    
    // Try to get user ID if authenticated, but allow anonymous for IAP events
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: userData } = await supabaseClient.auth.getUser(token);
      userId = userData.user?.id || null;
    }
    
    const { event_type, event_data, user_agent, referrer }: AnalyticsEvent = await req.json();
    
    // For IAP events, allow anonymous logging with device fingerprint  
    const isIAPEvent = event_type.startsWith('iap_');
    if (!userId && isIAPEvent && event_data?.deviceFingerprint) {
      // Use device fingerprint as anonymous user ID for IAP tracking
      userId = `anon_${event_data.deviceFingerprint}`;
      logStep("Using anonymous IAP tracking", { deviceFingerprint: event_data.deviceFingerprint });
    }
    
    if (!event_type) {
      throw new Error("event_type is required");
    }

    // Store analytics event
    const { error } = await supabaseClient
      .from('analytics_events')
      .insert({
        user_id: userId,
        event_type,
        event_data: event_data || {},
        user_agent: user_agent || req.headers.get("user-agent"),
        referrer: referrer || req.headers.get("referer"),
        created_at: new Date().toISOString(),
      });

    if (error) {
      logStep("Error storing analytics event", { error: error.message });
      throw error;
    }

    logStep("Analytics event stored successfully", { 
      event_type, 
      user_id: userId,
      has_data: !!event_data 
    });

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in user-analytics", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});