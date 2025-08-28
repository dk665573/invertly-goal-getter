-- Create 5 test habits for user dianalysenko111 with 1-minute intervals
INSERT INTO public.habits (
  user_id, 
  title, 
  description, 
  notification_time, 
  frequency, 
  is_active, 
  start_date, 
  next_due_date
) VALUES 
(
  '35cdf4d8-b55e-4342-93de-fc035c56ad80',
  'Test Habit 1 - Drink Water',
  'Reminder to drink a glass of water',
  (CURRENT_TIME + INTERVAL '1 minute')::time,
  'daily',
  true,
  CURRENT_DATE,
  CURRENT_DATE
),
(
  '35cdf4d8-b55e-4342-93de-fc035c56ad80',
  'Test Habit 2 - Deep Breathing',
  'Take 3 deep breaths',
  (CURRENT_TIME + INTERVAL '2 minutes')::time,
  'daily',
  true,
  CURRENT_DATE,
  CURRENT_DATE
),
(
  '35cdf4d8-b55e-4342-93de-fc035c56ad80',
  'Test Habit 3 - Stretch',
  'Do a quick 30-second stretch',
  (CURRENT_TIME + INTERVAL '3 minutes')::time,
  'daily',
  true,
  CURRENT_DATE,
  CURRENT_DATE
),
(
  '35cdf4d8-b55e-4342-93de-fc035c56ad80',
  'Test Habit 4 - Gratitude',
  'Think of one thing you are grateful for',
  (CURRENT_TIME + INTERVAL '4 minutes')::time,
  'daily',
  true,
  CURRENT_DATE,
  CURRENT_DATE
),
(
  '35cdf4d8-b55e-4342-93de-fc035c56ad80',
  'Test Habit 5 - Posture Check',
  'Check and correct your posture',
  (CURRENT_TIME + INTERVAL '5 minutes')::time,
  'daily',
  true,
  CURRENT_DATE,
  CURRENT_DATE
);