-- Add feature flag to profiles table to control debug panel visibility
ALTER TABLE public.profiles 
ADD COLUMN show_debug_panel boolean NOT NULL DEFAULT false;