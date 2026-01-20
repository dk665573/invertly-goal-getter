-- ===========================================
-- FIX 1: Remove hardcoded service role key from notify_new_user_request
-- Instead of calling edge function from trigger with embedded credentials,
-- use a simpler approach: store the secret in vault and retrieve it dynamically
-- ===========================================

-- First, drop the old function and trigger that contain the hardcoded key
DROP TRIGGER IF EXISTS trigger_notify_new_user_request ON user_requests;
DROP FUNCTION IF EXISTS public.notify_new_user_request();

-- Create a new version that uses vault for the service role key
-- Note: The service role key should be stored in vault with: 
-- SELECT vault.create_secret('service_role_key', 'your-actual-key-here');

CREATE OR REPLACE FUNCTION public.notify_new_user_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  service_key text;
BEGIN
  -- Retrieve service role key from vault
  SELECT decrypted_secret INTO service_key 
  FROM vault.decrypted_secrets 
  WHERE name = 'service_role_key';
  
  -- Only proceed if we have a valid key
  IF service_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := 'https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/notify-new-request',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_key
      ),
      body := json_build_object(
        'request_id', NEW.id,
        'user_id', NEW.user_id,
        'subject', NEW.subject,
        'message', NEW.message,
        'created_at', NEW.created_at
      )::jsonb
    );
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Recreate the trigger
CREATE TRIGGER trigger_notify_new_user_request
  AFTER INSERT ON user_requests
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_user_request();

-- ===========================================
-- FIX 2: Fix habits table INSERT policy to require authentication
-- Remove the dangerous OR condition that allows anonymous inserts
-- ===========================================

-- Drop the existing insecure policy
DROP POLICY IF EXISTS "Users can create their own habits" ON habits;

-- Create a secure policy that requires authentication
CREATE POLICY "Users can create their own habits" 
ON habits FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- ===========================================
-- FIX 3: Also fix goal_sessions INSERT policy (same issue mentioned in findings)
-- ===========================================

-- Drop the existing insecure policy  
DROP POLICY IF EXISTS "Users can create their own goal sessions" ON goal_sessions;

-- Create a secure policy that requires authentication
-- Note: Anonymous users should use client-side storage instead
CREATE POLICY "Users can create their own goal sessions" 
ON goal_sessions FOR INSERT 
WITH CHECK (auth.uid() = user_id);