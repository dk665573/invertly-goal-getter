-- Double-check that customers table is fully secured
-- Verify no user access to customer emails

-- Show current policies on customers table
SELECT schemaname, tablename, policyname, cmd, roles, qual 
FROM pg_policies 
WHERE tablename = 'customers';

-- Ensure RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'customers';