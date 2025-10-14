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

    const webhookData = await req.json();
    console.log('📥 Received RevenueCat webhook:', JSON.stringify(webhookData, null, 2));

    const { event, app_user_id } = webhookData;
    
    // Store the webhook event
    const { error: webhookError } = await supabase
      .from('revenuecat_webhook_events')
      .insert({
        event_type: event.type,
        app_user_id: event.app_user_id || app_user_id,
        original_app_user_id: event.original_app_user_id,
        product_id: event.product_id,
        entitlement_ids: event.entitlement_ids || [],
        store: event.store,
        environment: event.environment,
        event_timestamp_ms: event.event_timestamp_ms,
        raw_event: webhookData,
        processed: false
      });

    if (webhookError) {
      console.error('❌ Failed to store webhook event:', webhookError);
    }

    // Process the event based on type
    switch (event.type) {
      case 'INITIAL_PURCHASE':
      case 'RENEWAL':
      case 'PRODUCT_CHANGE':
        await handlePurchaseEvent(supabase, event);
        break;
        
      case 'CANCELLATION':
      case 'EXPIRATION':
      case 'BILLING_ISSUE':
        await handleCancellationEvent(supabase, event);
        break;
        
      case 'UNCANCELLATION':
        await handleUncancellationEvent(supabase, event);
        break;
        
      default:
        console.log(`ℹ️ Unhandled event type: ${event.type}`);
    }

    // Mark webhook as processed
    await supabase
      .from('revenuecat_webhook_events')
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq('app_user_id', event.app_user_id || app_user_id)
      .eq('event_timestamp_ms', event.event_timestamp_ms);

    return new Response(
      JSON.stringify({ success: true, message: 'Webhook processed' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('❌ Webhook error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

async function handlePurchaseEvent(supabase: any, event: any) {
  console.log('✅ Processing purchase event:', event.type);
  
  // Find user by RevenueCat app_user_id
  const { data: existingPurchase } = await supabase
    .from('native_purchases')
    .select('*')
    .eq('revenuecat_app_user_id', event.app_user_id)
    .eq('product_id', event.product_id)
    .single();

  const purchaseData = {
    user_id: event.app_user_id, // Will need to map this to actual Supabase user_id
    platform: event.store === 'APP_STORE' ? 'ios' : 'android',
    product_id: event.product_id,
    transaction_id: event.id || event.event_timestamp_ms.toString(),
    original_transaction_id: event.original_transaction_id,
    purchase_date: new Date(event.purchase_date).toISOString(),
    expiration_date: event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null,
    is_active: true,
    revenuecat_app_user_id: event.app_user_id,
    store: event.store,
    period_type: event.period_type || 'normal',
    verification_status: 'verified',
    verification_data: {
      event_type: event.type,
      environment: event.environment,
      webhook_timestamp: new Date().toISOString()
    }
  };

  if (existingPurchase) {
    const { error } = await supabase
      .from('native_purchases')
      .update(purchaseData)
      .eq('id', existingPurchase.id);
    
    if (error) {
      console.error('❌ Failed to update purchase:', error);
    } else {
      console.log('✅ Purchase updated successfully');
    }
  } else {
    const { error } = await supabase
      .from('native_purchases')
      .insert(purchaseData);
    
    if (error) {
      console.error('❌ Failed to insert purchase:', error);
    } else {
      console.log('✅ Purchase inserted successfully');
    }
  }
}

async function handleCancellationEvent(supabase: any, event: any) {
  console.log('⚠️ Processing cancellation event:', event.type);
  
  const updateData: any = {
    is_active: false,
  };

  if (event.type === 'BILLING_ISSUE') {
    updateData.billing_issues_detected_at = new Date().toISOString();
  } else if (event.type === 'CANCELLATION') {
    updateData.unsubscribe_detected_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from('native_purchases')
    .update(updateData)
    .eq('revenuecat_app_user_id', event.app_user_id)
    .eq('product_id', event.product_id);

  if (error) {
    console.error('❌ Failed to update cancellation:', error);
  } else {
    console.log('✅ Cancellation processed successfully');
  }
}

async function handleUncancellationEvent(supabase: any, event: any) {
  console.log('🔄 Processing uncancellation event');
  
  const { error } = await supabase
    .from('native_purchases')
    .update({
      is_active: true,
      unsubscribe_detected_at: null,
      auto_resume_date: event.auto_resume_at_ms ? new Date(event.auto_resume_at_ms).toISOString() : null
    })
    .eq('revenuecat_app_user_id', event.app_user_id)
    .eq('product_id', event.product_id);

  if (error) {
    console.error('❌ Failed to update uncancellation:', error);
  } else {
    console.log('✅ Uncancellation processed successfully');
  }
}
