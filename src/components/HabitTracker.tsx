
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Habit, HabitCompletion } from './habit-tracker/types';
import { useHabitCompletion } from './habit-tracker/useHabitCompletion';
import { useHabitOperations } from './habit-tracker/useHabitOperations';
import { useNotifications } from '@/hooks/useNotifications';
import { useSubscription } from '@/contexts/SubscriptionContext';
import HabitCard from './habit-tracker/HabitCard';
import AddHabitForm from './habit-tracker/AddHabitForm';
import { Plus, Target, Lock } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

interface HabitTrackerProps {
  onPaywallTrigger?: () => void;
}

const HabitTracker = ({ onPaywallTrigger }: HabitTrackerProps = {}) => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const { scheduleHabitNotification, permission } = useNotifications();
  const { isSubscribed, isLoading: subscriptionLoading } = useSubscription();
  const { toast } = useToast();

  // Debug logging
  console.log('HabitTracker render - isSubscribed:', isSubscribed, 'subscriptionLoading:', subscriptionLoading, 'habits.length:', habits.length);

  const handleAddHabitClick = () => {
    // Don't trigger paywall while subscription is still loading
    if (subscriptionLoading) {
      return;
    }
    
    if (!isSubscribed && habits.length >= 5) {
      onPaywallTrigger?.();
      return;
    }
    setShowAddForm(true);
  };

  const convertTimeFormat = (time24: string): string => {
    const time24Str = time24.slice(0, 5); // "HH:MM"
    const [hours, minutes] = time24Str.split(':').map(Number);
    const hour12 = hours % 12 || 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const scheduleNotifications = async (habitsList: Habit[]) => {
    if (!habitsList || habitsList.length === 0) {
      console.log('No habits to schedule notifications for');
      return;
    }
    
    console.log('Attempting to schedule notifications for', habitsList.length, 'habits, permission:', permission);
    
    // CRITICAL: Helper to check if habit should have notifications
    const shouldHaveNotifications = (habit: Habit): boolean => {
      // Don't schedule notifications for inactive habits
      if (!habit.is_active) {
        return false;
      }
      
      // Don't schedule notifications for future habits (not started yet)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const startDate = new Date(habit.start_date);
      startDate.setHours(0, 0, 0, 0);
      
      // Only schedule if habit started today or in the past
      return startDate <= today;
    };
    
    // CRITICAL: Get existing notifications and cancel invalid ones
    try {
      const { nativeNotificationService } = await import('@/services/nativeNotifications');
      const pending = await nativeNotificationService.getAllPendingNotifications();
      console.log(`Found ${pending.length} existing notifications`);
      
      // Cancel notifications for inactive or future habits
      for (const habit of habitsList) {
        if (!shouldHaveNotifications(habit)) {
          const reason = !habit.is_active ? 'inactive' : 'future start date';
          console.log(`🗑️ Cancelling notification for ${reason} habit: "${habit.title}" (active: ${habit.is_active}, start: ${habit.start_date})`);
          await nativeNotificationService.cancelHabitNotification(habit.title);
        }
      }
      
      // Get updated pending notifications after cleanup
      const updatedPending = await nativeNotificationService.getAllPendingNotifications();
      const existingNotifications = new Set();
      updatedPending.forEach(notif => {
        if (notif.extra?.habitTitle) {
          existingNotifications.add(notif.extra.habitTitle);
        }
      });
      console.log('Active notifications after cleanup:', Array.from(existingNotifications));
      
      // Only schedule for habits that should have notifications AND don't already have them
      for (const habit of habitsList) {
        if (!shouldHaveNotifications(habit)) {
          const reason = !habit.is_active ? 'inactive' : 'future start date';
          console.log(`⏩ Skipping ${reason} habit: "${habit.title}" (active: ${habit.is_active}, start: ${habit.start_date})`);
          continue;
        }
        
        if (habit.notification_time && !existingNotifications.has(habit.title)) {
          try {
            const time12 = convertTimeFormat(habit.notification_time);
            console.log(`📅 Scheduling notification for ACTIVE habit: "${habit.title}" at ${time12}`);
            await scheduleHabitNotification(habit.title, time12);
            console.log(`✅ Successfully scheduled notification for "${habit.title}"`);
          } catch (error) {
            console.error('❌ Error scheduling notification for habit:', habit.title, error);
          }
        } else if (existingNotifications.has(habit.title)) {
          console.log(`✨ Habit "${habit.title}" already has notification scheduled - skipping`);
        } else {
          console.log(`⚠️ Habit "${habit.title}" has no notification time set`);
        }
      }
    } catch (error) {
      console.error('Error managing habit notifications:', error);
    }
    
    console.log('Finished scheduling notifications');
  };

  const loadHabits = async (retryCount = 0) => {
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
        .select(`
          id,
          title,
          description,
          frequency,
          notification_time,
          is_active,
          created_at,
          next_due_date,
          start_date,
          streak_count,
          generation_count,
          parent_habit_id,
          original_habit_id
        `)
        .eq('user_id', session.user.id)
        .eq('is_active', true) // Only load active habits
        .order('created_at', { ascending: false }); // Single sort for better performance

      if (error) {
        console.error('Error loading habits:', error);
        
        // Retry on network errors
        if (error.message.includes('Failed to fetch') && retryCount < 3) {
          console.log(`Retrying habit load (attempt ${retryCount + 1}/3)...`);
          setTimeout(() => loadHabits(retryCount + 1), 1000 * (retryCount + 1));
          return;
        }
        
        toast({
          title: "Error loading habits",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      console.log('Loaded habits:', data?.length || 0, 'habits');
      const habitsList = data || [];
      setHabits(habitsList);
      
      // CRITICAL FIX: Delay notification scheduling to ensure permissions are fully processed
      // Schedule notifications in the background with proper delay for Android
      setTimeout(() => {
        console.log('Starting notification scheduling with delay...');
        scheduleNotifications(habitsList);
      }, 2000); // Increased delay to 2 seconds for Android permission processing
    } catch (error) {
      console.error('Error loading habits:', error);
      
      // Retry on network errors
      if (error.message?.includes('Failed to fetch') && retryCount < 3) {
        console.log(`Retrying habit load (attempt ${retryCount + 1}/3)...`);
        setTimeout(() => loadHabits(retryCount + 1), 1000 * (retryCount + 1));
        return;
      }
      
      toast({
        title: "Error loading habits",
        description: "Network error. Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      if (retryCount === 0) {
        setIsLoading(false);
      }
    }
  };

  const loadCompletions = async (retryCount = 0) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        setCompletions([]);
        return;
      }

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const thirtyDaysAgoISO = thirtyDaysAgo.toISOString();

      const completionsQuery = await supabase
        .from('habit_completions')
        .select('id, habit_id, completed_at')
        .gte('completed_at', thirtyDaysAgoISO)
        .order('completed_at', { ascending: false }); // Use index for sorting

      if (completionsQuery.error) {
        console.error('Error loading completions:', completionsQuery.error);
        
        // Retry on network errors
        if (completionsQuery.error.message?.includes('Failed to fetch') && retryCount < 3) {
          console.log(`Retrying completions load (attempt ${retryCount + 1}/3)...`);
          setTimeout(() => loadCompletions(retryCount + 1), 1000 * (retryCount + 1));
          return;
        }
        return;
      }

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
      
      // Retry on network errors
      if (error.message?.includes('Failed to fetch') && retryCount < 3) {
        console.log(`Retrying completions load (attempt ${retryCount + 1}/3)...`);
        setTimeout(() => loadCompletions(retryCount + 1), 1000 * (retryCount + 1));
        return;
      }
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
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="relative">
          <div className="w-6 h-6 border-2 border-violet-200 rounded-full animate-spin border-t-violet-500"></div>
        </div>
      </div>
    );
  }

  if (habits.length === 0 && !showAddForm) {
    return (
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center space-y-3 max-w-md w-full">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-100 to-purple-200 dark:from-violet-900/30 dark:to-purple-900/30 rounded-xl flex items-center justify-center mx-auto">
              <Target className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <p className="text-slate-600 dark:text-slate-300 !text-xs !font-medium">
              No habits yet
            </p>
            <p className="text-slate-500 dark:text-slate-400 !text-xs">
              Create some goals first to generate personalized habits, or add custom habits below
            </p>
            <Button
              onClick={handleAddHabitClick}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg px-4 py-2 text-sm"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Custom Habit
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 space-y-3 sm:space-y-4">
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h1 className="!text-base sm:!text-base !font-bold text-foreground leading-tight">
            Your Habits
          </h1>
          <p className="!text-xs text-muted-foreground mt-0.5">
            Track your daily progress
          </p>
        </div>
         {!showAddForm && (
           <Button
             onClick={handleAddHabitClick}
             disabled={subscriptionLoading}
              className={`flex-shrink-0 ${(!isSubscribed && habits.length >= 5 && !subscriptionLoading)
                ? "bg-gradient-to-r from-muted to-muted hover:from-muted hover:to-muted text-foreground rounded-lg px-2.5 py-2 text-xs sm:text-sm" 
                : "bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-lg px-2.5 py-2 text-xs sm:text-sm"
              }`}
            >
              {(!isSubscribed && habits.length >= 5 && !subscriptionLoading) ? <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mr-1" /> : <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 sm:mr-1" />}
              <span className="hidden sm:inline whitespace-nowrap ml-1">{(!isSubscribed && habits.length >= 5 && !subscriptionLoading) ? "Upgrade for More" : "Add Habit"}</span>
              <span className="sm:hidden ml-1">{(!isSubscribed && habits.length >= 5 && !subscriptionLoading) ? "Upgrade" : "Add"}</span>
            </Button>
         )}
      </div>

      {showAddForm && (
        <div>
          <AddHabitForm 
            onClose={() => setShowAddForm(false)}
            onHabitAdded={handleHabitAdded}
          />
        </div>
      )}

      <div className="bg-card rounded-lg border border-border overflow-hidden shadow-sm">
        {habits.map((habit, index) => (
          <div 
            key={habit.id}
            className="animate-fade-in"
            style={{ animationDelay: `${index * 30}ms` }}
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
