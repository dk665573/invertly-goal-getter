-- Drop the problematic trigger that's causing the JSON error
DROP TRIGGER IF EXISTS trigger_notify_new_user_request ON user_requests;

-- Drop the function as well since net schema doesn't exist
DROP FUNCTION IF EXISTS public.notify_new_user_request();