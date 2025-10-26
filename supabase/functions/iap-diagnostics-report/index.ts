import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get query parameters
    const url = new URL(req.url);
    const userId = url.searchParams.get('userId');
    const hoursBack = parseInt(url.searchParams.get('hoursBack') || '24');
    const format = url.searchParams.get('format') || 'json'; // json or text

    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'userId parameter is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('📊 Generating IAP diagnostic report for user:', userId);

    // Get IAP events from analytics_events table
    const { data: events, error: eventsError } = await supabase
      .from('analytics_events')
      .select('*')
      .eq('user_id', userId)
      .ilike('event_type', 'iap_%')
      .gte('created_at', new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString())
      .order('created_at', { ascending: true });

    if (eventsError) {
      console.error('❌ Failed to fetch events:', eventsError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch events', details: eventsError }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get native purchases
    const { data: purchases, error: purchasesError } = await supabase
      .from('native_purchases')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (purchasesError) {
      console.error('❌ Failed to fetch purchases:', purchasesError);
    }

    // Organize events by type
    const eventsByType: Record<string, any[]> = {};
    events?.forEach(event => {
      const type = event.event_type;
      if (!eventsByType[type]) {
        eventsByType[type] = [];
      }
      eventsByType[type].push(event);
    });

    // Extract build info from most recent event
    const latestEvent = events?.[events.length - 1];
    const buildInfo = latestEvent?.event_data?.buildInfo;

    // Generate report
    const report = {
      userId,
      reportTimestamp: new Date().toISOString(),
      timeRange: `Last ${hoursBack} hours`,
      
      buildInfo: buildInfo || null,
      
      summary: {
        totalEvents: events?.length || 0,
        initEvents: eventsByType['iap_init']?.length || 0,
        productLoadEvents: eventsByType['iap_product_load']?.length || 0,
        purchaseStartEvents: eventsByType['iap_purchase_start']?.length || 0,
        purchaseApprovedEvents: eventsByType['iap_purchase_approved']?.length || 0,
        purchaseVerifiedEvents: eventsByType['iap_purchase_verified']?.length || 0,
        purchaseErrorEvents: eventsByType['iap_purchase_error']?.length || 0,
        purchaseCancelledEvents: eventsByType['iap_purchase_cancelled']?.length || 0,
        restoreEvents: (eventsByType['iap_restore_start']?.length || 0) + (eventsByType['iap_restore_complete']?.length || 0),
      },
      
      timeline: events?.map(e => ({
        timestamp: e.timestamp,
        type: e.event_type,
        data: e.event_data
      })) || [],
      
      purchases: purchases || [],
      
      errors: eventsByType['iap_purchase_error']?.map(e => ({
        timestamp: e.timestamp,
        error: e.event_data?.error,
        classification: e.event_data?.classification,
        step: e.event_data?.step
      })) || [],
      
      latestSnapshot: latestEvent?.event_data?.snapshot || null
    };

    if (format === 'text') {
      // Generate human-readable text report
      const textReport = generateTextReport(report);
      return new Response(
        textReport,
        { headers: { ...corsHeaders, 'Content-Type': 'text/plain' } }
      );
    } else {
      // Return JSON
      return new Response(
        JSON.stringify(report, null, 2),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error: any) {
    console.error('❌ Error generating report:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function generateTextReport(report: any): string {
  let text = `
=== IAP DIAGNOSTIC REPORT ===
User ID: ${report.userId}
Report Time: ${report.reportTimestamp}
Time Range: ${report.timeRange}

`;

  if (report.buildInfo) {
    text += `BUILD INFO:
  Timestamp: ${report.buildInfo.BUILD_TIMESTAMP}
  Build ID: ${report.buildInfo.BUILD_ID}
  Version: ${report.buildInfo.CODE_VERSION}
  Commit: ${report.buildInfo.COMMIT_HASH}
  Features: ${report.buildInfo.FEATURES?.join(', ')}

`;
  }

  text += `SUMMARY:
  Total Events: ${report.summary.totalEvents}
  Init Events: ${report.summary.initEvents}
  Product Load Events: ${report.summary.productLoadEvents}
  Purchase Start: ${report.summary.purchaseStartEvents}
  Purchase Approved: ${report.summary.purchaseApprovedEvents}
  Purchase Verified: ${report.summary.purchaseVerifiedEvents}
  Purchase Errors: ${report.summary.purchaseErrorEvents}
  Purchase Cancelled: ${report.summary.purchaseCancelledEvents}
  Restore Events: ${report.summary.restoreEvents}

`;

  if (report.errors.length > 0) {
    text += `ERRORS:\n`;
    report.errors.forEach((err: any, idx: number) => {
      text += `  ${idx + 1}. [${err.timestamp}] ${err.step || 'unknown'}\n`;
      text += `     Error: ${err.error}\n`;
      if (err.classification) {
        text += `     Category: ${err.classification.category}\n`;
        text += `     Fix: ${err.classification.suggestedFix}\n`;
        text += `     Severity: ${err.classification.severity}\n`;
      }
      text += `\n`;
    });
  }

  text += `TIMELINE:\n`;
  const startTime = report.timeline[0]?.timestamp ? new Date(report.timeline[0].timestamp).getTime() : Date.now();
  
  report.timeline.forEach((event: any, idx: number) => {
    const eventTime = new Date(event.timestamp).getTime();
    const elapsed = ((eventTime - startTime) / 1000).toFixed(3);
    text += `  +${elapsed}s - ${event.type}\n`;
    
    // Show key data points
    if (event.data?.step) {
      text += `           Step: ${event.data.step}\n`;
    }
    if (event.data?.status) {
      text += `           Status: ${event.data.status}\n`;
    }
    if (event.data?.duration) {
      text += `           Duration: ${event.data.duration}ms\n`;
    }
  });

  text += `\n`;

  if (report.purchases.length > 0) {
    text += `ACTIVE PURCHASES:\n`;
    report.purchases.forEach((purchase: any, idx: number) => {
      text += `  ${idx + 1}. ${purchase.product_id}\n`;
      text += `     Platform: ${purchase.platform}\n`;
      text += `     Status: ${purchase.is_active ? 'Active' : 'Inactive'}\n`;
      text += `     Purchased: ${purchase.purchase_date}\n`;
      if (purchase.expiration_date) {
        text += `     Expires: ${purchase.expiration_date}\n`;
      }
      text += `\n`;
    });
  } else {
    text += `ACTIVE PURCHASES: None\n\n`;
  }

  text += `=== END OF REPORT ===\n`;

  return text;
}
