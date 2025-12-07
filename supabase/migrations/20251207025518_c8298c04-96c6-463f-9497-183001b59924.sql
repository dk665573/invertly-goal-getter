-- Remove the foreign key constraint on goal_sessions that requires user_id to exist in auth.users
-- This allows anonymous users to insert with device_id as user_id
ALTER TABLE goal_sessions DROP CONSTRAINT IF EXISTS goal_sessions_user_id_fkey;

-- Also check and remove from habits table if it exists
ALTER TABLE habits DROP CONSTRAINT IF EXISTS habits_user_id_fkey;