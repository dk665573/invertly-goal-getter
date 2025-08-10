import { supabase } from "@/integrations/supabase/client";

export const createDummyHabits = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  
  if (!session?.user) {
    throw new Error("No authenticated user");
  }

  const now = new Date();
  const habits = [];
  
  for (let i = 0; i < 10; i++) {
    // Calculate notification time with 2-minute intervals
    const notificationTime = new Date(now.getTime() + (i * 2 * 60 * 1000));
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
    .insert(habits)
    .select();

  if (error) {
    throw error;
  }

  // Schedule notifications for all new habits
  const { nativeNotificationService } = await import('@/services/nativeNotifications');
  
  for (const habit of data) {
    try {
      const time24 = habit.notification_time.slice(0, 5); // "HH:MM"
      const [hours, minutes] = time24.split(':').map(Number);
      const hour12 = hours % 12 || 12;
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const timeString = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
      
      await nativeNotificationService.scheduleHabitOccurrenceNotification(habit, timeString);
      console.log(`✅ Scheduled notification for: ${habit.title} at ${timeString}`);
    } catch (error) {
      console.error(`❌ Failed to schedule notification for ${habit.title}:`, error);
    }
  }

  return data;
};