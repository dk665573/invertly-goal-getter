-- Fix critical security issue: Remove user access to customers table
-- Only service role should be able to access customer data to prevent email harvesting

-- Drop the existing policy that allows users to view their own customer record
DROP POLICY IF EXISTS "Users can view own customer record" ON public.customers;

-- Keep only the service role policy for customers table
-- (The "Service role can manage customers" policy should already exist and is correct)

-- Update Supabase auth settings for better security
-- Note: Some settings like OTP expiry and leaked password protection 
-- need to be configured via the Supabase dashboard at:
-- https://supabase.com/dashboard/project/phfbcfrkdfjkaeneebya/auth/providers