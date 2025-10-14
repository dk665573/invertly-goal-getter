-- Add RevenueCat-specific columns to native_purchases table
ALTER TABLE public.native_purchases 
ADD COLUMN IF NOT EXISTS revenuecat_app_user_id TEXT,
ADD COLUMN IF NOT EXISTS revenuecat_subscriber_attributes JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS store TEXT, -- 'app_store', 'play_store', 'stripe', etc.
ADD COLUMN IF NOT EXISTS period_type TEXT, -- 'normal', 'trial', 'intro'
ADD COLUMN IF NOT EXISTS auto_resume_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS unsubscribe_detected_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS billing_issues_detected_at TIMESTAMP WITH TIME ZONE;

-- Create index on revenuecat_app_user_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_native_purchases_rc_user 
ON public.native_purchases(revenuecat_app_user_id);

-- Create webhook events table for RevenueCat webhooks
CREATE TABLE IF NOT EXISTS public.revenuecat_webhook_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,
  app_user_id TEXT NOT NULL,
  original_app_user_id TEXT,
  product_id TEXT,
  entitlement_ids TEXT[],
  store TEXT,
  environment TEXT, -- 'SANDBOX' or 'PRODUCTION'
  event_timestamp_ms BIGINT NOT NULL,
  received_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  raw_event JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed BOOLEAN NOT NULL DEFAULT false,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on webhook events table
ALTER TABLE public.revenuecat_webhook_events ENABLE ROW LEVEL SECURITY;

-- Service role can manage all webhook events
CREATE POLICY "Service role can manage webhook events"
ON public.revenuecat_webhook_events
FOR ALL
TO service_role
USING (true);

-- Users can view their own webhook events
CREATE POLICY "Users can view their own webhook events"
ON public.revenuecat_webhook_events
FOR SELECT
TO authenticated
USING (app_user_id = auth.uid()::text);

-- Create index for faster event lookups
CREATE INDEX IF NOT EXISTS idx_webhook_events_app_user 
ON public.revenuecat_webhook_events(app_user_id);

CREATE INDEX IF NOT EXISTS idx_webhook_events_timestamp 
ON public.revenuecat_webhook_events(event_timestamp_ms DESC);

CREATE INDEX IF NOT EXISTS idx_webhook_events_processed 
ON public.revenuecat_webhook_events(processed, received_at);

-- Add trigger to update native_purchases updated_at
CREATE OR REPLACE FUNCTION public.update_native_purchases_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS update_native_purchases_updated_at ON public.native_purchases;
CREATE TRIGGER update_native_purchases_updated_at
BEFORE UPDATE ON public.native_purchases
FOR EACH ROW
EXECUTE FUNCTION public.update_native_purchases_timestamp();