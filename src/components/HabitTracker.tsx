
import React, { useState, useEffect } from 'react';
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './habit-tracker/types';
import { useHabitCompletion } from './habit-tracker/useHabitCompletion';
import { useHabitOperations } from './habit-tracker/useHabitOperations';
import HabitCard from './habit-tracker/HabitCard';

const HabitTracker = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
  }, []);

  const {
    completingHabit,
    toggleHabitCompletion,
    isHabitCompletedToday,
    getStreakCount
  } = useHabitCompletion(habits, completions, setCompletions, loadHabits);

  const { updateHabit, deleteHabit } = useHabitOperations(setHabits, setCompletions);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-600">Loading your habits...</p>
        </div>
      </div>
    );
  }

  if (habits.length === 0) {
    return (
      <div className="text-center py-12 space-y-4">
        <div className="text-4xl mb-4">🎯</div>
        <h3 className="text-xl font-semibold text-gray-800">No Habits Yet</h3>
        <p className="text-gray-600 max-w-md mx-auto">
          Create some goals first, and we'll help you generate habits to achieve them!
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-6 rounded-3xl border border-green-100">
        <h2 className="text-2xl font-semibold text-gray-800 mb-2">🏆 Your Daily Habits</h2>
        <p className="text-sm text-gray-600">
          Track your daily progress and build lasting habits. Consistency is key!
        </p>
      </div>

      <div className="grid gap-4">
        {habits.map((habit) => (
          <HabitCard
            key={habit.id}
            habit={habit}
            isCompleted={isHabitCompletedToday(habit.id)}
            isCompleting={completingHabit === habit.id}
            streakCount={getStreakCount(habit.id)}
            onToggleCompletion={toggleHabitCompletion}
            onUpdateHabit={updateHabit}
            onDeleteHabit={deleteHabit}
          />
        ))}
      </div>
    </div>
  );
};

export default HabitTracker;
