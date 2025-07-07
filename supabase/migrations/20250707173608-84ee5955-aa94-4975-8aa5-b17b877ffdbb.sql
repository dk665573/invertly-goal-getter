-- Clear all subscription data completely for testcreatio7
DELETE FROM subscribers WHERE user_id = '8ba47024-8634-4ec5-8e8e-d25eba9c74a9' OR email = 'testcreatio7@gmail.com' OR stripe_customer_id = 'cus_SdZi4n7TopH64H';
DELETE FROM subscriptions WHERE user_id = '8ba47024-8634-4ec5-8e8e-d25eba9c74a9' OR stripe_customer_id = 'cus_SdZi4n7TopH64H';