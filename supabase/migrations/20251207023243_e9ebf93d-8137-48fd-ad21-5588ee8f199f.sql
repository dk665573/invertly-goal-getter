-- Update RLS policy on goal_sessions to allow anonymous inserts with device_id as user_id
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON goal_sessions;
CREATE POLICY "Users can create their own goal sessions" ON goal_sessions
FOR INSERT WITH CHECK (
  (auth.uid() = user_id) OR (auth.uid() IS NULL AND user_id IS NOT NULL)
);

-- Update RLS policy on habits to allow anonymous inserts with device_id as user_id
DROP POLICY IF EXISTS "Users can create their own habits" ON habits;
CREATE POLICY "Users can create their own habits" ON habits
FOR INSERT WITH CHECK (
  (auth.uid() = user_id) OR (auth.uid() IS NULL AND user_id IS NOT NULL)
);

-- Also need to allow authenticated users to update records where user_id was a device_id
-- This is needed for the migration when user signs in
DROP POLICY IF EXISTS "Users can update their own goal sessions" ON goal_sessions;
CREATE POLICY "Users can update their own goal sessions" ON goal_sessions
FOR UPDATE USING (
  auth.uid() = user_id
);

DROP POLICY IF EXISTS "Users can update their own habits" ON habits;
CREATE POLICY "Users can update their own habits" ON habits
FOR UPDATE USING (
  auth.uid() = user_id
);