
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

console.log('Supabase URL:', supabaseUrl)
console.log('Supabase Anon Key:', supabaseAnonKey ? 'Present' : 'Missing')

if (!supabaseUrl) {
  console.error('VITE_SUPABASE_URL environment variable is missing. Please check your Supabase integration.')
  throw new Error('Supabase URL is not configured. Please ensure your Lovable project is properly connected to Supabase.')
}

if (!supabaseAnonKey) {
  console.error('VITE_SUPABASE_ANON_KEY environment variable is missing. Please check your Supabase integration.')
  throw new Error('Supabase Anonymous Key is not configured. Please ensure your Lovable project is properly connected to Supabase.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
