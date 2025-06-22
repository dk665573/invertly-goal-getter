
-- Create a separate success_items table
CREATE TABLE public.success_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  goal_session_id UUID REFERENCES public.goal_sessions(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on success_items
ALTER TABLE public.success_items ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for success_items
CREATE POLICY "Users can view their own success items" 
  ON public.success_items 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own success items" 
  ON public.success_items 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own success items" 
  ON public.success_items 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own success items" 
  ON public.success_items 
  FOR DELETE 
  USING (auth.uid() = user_id);

-- Add success_item_id to habits table to link habits to specific success items
ALTER TABLE public.habits 
ADD COLUMN IF NOT EXISTS success_item_id UUID REFERENCES public.success_items(id) ON DELETE CASCADE;

-- Add RLS policies to habits table if not already present
DROP POLICY IF EXISTS "Users can view their own habits" ON public.habits;
DROP POLICY IF EXISTS "Users can create their own habits" ON public.habits;
DROP POLICY IF EXISTS "Users can update their own habits" ON public.habits;
DROP POLICY IF EXISTS "Users can delete their own habits" ON public.habits;

CREATE POLICY "Users can view their own habits" 
  ON public.habits 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own habits" 
  ON public.habits 
  FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own habits" 
  ON public.habits 
  FOR UPDATE 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own habits" 
  ON public.habits 
  FOR DELETE 
  USING (auth.uid() = user_id);

-- Add RLS policies to habit_completions if not already present
DROP POLICY IF EXISTS "Users can view their own habit completions" ON public.habit_completions;
DROP POLICY IF EXISTS "Users can create their own habit completions" ON public.habit_completions;
DROP POLICY IF EXISTS "Users can update their own habit completions" ON public.habit_completions;
DROP POLICY IF EXISTS "Users can delete their own habit completions" ON public.habit_completions;

CREATE POLICY "Users can view their own habit completions" 
  ON public.habit_completions 
  FOR SELECT 
  USING (EXISTS (SELECT 1 FROM public.habits WHERE habits.id = habit_completions.habit_id AND habits.user_id = auth.uid()));

CREATE POLICY "Users can create their own habit completions" 
  ON public.habit_completions 
  FOR INSERT 
  WITH CHECK (EXISTS (SELECT 1 FROM public.habits WHERE habits.id = habit_completions.habit_id AND habits.user_id = auth.uid()));

CREATE POLICY "Users can update their own habit completions" 
  ON public.habit_completions 
  FOR UPDATE 
  USING (EXISTS (SELECT 1 FROM public.habits WHERE habits.id = habit_completions.habit_id AND habits.user_id = auth.uid()));

CREATE POLICY "Users can delete their own habit completions" 
  ON public.habit_completions 
  FOR DELETE 
  USING (EXISTS (SELECT 1 FROM public.habits WHERE habits.id = habit_completions.habit_id AND habits.user_id = auth.uid()));
