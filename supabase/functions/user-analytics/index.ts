import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Security limits
const MAX_PAYLOAD_SIZE = 10240; // 10KB max payload
const MAX_EVENT_TYPE_LENGTH = 100;
const MAX_STRING_LENGTH = 500;
const ALLOWED_EVENT_TYPES = [
  'page_view', 'click', 'form_submit', 'error', 'custom',
  'session_start', 'session_heartbeat', 'session_end',
  'iap_sdk_initialized', 'iap_products_loaded', 'iap_purchase_started',
  'iap_purchase_completed', 'iap_purchase_failed', 'iap_entitlements_received',
  'iap_restore_started', 'iap_restore_completed', 'iap_restore_failed',
  'iap_sdk_error', 'iap_customer_info_received'
];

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

// Sanitize string values to prevent XSS
const sanitizeString = (str: string | undefined | null, maxLength: number = MAX_STRING_LENGTH): string | null => {
  if (!str) return null;
  return String(str)
    .slice(0, maxLength)
    .replace(/[<>'"&]/g, (char) => {
      const entities: Record<string, string> = { '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;', '&': '&amp;' };
      return entities[char] || char;
    });
};

// Deep sanitize object values
const sanitizeEventData = (data: Record<string, any>, depth = 0): Record<string, any> => {
  if (depth > 5) return {}; // Prevent deep nesting attacks
  
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(data)) {
    const safeKey = sanitizeString(key, 100) || 'unknown';
    if (typeof value === 'string') {
      sanitized[safeKey] = sanitizeString(value);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      sanitized[safeKey] = value;
    } else if (value === null || value === undefined) {
      sanitized[safeKey] = null;
    } else if (Array.isArray(value)) {
      sanitized[safeKey] = value.slice(0, 50).map(v => 
        typeof v === 'object' && v !== null ? sanitizeEventData(v, depth + 1) : 
        typeof v === 'string' ? sanitizeString(v) : v
      );
    } else if (typeof value === 'object') {
      sanitized[safeKey] = sanitizeEventData(value, depth + 1);
    }
  }
  return sanitized;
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
    // Security: Check payload size before parsing
    const bodyText = await req.text();
    if (bodyText.length > MAX_PAYLOAD_SIZE) {
      logStep("Payload too large", { size: bodyText.length, max: MAX_PAYLOAD_SIZE });
      return new Response(JSON.stringify({ error: 'Payload too large' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 413,
      });
    }

    let parsedBody: AnalyticsEvent;
    try {
      parsedBody = JSON.parse(bodyText);
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const { event_type, event_data, user_agent, referrer } = parsedBody;

    // Validate event_type
    if (!event_type || typeof event_type !== 'string') {
      return new Response(JSON.stringify({ error: 'event_type is required' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const sanitizedEventType = event_type.slice(0, MAX_EVENT_TYPE_LENGTH);
    
    // Validate against allowlist (allow prefixed events for flexibility)
    const isAllowed = ALLOWED_EVENT_TYPES.includes(sanitizedEventType) || 
                      sanitizedEventType.startsWith('iap_') ||
                      sanitizedEventType.startsWith('session_');
    
    if (!isAllowed) {
      logStep("Unknown event type", { event_type: sanitizedEventType });
      return new Response(JSON.stringify({ error: 'Invalid event type' }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    logStep("Analytics event received", { event_type: sanitizedEventType });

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
    
    // Handle session tracking events
    if (sanitizedEventType === 'session_start' || sanitizedEventType === 'session_heartbeat' || sanitizedEventType === 'session_end') {
      return await handleSessionEvent(supabaseClient, sanitizedEventType, event_data ? sanitizeEventData(event_data) : {}, userId, req);
    }
    
    // For IAP events, allow anonymous logging with device fingerprint 
    const isIAPEvent = sanitizedEventType.startsWith('iap_');
    if (!userId && isIAPEvent && event_data?.deviceFingerprint) {
      // Use device fingerprint as anonymous reference for IAP tracking
      const fingerprint = sanitizeString(event_data.deviceFingerprint, 100);
      userId = `anon_${fingerprint}`;
      logStep("Using anonymous IAP tracking", { hasFingerprint: true });
    }

    // Sanitize event_data
    let sanitizedEventData = event_data ? sanitizeEventData(event_data) : {};
    if (isIAPEvent) {
      const { cordovaExists, cdvPurchaseExists, storeExists, pluginsLoaded, ...cleanData } = sanitizedEventData;
      sanitizedEventData = {
        ...cleanData,
        sdk: cleanData.sdk || 'revenuecat-capacitor'
      };
    }

    // Build safe payload: only set user_id if it's a valid UUID
    const isUUID = isValidUUID(userId);
    const payloadEventData = {
      ...sanitizedEventData,
      ...(isUUID ? {} : { anon_user_id: userId || null })
    };

    // Store analytics event
    const insertPayload: any = {
      event_type: sanitizedEventType,
      event_data: payloadEventData,
      user_agent: sanitizeString(user_agent || req.headers.get("user-agent")),
      referrer: sanitizeString(referrer || req.headers.get("referer")),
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

    logStep("Analytics event stored", { 
      event_type: sanitizedEventType, 
      has_user: !!userId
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