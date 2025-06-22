
-- Add columns to track habit generation and scheduling
ALTER TABLE public.habits 
ADD COLUMN next_due_date DATE DEFAULT CURRENT_DATE,
ADD COLUMN generation_count INTEGER DEFAULT 1,
ADD COLUMN parent_habit_id UUID REFERENCES public.habits(id);

-- Create index for efficient sorting by next_due_date
CREATE INDEX idx_habits_next_due_date ON public.habits(next_due_date);

-- Add a function to calculate next due date based on frequency
CREATE OR REPLACE FUNCTION calculate_next_due_date(
  input_date DATE,
  frequency TEXT
) RETURNS DATE AS $$
BEGIN
  CASE frequency
    WHEN 'daily' THEN RETURN input_date + INTERVAL '1 day';
    WHEN 'weekly' THEN RETURN input_date + INTERVAL '1 week';
    WHEN 'monthly' THEN RETURN input_date + INTERVAL '1 month';
    WHEN 'quarterly' THEN RETURN input_date + INTERVAL '3 months';
    ELSE RETURN input_date + INTERVAL '1 day';
  END CASE;
END;
$$ LANGUAGE plpgsql;

-- Update existing habits to have proper next_due_date based on their start_date and frequency
UPDATE public.habits 
SET next_due_date = calculate_next_due_date(start_date, frequency)
WHERE next_due_date = CURRENT_DATE;
