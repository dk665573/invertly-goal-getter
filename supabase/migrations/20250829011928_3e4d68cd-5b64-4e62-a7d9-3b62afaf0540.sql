-- Simple but effective notification fix migration
-- Phase 1: Update all existing habits with UTC notification timestamps

UPDATE habits 
SET notification_timestamp = next_due_date + notification_time
WHERE notification_timestamp IS NULL 
AND is_active = true;

-- Phase 2: Fix test habits to have immediate future timestamps for testing
UPDATE habits 
SET notification_timestamp = now() + INTERVAL '1 minute' + (
  CASE 
    WHEN title LIKE '%Test Habit 1%' THEN INTERVAL '0 minutes'
    WHEN title LIKE '%Test Habit 2%' THEN INTERVAL '1 minute'  
    WHEN title LIKE '%Test Habit 3%' THEN INTERVAL '2 minutes'
    WHEN title LIKE '%Test Habit 4%' THEN INTERVAL '3 minutes'
    WHEN title LIKE '%Test Habit 5%' THEN INTERVAL '4 minutes'
    ELSE INTERVAL '0 minutes'
  END
)
WHERE title LIKE 'Test Habit%PST%'
AND user_id = (
  SELECT id FROM auth.users 
  WHERE email ILIKE '%dianalysenko111%' 
  LIMIT 1
);

-- Phase 3: Clean up old error logs
DELETE FROM notification_logs 
WHERE created_at < now() - INTERVAL '3 days'
AND log_type = 'error';