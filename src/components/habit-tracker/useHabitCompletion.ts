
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

  const showMilestoneToast = (streakCount: number) => {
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

      toast({
        title: "Milestone Achieved! 🎉",
        description: messages[streakCount as keyof typeof messages],
        duration: 5000,
      });
    }
  };

  const getStreakCount = (habitId: string) => {
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return 0;

    // Get all completions for this habit and its parent/children
    const parentId = habit.parent_habit_id || habitId;
    const habitFamily = habits.filter(h => 
      h.id === parentId || 
      h.parent_habit_id === parentId || 
      h.id === habitId
    ).map(h => h.id);

    const habitCompletions = completions
      .filter(c => habitFamily.includes(c.habit_id))
      .map(c => ({
        ...c,
        date: new Date(c.completed_at).toDateString()
      }))
      .sort((a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime());

    // Remove duplicates (same day completions)
    const uniqueCompletions = habitCompletions.filter((completion, index, arr) => 
      index === 0 || completion.date !== arr[index - 1].date
    );

    let streak = 0;
    const today = new Date().toDateString();
    const currentTime = new Date();
    
    for (let i = 0; i < uniqueCompletions.length; i++) {
      const completionDate = new Date(uniqueCompletions[i].completed_at);
      const expectedDate = new Date(currentTime);
      expectedDate.setDate(currentTime.getDate() - streak);
      
      // Check if this completion is for the expected day in the streak
      if (completionDate.toDateString() === expectedDate.toDateString()) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  };

  const toggleHabitCompletion = async (habitId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const existingCompletion = completions.find(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(today)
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
          // Mark current habit as completed by setting is_active to false
          await supabase
            .from('habits')
            .update({ is_active: false })
            .eq('id', habitId);

          // Create new habit for the next occurrence
          const nextDueDate = await calculateNextDueDate(habit);
          if (nextDueDate) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
              await supabase
                .from('habits')
                .insert({
                  user_id: session.user.id,
                  title: habit.title,
                  description: habit.description,
                  frequency: habit.frequency,
                  notification_time: habit.notification_time,
                  start_date: nextDueDate,
                  next_due_date: nextDueDate,
                  parent_habit_id: habit.parent_habit_id || habit.id,
                  generation_count: (habit.generation_count || 1) + 1,
                  is_active: true
                });
            }
          }

          // Show completion toast with animation
          toast({
            title: "Well done! ✨",
            description: `You completed "${habit.title}"! Keep up the great work!`,
            duration: 3000,
          });

          // Check for milestone and show congratulations
          const newStreakCount = getStreakCount(habitId) + 1;
          setTimeout(() => showMilestoneToast(newStreakCount), 1000);

          // Refresh habits to update the display
          loadHabits();
        }
      }
    }

    setCompletingHabit(null);
  };

  const isHabitCompletedToday = (habitId: string) => {
    const today = new Date().toISOString().split('T')[0];
    return completions.some(c => 
      c.habit_id === habitId && 
      c.completed_at.startsWith(today)
    );
  };

  return {
    completingHabit,
    toggleHabitCompletion,
    isHabitCompletedToday,
    getStreakCount
  };
};
