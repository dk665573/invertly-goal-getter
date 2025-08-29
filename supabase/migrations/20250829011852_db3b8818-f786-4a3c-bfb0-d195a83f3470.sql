-- Fixed comprehensive notification system migration
-- Phase 1: Update all existing habits with UTC notification timestamps

-- First, update all habits that are missing notification_timestamp
UPDATE habits 
SET notification_timestamp = (
  -- Properly combine next_due_date with notification_time as UTC
  next_due_date + notification_time
)
WHERE notification_timestamp IS NULL 
AND is_active = true;

-- Phase 2: Fix test habits to have future timestamps (starting now + 2 minutes)
DO $$
DECLARE
    test_user_id UUID;
    current_time TIMESTAMPTZ := now();
    base_time TIMESTAMPTZ;
    habit_record RECORD;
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
        
        -- Update each test habit individually with proper future timestamps
        FOR habit_record IN 
            SELECT id, title FROM habits 
            WHERE user_id = test_user_id 
            AND title LIKE 'Test Habit%PST%'
            ORDER BY title
        LOOP
            UPDATE habits 
            SET 
              notification_timestamp = base_time + (
                CASE 
                  WHEN habit_record.title LIKE '%1 - 8:30%' THEN INTERVAL '0 minutes'
                  WHEN habit_record.title LIKE '%2 - 8:31%' THEN INTERVAL '1 minute'
                  WHEN habit_record.title LIKE '%3 - 8:32%' THEN INTERVAL '2 minutes'
                  WHEN habit_record.title LIKE '%4 - 8:33%' THEN INTERVAL '3 minutes'
                  WHEN habit_record.title LIKE '%5 - 8:34%' THEN INTERVAL '4 minutes'
                  ELSE INTERVAL '0 minutes'
                END
              ),
              notification_time = (base_time + (
                CASE 
                  WHEN habit_record.title LIKE '%1 - 8:30%' THEN INTERVAL '0 minutes'
                  WHEN habit_record.title LIKE '%2 - 8:31%' THEN INTERVAL '1 minute'
                  WHEN habit_record.title LIKE '%3 - 8:32%' THEN INTERVAL '2 minutes'
                  WHEN habit_record.title LIKE '%4 - 8:33%' THEN INTERVAL '3 minutes'
                  WHEN habit_record.title LIKE '%5 - 8:34%' THEN INTERVAL '4 minutes'
                  ELSE INTERVAL '0 minutes'
                END
              ))::time,
              next_due_date = CURRENT_DATE,
              updated_at = now()
            WHERE id = habit_record.id;
        END LOOP;
        
        RAISE NOTICE 'Updated test habits with future timestamps starting at %', base_time;
    END IF;
END $$;

-- Phase 3: Clean up old notification logs to reduce clutter
DELETE FROM notification_logs 
WHERE created_at < now() - INTERVAL '7 days'
AND log_type = 'error';

-- Phase 4: Add performance index for notification queries  
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_habits_active_notification_timestamp 
ON habits (user_id, notification_timestamp) 
WHERE is_active = true AND notification_timestamp IS NOT NULL;