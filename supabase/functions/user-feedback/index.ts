import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[USER-FEEDBACK] ${step}${detailsStr}`);
};

interface FeedbackData {
  type: 'bug' | 'feature' | 'general' | 'rating';
  rating?: number;
  message: string;
  page_url?: string;
  device_info?: Record<string, any>;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Feedback submission received");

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

    const { type, rating, message, page_url, device_info }: FeedbackData = await req.json();
    
    // Enhanced input validation and sanitization
    if (!type || !message?.trim()) {
      throw new Error("type and message are required");
    }

    // Validate feedback type
    const validTypes = ['bug', 'feature', 'general', 'rating'];
    if (!validTypes.includes(type)) {
      throw new Error("Invalid feedback type");
    }

    // Sanitize and validate message length
    const sanitizedMessage = message.trim().slice(0, 2000); // Limit to 2000 chars
    if (sanitizedMessage.length < 5) {
      throw new Error("Message must be at least 5 characters long");
    }

    // Validate rating if provided
    if (rating !== undefined && (rating < 1 || rating > 5)) {
      throw new Error("Rating must be between 1 and 5");
    }

    // Store feedback with sanitized data
    const { error } = await supabaseClient
      .from('user_feedback')
      .insert({
        user_id: userData.user.id,
        feedback_type: type,
        rating: rating || null,
        message: sanitizedMessage,
        page_url: (page_url || req.headers.get("referer"))?.slice(0, 500), // Limit URL length
        device_info: device_info || {
          user_agent: req.headers.get("user-agent")?.slice(0, 500) // Limit user agent length
        },
        created_at: new Date().toISOString(),
      });

    if (error) {
      logStep("Error storing feedback", { error: error.message });
      throw error;
    }

    logStep("Feedback stored successfully", { 
      type, 
      user_id: userData.user.id,
      has_rating: !!rating 
    });

    // Send notification to admin (optional)
    if (type === 'bug') {
      logStep("Bug report received - consider sending admin notification");
    }

    return new Response(JSON.stringify({ 
      success: true,
      message: "Thank you for your feedback!" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in user-feedback", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});