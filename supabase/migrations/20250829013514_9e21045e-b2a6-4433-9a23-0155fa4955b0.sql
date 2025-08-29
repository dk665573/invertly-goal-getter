-- Fix timezone conversion for notification timestamps
-- The issue: notification_timestamp should be UTC but calculated from local time

-- Create a function to properly convert local time to UTC timestamp
CREATE OR REPLACE FUNCTION convert_local_time_to_utc(date_val date, time_val time)
RETURNS timestamptz
LANGUAGE plpgsql
AS $$
DECLARE
  local_timestamp timestamptz;
BEGIN
  -- Create a local timestamp from date + time
  local_timestamp := (date_val::text || ' ' || time_val::text)::timestamptz;
  -- Return it (PostgreSQL automatically handles timezone conversion)
  RETURN local_timestamp;
END;
$$;

-- Update all habits with proper UTC timestamp conversion
UPDATE habits 
SET notification_timestamp = convert_local_time_to_utc(next_due_date, notification_time)
WHERE is_active = true;

-- Specifically fix test habits to have immediate future times (PST/PDT timezone)
-- Test habits should trigger in the next few minutes for testing
UPDATE habits 
SET notification_timestamp = (now() + INTERVAL '1 minute') + (
  CASE 
    WHEN title LIKE '%Test Habit 1%' THEN INTERVAL '0 seconds'
    WHEN title LIKE '%Test Habit 2%' THEN INTERVAL '30 seconds'  
    WHEN title LIKE '%Test Habit 3%' THEN INTERVAL '60 seconds'
    WHEN title LIKE '%Test Habit 4%' THEN INTERVAL '90 seconds'
    WHEN title LIKE '%Test Habit 5%' THEN INTERVAL '120 seconds'
    ELSE INTERVAL '0 seconds'
  END
)
WHERE title LIKE 'Test Habit%PST%'
AND user_id = (
  SELECT id FROM auth.users 
  WHERE email ILIKE '%dianalysenko111%' 
  LIMIT 1
);

-- Drop the temporary function
DROP FUNCTION IF EXISTS convert_local_time_to_utc(date, time);