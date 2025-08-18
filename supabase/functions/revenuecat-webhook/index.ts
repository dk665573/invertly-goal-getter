import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('RevenueCat webhook received:', req.method)
    
    const body = await req.json()
    console.log('Webhook body:', body)

    // Handle RevenueCat webhook events
    // This will sync subscription status from RevenueCat to your database
    const event = body.event
    
    if (event?.type === 'SUBSCRIPTION_PURCHASED' || event?.type === 'SUBSCRIPTION_RENEWED') {
      // Update user subscription status in database
      console.log('Subscription activated for user:', event.app_user_id)
    } else if (event?.type === 'SUBSCRIPTION_EXPIRED' || event?.type === 'SUBSCRIPTION_CANCELLED') {
      // Deactivate user subscription in database
      console.log('Subscription deactivated for user:', event.app_user_id)
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error('RevenueCat webhook error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})