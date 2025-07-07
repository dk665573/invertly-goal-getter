-- Clear existing test data for fresh testing
DELETE FROM subscribers;
DELETE FROM subscriptions;

-- Also reset any test habits/data for this user if needed
DELETE FROM habits WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80';
DELETE FROM habit_completions WHERE habit_id IN (
  SELECT id FROM habits WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80'
);