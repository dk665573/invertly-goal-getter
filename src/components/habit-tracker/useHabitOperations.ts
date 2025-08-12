
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';

export const useHabitOperations = (
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    let shouldRescheduleNotifications = false;
    
    // Check if we need to reschedule notifications
    if (updates.notification_time || updates.next_due_date || updates.frequency) {
      shouldRescheduleNotifications = true;
    }
    
    if (updates.notification_time) {
      if (updates.notification_time.includes(' ')) {
        const converted = convertTo24Hour(updates.notification_time) + ':00';
        processedUpdates.notification_time = converted;
      }
    }

    try {
      const { error, data } = await supabase
        .from('habits')
        .update(processedUpdates)
        .eq('id', habitId)
        .select();

      if (error) {
        throw new Error(`Failed to update habit: ${error.message}`);
      }

      if (!data || !data[0]) {
        throw new Error('No data returned from habit update');
      }

      const updatedHabit = data[0];
      
      // Update local state
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));

      // Reschedule notifications if needed
      if (shouldRescheduleNotifications && updatedHabit.notification_time) {
        try {
          console.log(`🔄 [RESCHEDULE] Rescheduling notifications for habit: ${updatedHabit.title}`);
          const { nativeNotificationService } = await import('@/services/nativeNotifications');
          
          // Cancel existing notifications first
          await nativeNotificationService.cancelHabitNotification(updatedHabit.title);
          console.log(`🗑️ [RESCHEDULE] Cancelled old notifications for: ${updatedHabit.title}`);
          
          // Schedule new notification with updated habit data
          const timeString = updatedHabit.notification_time.substring(0, 5); // Remove seconds
          await nativeNotificationService.scheduleHabitNotification(
            updatedHabit, 
            timeString,
            updatedHabit.id
          );
          console.log(`✅ [RESCHEDULE] Scheduled new notification for: ${updatedHabit.title} at ${timeString}`);
          
        } catch (notificationError) {
          console.error('❌ [RESCHEDULE] Error rescheduling notifications:', notificationError);
          // Don't throw - notification failure shouldn't break habit update
        }
      }
      
    } catch (error) {
      console.error('Error updating habit:', error);
      throw error;
    }
  };

  const deleteHabit = async (habitId: string) => {
    // Get the habit title before deletion for notification cleanup
    const habitToDelete = await supabase
      .from('habits')
      .select('title')
      .eq('id', habitId)
      .single();

    const { error } = await supabase
      .from('habits')
      .delete()
      .eq('id', habitId);

    if (!error) {
      setHabits(prev => prev.filter(h => h.id !== habitId));
      setCompletions(prev => prev.filter(c => c.habit_id !== habitId));
      
      // Cancel any scheduled notifications for this habit
      if (habitToDelete.data?.title) {
        try {
          const { nativeNotificationService } = await import('@/services/nativeNotifications');
          await nativeNotificationService.cancelHabitNotification(habitToDelete.data.title);
          console.log(`Cancelled notifications for deleted habit: ${habitToDelete.data.title}`);
        } catch (error) {
          console.error('Error cancelling notifications for deleted habit:', error);
        }
      }
    }
  };

  return {
    updateHabit,
    deleteHabit
  };
};
