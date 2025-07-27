-- Security fixes for database functions and views

-- Fix 1: Remove the security definer view (active_subscriptions)
-- Replace with a secure function instead
DROP VIEW IF EXISTS public.active_subscriptions;

-- Create a secure function to get active subscriptions instead
CREATE OR REPLACE FUNCTION public.get_active_subscriptions()
RETURNS TABLE (
  id uuid,
  user_id uuid,
  quantity integer,
  cancel_at_period_end boolean,
  created timestamp with time zone,
  current_period_start timestamp with time zone,
  current_period_end timestamp with time zone,
  ended_at timestamp with time zone,
  cancel_at timestamp with time zone,
  canceled_at timestamp with time zone,
  trial_start timestamp with time zone,
  trial_end timestamp with time zone,
  metadata jsonb,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  unit_amount bigint,
  currency text,
  price_interval text,
  product_name text,
  stripe_subscription_id text,
  stripe_customer_id text,
  status text,
  price_id text
) 
LANGUAGE SQL 
SECURITY DEFINER 
SET search_path = ''
AS $$
  SELECT 
    s.id,
    s.user_id,
    s.quantity,
    s.cancel_at_period_end,
    s.created,
    s.current_period_start,
    s.current_period_end,
    s.ended_at,
    s.cancel_at,
    s.canceled_at,
    s.trial_start,
    s.trial_end,
    s.metadata,
    s.created_at,
    s.updated_at,
    p.unit_amount,
    p.currency,
    p."interval" as price_interval,
    pr.name as product_name,
    s.stripe_subscription_id,
    s.stripe_customer_id,
    s.status,
    s.price_id
  FROM public.subscriptions s
  LEFT JOIN public.prices p ON s.price_id = p.id
  LEFT JOIN public.products pr ON p.product_id = pr.id
  WHERE s.status = 'active'
    AND s.current_period_end > now()
    AND (s.user_id = auth.uid() OR auth.role() = 'service_role');
$$;

-- Fix 2 & 3 & 4: Update all functions to have secure search paths
-- Fix handle_updated_at function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Fix calculate_next_due_date function
CREATE OR REPLACE FUNCTION public.calculate_next_due_date(input_date date, frequency text)
RETURNS date
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  CASE frequency
    WHEN 'daily' THEN RETURN input_date + INTERVAL '1 day';
    WHEN 'weekly' THEN RETURN input_date + INTERVAL '1 week';
    WHEN 'monthly' THEN RETURN input_date + INTERVAL '1 month';
    WHEN 'quarterly' THEN RETURN input_date + INTERVAL '3 months';
    ELSE RETURN input_date + INTERVAL '1 day';
  END CASE;
END;
$$;

-- Fix update_subscriptions_updated_at function
CREATE OR REPLACE FUNCTION public.update_subscriptions_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Fix handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$;

-- Grant necessary permissions for the new function
GRANT EXECUTE ON FUNCTION public.get_active_subscriptions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_subscriptions() TO service_role;