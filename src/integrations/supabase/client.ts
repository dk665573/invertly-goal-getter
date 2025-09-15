
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const SUPABASE_URL = "https://phfbcfrkdfjkaeneebya.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NDU4MDQsImV4cCI6MjA2NjEyMTgwNH0.YqcCVARFFB5ojgAmifRbHPJWiZyll0RvgIUJ4SuzLf4";




export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);