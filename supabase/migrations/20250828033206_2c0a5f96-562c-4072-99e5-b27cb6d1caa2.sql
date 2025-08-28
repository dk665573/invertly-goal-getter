-- Create 5 test habits for dianalysenko111 with 1-minute intervals starting at 8:30 PST (16:30 UTC)
DO $$
DECLARE
    test_user_id UUID;
    today_date DATE := CURRENT_DATE;
BEGIN
    -- Find the user ID for dianalysenko111
    SELECT id INTO test_user_id 
    FROM auth.users 
    WHERE email = 'dianalysenko111@gmail.com' 
    OR raw_user_meta_data ->> 'email' = 'dianalysenko111@gmail.com'
    OR email ILIKE '%dianalysenko111%'
    LIMIT 1;
    
    -- If not found, try to find in profiles table
    IF test_user_id IS NULL THEN
        SELECT id INTO test_user_id 
        FROM public.profiles 
        WHERE email ILIKE '%dianalysenko111%'
        LIMIT 1;
    END IF;
    
    -- If still not found, raise an error
    IF test_user_id IS NULL THEN
        RAISE EXCEPTION 'User dianalysenko111 not found in auth.users or profiles tables';
    END IF;
    
    -- Delete any existing test habits for this user first
    DELETE FROM public.habits 
    WHERE user_id = test_user_id 
    AND title LIKE 'Test Habit%PST%';
    
    -- Insert 5 test habits with 1-minute intervals
    INSERT INTO public.habits (
        user_id,
        title,
        description,
        frequency,
        notification_time,
        notification_timestamp,
        start_date,
        next_due_date,
        is_active,
        streak_count,
        generation_count
    ) VALUES
    (
        test_user_id,
        'Test Habit 1 - 8:30 PST',
        'First test habit at 8:30 PST',
        'daily',
        '16:30:00',
        (today_date::text || 'T16:30:00Z')::timestamptz,
        today_date,
        today_date,
        true,
        0,
        1
    ),
    (
        test_user_id,
        'Test Habit 2 - 8:31 PST',
        'Second test habit at 8:31 PST',
        'daily',
        '16:31:00',
        (today_date::text || 'T16:31:00Z')::timestamptz,
        today_date,
        today_date,
        true,
        0,
        1
    ),
    (
        test_user_id,
        'Test Habit 3 - 8:32 PST',
        'Third test habit at 8:32 PST',
        'daily',
        '16:32:00',
        (today_date::text || 'T16:32:00Z')::timestamptz,
        today_date,
        today_date,
        true,
        0,
        1
    ),
    (
        test_user_id,
        'Test Habit 4 - 8:33 PST',
        'Fourth test habit at 8:33 PST',
        'daily',
        '16:33:00',
        (today_date::text || 'T16:33:00Z')::timestamptz,
        today_date,
        today_date,
        true,
        0,
        1
    ),
    (
        test_user_id,
        'Test Habit 5 - 8:34 PST',
        'Fifth test habit at 8:34 PST',
        'daily',
        '16:34:00',
        (today_date::text || 'T16:34:00Z')::timestamptz,
        today_date,
        today_date,
        true,
        0,
        1
    );
    
    RAISE NOTICE 'Created 5 test habits for user dianalysenko111 (ID: %)', test_user_id;
END $$;