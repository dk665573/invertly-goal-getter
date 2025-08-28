-- Create 5 test habits for dianalysenko111 with California time notifications
-- California is currently PDT (UTC-7) in late August

-- Get the user ID for dianalysenko111
DO $$
DECLARE
    target_user_id uuid;
    base_time time;
    current_ca_time timestamp with time zone;
BEGIN
    -- Get user ID for dianalysenko111
    SELECT au.id INTO target_user_id 
    FROM auth.users au 
    WHERE au.email = 'dianalysenko111@gmail.com';
    
    IF target_user_id IS NULL THEN
        RAISE EXCEPTION 'User dianalysenko111@gmail.com not found';
    END IF;
    
    -- Calculate current California time (PDT = UTC-7)
    current_ca_time := now() AT TIME ZONE 'America/Los_Angeles';
    
    -- Base time is current CA time + 1 minute
    base_time := (current_ca_time + INTERVAL '1 minute')::time;
    
    -- Insert 5 test habits with 1-minute intervals
    INSERT INTO public.habits (
        id,
        user_id,
        title,
        description,
        frequency,
        notification_time,
        is_active,
        start_date,
        next_due_date,
        streak_count,
        generation_count
    ) VALUES 
    (
        gen_random_uuid(),
        target_user_id,
        'Test Habit 1 - Drink Water',
        'Test habit for notifications - drink a glass of water',
        'daily',
        base_time,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        gen_random_uuid(),
        target_user_id,
        'Test Habit 2 - Deep Breath',
        'Test habit for notifications - take 3 deep breaths',
        'daily', 
        (base_time + INTERVAL '1 minute')::time,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        gen_random_uuid(),
        target_user_id,
        'Test Habit 3 - Stretch',
        'Test habit for notifications - stretch your arms',
        'daily',
        (base_time + INTERVAL '2 minutes')::time,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        gen_random_uuid(),
        target_user_id,
        'Test Habit 4 - Smile',
        'Test habit for notifications - smile for 10 seconds',
        'daily',
        (base_time + INTERVAL '3 minutes')::time,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    ),
    (
        gen_random_uuid(),
        target_user_id,
        'Test Habit 5 - Gratitude',
        'Test habit for notifications - think of one thing you are grateful for',
        'daily',
        (base_time + INTERVAL '4 minutes')::time,
        true,
        CURRENT_DATE,
        CURRENT_DATE,
        0,
        1
    );
    
    RAISE NOTICE 'Created 5 test habits for user % starting at CA time %', target_user_id, base_time;
END $$;