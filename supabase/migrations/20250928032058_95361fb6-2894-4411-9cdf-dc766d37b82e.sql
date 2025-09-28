-- Fix function search_path security issue by setting search_path for functions that don't have it

-- Update update_iap_attempts_timestamp function
CREATE OR REPLACE FUNCTION public.update_iap_attempts_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  NEW.last_updated_at = now();
  RETURN NEW;
END;
$function$;

-- Update calculate_next_due_date function  
CREATE OR REPLACE FUNCTION public.calculate_next_due_date(input_date date, frequency text)
RETURNS date
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  CASE frequency
    WHEN 'daily' THEN RETURN input_date + INTERVAL '1 day';
    WHEN 'weekly' THEN RETURN input_date + INTERVAL '1 week';
    WHEN 'monthly' THEN RETURN input_date + INTERVAL '1 month';
    WHEN 'quarterly' THEN RETURN input_date + INTERVAL '3 months';
    ELSE RETURN input_date + INTERVAL '1 day';
  END CASE;
END;
$function$;

-- Update update_subscriptions_updated_at function
CREATE OR REPLACE FUNCTION public.update_subscriptions_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

-- Update handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$function$;

-- Update handle_updated_at function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;