
import React, { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './habit-tracker/types';
import { useHabitCompletion } from './habit-tracker/useHabitCompletion';
import { useHabitOperations } from './habit-tracker/useHabitOperations';
import { useNotifications } from '@/hooks/useNotifications';
import HabitCard from './habit-tracker/HabitCard';

const HabitTracker = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { scheduleHabitNotification, permission } = useNotifications();

  const loadHabits = async () => {
    try {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .order('next_due_date', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading habits:', error);
        return;
      }

      setHabits(data || []);
      
      // Schedule notifications for all habits if permission is granted
      if (permission === 'granted' && data) {
        data.forEach(habit => {
          if (habit.notification_time) {
            // Convert 24-hour format back to 12-hour format for the notification service
            const time24 = habit.notification_time.slice(0, 5); // "HH:MM"
            const [hours, minutes] = time24.split(':').map(Number);
            let hour12 = hours % 12 || 12;
            const ampm = hours >= 12 ? 'PM' : 'AM';
            const time12 = `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
            
            scheduleHabitNotification(habit.title, time12);
          }
        });
      }
    } catch (error) {
      console.error('Error loading habits:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadCompletions = async () => {
    try {
      const { data, error } = await supabase
        .from('habit_completions')
        .select('*')
        .gte('completed_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (error) {
        console.error('Error loading completions:', error);
        return;
      }

      setCompletions(data || []);
    } catch (error) {
      console.error('Error loading completions:', error);
    }
  };

  useEffect(() => {
    loadHabits();
    loadCompletions();
  }, [permission]);

  const {
    completingHabit,
    toggleHabitCompletion,
    isHabitCompletedToday,
    getStreakCount
  } = useHabitCompletion(habits, completions, setCompletions, loadHabits);

  const { updateHabit, deleteHabit } = useHabitOperations(setHabits, setCompletions);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="w-8 h-8 border-2 border-violet-200 rounded-full animate-spin border-t-violet-500"></div>
        </div>
      </div>
    );
  }

  if (habits.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-12 h-12 bg-gradient-to-br from-violet-100 to-purple-200 rounded-2xl flex items-center justify-center mx-auto">
            <div className="text-xl">🎯</div>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-lg font-medium">
            Create some goals first to generate personalized habits
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="space-y-3">
        {habits.map((habit, index) => (
          <div 
            key={habit.id}
            className="animate-fade-in"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <HabitCard
              habit={habit}
              isCompleted={isHabitCompletedToday(habit.id)}
              isCompleting={completingHabit === habit.id}
              streakCount={getStreakCount(habit.id)}
              onToggleCompletion={toggleHabitCompletion}
              onUpdateHabit={updateHabit}
              onDeleteHabit={deleteHabit}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default HabitTracker;
