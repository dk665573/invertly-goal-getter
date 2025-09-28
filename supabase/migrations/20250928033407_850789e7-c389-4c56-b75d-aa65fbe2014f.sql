-- Drop existing RLS policy on iap_logs to fix the INSERT issue
DROP POLICY IF EXISTS "Allow anonymous and user inserts into iap_logs" ON public.iap_logs;

-- Create a simple policy that allows anyone to insert into iap_logs
CREATE POLICY "Allow anonymous iap logs" 
ON public.iap_logs 
FOR INSERT 
TO anon, authenticated
WITH CHECK (true);