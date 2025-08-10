-- Insert test habits for user dianalysenko111 with 2-minute intervals starting now
-- Get the user_id for dianalysenko111@gmail.com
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
-- Habit 1: 2 minutes from now
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 1 - Water Break',
  'Test notification in 2 minutes',
  (CURRENT_TIME + INTERVAL '2 minutes')::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 2: 4 minutes from now  
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 2 - Stretch',
  'Test notification in 4 minutes',
  (CURRENT_TIME + INTERVAL '4 minutes')::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 3: 6 minutes from now
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 3 - Deep Breath',
  'Test notification in 6 minutes',
  (CURRENT_TIME + INTERVAL '6 minutes')::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 4: 8 minutes from now
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 4 - Check Posture',
  'Test notification in 8 minutes',
  (CURRENT_TIME + INTERVAL '8 minutes')::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
),
-- Habit 5: 10 minutes from now
(
  (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1),
  'Test Habit 5 - Quick Walk',
  'Test notification in 10 minutes',
  (CURRENT_TIME + INTERVAL '10 minutes')::time,
  'daily',
  CURRENT_DATE,
  CURRENT_DATE,
  true,
  0,
  1
);