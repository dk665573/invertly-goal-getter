-- Clean up existing test habits and modify schema for UTC notifications

-- Delete existing test habits that have timezone calculation issues
DELETE FROM public.habits 
WHERE user_id = (
    SELECT au.id 
    FROM auth.users au 
    WHERE au.email = 'dianalysenko111@gmail.com'
)
AND title LIKE 'Test Habit%';

-- Add a new column for UTC notification timestamps
ALTER TABLE public.habits 
ADD COLUMN notification_timestamp TIMESTAMPTZ;

-- Create index for efficient querying of notification timestamps
CREATE INDEX idx_habits_notification_timestamp 
ON public.habits(notification_timestamp) 
WHERE notification_timestamp IS NOT NULL AND is_active = true;

-- Insert new test habits with proper UTC timestamps (next 5 minutes)
DO $$
DECLARE
    target_user_id uuid;
    base_timestamp timestamptz;
BEGIN
    -- Get user ID for dianalysenko111
    SELECT au.id INTO target_user_id 
    FROM auth.users au 
    WHERE au.email = 'dianalysenko111@gmail.com';
    
    IF target_user_id IS NULL THEN
        RAISE EXCEPTION 'User dianalysenko111@gmail.com not found';
    END IF;
    
    -- Base timestamp is 1 minute from now (UTC)
    base_timestamp := now() + INTERVAL '1 minute';
    
    -- Insert 5 test habits with 1-minute UTC intervals
    INSERT INTO public.habits (
        user_id,
        title,
        description,
        frequency,
        notification_time,
        notification_timestamp,
        is_active,
        start_date,
        next_due_date,
        streak_count,
        generation_count
    ) VALUES 
    (
        target_user_id,
        'Test Habit 1 - Drink Water',
        'UTC notification test - drink a glass of water',
        'daily',
        '20:00:00', -- Keep legacy field for compatibility
        base_timestamp,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        target_user_id,
        'Test Habit 2 - Deep Breath',
        'UTC notification test - take 3 deep breaths',
        'daily',
        '20:01:00',
        base_timestamp + INTERVAL '1 minute',
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        target_user_id,
        'Test Habit 3 - Stretch',
        'UTC notification test - stretch your arms',
        'daily',
        '20:02:00',
        base_timestamp + INTERVAL '2 minutes',
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        target_user_id,
        'Test Habit 4 - Smile',
        'UTC notification test - smile for 10 seconds',
        'daily',
        '20:03:00',
        base_timestamp + INTERVAL '3 minutes',
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        target_user_id,
        'Test Habit 5 - Gratitude',
        'UTC notification test - think of one thing you are grateful for',
        'daily',
        '20:04:00',
        base_timestamp + INTERVAL '4 minutes',
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    );
    
    RAISE NOTICE 'Created 5 UTC-based test habits starting at %', base_timestamp;
END $$;