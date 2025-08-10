-- Update dummy habits to use Pacific Time (PST/PDT)
UPDATE public.habits 
SET notification_time = ((CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/Los_Angeles') + (CAST(SUBSTRING(title FROM 'Test Habit (\d+)') AS INTEGER) - 1) * INTERVAL '2 minutes')::time
WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80' 
AND title LIKE 'Test Habit %';