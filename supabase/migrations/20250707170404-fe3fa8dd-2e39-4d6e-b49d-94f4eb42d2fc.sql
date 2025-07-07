-- Force clear all subscription data for fresh testing
DELETE FROM subscribers WHERE email = 'dianalysenko111@gmail.com';
DELETE FROM subscriptions WHERE user_id = '35cdf4d8-b55e-4342-93de-fc035c56ad80';