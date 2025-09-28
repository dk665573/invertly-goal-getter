-- Fix RLS policy for iap_logs to properly allow anonymous IAP logging
DROP POLICY IF EXISTS "Allow anonymous IAP logging" ON public.iap_logs;
DROP POLICY IF EXISTS "Allow service role to manage all logs" ON public.iap_logs;
DROP POLICY IF EXISTS "Users can insert their own logs" ON public.iap_logs;

-- Create comprehensive policies for iap_logs
CREATE POLICY "Allow service role full access" 
ON public.iap_logs 
FOR ALL 
TO service_role 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Allow anonymous IAP event logging" 
ON public.iap_logs 
FOR INSERT 
TO anon, authenticated
WITH CHECK (
  user_id IS NULL OR user_id = auth.uid()
);

CREATE POLICY "Users can view their own logs" 
ON public.iap_logs 
FOR SELECT 
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Authenticated users can insert with their user_id" 
ON public.iap_logs 
FOR INSERT 
TO authenticated
WITH CHECK (user_id = auth.uid());