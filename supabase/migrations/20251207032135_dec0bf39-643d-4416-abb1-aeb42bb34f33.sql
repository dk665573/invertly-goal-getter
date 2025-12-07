-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON public.goal_sessions;

-- Create a new PERMISSIVE INSERT policy that allows anonymous inserts
CREATE POLICY "Users can create their own goal sessions" 
ON public.goal_sessions 
FOR INSERT 
WITH CHECK (
  (auth.uid() = user_id) OR 
  ((auth.uid() IS NULL) AND (user_id IS NOT NULL))
);