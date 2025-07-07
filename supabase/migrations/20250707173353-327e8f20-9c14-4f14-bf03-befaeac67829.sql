-- Completely clear all subscription data for testcreatio7 user
DELETE FROM subscribers WHERE user_id = '8ba47024-8634-4ec5-8e8e-d25eba9c74a9' OR email = 'testcreatio7@gmail.com';
DELETE FROM subscriptions WHERE user_id = '8ba47024-8634-4ec5-8e8e-d25eba9c74a9';