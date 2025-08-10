-- Delete the incorrectly timed test habits
DELETE FROM habits 
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1)
AND title LIKE 'Test Habit%';

-- Insert new test habits with Pacific Time (assuming PDT, UTC-7)
-- Current time is 3:27 PM PT, which is 10:27 PM UTC
-- So we schedule at current local time + intervals
INSERT INTO habits (
  user_id,
  title,
  description,
  notification_time,
  frequency,
  start_date,
  next_due_date,
  is_active,
  streak_count,
  generation_count
) VALUES 
-- Habit 1: 2 minutes from current local time (3:29 PM PT)
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 1 - Water Break',
  'Test notification in 2 minutes (local time)',
  '15:29:00'::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 2: 4 minutes from current local time (3:31 PM PT)
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 2 - Stretch', 
  'Test notification in 4 minutes (local time)',
  '15:31:00'::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 3: 6 minutes from current local time (3:33 PM PT)
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 3 - Deep Breath',
  'Test notification in 6 minutes (local time)', 
  '15:33:00'::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 4: 8 minutes from current local time (3:35 PM PT)
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 4 - Check Posture',
  'Test notification in 8 minutes (local time)',
  '15:35:00'::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 5: 10 minutes from current local time (3:37 PM PT)
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 5 - Quick Walk',
  'Test notification in 10 minutes (local time)',
  '15:37:00'::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
);