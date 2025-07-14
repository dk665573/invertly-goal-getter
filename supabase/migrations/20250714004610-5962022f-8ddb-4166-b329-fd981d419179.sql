-- Fix the notify_new_user_request function to use the correct service role key
CREATE OR REPLACE FUNCTION public.notify_new_user_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  -- Call the edge function to send notification email
  PERFORM net.http_post(
    url := 'https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/notify-new-request',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1MDU0NTgwNCwiZXhwIjoyMDY2MTIxODA0fQ.bOLUoT_CJDTvRO9jI4fJcojgb_GmkSNUzuqGpGN6oLw"}'::jsonb,
    body := json_build_object(
      'request_id', NEW.id,
      'user_id', NEW.user_id,
      'subject', NEW.subject,
      'message', NEW.message,
      'created_at', NEW.created_at
    )::jsonb
  );
  
  RETURN NEW;
END;
$function$;

-- Create the trigger for user_requests
DROP TRIGGER IF EXISTS trigger_notify_new_user_request ON user_requests;
CREATE TRIGGER trigger_notify_new_user_request
  AFTER INSERT ON user_requests
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_user_request();