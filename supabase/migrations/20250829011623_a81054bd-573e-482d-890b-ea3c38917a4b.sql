-- Comprehensive notification system fix migration
-- Phase 1: Update all existing habits with UTC notification timestamps

-- First, update all habits that are missing notification_timestamp
UPDATE habits 
SET notification_timestamp = (
  -- Convert next_due_date + notification_time to proper UTC timestamp
  (next_due_date::text || 'T' || notification_time::text || 'Z')::timestamptz
)
WHERE notification_timestamp IS NULL 
AND is_active = true;

-- Phase 2: Fix test habits to have future timestamps (starting now + 1 minute intervals)
DO $$
DECLARE
    test_user_id UUID;
    current_time TIMESTAMPTZ := now();
    base_time TIMESTAMPTZ;
BEGIN
    -- Find the user ID for dianalysenko111
    SELECT id INTO test_user_id 
    FROM auth.users 
    WHERE email ILIKE '%dianalysenko111%'
    LIMIT 1;
    
    -- If not found, try profiles table
    IF test_user_id IS NULL THEN
        SELECT id INTO test_user_id 
        FROM public.profiles 
        WHERE email ILIKE '%dianalysenko111%'
        LIMIT 1;
    END IF;
    
    -- Only proceed if user is found
    IF test_user_id IS NOT NULL THEN
        -- Set base time to current time + 2 minutes to ensure future timestamps
        base_time := current_time + INTERVAL '2 minutes';
        
        -- Update test habits with proper future timestamps
        UPDATE habits 
        SET 
          notification_timestamp = base_time + (INTERVAL '1 minute' * (
            CASE 
              WHEN title LIKE '%1 - 8:30%' THEN 0
              WHEN title LIKE '%2 - 8:31%' THEN 1  
              WHEN title LIKE '%3 - 8:32%' THEN 2
              WHEN title LIKE '%4 - 8:33%' THEN 3
              WHEN title LIKE '%5 - 8:34%' THEN 4
              ELSE 0
            END
          )),
          notification_time = (base_time + (INTERVAL '1 minute' * (
            CASE 
              WHEN title LIKE '%1 - 8:30%' THEN 0
              WHEN title LIKE '%2 - 8:31%' THEN 1  
              WHEN title LIKE '%3 - 8:32%' THEN 2
              WHEN title LIKE '%4 - 8:33%' THEN 3
              WHEN title LIKE '%5 - 8:34%' THEN 4
              ELSE 0
            END
          )))::time,
          next_due_date = CURRENT_DATE,
          updated_at = now()
        WHERE user_id = test_user_id 
        AND title LIKE 'Test Habit%PST%';
        
        RAISE NOTICE 'Updated test habits with future timestamps starting at %', base_time;
    END IF;
END $$;

-- Phase 3: Clean up any invalid notification logs
DELETE FROM notification_logs 
WHERE created_at < now() - INTERVAL '7 days'
AND log_type = 'error';

-- Phase 4: Add index for better notification timestamp queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_habits_notification_timestamp 
ON habits (notification_timestamp) 
WHERE is_active = true AND notification_timestamp IS NOT NULL;