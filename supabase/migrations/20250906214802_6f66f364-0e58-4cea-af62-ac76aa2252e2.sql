-- Add receipt verification fields to native_purchases table
ALTER TABLE public.native_purchases ADD COLUMN IF NOT EXISTS 
  transaction_id text,
  original_transaction_id text,
  verification_status text DEFAULT 'pending',
  verification_data jsonb DEFAULT '{}',
  verified_at timestamp with time zone,
  apple_receipt_data text;