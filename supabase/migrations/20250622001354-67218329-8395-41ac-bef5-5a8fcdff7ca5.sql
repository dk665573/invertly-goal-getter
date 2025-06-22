-- Create habits table
CREATE TABLE public.habits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  frequency TEXT NOT NULL DEFAULT 'daily',
  notification_time TIME NOT NULL DEFAULT '09:00:00',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create habit_completions table
CREATE TABLE public.habit_completions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  habit_id UUID REFERENCES public.habits(id) ON DELETE CASCADE NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_completions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for habits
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

-- Create RLS policies for habit_completions
CREATE POLICY "Users can view their own habit completions" 
  ON public.habit_completions 
  FOR SELECT 
  USING (EXISTS (
    SELECT 1 FROM public.habits 
    WHERE habits.id = habit_completions.habit_id 
    AND habits.user_id = auth.uid()
  ));

CREATE POLICY "Users can create their own habit completions" 
  ON public.habit_completions 
  FOR INSERT 
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.habits 
    WHERE habits.id = habit_completions.habit_id 
    AND habits.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete their own habit completions" 
  ON public.habit_completions 
  FOR DELETE 
  USING (EXISTS (
    SELECT 1 FROM public.habits 
    WHERE habits.id = habit_completions.habit_id 
    AND habits.user_id = auth.uid()
  ));
