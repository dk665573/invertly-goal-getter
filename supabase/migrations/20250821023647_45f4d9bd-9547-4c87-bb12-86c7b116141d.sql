-- Fix RLS policies for customers table to prevent email harvesting
-- The customers table currently only allows service role access, but needs user-based policies

-- Add policy for users to view their own customer records
CREATE POLICY "Users can view their own customer data" 
ON public.customers 
FOR SELECT 
USING (auth.uid() = user_id);

-- Add policy for users to insert their own customer records  
CREATE POLICY "Users can create their own customer records" 
ON public.customers 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Add policy for users to update their own customer records
CREATE POLICY "Users can update their own customer data" 
ON public.customers 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Note: We're intentionally NOT allowing DELETE for regular users as customer records
-- should be retained for business purposes. Only service role can delete if needed.

-- Also make user_id NOT NULL since every customer record should be tied to a user
-- This prevents orphaned records that could be security risks
ALTER TABLE public.customers ALTER COLUMN user_id SET NOT NULL;