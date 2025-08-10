-- Delete existing dummy habits and recreate with correct local time
DELETE FROM public.habits 
WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80' 
AND title LIKE 'Test Habit %';

-- Insert new dummy habits with Eastern Time (assuming user is in EST/EDT)
INSERT INTO public.habits (user_id, title, description, frequency, notification_time, start_date, next_due_date, is_active)
SELECT 
  '35cdf4d8-b55e-4342-93de-fc035c56ad80'::uuid,
  'Test Habit ' || generate_series,
  'Dummy habit for testing notifications ' || generate_series,
  'daily',
  ((CURRENT_TIME AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York') + (generate_series - 1) * INTERVAL '2 minutes')::time,
  CURRENT_DATE,
  CURRENT_DATE,
  true
FROM generate_series(1, 10);