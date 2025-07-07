import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[SETUP-PRODUCTS] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Setting up products and prices");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Create monthly product
    const monthlyProduct = await stripe.products.create({
      name: "Inverso Monthly Premium",
      description: "Monthly subscription to Inverso premium features",
      metadata: { plan_type: "monthly" }
    });

    // Create annual product
    const annualProduct = await stripe.products.create({
      name: "Inverso Annual Premium", 
      description: "Annual subscription to Inverso premium features",
      metadata: { plan_type: "annual" }
    });

    logStep("Products created", { 
      monthlyId: monthlyProduct.id, 
      annualId: annualProduct.id 
    });

    // Create monthly price ($2.99/month)
    const monthlyPrice = await stripe.prices.create({
      unit_amount: 299,
      currency: 'usd',
      recurring: { interval: 'month' },
      product: monthlyProduct.id,
      nickname: 'Monthly Premium'
    });

    // Create annual price ($9.99/year)
    const annualPrice = await stripe.prices.create({
      unit_amount: 999,
      currency: 'usd', 
      recurring: { interval: 'year' },
      product: annualProduct.id,
      nickname: 'Annual Premium'
    });

    logStep("Prices created", { 
      monthlyPriceId: monthlyPrice.id, 
      annualPriceId: annualPrice.id 
    });

    // Store in database
    await supabaseClient.from("products").upsert([
      {
        id: monthlyProduct.id,
        active: monthlyProduct.active,
        name: monthlyProduct.name,
        description: monthlyProduct.description,
        metadata: monthlyProduct.metadata || {}
      },
      {
        id: annualProduct.id,
        active: annualProduct.active,
        name: annualProduct.name,
        description: annualProduct.description,
        metadata: annualProduct.metadata || {}
      }
    ]);

    await supabaseClient.from("prices").upsert([
      {
        id: monthlyPrice.id,
        product_id: monthlyProduct.id,
        active: monthlyPrice.active,
        unit_amount: monthlyPrice.unit_amount,
        currency: monthlyPrice.currency,
        type: monthlyPrice.type,
        interval: monthlyPrice.recurring?.interval,
        interval_count: monthlyPrice.recurring?.interval_count,
        metadata: monthlyPrice.metadata || {}
      },
      {
        id: annualPrice.id,
        product_id: annualProduct.id,
        active: annualPrice.active,
        unit_amount: annualPrice.unit_amount,
        currency: annualPrice.currency,
        type: annualPrice.type,
        interval: annualPrice.recurring?.interval,
        interval_count: annualPrice.recurring?.interval_count,
        metadata: annualPrice.metadata || {}
      }
    ]);

    logStep("Products and prices stored in database");

    return new Response(JSON.stringify({
      success: true,
      products: {
        monthly: {
          productId: monthlyProduct.id,
          priceId: monthlyPrice.id,
          amount: monthlyPrice.unit_amount
        },
        annual: {
          productId: annualProduct.id,
          priceId: annualPrice.id,
          amount: annualPrice.unit_amount
        }
      }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in setup-products", { message: errorMessage });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});