
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './types';
import { convertTo24Hour } from './utils';

export const useHabitOperations = (
  setHabits: React.Dispatch<React.SetStateAction<Habit[]>>,
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>
) => {
  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    console.log('🔄 updateHabit called with updates:', updates);
    
    // Convert 12-hour time to 24-hour if notification_time is being updated
    const processedUpdates = { ...updates };
    if (updates.notification_time && updates.notification_time.includes(' ')) {
      processedUpdates.notification_time = convertTo24Hour(updates.notification_time) + ':00';
    }

    console.log('🔄 Processed updates being sent to Supabase:', processedUpdates);

    const { error, data } = await supabase
      .from('habits')
      .update(processedUpdates)
      .eq('id', habitId)
      .select();

    console.log('🔄 Supabase update result:', { error, data });

    if (!error) {
      setHabits(prev => prev.map(h => 
        h.id === habitId ? { ...h, ...processedUpdates } : h
      ));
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
