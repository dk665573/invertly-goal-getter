-- First update the prices table with correct Stripe IDs and temporarily set product_id to null
UPDATE public.prices 
SET id = 'price_1Ri3TtJUUXKbQTEMExf0UcUu', product_id = NULL
WHERE interval = 'month';

UPDATE public.prices 
SET id = 'price_1Ri3UQJUUXKbQTEMHn82ZLDz', product_id = NULL
WHERE interval = 'year';

-- Update the products table with correct Stripe product IDs
UPDATE public.products 
SET id = 'prod_SdK87EO6n7MjTg', name = 'Inverso Monthly Premium'
WHERE id = 'prod_invo_monthly';

UPDATE public.products 
SET id = 'prod_SdK8X6dE3gcuuV', name = 'Inverso Yearly Premium'
WHERE id = 'prod_invo_annual';

-- Now reconnect the prices to the correct products
UPDATE public.prices 
SET product_id = 'prod_SdK87EO6n7MjTg'
WHERE interval = 'month';

UPDATE public.prices 
SET product_id = 'prod_SdK8X6dE3gcuuV'
WHERE interval = 'year';