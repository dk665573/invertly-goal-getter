
-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Users can view their own goal sessions" ON public.goal_sessions;
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON public.goal_sessions;
DROP POLICY IF EXISTS "Users can update their own goal sessions" ON public.goal_sessions;
DROP POLICY IF EXISTS "Users can delete their own goal sessions" ON public.goal_sessions;

-- Create policies for goal_sessions (without IF NOT EXISTS which isn't supported for policies)
CREATE POLICY "Users can view their own goal sessions" 
  ON public.goal_sessions 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own goal sessions" 
  ON public.goal_sessions 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own goal sessions" 
  ON public.goal_sessions 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own goal sessions" 
  ON public.goal_sessions 
  FOR DELETE 
  USING (auth.uid() = user_id);
