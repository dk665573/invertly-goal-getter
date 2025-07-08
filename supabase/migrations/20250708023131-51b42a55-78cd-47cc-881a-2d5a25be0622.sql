-- Create function to notify when new user request is created
CREATE OR REPLACE FUNCTION public.notify_new_user_request()
RETURNS TRIGGER AS $$
BEGIN
  -- Call the edge function to send notification email
  PERFORM net.http_post(
    url := 'https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/notify-new-request',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer ' || current_setting('app.settings.service_role_key', true) || '"}'::jsonb,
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to call the function when new user request is inserted
CREATE TRIGGER trigger_notify_new_user_request
  AFTER INSERT ON public.user_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_user_request();