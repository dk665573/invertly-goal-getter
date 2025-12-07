-- Create device_ids table to track anonymous users
CREATE TABLE public.device_ids (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id uuid NOT NULL UNIQUE,
  platform text,
  user_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.device_ids ENABLE ROW LEVEL SECURITY;

-- RLS policies: anyone can insert (for anonymous tracking), service role can manage all
CREATE POLICY "Anyone can insert device_ids"
ON public.device_ids
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can view their own device_ids"
ON public.device_ids
FOR SELECT
USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "Users can update their own device_ids"
ON public.device_ids
FOR UPDATE
USING (user_id IS NULL OR user_id = auth.uid());

-- Trigger to update goal_sessions and habits when user_id is set on device_ids
CREATE OR REPLACE FUNCTION public.migrate_device_data_to_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only run when user_id is being set (was null, now has value)
  IF OLD.user_id IS NULL AND NEW.user_id IS NOT NULL THEN
    -- Update goal_sessions: change device_id to real user_id
    UPDATE public.goal_sessions
    SET user_id = NEW.user_id
    WHERE user_id = NEW.device_id::text::uuid;
    
    -- Update habits: change device_id to real user_id
    UPDATE public.habits
    SET user_id = NEW.user_id
    WHERE user_id = NEW.device_id::text::uuid;
    
    -- Update habit_completions indirectly through habits (already handled by FK)
  END IF;
  
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_device_user_linked
  BEFORE UPDATE ON public.device_ids
  FOR EACH ROW
  EXECUTE FUNCTION public.migrate_device_data_to_user();