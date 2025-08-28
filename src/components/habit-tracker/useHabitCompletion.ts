
import { useState } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/use-toast";
import { Habit, HabitCompletion } from './types';

export const useHabitCompletion = (
  habits: Habit[],
  completions: HabitCompletion[],
  setCompletions: React.Dispatch<React.SetStateAction<HabitCompletion[]>>,
  loadHabits: () => Promise<void>
) => {
  const [completingHabit, setCompletingHabit] = useState<string | null>(null);

  const calculateNextDueDate = async (habit: Habit): Promise<string | null> => {
    try {
      const { data: nextDueDateResult, error: dueDateError } = await supabase
        .rpc('calculate_next_due_date', {
          input_date: habit.next_due_date || habit.start_date,
          frequency: habit.frequency
        });

      if (dueDateError) {
        console.error('Error calculating next due date:', dueDateError);
        return null;
      }

      return nextDueDateResult;
    } catch (error) {
      console.error('Error calculating next due date:', error);
      return null;
    }
  };

  const showMilestoneToast = async (streakCount: number, habitTitle: string) => {
    const milestones = [3, 7, 14, 21, 30, 60, 90, 180, 365];
    if (milestones.includes(streakCount)) {
      const messages = {
        3: "🔥 3 days strong! You're building momentum!",
        7: "🌟 One week down! You're on fire!",
        14: "💪 Two weeks of consistency! Incredible!",
        21: "🏆 21 days! You're forming a solid habit!",
        30: "🎉 One month milestone! You're unstoppable!",
        60: "⭐ 60 days! This is becoming second nature!",
        90: "🚀 90 days! You're a habit master!",
        180: "👑 6 months! You're truly committed!",
        365: "🎊 One full year! You're absolutely amazing!"
      };

      // Always show milestone toasts - they're important achievements!
      toast({
        title: "Milestone Achieved! 🎉",
        description: messages[streakCount as keyof typeof messages],
        duration: 6000, // Longer duration for milestones
      });
    }
  };

  const getStreakCount = (habitId: string) => {
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return 0;

    // Get the original habit ID to count all repetitions
    const originalHabitId = habit.original_habit_id || habit.id;
    
    // Find all habits with the same original_habit_id (including the original)
    const habitFamily = habits.filter(h => 
      h.id === originalHabitId || h.original_habit_id === originalHabitId
    );

    // Get all completions for this habit family
    const familyHabitIds = habitFamily.map(h => h.id);
    const habitCompletions = completions
      .filter(c => familyHabitIds.includes(c.habit_id))
      .sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());

    // Return the highest streak count from the family
    return Math.max(...habitFamily.map(h => h.streak_count || 0), 0);
  };

  const toggleHabitCompletion = async (habitId: string) => {
    const today = new Date();
    const todayString = today.getFullYear() + '-' + (today.getMonth() + 1).toString().padStart(2, '0') + '-' + today.getDate().toString().padStart(2, '0');
    const existingCompletion = completions.find(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(todayString)
    );

    setCompletingHabit(habitId);

    if (existingCompletion) {
      const { error } = await supabase
        .from('habit_completions')
        .delete()
        .eq('id', existingCompletion.id);

      if (!error) {
        setCompletions(prev => prev.filter(c => c.id !== existingCompletion.id));
      }
    } else {
      const { data, error } = await supabase
        .from('habit_completions')
        .insert({ habit_id: habitId })
        .select();

      if (!error && data) {
        setCompletions(prev => [...prev, ...data]);
        
        const habit = habits.find(h => h.id === habitId);
        if (habit) {
          // Update streak count and deactivate the completed habit
          const newStreakCount = (habit.streak_count || 0) + 1;
          await supabase
            .from('habits')
            .update({ 
              streak_count: newStreakCount,
              is_active: false // Deactivate the completed habit
            })
            .eq('id', habitId);

          // Create new habit for the next occurrence
          const nextDueDate = await calculateNextDueDate(habit);
          if (nextDueDate) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
              console.log('Creating new habit for:', habit.title, 'with next due date:', nextDueDate);
              
              // Calculate UTC timestamp for the new habit's notification
              const [hours, minutes] = habit.notification_time.split(':').map(Number);
              const nextDueDateObj = new Date(nextDueDate + 'T00:00:00');
              nextDueDateObj.setHours(hours, minutes, 0, 0);
              const utcTimestamp = nextDueDateObj.toISOString();
              
              const { data: newHabitData, error: newHabitError } = await supabase
                .from('habits')
                .insert({
                  user_id: session.user.id,
                  title: habit.title,
                  description: habit.description,
                  frequency: habit.frequency,
                  notification_time: habit.notification_time,
                  notification_timestamp: utcTimestamp, // Store UTC timestamp
                  start_date: nextDueDate,
                  next_due_date: nextDueDate,
                  parent_habit_id: habit.parent_habit_id || habit.id,
                  generation_count: (habit.generation_count || 1) + 1,
                  is_active: true,
                  streak_count: newStreakCount,
                  original_habit_id: habit.original_habit_id || habit.id
                })
                .select();
              
              if (newHabitError) {
                console.error('Error creating new habit:', newHabitError);
              } else if (newHabitData && newHabitData[0]) {
                console.log('Successfully created new habit:', newHabitData[0]);
                
                // Schedule notification for the new habit occurrence using UTC timestamp
                try {
                  const { nativeNotificationService } = await import('@/services/nativeNotifications');
                  await nativeNotificationService.scheduleHabitNotification(newHabitData[0]);
                  console.log('✅ Scheduled notification for new habit occurrence:', newHabitData[0].title);
                } catch (notificationError) {
                  console.error('❌ Error scheduling notification for new habit occurrence:', notificationError);
                }
              }
            }
          }

          // Check for milestone first (priority over completion toast)
          const isMilestone = [3, 7, 14, 21, 30, 60, 90, 180, 365].includes(newStreakCount);
          
          if (isMilestone) {
            // Show milestone immediately - it takes priority
            showMilestoneToast(newStreakCount, habit.title);
          } else {
            // Random completion messages
            const completionMessages = [
              "Crushed it! 💥",
              "You nailed it! 🔨", 
              "Victory! 🏆",
              "Power move! ⚡️",
              "Level up! 🎮",
              "Nice work! 👏",
              "You did it! 🎉",
              "Way to go! 🚀",
              "Proud of you! 🫶",
              "Yes! Keep it up! ✅",
              "Boom! 💣",
              "High five! ✋",
              "Look at you go! 💃",
              "That's the spirit! 🌟",
              "On fire! 🔥"
            ];
            
            const randomMessage = completionMessages[Math.floor(Math.random() * completionMessages.length)];
            
            // Show completion toast only if no milestone
            toast({
              title: randomMessage,
              description: `You completed "${habit.title}"! Keep up the great work!`,
              duration: 3000,
            });
          }

          // Refresh habits to update the display
          loadHabits();
        }
      }
    }

    setCompletingHabit(null);
  };

  const isHabitCompletedToday = (habitId: string) => {
    const today = new Date();
    const todayString = today.getFullYear() + '-' + (today.getMonth() + 1).toString().padStart(2, '0') + '-' + today.getDate().toString().padStart(2, '0');
    return completions.some(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(todayString)
    );
  };

  return {
    completingHabit,
    toggleHabitCompletion,
    isHabitCompletedToday,
    getStreakCount
  };
};
