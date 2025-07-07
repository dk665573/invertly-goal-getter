-- Add original_habit_id column to habits table to track the original habit across all repetitions
ALTER TABLE public.habits 
ADD COLUMN original_habit_id uuid;