-- Add streak_count column to habits table to track consecutive completions
ALTER TABLE public.habits 
ADD COLUMN streak_count integer NOT NULL DEFAULT 0;