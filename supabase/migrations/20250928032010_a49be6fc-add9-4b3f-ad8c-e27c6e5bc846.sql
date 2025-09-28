-- Allow anonymous IAP logging when user_id is null (for debugging IAP initialization issues)
CREATE POLICY "Allow anonymous IAP logging" ON public.iap_logs
FOR INSERT 
WITH CHECK (user_id IS NULL);

-- Also allow service role to insert with any user_id for comprehensive logging
-- (This policy already exists but ensuring it's there)
DROP POLICY IF EXISTS "Service role can manage all IAP logs" ON public.iap_logs;
CREATE POLICY "Service role can manage all IAP logs" ON public.iap_logs
FOR ALL 
USING (auth.role() = 'service_role');

-- Keep existing policy for authenticated user's own logs
-- (Users can insert their own IAP logs policy already exists)