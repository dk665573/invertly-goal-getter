import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[NOTIFY-NEW-REQUEST] ${step}${detailsStr}`);
};

interface RequestNotificationData {
  request_id: string;
  user_id: string;
  subject: string;
  message: string;
  created_at: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Request notification function called");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );
    
    const { request_id, user_id, subject, message, created_at }: RequestNotificationData = await req.json();
    
    logStep("Notification data received", { request_id, user_id, subject });

    // Get user profile information
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('email, full_name')
      .eq('id', user_id)
      .single();

    const userEmail = profile?.email || 'Unknown';
    const userName = profile?.full_name || 'Unknown User';

    // Create email template with variables
    const emailTemplate = {
      to: "dianalysenko111@gmail.com",
      subject: "New Inverso customer request",
      variables: {
        request_id,
        user_id,
        user_name: userName,
        user_email: userEmail,
        request_subject: subject,
        request_message: message,
        created_at: new Date(created_at).toLocaleString(),
        dashboard_url: "https://supabase.com/dashboard/project/420f29af-7857-43c1-8230-2994f86646b7/editor"
      },
      html_template: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #DC2626; margin: 0; font-size: 28px;">🚨 New Customer Support Request</h1>
          </div>
          
          <div style="background: #F8FAFC; padding: 24px; border-radius: 12px; margin: 20px 0;">
            <h2 style="color: #1E293B; margin: 0 0 16px 0;">Request Details</h2>
            <p style="margin: 8px 0; color: #475569;"><strong>Request ID:</strong> {{request_id}}</p>
            <p style="margin: 8px 0; color: #475569;"><strong>From:</strong> {{user_name}} ({{user_email}})</p>
            <p style="margin: 8px 0; color: #475569;"><strong>Subject:</strong> {{request_subject}}</p>
            <p style="margin: 8px 0; color: #475569;"><strong>Submitted:</strong> {{created_at}}</p>
          </div>
          
          <div style="background: #FEF2F2; border: 1px solid #FECACA; padding: 24px; border-radius: 12px; margin: 20px 0;">
            <h3 style="color: #991B1B; margin: 0 0 12px 0;">Message:</h3>
            <p style="color: #7F1D1D; margin: 0; white-space: pre-wrap;">{{request_message}}</p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{dashboard_url}}"
               style="background: #3B82F6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">
              View in Supabase Dashboard
            </a>
          </div>
          
          <div style="border-top: 1px solid #E2E8F0; padding-top: 20px; margin-top: 30px; text-align: center; color: #64748B; font-size: 14px;">
            <p>© 2025 Inverso. All rights reserved.</p>
          </div>
        </div>
      `
    };

    // Replace template variables with actual values
    let renderedHtml = emailTemplate.html_template;
    Object.entries(emailTemplate.variables).forEach(([key, value]) => {
      const placeholder = `{{${key}}}`;
      renderedHtml = renderedHtml.replace(new RegExp(placeholder, 'g'), String(value));
    });

    const finalEmail = {
      ...emailTemplate,
      rendered_html: renderedHtml
    };

    logStep("Email template generated", { 
      to: finalEmail.to, 
      subject: finalEmail.subject,
      request_id,
      user_name: userName 
    });

    // Log the complete email for manual sending or integration with email service
    console.log("=== EMAIL TEMPLATE ===");
    console.log(`To: ${finalEmail.to}`);
    console.log(`Subject: ${finalEmail.subject}`);
    console.log("Variables:", JSON.stringify(finalEmail.variables, null, 2));
    console.log("Rendered HTML:", finalEmail.rendered_html);
    console.log("=== END EMAIL TEMPLATE ===");

    return new Response(JSON.stringify({ 
      success: true, 
      message: "Email template generated and logged successfully",
      email_template: finalEmail
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in notify-new-request", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});