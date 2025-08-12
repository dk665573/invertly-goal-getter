import { supabase } from "@/integrations/supabase/client";

export const createDummyHabits = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.user) {
    throw new Error("No authenticated user");
  }

  const now = new Date();
  const habits = [];
  
  for (let i = 0; i < 10; i++) {
    const notificationTime = new Date(now.getTime() + (i * 1 * 60 * 1000));
    const hours = notificationTime.getHours().toString().padStart(2, '0');
    const minutes = notificationTime.getMinutes().toString().padStart(2, '0');
    const timeString = `${hours}:${minutes}:00`;
    
    const today = new Date().toISOString().split('T')[0];
    
    habits.push({
      user_id: session.user.id,
      title: `Test Habit ${i + 1}`,
      description: `Dummy habit for testing notifications ${i + 1}`,
      frequency: 'daily',
      notification_time: timeString,
      start_date: today,
      next_due_date: today,
      is_active: true
    });
  }

  const { data, error } = await supabase
    .from('habits')
    .insert(habits);

  if (error) {
    throw error;
  }

  return data;
};