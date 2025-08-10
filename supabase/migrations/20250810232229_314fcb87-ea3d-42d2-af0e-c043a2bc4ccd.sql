-- Insert 10 dummy habits for dianalysenko111@gmail.com user with 2-minute intervals
INSERT INTO public.habits (user_id, title, description, frequency, notification_time, start_date, next_due_date, is_active)
SELECT 
  '35cdf4d8-b55e-4342-93de-fc035c56ad80'::uuid,
  'Test Habit ' || generate_series,
  'Dummy habit for testing notifications ' || generate_series,
  'daily',
  (CURRENT_TIME + (generate_series - 1) * INTERVAL '2 minutes')::time,
  CURRENT_DATE,
  CURRENT_DATE,
  true
FROM generate_series(1, 10);