
export interface Habit {
  id: string;
  title: string;
  description: string;
  frequency: string;
  notification_time: string;
  notification_timestamp?: string; // New UTC timestamp field
  is_active: boolean;
  created_at: string;
  next_due_date: string;
  generation_count: number;
  parent_habit_id: string | null;
  start_date: string;
  streak_count: number;
  original_habit_id: string | null;
}

export interface HabitCompletion {
  id: string;
  habit_id: string;
  completed_at: string;
}
