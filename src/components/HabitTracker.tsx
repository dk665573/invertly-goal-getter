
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
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-6">
          <div className="relative">
            <div className="w-12 h-12 border-4 border-gray-200 rounded-full animate-spin border-t-blue-500 mx-auto"></div>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-gray-900">Loading your habits</h3>
            <p className="text-sm text-gray-500">Just a moment...</p>
          </div>
        </div>
      </div>
    );
  }

  if (habits.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-6 max-w-md">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex items-center justify-center mx-auto">
            <div className="text-2xl">🎯</div>
          </div>
          <div className="space-y-3">
            <h3 className="text-xl font-semibold text-gray-900">No habits yet</h3>
            <p className="text-gray-600 leading-relaxed">
              Create some goals first, and we'll help you generate personalized habits to achieve them.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/30 to-indigo-50/40 rounded-3xl border border-gray-100/50 backdrop-blur-sm">
        <div className="absolute inset-0 bg-grid-gray-100/50 [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]"></div>
        <div className="relative p-8">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/25">
              <div className="text-white text-xl">🏆</div>
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Daily Habits</h2>
              <p className="text-gray-600 leading-relaxed">
                Build consistency through small daily actions. Every completion brings you closer to your goals.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {habits.map((habit, index) => (
          <div 
            key={habit.id}
            className="animate-fade-in"
            style={{ animationDelay: `${index * 100}ms` }}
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
