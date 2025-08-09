
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';

export const useHabitOperations = (
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    console.log('🔄 [UPDATE HABIT] Starting with habitId:', habitId);
    console.log('🔄 [UPDATE HABIT] Original updates received:', updates);
    
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    if (updates.notification_time && updates.notification_time.includes(' ')) {
      const converted = convertTo24Hour(updates.notification_time) + ':00';
      processedUpdates.notification_time = converted;
      console.log('🔄 [UPDATE HABIT] Converted time from', updates.notification_time, 'to', converted);
    }

    console.log('🔄 [UPDATE HABIT] Final processed updates being sent to Supabase:', processedUpdates);

    const { error, data } = await supabase
      .from('habits')
      .update(processedUpdates)
      .eq('id', habitId)
      .select();

    console.log('🔄 [UPDATE HABIT] Supabase update result:', { error, data });

    if (!error && data && data[0]) {
      const updatedHabit = data[0];
      console.log('🔄 [UPDATE HABIT] Successfully updated habit in database:', updatedHabit);
      
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));
      console.log('🔄 [UPDATE HABIT] Updated habits state');

      // If notification_time was updated, reschedule the notification
      if (updates.notification_time) {
        console.log('🔔 [NOTIFICATION] Starting notification rescheduling process...');
        console.log('🔔 [NOTIFICATION] Updated habit title:', updatedHabit.title);
        console.log('🔔 [NOTIFICATION] New notification time:', processedUpdates.notification_time);
        
        try {
          const { nativeNotificationService } = await import('@/services/nativeNotifications');
          console.log('🔔 [NOTIFICATION] Successfully imported nativeNotificationService');
          
          // Cancel existing notifications first
          console.log('🗑️ [NOTIFICATION] Cancelling old notifications for:', updatedHabit.title);
          await nativeNotificationService.cancelHabitNotification(updatedHabit.title);
          console.log('🗑️ [NOTIFICATION] Successfully cancelled old notifications');
          
          // Schedule new notification with updated time (always in 24-hour format from HabitCard)
          const timeString = processedUpdates.notification_time!.substring(0, 5); // Remove seconds
          console.log('🔔 [NOTIFICATION] Extracted time string for scheduling:', timeString);
          
          console.log('🔔 [NOTIFICATION] Calling scheduleHabitOccurrenceNotification with:');
          console.log('🔔 [NOTIFICATION] - habit:', updatedHabit);
          console.log('🔔 [NOTIFICATION] - timeString:', timeString);
          
          await nativeNotificationService.scheduleHabitOccurrenceNotification(
            updatedHabit, 
            timeString
          );
          console.log('✅ [NOTIFICATION] Successfully rescheduled notification for:', updatedHabit.title, 'at', timeString);
        } catch (notificationError) {
          console.error('❌ [NOTIFICATION] Error rescheduling notification:', notificationError);
          console.error('❌ [NOTIFICATION] Error stack:', notificationError.stack);
        }
      } else {
        console.log('🔔 [NOTIFICATION] No notification_time update detected, skipping notification rescheduling');
      }
    } else {
      console.error('❌ [UPDATE HABIT] Failed to update habit:', error);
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
