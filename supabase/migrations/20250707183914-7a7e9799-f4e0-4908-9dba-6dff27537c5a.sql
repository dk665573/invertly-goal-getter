-- Update price IDs to match actual Stripe price IDs
UPDATE public.prices 
SET id = 'price_1RiJSmJUUXKbQTEMXYAKk8N2'
WHERE id = 'price_invo_monthly';

UPDATE public.prices 
SET id = 'price_1RiJT6JUUXKbQTEMwhrQXj5A'
WHERE id = 'price_invo_annual';