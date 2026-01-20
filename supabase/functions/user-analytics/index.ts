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

// Validate UUID (v1-v5)
const isValidUUID = (str: string | null | undefined) => {
  if (!str) return false;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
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
    
    // Handle session tracking events
    if (event_type === 'session_start' || event_type === 'session_heartbeat' || event_type === 'session_end') {
      return await handleSessionEvent(supabaseClient, event_type, event_data, userId, req);
    }
    
    // For IAP events, allow anonymous logging with device fingerprint 
    const isIAPEvent = event_type.startsWith('iap_');
    if (!userId && isIAPEvent && event_data?.deviceFingerprint) {
      // Use device fingerprint as anonymous reference for IAP tracking
      userId = `anon_${event_data.deviceFingerprint}`;
      logStep("Using anonymous IAP tracking", { deviceFingerprint: event_data.deviceFingerprint });
    }

    // Sanitize IAP events: remove legacy fields and add telemetry
    let sanitizedEventData = event_data || {};
    if (isIAPEvent) {
      const { cordovaExists, cdvPurchaseExists, storeExists, pluginsLoaded, ...cleanData } = sanitizedEventData;
      sanitizedEventData = {
        ...cleanData,
        sdk: cleanData.sdk || 'revenuecat-capacitor'
      };
      if (cordovaExists !== undefined || cdvPurchaseExists !== undefined || storeExists !== undefined || pluginsLoaded !== undefined) {
        logStep("Sanitized legacy IAP fields", { 
          removed: { cordovaExists, cdvPurchaseExists, storeExists, pluginsLoaded }
        });
      }
    }

    if (!event_type) {
      throw new Error("event_type is required");
    }

    // Build safe payload: only set user_id if it's a valid UUID
    const isUUID = isValidUUID(userId);
    const payloadEventData = {
      ...sanitizedEventData,
      ...(isUUID ? {} : { anon_user_id: userId || null })
    };

    // Store analytics event
    const insertPayload: any = {
      event_type,
      event_data: payloadEventData,
      user_agent: user_agent || req.headers.get("user-agent"),
      referrer: referrer || req.headers.get("referer"),
      created_at: new Date().toISOString(),
    };

    if (isUUID) {
      insertPayload.user_id = userId;
    }

    const { error } = await supabaseClient
      .from('analytics_events')
      .insert(insertPayload);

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

// Handle session tracking events (session_start, session_heartbeat, session_end)
async function handleSessionEvent(
  supabaseClient: any, 
  eventType: string, 
  eventData: Record<string, any> | undefined,
  userId: string | null,
  req: Request
): Promise<Response> {
  const sessionId = eventData?.session_id;
  const deviceId = eventData?.device_id;
  const platform = eventData?.platform;
  const screen = eventData?.screen;

  if (!sessionId || !deviceId) {
    return new Response(JSON.stringify({ error: "session_id and device_id are required" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }

  logStep(`Session event: ${eventType}`, { sessionId, deviceId, screen });

  try {
    if (eventType === 'session_start') {
      // Insert new session
      const { error } = await supabaseClient
        .from('user_sessions')
        .insert({
          session_id: sessionId,
          device_id: deviceId,
          user_id: isValidUUID(userId) ? userId : null,
          platform: platform || 'unknown',
          last_screen: screen || 'unknown',
          started_at: new Date().toISOString(),
        });

      if (error) {
        logStep("Error creating session", { error: error.message });
        throw error;
      }
      logStep("Session started", { sessionId });

    } else if (eventType === 'session_heartbeat') {
      // Update last_screen and optionally user_id
      const updateData: any = {
        last_screen: screen || 'unknown',
      };
      
      if (isValidUUID(userId) || isValidUUID(eventData?.user_id)) {
        updateData.user_id = isValidUUID(userId) ? userId : eventData?.user_id;
      }

      const { error } = await supabaseClient
        .from('user_sessions')
        .update(updateData)
        .eq('session_id', sessionId);

      if (error) {
        logStep("Error updating session heartbeat", { error: error.message });
        // Don't throw - heartbeat failures are not critical
      }

    } else if (eventType === 'session_end') {
      // Calculate duration and update session
      const durationSeconds = eventData?.duration_seconds;
      const trigger = eventData?.trigger || 'unknown';

      const { error } = await supabaseClient
        .from('user_sessions')
        .update({
          ended_at: new Date().toISOString(),
          duration_seconds: durationSeconds,
          last_screen: screen || 'unknown',
          user_id: isValidUUID(userId) ? userId : (isValidUUID(eventData?.user_id) ? eventData?.user_id : null),
        })
        .eq('session_id', sessionId);

      if (error) {
        logStep("Error ending session", { error: error.message });
        throw error;
      }
      logStep("Session ended", { sessionId, durationSeconds, lastScreen: screen, trigger });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in session handling", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
}