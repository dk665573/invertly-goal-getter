-- Drop the existing INSERT policy
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON public.goal_sessions;

-- Create a simpler policy that allows:
-- 1. Authenticated users to insert their own data
-- 2. Anonymous users (using anon key) to insert with any valid UUID
CREATE POLICY "Users can create their own goal sessions" 
ON public.goal_sessions 
FOR INSERT 
WITH CHECK (
  -- Authenticated: must match their own user_id
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR 
  -- Anonymous: allow any insert as long as user_id is provided (device_id)
  (auth.uid() IS NULL AND user_id IS NOT NULL)
  OR
  -- For anon key with no session: role check
  (auth.role() = 'anon' AND user_id IS NOT NULL)
);