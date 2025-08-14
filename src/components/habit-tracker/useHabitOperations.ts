import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Habit } from './types';
import { formatTime12Hour } from './utils';
import { useNativeNotifications } from '@/hooks/useNativeNotifications';

export const useHabitOperations = () => {
  const { scheduleHabitNotification, cancelHabitNotifications } = useNativeNotifications();
  const { toast } = useToast();

  const updateHabit = useCallback(async (habitId: string, updates: Partial<Habit>) => {
    try {
      const { error, data } = await supabase
        .from('habits')
        .update(updates)
        .eq('id', habitId)
        .select();

      if (error) throw new Error(`Failed to update habit: ${error.message}`);
      if (!data || !data[0]) throw new Error('No data returned from habit update');

      const updatedHabit = data[0];
      
      // Reschedule notifications if needed
      if (updatedHabit.notification_time && updatedHabit.is_active) {
        try {
          await cancelHabitNotifications(updatedHabit.id);
          const timeString = updatedHabit.notification_time;
          await scheduleHabitNotification(updatedHabit, timeString);
        } catch (notificationError) {
          console.error('Error rescheduling notifications:', notificationError);
        }
      }
      
      return updatedHabit;
    } catch (error) {
      console.error('Error updating habit:', error);
      throw error;
    }
  }, [scheduleHabitNotification, cancelHabitNotifications]);

  const deleteHabit = useCallback(async (habitId: string) => {
    try {
      const { error } = await supabase
        .from('habits')
        .delete()
        .eq('id', habitId);

      if (error) throw error;

      // Cancel notifications for deleted habit
      try {
        await cancelHabitNotifications(habitId);
      } catch (notificationError) {
        console.error('Error cancelling notifications for deleted habit:', notificationError);
      }
    } catch (error) {
      console.error('Error deleting habit:', error);
      throw error;
    }
  }, [cancelHabitNotifications]);

  return {
    updateHabit,
    deleteHabit
  };
};