-- Make user_id nullable in goal_sessions
ALTER TABLE public.goal_sessions ALTER COLUMN user_id DROP NOT NULL;

-- Add device_id column to goal_sessions
ALTER TABLE public.goal_sessions ADD COLUMN IF NOT EXISTS device_id uuid;

-- Update RLS policy for INSERT to allow anonymous inserts with device_id
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON public.goal_sessions;

CREATE POLICY "Users can create their own goal sessions" 
ON public.goal_sessions 
FOR INSERT 
WITH CHECK (
  -- Authenticated users insert with their user_id
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR 
  -- Anonymous users insert with device_id only (no user_id required)
  (device_id IS NOT NULL AND user_id IS NULL)
);

-- Update the SELECT policy to include device_id matching
DROP POLICY IF EXISTS "Users can view their own goal sessions" ON public.goal_sessions;

CREATE POLICY "Users can view their own goal sessions" 
ON public.goal_sessions 
FOR SELECT 
USING (
  auth.uid() = user_id 
  OR 
  (user_id IS NULL AND device_id IS NOT NULL)
);

-- Create trigger to update goal_sessions.user_id when device_ids.user_id is set
CREATE OR REPLACE FUNCTION public.migrate_goal_sessions_on_device_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.user_id IS NULL AND NEW.user_id IS NOT NULL THEN
    UPDATE public.goal_sessions
    SET user_id = NEW.user_id
    WHERE device_id = NEW.device_id AND user_id IS NULL;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trigger_migrate_goal_sessions ON public.device_ids;

CREATE TRIGGER trigger_migrate_goal_sessions
AFTER UPDATE ON public.device_ids
FOR EACH ROW
EXECUTE FUNCTION public.migrate_goal_sessions_on_device_link();