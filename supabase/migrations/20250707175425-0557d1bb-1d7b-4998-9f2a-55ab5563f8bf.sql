-- Create missing profile for the user
INSERT INTO public.profiles (id, email, full_name, created_at, updated_at)
VALUES (
  '8ba47024-8634-4ec5-8e8e-d25eba9c74a9',
  'testcreatio7@gmail.com',
  'Test User',
  now(),
  now()
)
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  updated_at = now();

-- Create test products and prices for subscription
INSERT INTO public.products (id, active, name, description, metadata, created_at, updated_at)
VALUES 
  ('prod_invo_monthly', true, 'Invo Monthly Premium', 'Monthly subscription to Invo premium features', '{}', now(), now()),
  ('prod_invo_annual', true, 'Invo Annual Premium', 'Annual subscription to Invo premium features', '{}', now(), now())
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  updated_at = now();

-- Create test prices
INSERT INTO public.prices (id, product_id, active, unit_amount, currency, type, interval, interval_count, metadata, created_at, updated_at)
VALUES 
  ('price_invo_monthly', 'prod_invo_monthly', true, 299, 'usd', 'recurring', 'month', 1, '{}', now(), now()),
  ('price_invo_annual', 'prod_invo_annual', true, 999, 'usd', 'recurring', 'year', 1, '{}', now(), now())
ON CONFLICT (id) DO UPDATE SET
  unit_amount = EXCLUDED.unit_amount,
  active = EXCLUDED.active,
  updated_at = now();