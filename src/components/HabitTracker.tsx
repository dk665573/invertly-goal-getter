
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './habit-tracker/types';
import { useHabitCompletion } from './habit-tracker/useHabitCompletion';
import { useHabitOperations } from './habit-tracker/useHabitOperations';
import { useNotifications } from '@/hooks/useNotifications';
import HabitCard from './habit-tracker/HabitCard';
import AddHabitForm from './habit-tracker/AddHabitForm';
import { Plus, Target } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

const HabitTracker = () => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const { scheduleHabitNotification, permission } = useNotifications();
  const { toast } = useToast();

  const convertTimeFormat = (time24: string): string => {
    const time24Str = time24.slice(0, 5); // "HH:MM"
    const [hours, minutes] = time24Str.split(':').map(Number);
    const hour12 = hours % 12 || 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const scheduleNotifications = async (habitsList: Habit[]) => {
    if (permission !== 'granted' || !habitsList) return;
    
    for (const habit of habitsList) {
      if (habit.notification_time) {
        try {
          const time12 = convertTimeFormat(habit.notification_time);
          await scheduleHabitNotification(habit.title, time12);
        } catch (error) {
          console.error('Error scheduling notification for habit:', habit.title, error);
        }
      }
    }
  };

  const loadHabits = async () => {
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('Session error:', sessionError);
        setIsLoading(false);
        return;
      }

      if (!session?.user) {
        console.log('No authenticated user');
        setHabits([]);
        setIsLoading(false);
        return;
      }

      console.log('Loading habits for user:', session.user.id);

      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .eq('user_id', session.user.id)
        .order('next_due_date', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error loading habits:', error);
        toast({
          title: "Error loading habits",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      console.log('Loaded habits:', data);
      const habitsList = data || [];
      setHabits(habitsList);
      
      // Schedule notifications separately to avoid type issues
      await scheduleNotifications(habitsList);
    } catch (error) {
      console.error('Error loading habits:', error);
      toast({
        title: "Error loading habits",
        description: "Failed to load habits. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadCompletions = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        setCompletions([]);
        return;
      }

      // Calculate 30 days ago
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const thirtyDaysAgoISO = thirtyDaysAgo.toISOString();

      // Simplify query to avoid TypeScript issues
      const completionsQuery = await supabase
        .from('habit_completions')
        .select('id, habit_id, completed_at')
        .gte('completed_at', thirtyDaysAgoISO);

      if (completionsQuery.error) {
        console.error('Error loading completions:', completionsQuery.error);
        return;
      }

      // Manually map the data to avoid type inference issues
      const mappedCompletions: HabitCompletion[] = [];
      if (completionsQuery.data) {
        for (const item of completionsQuery.data) {
          mappedCompletions.push({
            id: item.id,
            habit_id: item.habit_id,
            completed_at: item.completed_at
          });
        }
      }

      setCompletions(mappedCompletions);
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

  const handleHabitAdded = () => {
    loadHabits();
    loadCompletions();
    setShowAddForm(false);
    toast({
      title: "Habit added!",
      description: "Your new habit has been saved successfully.",
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="relative">
          <div className="w-8 h-8 border-2 border-violet-200 rounded-full animate-spin border-t-violet-500"></div>
        </div>
      </div>
    );
  }

  if (habits.length === 0 && !showAddForm) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-12 h-12 bg-gradient-to-br from-violet-100 to-purple-200 dark:from-violet-900/30 dark:to-purple-900/30 rounded-2xl flex items-center justify-center mx-auto">
            <Target className="text-xl text-violet-600 dark:text-violet-400" />
          </div>
          <p className="text-slate-600 dark:text-slate-300 text-lg font-medium">
            No habits yet
          </p>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Create some goals first to generate personalized habits, or add custom habits below
          </p>
          <Button
            onClick={() => setShowAddForm(true)}
            className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl px-6 py-3"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Custom Habit
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Your Habits
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Track your daily progress
          </p>
        </div>
        {!showAddForm && (
          <Button
            onClick={() => setShowAddForm(true)}
            className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-xl px-4 py-2"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Habit
          </Button>
        )}
      </div>

      {showAddForm && (
        <AddHabitForm 
          onClose={() => setShowAddForm(false)}
          onHabitAdded={handleHabitAdded}
        />
      )}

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

  async function loadCompletions() {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        setCompletions([]);
        return;
      }

      // Calculate 30 days ago
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const thirtyDaysAgoISO = thirtyDaysAgo.toISOString();

      // Simplify query to avoid TypeScript issues
      const completionsQuery = await supabase
        .from('habit_completions')
        .select('id, habit_id, completed_at')
        .gte('completed_at', thirtyDaysAgoISO);

      if (completionsQuery.error) {
        console.error('Error loading completions:', completionsQuery.error);
        return;
      }

      // Manually map the data to avoid type inference issues
      const mappedCompletions: HabitCompletion[] = [];
      if (completionsQuery.data) {
        for (const item of completionsQuery.data) {
          mappedCompletions.push({
            id: item.id,
            habit_id: item.habit_id,
            completed_at: item.completed_at
          });
        }
      }

      setCompletions(mappedCompletions);
    } catch (error) {
      console.error('Error loading completions:', error);
    }
  }
};

export default HabitTracker;
