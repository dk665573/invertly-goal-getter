import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import GoalInput from '@/components/GoalInput';
import FailureInput from '@/components/FailureInput';
import SuccessEditor from '@/components/SuccessEditor';
import HabitGenerator from '@/components/HabitGenerator';
import GoalHistory from '@/components/GoalHistory';
import HabitTracker from '@/components/HabitTracker';
import Account from '@/components/Account';
import Navigation from '@/components/Navigation';
import AuthModal from '@/components/AuthModal';
import PaywallModal from '@/components/PaywallModal';
import { Plus, Target, CheckCircle2, Beaker, AlertTriangle } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useSubscription } from '@/contexts/SubscriptionContext';
import type { User } from '@supabase/supabase-js';

export interface GoalSession {
  id?: string;
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
  user_id?: string;
}

const Index = () => {
  console.log('🔥 INDEX COMPONENT RENDERING - THIS ALWAYS SHOWS ON REFRESH');
  const [currentView, setCurrentView] = useState<'auth' | 'goals' | 'history' | 'habits' | 'account'>('auth');
  const [currentStep, setCurrentStep] = useState(1);
  const [goal, setGoal] = useState('');
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [goalHistory, setGoalHistory] = useState<GoalSession[]>([]);
  const [habitCount, setHabitCount] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [pendingHabitSave, setPendingHabitSave] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const { planType, isSubscribed, refreshSubscription } = useSubscription();

  // Handle payment success from URL parameters
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const payment = urlParams.get('payment');
    const plan = urlParams.get('plan');
    
    if (payment === 'success' && plan) {
      console.log('Payment success detected, refreshing subscription...');
      // Clear URL parameters
      window.history.replaceState({}, '', window.location.pathname);
      
      // Refresh subscription status
      setTimeout(() => {
        refreshSubscription();
      }, 2000); // Wait 2 seconds for webhook to process
    }
  }, [refreshSubscription]);

  // Handle notification tap navigation
  useEffect(() => {
    const handleNotificationNavigation = (event: MessageEvent) => {
      if (event.data?.type === 'NAVIGATE_TO_HABITS') {
        console.log('Navigating to habits page from notification tap');
        setCurrentView('habits');
      }
    };

    window.addEventListener('message', handleNotificationNavigation);
    return () => window.removeEventListener('message', handleNotificationNavigation);
  }, []);

  // Simple auth initialization - run once
  useEffect(() => {
    console.log('🚀 [DEBUG] App useEffect triggered - this should always show');
    console.log('Initializing app...');
    
    let mounted = true;
    
    const initializeApp = async () => {
      try {
        // Get current session
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!mounted) return;
        
        if (session?.user) {
          console.log('User found, setting up authenticated state');
          setUser(session.user);
          setCurrentView('goals');
          
          // Load data for authenticated user
          loadUserData(session.user.id);
          
          // Schedule notifications for authenticated user
          scheduleNotificationsForUser(session.user.id);
        } else {
          console.log('No user found, showing auth view');
          setUser(null);
          setCurrentView('auth');
          loadLocalHistory();
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('App initialization failed:', error);
        if (mounted) {
          setIsLoading(false);
          setCurrentView('auth');
        }
      }
    };

    // Set up auth listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      
      console.log('Auth state changed:', event);
      
      if (event === 'SIGNED_IN' && session?.user) {
        setUser(session.user);
        setCurrentView('goals');
        setShowAuthModal(false);
        loadUserData(session.user.id);
        scheduleNotificationsForUser(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setCurrentView('auth');
        setGoalHistory([]);
        setHabitCount(0);
        resetFlow();
        loadLocalHistory();
      }
    });

    initializeApp();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []); // No dependencies to prevent re-runs

  const loadUserData = async (userId: string) => {
    try {
      // Load goal history
      const { data: goalData, error: goalError } = await supabase
        .from('goal_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      
      if (!goalError && goalData) {
        const formattedHistory: GoalSession[] = goalData.map(session => ({
          id: session.id,
          goal: session.goal,
          failures: Array.isArray(session.failures) ? session.failures.map(String) : [],
          successes: Array.isArray(session.successes) ? session.successes.map(String) : [],
          date: session.created_at,
          user_id: session.user_id
        }));
        setGoalHistory(formattedHistory);
      }
      
      // Load habit count
      const { count, error: habitError } = await supabase
        .from('habits')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      
      if (!habitError) {
        setHabitCount(count || 0);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const scheduleNotificationsForUser = async (userId: string) => {
    try {
      console.log('🔔 [AUTH] Starting notification scheduling for user:', userId);
      
      // Load habits for notification scheduling
      const { data: habits, error } = await supabase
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
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('🔔 [AUTH] Error loading habits for notifications:', error);
        return;
      }

      const habitsList = habits || [];
      console.log('🔔 [AUTH] Loaded', habitsList.length, 'habits for notification scheduling');

      if (habitsList.length === 0) {
        console.log('🔔 [AUTH] No habits to schedule notifications for');
        return;
      }

      // Import notification service
      const { nativeNotificationService } = await import('@/services/nativeNotifications');
      
      // Request permissions first
      console.log('🔔 [AUTH] Requesting notification permissions...');
      const hasPermission = await nativeNotificationService.requestPermission();
      console.log('🔔 [AUTH] Permission result:', hasPermission);
      
      if (!hasPermission) {
        console.log('🔔 [AUTH] Permission denied, but continuing to debug notification logic');
        // Don't return early - let's see what would be scheduled
      }
      
      // Cancel all existing notifications first
      await nativeNotificationService.cancelAllNotifications();
      console.log('🔔 [AUTH] Cancelled all existing notifications');
      
      let successCount = 0;
      let errorCount = 0;
      let skippedCount = 0;
      
      // Calculate which habits should notify in next 7 days
      const today = new Date();
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(today.getDate() + 7);
      
      const habitsToSchedule = [];
      
      // Convert time format function
      const convertTimeFormat = (time24: string): string => {
        const time24Str = time24.slice(0, 5); // "HH:MM"
        const [hours, minutes] = time24Str.split(':').map(Number);
        const hour12 = hours % 12 || 12;
        const ampm = hours >= 12 ? 'PM' : 'AM';
        return `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
      };
      
      // Process each habit to see if it should notify in next 7 days
      for (const habit of habitsList) {
        if (!habit.notification_time) {
          console.log(`⏭️ [AUTH] Skipping ${habit.title} - no notification time set`);
          skippedCount++;
          continue;
        }
        
        // Calculate if this habit will have any notifications in the next 7 days
        let currentDate = new Date(today);
        let hasNotificationInNext7Days = false;
        
        // Check each day for the next 7 days
        for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
          const checkDate = new Date(today);
          checkDate.setDate(today.getDate() + dayOffset);
          
          // Check if habit is due on this day based on frequency
          const habitStartDate = new Date(habit.start_date || habit.created_at);
          const daysSinceStart = Math.floor((checkDate.getTime() - habitStartDate.getTime()) / (1000 * 60 * 60 * 24));
          
          let isDueOnThisDay = false;
          switch (habit.frequency) {
            case 'daily':
              isDueOnThisDay = daysSinceStart >= 0;
              break;
            case 'weekly':
              isDueOnThisDay = daysSinceStart >= 0 && daysSinceStart % 7 === 0;
              break;
            case 'monthly':
              // Simple monthly check - same day of month
              isDueOnThisDay = checkDate.getDate() === habitStartDate.getDate() && daysSinceStart >= 0;
              break;
            case 'quarterly':
              // Quarterly check - every 3 months on same day
              const monthsSinceStart = (checkDate.getFullYear() - habitStartDate.getFullYear()) * 12 + (checkDate.getMonth() - habitStartDate.getMonth());
              isDueOnThisDay = monthsSinceStart >= 0 && monthsSinceStart % 3 === 0 && checkDate.getDate() === habitStartDate.getDate();
              break;
          }
          
          if (isDueOnThisDay) {
            hasNotificationInNext7Days = true;
            break;
          }
        }
        
        if (hasNotificationInNext7Days) {
          habitsToSchedule.push(habit);
        } else {
          console.log(`📅 [AUTH] Skipping ${habit.title} - no notifications due in next 7 days based on frequency ${habit.frequency}`);
        }
      }
      
      // Limit to 64 notifications for iOS
      const maxNotifications = 64;
      if (habitsToSchedule.length > maxNotifications) {
        console.log(`⚠️ [AUTH] Found ${habitsToSchedule.length} habits, limiting to ${maxNotifications} for iOS compatibility`);
        habitsToSchedule.splice(maxNotifications);
      }
      
      console.log(`🔔 [AUTH] Will schedule ${habitsToSchedule.length} habits for next 7 days (max ${maxNotifications})`);
      
      // Schedule notifications for selected habits
      for (const habit of habitsToSchedule) {
        const timeString = convertTimeFormat(habit.notification_time);
        console.log(`📅 [AUTH] Scheduling notification for "${habit.title}" at ${timeString} (frequency: ${habit.frequency})`);
        try {
          if (hasPermission) {
            await nativeNotificationService.scheduleHabitNotification(habit, timeString);
            console.log(`✅ [AUTH] Successfully scheduled: ${habit.title}`);
            successCount++;
          } else {
            console.log(`🔍 [DEBUG] Would schedule: ${habit.title} at ${timeString}`);
            successCount++;
          }
        } catch (error) {
          console.error(`❌ [AUTH] Failed to schedule ${habit.title}:`, error);
          errorCount++;
        }
      }
      
      console.log(`🔔 [AUTH] Scheduling results: ${successCount} success, ${errorCount} errors, ${skippedCount} skipped (no time) out of ${habitsList.length} total habits`);
      
    } catch (error) {
      console.error('🔔 [AUTH] Error in notification scheduling:', error);
    }
  };

  const loadLocalHistory = () => {
    const savedHistory = localStorage.getItem('inverso-history');
    if (savedHistory) {
      try {
        const parsedHistory = JSON.parse(savedHistory);
        setGoalHistory(parsedHistory);
      } catch (error) {
        console.error('Error parsing saved history:', error);
        setGoalHistory([]);
      }
    }
  };

  const saveGoalSession = async (session: GoalSession, userId?: string) => {
    const userIdToUse = userId || user?.id;
    
    if (!userIdToUse) {
      // Save to localStorage
      const savedHistory = JSON.parse(localStorage.getItem('inverso-history') || '[]');
      const sessionWithDate = {
        ...session,
        date: session.date || new Date().toISOString()
      };
      const newHistory = [sessionWithDate, ...savedHistory];
      localStorage.setItem('inverso-history', JSON.stringify(newHistory));
      setGoalHistory(newHistory);
      return null;
    }

    try {
      const sessionToSave = {
        user_id: userIdToUse,
        goal: session.goal,
        failures: session.failures.filter(f => f.trim() !== ''),
        successes: session.successes.filter(s => s.trim() !== '')
      };

      const { data, error } = await supabase
        .from('goal_sessions')
        .insert(sessionToSave)
        .select()
        .single();

      if (error) {
        console.error('Error saving goal session:', error);
        return null;
      }

      const formattedSession: GoalSession = {
        id: data.id,
        goal: data.goal,
        failures: Array.isArray(data.failures) ? data.failures.map(String) : [],
        successes: Array.isArray(data.successes) ? data.successes.map(String) : [],
        date: data.created_at,
        user_id: data.user_id
      };

      setGoalHistory(prev => [formattedSession, ...prev]);
      return data.id;
    } catch (error) {
      console.error('Error saving goal session:', error);
      return null;
    }
  };

  const handleGoalSubmit = (goalText: string) => {
    // Check if user has more than 2 goals in history and is not subscribed
    if (!isSubscribed && goalHistory.length > 2) {
      setShowPaywall(true);
      return;
    }
    
    setGoal(goalText);
    setCurrentStep(2);
  };

  const handleFailuresSubmit = (failureList: string[]) => {
    setFailures(failureList);
    setCurrentStep(3);
  };

  const handleSuccessesSubmit = (editedSuccesses: string[]) => {
    setSuccesses(editedSuccesses);
    
    const newSession: GoalSession = {
      goal,
      failures,
      successes: editedSuccesses,
      date: new Date().toISOString()
    };
    
    saveGoalSession(newSession);
    setCurrentStep(4);
  };

  const handleSelectGoal = (session: GoalSession) => {
    setGoal(session.goal);
    setFailures(session.failures);
    setSuccesses(session.successes);
    setCurrentStep(4);
    setCurrentView('goals');
  };

  const handleHabitsComplete = () => {
    setCurrentStep(5);
    if (user) {
      loadUserData(user.id);
    }
  };

  const handleHabitSaveAttempt = (habitsToSave?: string[]) => {
    if (testMode) {
      return true;
    }
    
    if (!user) {
      setPendingHabitSave(true);
      setShowAuthModal(true);
      return false;
    }
    
    // CONDITIONAL PAYWALL: Block habit creation only when user has 5+ habits and is not subscribed
    if (!isSubscribed && habitCount >= 5) {
      setShowPaywall(true);
      return false;
    }
    
    return true;
  };

  const handlePaywallClose = () => {
    setShowPaywall(false);
  };

  const handleUpgrade = async () => {
    setShowPaywall(false);
    setTimeout(() => {
      refreshSubscription();
    }, 2000);
  };

  const resetFlow = () => {
    setCurrentStep(1);
    setGoal('');
    setFailures(['', '', '', '', '']);
    setSuccesses(['', '', '', '', '']);
    setCurrentView('goals');
  };

  const stepTitles = [
    "What's your goal?",
    "What would it take to fail?",
    "Your action plan",
    "Build habits",
    "You're all set! 🎉"
  ];

  const renderAuthView = () => {
    return (
      <div className="min-h-screen bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700 flex items-center justify-center px-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-primary bg-clip-text text-transparent mb-4">
              Welcome to Inverso
            </h1>
            <p className="text-muted-foreground mb-8">
              Transform ways to fail into habits using the inversion method
            </p>
          </div>
          
          <Card className="bg-card/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl">
            <CardContent className="p-8 text-center">
              <h3 className="text-xl font-semibold text-card-foreground mb-2">
                Get Started
              </h3>
              <p className="text-muted-foreground mb-6">
                Sign in or create an account to start building better habits
              </p>
              <Button
                onClick={() => setShowAuthModal(true)}
                className="w-full bg-gradient-to-r from-primary to-primary hover:from-primary/90 hover:to-primary/90 text-primary-foreground rounded-xl py-3"
              >
                Continue
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  const renderGoalsFlow = () => {
    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-6 pb-20 sm:pb-24">
          <div className="text-center mb-8 sm:mb-8">
            <div className="flex items-center justify-center gap-2 sm:gap-3 mb-4 sm:mb-3">
            <h1 className="text-2xl sm:text-4xl font-bold bg-gradient-to-r from-primary to-primary bg-clip-text text-transparent">
              Inverso
            </h1>
            {/* TEST/LIVE MODE TOGGLE - TEMPORARILY HIDDEN */}
            {/* 
            <Button
              variant={testMode ? "default" : "outline"}
              size="sm"
              onClick={() => setTestMode(!testMode)}
              className="rounded-full text-sm"
            >
              <Beaker size={14} className="mr-1" />
              {testMode ? "Test Mode" : "Live Mode"}
            </Button>
            */}
          </div>
          <p className="text-sm sm:text-base text-muted-foreground mb-6">Transform ways to fail into habits using the inversion method</p>
          
          <div className="mt-0 sm:mt-6 p-4 sm:p-4 bg-accent rounded-xl sm:rounded-2xl border border-border">
            <div className="flex items-start gap-2 sm:gap-3">
              <div className="w-6 h-6 sm:w-8 sm:h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-1">
                <AlertTriangle size={12} className="text-primary-foreground sm:w-4 sm:h-4" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-accent-foreground mb-1 sm:mb-2 text-sm sm:text-base">Why This Method Works</h3>
                <p className="text-xs sm:text-sm text-accent-foreground leading-relaxed font-medium">
                  Our brains are naturally wired to spot danger and avoid failure. By first identifying what could go wrong, 
                  we activate this powerful instinct. Then we flip those ways to fail into positive habits that prevent them - 
                  creating a bulletproof path to success.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center mb-8 sm:mb-8">
          {[1, 2, 3, 4, 5].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-semibold transition-all ${
                step <= currentStep 
                  ? 'bg-blue-500 text-white shadow-md' 
                  : 'bg-white text-gray-900 dark:bg-gray-800 dark:text-white border-2 border-gray-300 dark:border-gray-600'
              }`}>
                {step}
              </div>
              {step < 5 && (
                <div className={`w-4 sm:w-6 h-0.5 transition-all ${
                  step < currentStep ? 'bg-gradient-to-r from-primary to-primary' : 'bg-border'
                }`} />
              )}
            </div>
          ))}
        </div>

        <Card className="bg-transparent border-0 shadow-lg sm:shadow-xl rounded-xl sm:rounded-2xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-card/20 to-secondary/20 border-b border-border p-4 sm:p-6">
            <CardTitle className="text-center text-base sm:text-lg font-semibold text-card-foreground">
              {stepTitles[currentStep - 1]}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {currentStep === 1 && <GoalInput onSubmit={handleGoalSubmit} />}
            {currentStep === 2 && <FailureInput goal={goal} onSubmit={handleFailuresSubmit} testMode={testMode} />}
            {currentStep === 3 && <SuccessEditor goal={goal} failures={failures} onSubmit={handleSuccessesSubmit} testMode={testMode} />}
            {currentStep === 4 && (
              <HabitGenerator 
                successes={successes} 
                onComplete={handleHabitsComplete}
                onSaveAttempt={handleHabitSaveAttempt}
                testMode={testMode}
              />
            )}
            {currentStep === 5 && (
              <div className="text-center space-y-4 sm:space-y-6">
                <CheckCircle2 className="w-12 h-12 sm:w-16 sm:h-16 text-primary mx-auto" />
                <div>
                  <h3 className="text-lg sm:text-xl font-semibold text-foreground mb-2">Success!</h3>
                  <p className="text-sm sm:text-base text-muted-foreground">Your habits are ready to track!</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Button onClick={resetFlow} className="bg-gradient-to-r from-primary to-primary hover:from-primary/90 hover:to-primary/90 text-primary-foreground rounded-xl px-4 sm:px-6 text-sm sm:text-base">
                    <Plus size={14} className="mr-2 sm:w-4 sm:h-4" />
                    New Goal
                  </Button>
                  <Button variant="outline" onClick={() => setCurrentView('habits')} className="rounded-xl px-4 sm:px-6 text-sm sm:text-base">
                    View Habits
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-muted rounded-full animate-spin border-t-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-700">
      <div className="pb-20">
        {currentView === 'auth' && renderAuthView()}
        {currentView === 'goals' && renderGoalsFlow()}
        {currentView === 'history' && (
          <GoalHistory 
            history={goalHistory}
            onBack={() => setCurrentView('goals')}
            onAddAnother={resetFlow}
            onSelectGoal={handleSelectGoal}
          />
        )}
        {currentView === 'habits' && (
          <div className="max-w-4xl mx-auto px-4 py-6 pb-24">
            <HabitTracker onPaywallTrigger={() => setShowPaywall(true)} />
          </div>
        )}
        {currentView === 'account' && (
          <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24">
            <Account />
          </div>
        )}
      </div>

      {currentView !== 'auth' && (
        <Navigation 
          currentView={currentView}
          onViewChange={setCurrentView}
          goalCount={goalHistory.length}
          habitCount={habitCount}
        />
      )}

      {showAuthModal && !showPaywall && (
        <AuthModal
          isOpen={showAuthModal}
          onClose={() => {
            setShowAuthModal(false);
            setPendingHabitSave(false);
          }}
          onSuccess={() => {
            setShowAuthModal(false);
          }}
        />
      )}
      
      {showPaywall && !showAuthModal && (
        <PaywallModal
          isOpen={showPaywall}
          onClose={handlePaywallClose}
          onUpgrade={handleUpgrade}
        />
      )}
    </div>
  );
};

export default Index;
