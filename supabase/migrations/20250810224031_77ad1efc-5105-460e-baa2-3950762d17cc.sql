-- Delete existing test habits first
DELETE FROM habits 
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1)
AND title LIKE 'Test Habit%';

-- Insert 20 test habits with 2-minute intervals starting from 3:29 PM PT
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
-- Current time is ~3:27 PM PT, so start at 3:29 PM
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 01 - Hydrate', 'Drink water - 3:29 PM', '15:29:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 02 - Stretch', 'Quick stretch - 3:31 PM', '15:31:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 03 - Breathe', 'Deep breathing - 3:33 PM', '15:33:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 04 - Posture', 'Check posture - 3:35 PM', '15:35:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 05 - Walk', 'Quick walk - 3:37 PM', '15:37:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 06 - Focus', 'Focus check - 3:39 PM', '15:39:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 07 - Smile', 'Take a moment to smile - 3:41 PM', '15:41:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 08 - Gratitude', 'Think of something good - 3:43 PM', '15:43:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 09 - Energy', 'Energy check - 3:45 PM', '15:45:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 10 - Vision', 'Look away from screen - 3:47 PM', '15:47:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 11 - Shoulders', 'Roll shoulders - 3:49 PM', '15:49:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 12 - Mind', 'Clear your mind - 3:51 PM', '15:51:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 13 - Organize', 'Tidy workspace - 3:53 PM', '15:53:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 14 - Connect', 'Think of loved ones - 3:55 PM', '15:55:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 15 - Progress', 'Check your progress - 3:57 PM', '15:57:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 16 - Create', 'Think creatively - 3:59 PM', '15:59:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 17 - Learn', 'Learn something new - 4:01 PM', '16:01:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 18 - Nutrition', 'Healthy snack check - 4:03 PM', '16:03:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 19 - Celebrate', 'Celebrate small wins - 4:05 PM', '16:05:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1),
((SELECT id FROM auth.users WHERE email = 'dianalysenko111@gmail.com' LIMIT 1), 'Test Habit 20 - Reflect', 'Quick reflection - 4:07 PM', '16:07:00'::time, 'daily', CURRENT_DATE, CURRENT_DATE, true, 0, 1);