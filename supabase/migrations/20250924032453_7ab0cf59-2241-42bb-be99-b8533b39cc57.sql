-- Fix security warning: Update function with proper search_path
DROP FUNCTION IF EXISTS public.get_recent_iap_logs(INTEGER, INTEGER);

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
SET search_path = 'public'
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