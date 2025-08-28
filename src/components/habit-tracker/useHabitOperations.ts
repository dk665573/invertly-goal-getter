
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';

export const useHabitOperations = (
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    console.log(`🔄 [RESCHEDULE] ===== STARTING HABIT UPDATE =====`);
    console.log(`🔄 [RESCHEDULE] Habit ID: ${habitId}`);
    console.log(`🔄 [RESCHEDULE] Updates received:`, updates);
    
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    let shouldRescheduleNotifications = false;
    
    // 🔥 COMPREHENSIVE: Check if we need to reschedule notifications
    if (updates.notification_time || updates.next_due_date || updates.frequency || updates.is_active !== undefined) {
      shouldRescheduleNotifications = true;
      console.log(`🔄 [RESCHEDULE] Reschedule needed - trigger fields changed:`, {
        notification_time: !!updates.notification_time,
        next_due_date: !!updates.next_due_date,
        frequency: !!updates.frequency,
        is_active_changed: updates.is_active !== undefined
      });
      
      // If notification time is being updated, calculate new UTC timestamp
      if (updates.notification_time) {
        console.log(`🔄 [RESCHEDULE] Converting notification time: ${updates.notification_time}`);
        if (updates.notification_time.includes(' ')) {
          const converted = convertTo24Hour(updates.notification_time) + ':00';
          processedUpdates.notification_time = converted;
          console.log(`🔄 [RESCHEDULE] Converted to: ${processedUpdates.notification_time}`);
        } else {
          console.log(`🔄 [RESCHEDULE] Time already in correct format: ${updates.notification_time}`);
        }
        
        // Calculate new UTC timestamp if we can get the habit data
        const currentHabits = await supabase
          .from('habits')
          .select('*')
          .eq('id', habitId)
          .single();
          
        if (currentHabits.data) {
          const habit = currentHabits.data;
          const [hours, minutes] = processedUpdates.notification_time.split(':').map(Number);
          const dueDateObj = new Date((updates.next_due_date || habit.next_due_date) + 'T00:00:00');
          dueDateObj.setHours(hours, minutes, 0, 0);
          (processedUpdates as any).notification_timestamp = dueDateObj.toISOString();
          console.log(`🔄 [RESCHEDULE] Updated notification timestamp: ${(processedUpdates as any).notification_timestamp}`);
        }
      }
    }

    try {
      console.log(`🔄 [RESCHEDULE] Updating database with:`, processedUpdates);
      
      const { error, data } = await supabase
        .from('habits')
        .update(processedUpdates)
        .eq('id', habitId)
        .select();

      if (error) {
        console.error('❌ [RESCHEDULE] Database update error:', error);
        throw new Error(`Failed to update habit: ${error.message}`);
      }

      if (!data || !data[0]) {
        console.error('❌ [RESCHEDULE] No data returned from habit update');
        throw new Error('No data returned from habit update');
      }

      const updatedHabit = data[0];
      console.log(`🔄 [RESCHEDULE] Updated habit from database:`, {
        id: updatedHabit.id,
        title: updatedHabit.title,
        notification_time: updatedHabit.notification_time,
        is_active: updatedHabit.is_active,
        next_due_date: updatedHabit.next_due_date
      });
      
      // Update local state
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));

      // Reschedule notifications if needed
      if (shouldRescheduleNotifications) {
        console.log(`🔄 [RESCHEDULE] Should reschedule: ${shouldRescheduleNotifications}`);
        console.log(`🔄 [RESCHEDULE] Has notification_time: ${!!updatedHabit.notification_time}`);
        console.log(`🔄 [RESCHEDULE] Notification time value: "${updatedHabit.notification_time}"`);
        
        if (updatedHabit.notification_time) {
          try {
            console.log(`🔄 [RESCHEDULE] Importing notification service...`);
            const { nativeNotificationService } = await import('@/services/nativeNotifications');
            
            console.log(`🔄 [RESCHEDULE] Cancelling old notifications for habit: ${updatedHabit.title}`);
            await nativeNotificationService.cancelHabitNotification(updatedHabit.id);
            console.log(`🗑️ [RESCHEDULE] Cancelled old notifications for habit ID: ${updatedHabit.id} (${updatedHabit.title})`);
            
            // Only reschedule if habit is active and has notification time
            if (updatedHabit.is_active && updatedHabit.notification_time) {
              console.log(`🔄 [RESCHEDULE] Conditions met - scheduling new notification`);
              // Schedule new notification with updated habit data
              const timeString = updatedHabit.notification_time.substring(0, 5); // Remove seconds
              console.log(`🔄 [RESCHEDULE] Time string for scheduling: ${timeString}`);
              
              console.log(`🔄 [RESCHEDULE] Calling scheduleHabitNotification with:`);
              console.log(`  - habit: ${updatedHabit.title}`);
              console.log(`  - timeString: ${timeString}`);
              console.log(`  - habitId: ${updatedHabit.id}`);
              
              await nativeNotificationService.scheduleHabitNotification(updatedHabit);
              console.log(`✅ [RESCHEDULE] Scheduled new notification for: ${updatedHabit.title} at ${timeString}`);
            } else {
              console.log(`⏭️ [RESCHEDULE] Skipping scheduling - habit inactive or no notification time`);
              console.log(`⏭️ [RESCHEDULE] Details: is_active=${updatedHabit.is_active}, notification_time="${updatedHabit.notification_time}"`);
            }
            
          } catch (notificationError) {
            console.error('❌ [RESCHEDULE] Error rescheduling notifications:', notificationError);
            console.error('❌ [RESCHEDULE] Error type:', notificationError?.constructor?.name);
            console.error('❌ [RESCHEDULE] Error message:', notificationError?.message);
            console.error('❌ [RESCHEDULE] Full error:', notificationError);
            // Don't throw - notification failure shouldn't break habit update
          }
        } else {
          console.log(`⏭️ [RESCHEDULE] No notification_time on updated habit - can't reschedule`);
        }
      } else {
        console.log(`⏭️ [RESCHEDULE] No rescheduling needed - no trigger fields changed`);
      }
      
    } catch (error) {
      console.error('❌ [RESCHEDULE] Error updating habit:', error);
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
      try {
        const { nativeNotificationService } = await import('@/services/nativeNotifications');
        await nativeNotificationService.cancelHabitNotification(habitId);
        console.log(`Cancelled notifications for deleted habit ID: ${habitId}`);
      } catch (error) {
        console.error('Error cancelling notifications for deleted habit:', error);
      }
    }
  };

  return {
    updateHabit,
    deleteHabit
  };
};
