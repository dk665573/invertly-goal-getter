-- Create comprehensive IAP logging tables for better debugging

-- Main IAP events log
CREATE TABLE public.iap_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  session_id TEXT NOT NULL, -- To group related events
  event_type TEXT NOT NULL, -- init, product_load, purchase_start, error, etc.
  event_data JSONB DEFAULT '{}', -- All the detailed data
  environment_info JSONB DEFAULT '{}', -- Platform, native detection, etc.
  error_info JSONB DEFAULT '{}', -- Error details if any
  event_timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Index for efficient querying
CREATE INDEX idx_iap_logs_user_timestamp ON public.iap_logs(user_id, event_timestamp DESC);
CREATE INDEX idx_iap_logs_session ON public.iap_logs(session_id, event_timestamp);
CREATE INDEX idx_iap_logs_event_type ON public.iap_logs(event_type);
CREATE INDEX idx_iap_logs_timestamp ON public.iap_logs(event_timestamp DESC);

-- Enable RLS
ALTER TABLE public.iap_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own IAP logs" 
ON public.iap_logs 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own IAP logs" 
ON public.iap_logs 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Admin policy for debugging (service role can see all)
CREATE POLICY "Service role can manage all IAP logs" 
ON public.iap_logs 
FOR ALL 
USING (auth.role() = 'service_role');

-- IAP purchase attempts tracking
CREATE TABLE public.iap_purchase_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  product_id TEXT NOT NULL,
  attempt_status TEXT NOT NULL, -- initiated, approved, verified, finished, failed, cancelled
  apple_transaction_id TEXT,
  receipt_data JSONB DEFAULT '{}',
  validation_result JSONB DEFAULT '{}',
  error_message TEXT,
  environment_data JSONB DEFAULT '{}',
  attempt_started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_iap_attempts_user_status ON public.iap_purchase_attempts(user_id, attempt_status);
CREATE INDEX idx_iap_attempts_product ON public.iap_purchase_attempts(product_id);
CREATE INDEX idx_iap_attempts_timestamp ON public.iap_purchase_attempts(attempt_started_at DESC);

-- Enable RLS
ALTER TABLE public.iap_purchase_attempts ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own purchase attempts" 
ON public.iap_purchase_attempts 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own purchase attempts" 
ON public.iap_purchase_attempts 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own purchase attempts" 
ON public.iap_purchase_attempts 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all purchase attempts" 
ON public.iap_purchase_attempts 
FOR ALL 
USING (auth.role() = 'service_role');

-- Trigger to update last_updated_at
CREATE OR REPLACE FUNCTION public.update_iap_attempts_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_iap_attempts_updated_at
  BEFORE UPDATE ON public.iap_purchase_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_iap_attempts_timestamp();

-- Create a helper function to get recent IAP logs for debugging
CREATE OR REPLACE FUNCTION public.get_recent_iap_logs(
  hours_back INTEGER DEFAULT 24,
  limit_count INTEGER DEFAULT 100
)
RETURNS TABLE(
  id UUID,
  user_id UUID,
  session_id TEXT,
  event_type TEXT,
  event_data JSONB,
  environment_info JSONB,
  error_info JSONB,
  event_timestamp TIMESTAMP WITH TIME ZONE
) 
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    l.id,
    l.user_id,
    l.session_id,
    l.event_type,
    l.event_data,
    l.environment_info,
    l.error_info,
    l.event_timestamp
  FROM public.iap_logs l
  WHERE l.event_timestamp > now() - (hours_back || ' hours')::INTERVAL
    AND (auth.uid() = l.user_id OR auth.role() = 'service_role')
  ORDER BY l.event_timestamp DESC
  LIMIT limit_count;
$$;