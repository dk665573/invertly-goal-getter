-- Insert 10 dummy habits for testing with 2-minute intervals
INSERT INTO public.habits (user_id, title, description, frequency, notification_time, start_date, next_due_date, is_active)
SELECT 
  auth.uid(),
  'Test Habit ' || generate_series,
  'Dummy habit for testing notifications ' || generate_series,
  'daily',
  (CURRENT_TIME + (generate_series - 1) * INTERVAL '2 minutes')::time,
  CURRENT_DATE,
  CURRENT_DATE,
  true
FROM generate_series(1, 10)
WHERE auth.uid() IS NOT NULL;