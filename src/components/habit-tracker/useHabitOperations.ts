
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';

export const useHabitOperations = (
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    console.log('🔄 [UPDATE HABIT] ===== STARTING UPDATE PROCESS =====');
    console.log('🔄 [UPDATE HABIT] habitId:', habitId);
    console.log('🔄 [UPDATE HABIT] updates received:', JSON.stringify(updates, null, 2));
    
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    let timeWasUpdated = false;
    
    if (updates.notification_time) {
      console.log('🔄 [UPDATE HABIT] notification_time detected in updates');
      timeWasUpdated = true;
      
      if (updates.notification_time.includes(' ')) {
        const converted = convertTo24Hour(updates.notification_time) + ':00';
        processedUpdates.notification_time = converted;
        console.log('🔄 [UPDATE HABIT] Converted time from', updates.notification_time, 'to', converted);
      } else {
        console.log('🔄 [UPDATE HABIT] Time already in 24-hour format:', updates.notification_time);
      }
    }

    console.log('🔄 [UPDATE HABIT] Final processed updates:', JSON.stringify(processedUpdates, null, 2));

    try {
      const { error, data } = await supabase
        .from('habits')
        .update(processedUpdates)
        .eq('id', habitId)
        .select();

      console.log('🔄 [UPDATE HABIT] Supabase response - error:', error);
      console.log('🔄 [UPDATE HABIT] Supabase response - data:', JSON.stringify(data, null, 2));

      if (error) {
        console.error('❌ [UPDATE HABIT] Database update failed:', error);
        throw new Error(`Failed to update habit: ${error.message}`);
      }

      if (!data || !data[0]) {
        console.error('❌ [UPDATE HABIT] No data returned from update');
        throw new Error('No data returned from habit update');
      }

      const updatedHabit = data[0];
      console.log('✅ [UPDATE HABIT] Successfully updated habit:', JSON.stringify(updatedHabit, null, 2));
      
      // Update local state
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));
      console.log('✅ [UPDATE HABIT] Updated local habits state');

      // NOTIFICATION RESCHEDULING - This is the critical part!
      if (timeWasUpdated) {
        console.log('🔔 [NOTIFICATION] ===== STARTING NOTIFICATION RESCHEDULING =====');
        console.log('🔔 [NOTIFICATION] Habit title:', updatedHabit.title);
        console.log('🔔 [NOTIFICATION] New notification time:', processedUpdates.notification_time);
        
        try {
          const { nativeNotificationService } = await import('@/services/nativeNotifications');
          console.log('🔔 [NOTIFICATION] Successfully imported notification service');
          
          // Cancel existing notifications first
          console.log('🗑️ [NOTIFICATION] Cancelling existing notifications for:', updatedHabit.title);
          await nativeNotificationService.cancelHabitNotification(updatedHabit.title);
          console.log('🗑️ [NOTIFICATION] Cancellation completed');
          
          // Schedule new notification
          const timeString = processedUpdates.notification_time!.substring(0, 5); // Remove seconds
          console.log('🔔 [NOTIFICATION] Extracted time string:', timeString);
          console.log('🔔 [NOTIFICATION] About to call scheduleHabitOccurrenceNotification...');
          
          await nativeNotificationService.scheduleHabitOccurrenceNotification(
            updatedHabit, 
            timeString
          );
          
          console.log('✅ [NOTIFICATION] ===== NOTIFICATION RESCHEDULING COMPLETED =====');
        } catch (notificationError) {
          console.error('❌ [NOTIFICATION] Error during notification rescheduling:', notificationError);
          console.error('❌ [NOTIFICATION] Error stack:', notificationError?.stack);
          // Don't throw - notification failure shouldn't break habit update
        }
      } else {
        console.log('🔔 [NOTIFICATION] No notification_time update detected, skipping rescheduling');
      }
      
      console.log('✅ [UPDATE HABIT] ===== UPDATE PROCESS COMPLETED =====');
      
    } catch (error) {
      console.error('❌ [UPDATE HABIT] Fatal error in updateHabit:', error);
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
