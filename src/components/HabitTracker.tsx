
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
import { NotificationDebugPanel } from './NotificationDebugPanel';
import { Plus, Target, Lock } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";


interface HabitTrackerProps {
  onPaywallTrigger?: () => void;
  showNotificationDebug?: boolean;
}

const HabitTracker = ({ onPaywallTrigger, showNotificationDebug = false }: HabitTrackerProps = {}) => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const { scheduleHabitNotification, permission } = useNotifications();
  const { isSubscribed, isLoading: subscriptionLoading, refreshSubscription } = useSubscription();
  const { toast } = useToast();


  const [isCheckingSubscription, setIsCheckingSubscription] = useState(false);

  const handleAddHabitClick = async () => {
    // Don't trigger paywall while subscription is still loading
    if (subscriptionLoading || isCheckingSubscription) {
      console.log('⏳ HabitTracker: Waiting for subscription check to complete');
      return;
    }
    
    setIsCheckingSubscription(true);
    try {
      // Force refresh both unified service AND context
      console.log('🔄 HabitTracker: Refreshing subscription before adding habit');
      const { unifiedSubscriptionService } = await import('@/services/unifiedSubscriptionService');
      await unifiedSubscriptionService.refreshSubscription();
      await refreshSubscription(true);
      
      // Check premium access after refresh
      const hasAccess = await unifiedSubscriptionService.validatePremiumAccess();
      
      if (!hasAccess && habits.length >= 5) {
        console.log('🚫 HabitTracker: Premium access required, showing paywall');
        onPaywallTrigger?.();
        return;
      }
      
      console.log('✅ HabitTracker: Premium access granted, showing add form');
      setShowAddForm(true);
    } catch (error) {
      console.error('❌ HabitTracker: Error checking subscription:', error);
      toast({
        title: "Error",
        description: "Failed to check subscription status. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCheckingSubscription(false);
    }
  };

  const convertTimeFormat = (time24: string): string => {
    const time24Str = time24.slice(0, 5); // "HH:MM"
    const [hours, minutes] = time24Str.split(':').map(Number);
    const hour12 = hours % 12 || 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const scheduleNotifications = async (habitsList: Habit[]) => {
    try {
      console.log('🔔 [DEBUG] ===== NOTIFICATION SCHEDULING DEBUG =====');
      console.log('🔔 [DEBUG] Total habits received:', habitsList.length);
      console.log('🔔 [DEBUG] Today is:', new Date().toISOString().split('T')[0]);
      
      // Log all habits with details
      habitsList.forEach((habit, index) => {
        console.log(`🔔 [DEBUG] Habit ${index + 1}: "${habit.title}"`);
        console.log(`  - ID: ${habit.id}`);
        console.log(`  - Due date: ${habit.next_due_date}`);
        console.log(`  - Notification time: ${habit.notification_time || 'NONE'}`);
        console.log(`  - Is active: ${habit.is_active}`);
      });
      
      const { nativeNotificationService } = await import('@/services/nativeNotifications');
      
      // Request permissions first
      console.log('🔔 [SIMPLE] Requesting notification permissions...');
      const hasPermission = await nativeNotificationService.requestPermission();
      console.log('🔔 [SIMPLE] Permission result:', hasPermission);
      
      if (!hasPermission) {
        console.log('🔔 [SIMPLE] Permission denied, showing toast');
        toast({
          title: "Notification Permission Needed",
          description: "Enable notifications to get reminders for your habits.",
          variant: "default",
        });
        return;
      }
      
      // Cancel all existing notifications first
      await nativeNotificationService.cancelAllNotifications();
      console.log('🔔 [SIMPLE] Cancelled all existing notifications');
      
      let successCount = 0;
      let errorCount = 0;
      let skippedCount = 0;
      let filteredOutCount = 0;
      let pastDueCount = 0;
      
      // Calculate dates for filtering
      const today = new Date();
      const todayString = today.toISOString().split('T')[0];
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      
      console.log('🔔 [DEBUG] Date filtering:');
      console.log(`  - Today: ${todayString}`);
      console.log(`  - Seven days from now: ${sevenDaysFromNow.toISOString().split('T')[0]}`);
      
      for (let i = 0; i < habitsList.length; i++) {
        const habit = habitsList[i];
        console.log(`\n🔔 [PROCESS ${i+1}/${habitsList.length}] Processing habit: "${habit.title}"`);
        console.log(`🔔 [PROCESS ${i+1}] ID: ${habit.id}`);
        console.log(`🔔 [PROCESS ${i+1}] Notification time: ${habit.notification_time}`);
        console.log(`🔔 [PROCESS ${i+1}] Due date: ${habit.next_due_date}`);
        console.log(`🔔 [PROCESS ${i+1}] Is active: ${habit.is_active}`);
        
        // Skip inactive habits (completed habits)
        if (!habit.is_active) {
          console.log(`⏭️ [SKIP ${i+1}] Habit is inactive (completed)`);
          skippedCount++;
          continue;
        }
        
        if (!habit.notification_time) {
          console.log(`⏭️ [SKIP ${i+1}] No notification time set`);
          skippedCount++;
          continue;
        }
        
        // CRITICAL: Only schedule habits due today or in the future
        if (habit.next_due_date < todayString) {
          console.log(`📅 [SKIP ${i+1}] Habit is past due: ${habit.next_due_date} < ${todayString}`);
          pastDueCount++;
          continue;
        }
        
        // Optional: Skip habits more than 30 days in future to avoid excessive scheduling
        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
        if (habit.next_due_date > thirtyDaysFromNow.toISOString().split('T')[0]) {
          console.log(`📅 [SKIP ${i+1}] Habit is too far in future: ${habit.next_due_date}`);
          filteredOutCount++;
          continue;
        }
        
        const timeString = convertTimeFormat(habit.notification_time);
        console.log(`🔥 [ATTEMPT ${i+1}] Converting time: ${habit.notification_time} -> ${timeString}`);
        console.log(`🔥 [ATTEMPT ${i+1}] About to call scheduleHabitNotification`);
        console.log(`🔥 [ATTEMPT ${i+1}] Service available:`, !!nativeNotificationService);
        
        try {
          console.log(`🔥 [CALLING ${i+1}] scheduleHabitNotification with:`);
          console.log(`  - habit title: "${habit.title}"`);
          console.log(`  - timeString: "${timeString}"`);
          console.log(`  - habitId: "${habit.id}"`);
          
          const result = await nativeNotificationService.scheduleHabitNotification(habit, timeString);
          console.log(`✅ [SUCCESS ${i+1}] Scheduled: ${habit.title}, result:`, result);
          successCount++;
        } catch (error) {
          console.error(`❌ [ERROR ${i+1}] Failed to schedule ${habit.title}:`);
          console.error(`❌ [ERROR ${i+1}] Error type:`, error?.constructor?.name || 'Unknown');
          console.error(`❌ [ERROR ${i+1}] Error message:`, error?.message || 'No message');
          console.error(`❌ [ERROR ${i+1}] Error stack:`, error?.stack || 'No stack');
          console.error(`❌ [ERROR ${i+1}] Full error object:`, error);
          errorCount++;
        }
        
        // Add small delay between scheduling attempts to avoid overwhelming the system
        if (i < habitsList.length - 1) {
          console.log(`⏱️ [DELAY ${i+1}] Waiting 100ms before next habit...`);
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
      
      console.log('\n🔔 [SUMMARY] ===== SCHEDULING SUMMARY =====');
      console.log(`✅ Successfully scheduled: ${successCount}`);
      console.log(`❌ Failed to schedule: ${errorCount}`);
      console.log(`⏭️ Skipped (no time): ${skippedCount}`);
      console.log(`📅 Skipped (past due): ${pastDueCount}`);
      console.log(`📅 Skipped (>7 days): ${filteredOutCount}`);
      console.log(`📊 Total habits processed: ${habitsList.length}`);
      console.log('🔔 [SUMMARY] ===== END SUMMARY =====\n');
      
      if (errorCount > 0) {
        console.warn(`⚠️ [WARNING] ${errorCount} habits failed to schedule. Check individual error logs above.`);
      }
    } catch (error) {
      console.error('❌ [SIMPLE] Error in scheduleNotifications:', error);
    }
  };

  // Notifications are handled entirely by this component

  // Listen for notification delivery messages from notification handler
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.data.type === 'NOTIFICATION_DELIVERED') {
        const { habitTitle, habitId, dueDate } = event.data;
        console.log(`Notification delivered for: ${habitTitle} on ${dueDate}`);
        
        // Optional: Refresh habits data to show updated status
        // This can help ensure the UI reflects any background changes
        if (habitId) {
          loadHabits();
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const loadHabits = async (retryCount = 0) => {
    console.log('🔄 [HABIT TRACKER] loadHabits called with retryCount:', retryCount);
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

      // Calculate today's date string for filtering
      const today = new Date();
      const todayString = today.toISOString().split('T')[0];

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
        // Show all habits - both active and completed stay visible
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
      
      // DEBUG: Always try to schedule notifications and log everything
      console.log('🔥 [CRITICAL DEBUG] About to check scheduling conditions:');
      console.log('🔥 [CRITICAL DEBUG] retryCount:', retryCount);
      console.log('🔥 [CRITICAL DEBUG] habitsList.length:', habitsList.length);
      console.log('🔥 [CRITICAL DEBUG] retryCount === 0:', retryCount === 0);
      console.log('🔥 [CRITICAL DEBUG] habitsList.length > 0:', habitsList.length > 0);
      console.log('🔥 [CRITICAL DEBUG] Will schedule?', retryCount === 0 && habitsList.length > 0);
      
      if (retryCount === 0 && habitsList.length > 0) {
        console.log('📱 [HABIT TRACKER] Attempting to schedule notifications for', habitsList.length, 'habits');
        console.log('📱 [HABIT TRACKER] Habits with notification times:', habitsList.filter(h => h.notification_time));
        scheduleNotifications(habitsList);
      } else {
        console.log('📱 [HABIT TRACKER] Skipping notification scheduling:', { retryCount, habitsLength: habitsList.length });
      }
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
    console.log('🏠 [HABIT TRACKER] Component mounted, loading habits and completions');
    loadHabits();
    loadCompletions();
  }, []); // Simple - load data once when component mounts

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

  // Handle paywall closure and refresh subscription status
  const handlePaywallClose = async () => {
    console.log('🔄 HabitTracker: Paywall closed, refreshing subscription status');
    try {
      const { unifiedSubscriptionService } = await import('@/services/unifiedSubscriptionService');
      await unifiedSubscriptionService.refreshSubscription();
      console.log('✅ HabitTracker: Unified service refreshed after paywall close');
      
      // Refresh the subscription context multiple times to ensure update
      await refreshSubscription(true);
      console.log('✅ HabitTracker: Context refreshed after paywall close');
      
      // Additional refresh with delays to handle any async timing issues
      setTimeout(async () => {
        try {
          await refreshSubscription(true);
          console.log('✅ HabitTracker: Second context refresh completed');
        } catch (error) {
          console.error('❌ HabitTracker: Second refresh failed:', error);
        }
      }, 500);
      
      setTimeout(async () => {
        try {
          await refreshSubscription(true);
          console.log('✅ HabitTracker: Third context refresh completed');
        } catch (error) {
          console.error('❌ HabitTracker: Third refresh failed:', error);
        }
      }, 2000);
    } catch (error) {
      console.error('❌ HabitTracker: Failed to refresh subscription after paywall close:', error);
    }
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
            <div className="space-y-2">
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

      {/* Notification Debug Panel */}
      {showNotificationDebug && (
        <div className="mt-6">
          <NotificationDebugPanel />
        </div>
      )}
    </div>
  );
};

export default HabitTracker;
