-- Update the prices table with the correct Stripe price IDs
UPDATE public.prices 
SET id = 'price_1Ri3TtJUUXKbQTEMExf0UcUu'
WHERE interval = 'month';

UPDATE public.prices 
SET id = 'price_1Ri3UQJUUXKbQTEMHn82ZLDz'
WHERE interval = 'year';

-- Update the products table with the correct Stripe product IDs
UPDATE public.products 
SET id = 'prod_SdK87EO6n7MjTg', name = 'Inverso Monthly Premium'
WHERE id = 'prod_invo_monthly';

UPDATE public.products 
SET id = 'prod_SdK8X6dE3gcuuV', name = 'Inverso Yearly Premium'
WHERE id = 'prod_invo_annual';

-- Update the price records to reference the new product IDs
UPDATE public.prices 
SET product_id = 'prod_SdK87EO6n7MjTg'
WHERE interval = 'month';

UPDATE public.prices 
SET product_id = 'prod_SdK8X6dE3gcuuV'
WHERE interval = 'year';