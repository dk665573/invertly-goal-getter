import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ReceiptData {
  receiptData: string;
  productId: string;
  transactionId: string;
}

interface AppleReceiptResponse {
  status: number;
  receipt?: {
    in_app: Array<{
      product_id: string;
      transaction_id: string;
      original_transaction_id: string;
      purchase_date_ms: string;
      expires_date_ms?: string;
    }>;
  };
  latest_receipt_info?: Array<{
    product_id: string;
    transaction_id: string;
    original_transaction_id: string;
    purchase_date_ms: string;
    expires_date_ms?: string;
  }>;
}

async function verifyReceiptWithApple(receiptData: string, isProduction: boolean): Promise<AppleReceiptResponse> {
  const url = isProduction 
    ? 'https://buy.itunes.apple.com/verifyReceipt'
    : 'https://sandbox.itunes.apple.com/verifyReceipt';
    
  const sharedSecret = Deno.env.get('APPLE_SHARED_SECRET') || '';
    
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      'receipt-data': receiptData,
      'password': sharedSecret, // App-specific shared secret for auto-renewable subscriptions
    }),
  });
  
  return await response.json();
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user from JWT
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      console.error('Authentication failed:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { receiptData, productId, transactionId }: ReceiptData = await req.json();
    
    if (!receiptData || !productId || !transactionId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Ensure shared secret is configured
    const sharedSecret = Deno.env.get('APPLE_SHARED_SECRET') ?? '';
    if (!sharedSecret) {
      console.error('APPLE_SHARED_SECRET is missing - cannot verify iOS receipts');
      await supabase.from('analytics_events').insert({
        user_id: user.id,
        event_type: 'iap_receipt_secret_missing',
        event_data: {
          product_id: productId,
          transaction_id: transactionId,
          timestamp: new Date().toISOString(),
          source: 'verify_ios_receipt'
        },
        created_at: new Date().toISOString()
      });
      return new Response(
        JSON.stringify({ error: 'Server not configured: APPLE_SHARED_SECRET missing' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Verifying receipt for user ${user.id}, product ${productId}, transaction ${transactionId}`);
    
    // Log receipt verification attempt to analytics
    await supabase.from('analytics_events').insert({
      user_id: user.id,
      event_type: 'iap_receipt_verification_start',
      event_data: {
        product_id: productId,
        transaction_id: transactionId,
        timestamp: new Date().toISOString(),
        source: 'verify_ios_receipt'
      },
      created_at: new Date().toISOString()
    });

    // First try production verification
    let verificationResult = await verifyReceiptWithApple(receiptData, true);
    let environment = 'production';
    
    // If production fails with sandbox receipt error, try sandbox
    if (verificationResult.status === 21007) {
      console.log('Production verification failed with sandbox receipt, trying sandbox...');
      verificationResult = await verifyReceiptWithApple(receiptData, false);
      environment = 'sandbox';
    }

    if (verificationResult.status !== 0) {
      console.error('Receipt verification failed:', verificationResult);
      return new Response(
        JSON.stringify({ 
          error: 'Receipt verification failed', 
          status: verificationResult.status 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract transaction info from receipt
    const transactions = verificationResult.latest_receipt_info || verificationResult.receipt?.in_app || [];
    const transaction = transactions.find(t => t.transaction_id === transactionId);
    
    if (!transaction) {
      console.error('Transaction not found in receipt');
      return new Response(
        JSON.stringify({ error: 'Transaction not found in receipt' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate product ID matches
    if (transaction.product_id !== productId) {
      console.error(`Product ID mismatch: expected ${productId}, got ${transaction.product_id}`);
      return new Response(
        JSON.stringify({ error: 'Product ID mismatch' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Calculate expiration date for subscription
    const expirationDate = transaction.expires_date_ms 
      ? new Date(parseInt(transaction.expires_date_ms))
      : null;

    // Update or create the purchase record
    const { data: existingPurchase } = await supabase
      .from('native_purchases')
      .select('id')
      .eq('user_id', user.id)
      .eq('transaction_id', transactionId)
      .single();

    const purchaseData = {
      user_id: user.id,
      product_id: productId,
      transaction_id: transactionId,
      original_transaction_id: transaction.original_transaction_id,
      platform: 'ios',
      purchase_date: new Date(parseInt(transaction.purchase_date_ms)),
      expiration_date: expirationDate,
      is_active: expirationDate ? expirationDate > new Date() : true,
      verification_status: 'verified',
      verification_data: {
        environment,
        apple_status: verificationResult.status,
        verified_at: new Date().toISOString(),
      },
      verified_at: new Date().toISOString(),
      apple_receipt_data: receiptData,
    };

    let result;
    if (existingPurchase) {
      // Update existing purchase
      result = await supabase
        .from('native_purchases')
        .update(purchaseData)
        .eq('id', existingPurchase.id);
    } else {
      // Create new purchase record
      result = await supabase
        .from('native_purchases')
        .insert(purchaseData);
    }

    if (result.error) {
      console.error('Database error:', result.error);
      return new Response(
        JSON.stringify({ error: 'Failed to store purchase data' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Receipt verified successfully for user ${user.id}`);

    // Log successful verification
    await supabase.from('analytics_events').insert({
      user_id: user.id,
      event_type: 'iap_receipt_verification_success',
      event_data: {
        product_id: productId,
        transaction_id: transactionId,
        environment,
        is_active: purchaseData.is_active,
        expiration_date: expirationDate?.toISOString(),
        timestamp: new Date().toISOString(),
        source: 'verify_ios_receipt'
      },
      created_at: new Date().toISOString()
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        verified: true,
        ok: true, // For cordova-plugin-purchase compatibility
        data: {
          status: 0, // Apple success status
          environment,
          transaction_id: transactionId,
          product_id: productId,
          expiration_date: expirationDate?.toISOString(),
          is_active: purchaseData.is_active
        },
        // Legacy format for existing client code
        environment,
        expiration_date: expirationDate?.toISOString(),
        is_active: purchaseData.is_active
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error verifying receipt:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});