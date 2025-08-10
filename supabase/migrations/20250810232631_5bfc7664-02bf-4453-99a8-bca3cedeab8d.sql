-- Fix timezone for dummy habits - update to local time starting from now
UPDATE public.habits 
SET notification_time = (
  CASE 
    WHEN title = 'Test Habit 1' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York')::time
    WHEN title = 'Test Habit 2' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '2 minutes')::time
    WHEN title = 'Test Habit 3' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '4 minutes')::time
    WHEN title = 'Test Habit 4' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '6 minutes')::time
    WHEN title = 'Test Habit 5' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '8 minutes')::time
    WHEN title = 'Test Habit 6' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '10 minutes')::time
    WHEN title = 'Test Habit 7' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '12 minutes')::time
    WHEN title = 'Test Habit 8' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '14 minutes')::time
    WHEN title = 'Test Habit 9' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '16 minutes')::time
    WHEN title = 'Test Habit 10' THEN (CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York' + INTERVAL '18 minutes')::time
  END
)
WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80' 
AND title LIKE 'Test Habit %';