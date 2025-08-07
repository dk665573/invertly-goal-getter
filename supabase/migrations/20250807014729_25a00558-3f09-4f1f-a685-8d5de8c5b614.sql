-- Add critical performance indexes for habits table

-- 1. Primary index for user_id lookups (most important)
CREATE INDEX IF NOT EXISTS idx_habits_user_id ON habits(user_id);

-- 2. Compound index for user_id + sorting columns  
CREATE INDEX IF NOT EXISTS idx_habits_user_created_due ON habits(user_id, created_at DESC, next_due_date ASC);

-- 3. Index for active habits filtering
CREATE INDEX IF NOT EXISTS idx_habits_user_active ON habits(user_id, is_active) WHERE is_active = true;

-- 4. Index for habit_completions performance
CREATE INDEX IF NOT EXISTS idx_habit_completions_completed_at ON habit_completions(completed_at);
CREATE INDEX IF NOT EXISTS idx_habit_completions_habit_user ON habit_completions(habit_id, completed_at);