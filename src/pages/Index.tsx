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
  const [isNewUser, setIsNewUser] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [pendingHabits, setPendingHabits] = useState<string[]>([]);

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        // Get initial session
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Error getting session:', error);
          if (mounted) {
            loadLocalHistory();
            setCurrentView('auth');
            setIsLoading(false);
          }
          return;
        }

        if (mounted) {
          console.log('Initial session check:', session?.user?.id);
          setUser(session?.user ?? null);
          
          if (session?.user) {
            setCurrentView('goals');
            await Promise.all([
              loadGoalHistory(session.user.id),
              loadHabitCount(session.user.id),
              checkIfNewUser(session.user.id)
            ]);
          } else {
            loadLocalHistory();
            setCurrentView('auth');
          }
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Error in auth initialization:', error);
        if (mounted) {
          loadLocalHistory();
          setCurrentView('auth');
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      console.log('Auth state change:', event, session?.user?.id);
      setUser(session?.user ?? null);
      
      if (event === 'SIGNED_UP' && session?.user) {
        console.log('New user signed up');
        setIsNewUser(true);
        setCurrentView('goals');
        setTimeout(() => {
          setCurrentView('habits');
        }, 1000);
      }
      
      if (event === 'SIGNED_IN' && session?.user) {
        console.log('User signed in, loading data');
        setShowAuthModal(false);
        setCurrentView('goals');
        
        // Migrate localStorage history to database
        const savedHistory = localStorage.getItem('invertly-history');
        if (savedHistory) {
          try {
            const parsedHistory = JSON.parse(savedHistory);
            if (parsedHistory.length > 0) {
              console.log('Migrating localStorage history to database');
              for (const historySession of parsedHistory) {
                await saveGoalSession(historySession, session.user.id);
              }
              localStorage.removeItem('invertly-history');
            }
          } catch (error) {
            console.error('Error migrating history:', error);
          }
        }
        
        await Promise.all([
          loadGoalHistory(session.user.id),
          loadHabitCount(session.user.id)
        ]);
        
        if (pendingHabitSave) {
          console.log('Processing pending habit save');
          setPendingHabitSave(false);
        }
      }

      if (event === 'SIGNED_OUT') {
        console.log('User signed out, clearing data');
        setGoalHistory([]);
        setHabitCount(0);
        setCurrentStep(1);
        setGoal('');
        setFailures(['', '', '', '', '']);
        setSuccesses(['', '', '', '', '']);
        setCurrentView('auth');
        setIsPremium(false);
        setPendingHabits([]);
        loadLocalHistory();
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (currentView === 'habits' && user) {
      loadHabitCount(user.id);
    }
  }, [currentView, user]);

  const loadLocalHistory = () => {
    const savedHistory = localStorage.getItem('invertly-history');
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

  const checkIfNewUser = async (userId: string) => {
    try {
      const { count, error } = await supabase
        .from('goal_sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);
      
      if (error) {
        console.error('Error checking user goal sessions:', error);
        return;
      }
      
      setIsNewUser((count || 0) === 0);
    } catch (error) {
      console.error('Error checking if new user:', error);
    }
  };

  const loadGoalHistory = async (userId?: string) => {
    const userIdToUse = userId || user?.id;
    if (!userIdToUse) {
      loadLocalHistory();
      return;
    }
    
    try {
      console.log('Loading goal history for user:', userIdToUse);
      const { data, error } = await supabase
        .from('goal_sessions')
        .select('*')
        .eq('user_id', userIdToUse)
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error('Error loading goal history:', error);
        loadLocalHistory();
        return;
      }
      
      console.log('Loaded goal history:', data);
      
      const formattedHistory: GoalSession[] = data?.map(session => ({
        id: session.id,
        goal: session.goal,
        failures: Array.isArray(session.failures) ? 
          session.failures.map((f: any) => String(f)) : [],
        successes: Array.isArray(session.successes) ? 
          session.successes.map((s: any) => String(s)) : [],
        date: session.created_at,
        user_id: session.user_id
      })) || [];
      
      setGoalHistory(formattedHistory);
    } catch (error) {
      console.error('Error loading goal history:', error);
      loadLocalHistory();
    }
  };

  const loadHabitCount = async (userId?: string) => {
    const userIdToUse = userId || user?.id;
    if (!userIdToUse) return;
    
    try {
      const { count, error } = await supabase
        .from('habits')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userIdToUse);
      
      if (error) {
        console.error('Error loading habit count:', error);
        return;
      }
      
      console.log('Current habit count:', count);
      setHabitCount(count || 0);
    } catch (error) {
      console.error('Error loading habit count:', error);
    }
  };

  const saveGoalSession = async (session: GoalSession, userId?: string) => {
    console.log('Saving goal session:', session);
    
    const userIdToUse = userId || user?.id;
    
    if (!userIdToUse) {
      console.log('No user, saving to localStorage');
      const savedHistory = JSON.parse(localStorage.getItem('invertly-history') || '[]');
      const sessionWithDate = {
        ...session,
        date: session.date || new Date().toISOString()
      };
      const newHistory = [sessionWithDate, ...savedHistory];
      localStorage.setItem('invertly-history', JSON.stringify(newHistory));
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
      
      console.log('Inserting goal session:', sessionToSave);

      const { data, error } = await supabase
        .from('goal_sessions')
        .insert(sessionToSave)
        .select()
        .single();

      if (error) {
        console.error('Error saving goal session:', error);
        return null;
      }

      console.log('Goal session saved successfully:', data);

      const formattedSession: GoalSession = {
        id: data.id,
        goal: data.goal,
        failures: Array.isArray(data.failures) ? data.failures.map((f: any) => String(f)) : [],
        successes: Array.isArray(data.successes) ? data.successes.map((s: any) => String(s)) : [],
        date: data.created_at,
        user_id: data.user_id
      };

      setGoalHistory(prev => {
        const updated = [formattedSession, ...prev];
        console.log('Updated goal history:', updated);
        return updated;
      });
      
      return data.id;
    } catch (error) {
      console.error('Error saving goal session:', error);
      return null;
    }
  };

  const handleGoalSubmit = (goalText: string) => {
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
    
    console.log('Submitting successes, saving session:', newSession);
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
    console.log('Habits completed, refreshing habit count');
    setCurrentStep(5);
    if (user) {
      loadHabitCount(user.id);
    }
  };

  const handleHabitSaveAttempt = (habitsToSave?: string[]) => {
    console.log('Habit save attempt:', { testMode, user: !!user, isPremium, habitCount, habitsToSave });
    
    if (testMode) {
      console.log('Test mode: allowing save');
      return true;
    }
    
    if (!user) {
      console.log('No user: showing auth modal');
      if (habitsToSave) {
        setPendingHabits(habitsToSave);
      }
      setPendingHabitSave(true);
      setShowAuthModal(true);
      return false;
    }
    
    // Check if user is premium or under habit limit (free users get 3 habits)
    if (!isPremium && habitCount >= 3) {
      console.log('Free user with habit limit reached: showing paywall', { habitCount, isPremium });
      if (habitsToSave) {
        setPendingHabits(habitsToSave);
      }
      setShowPaywall(true);
      return false;
    }
    
    console.log('User authenticated and can save habits');
    return true;
  };

  const handlePaywallClose = () => {
    console.log('Paywall closed without upgrade');
    setShowPaywall(false);
    setPendingHabits([]);
  };

  const handleUpgrade = async () => {
    console.log('User upgraded to premium');
    setIsPremium(true);
    setShowPaywall(false);
    
    // If there are pending habits, save them now
    if (pendingHabits.length > 0) {
      console.log('Saving pending habits after upgrade:', pendingHabits);
      
      try {
        const { data: { user: currentUser }, error: userError } = await supabase.auth.getUser();
        
        if (userError || !currentUser) {
          console.error('Error getting user for habit save:', userError);
          return;
        }

        const today = new Date().toISOString().split('T')[0];
        const habitsToSave = pendingHabits.map(habit => ({
          user_id: currentUser.id,
          title: habit,
          description: habit,
          frequency: 'daily',
          is_active: true,
          next_due_date: today,
          notification_time: '09:00:00'
        }));

        const { data, error } = await supabase
          .from('habits')
          .insert(habitsToSave)
          .select();

        if (error) {
          console.error('Error saving pending habits:', error);
        } else {
          console.log('Pending habits saved successfully:', data);
          // Refresh habit count and complete the flow
          await loadHabitCount(currentUser.id);
          handleHabitsComplete();
        }
      } catch (error) {
        console.error('Error in upgrade habit save process:', error);
      }
      
      setPendingHabits([]);
    }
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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center px-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-4">
              Welcome to Invertly
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-8">
              Transform ways to fail into habits using the inversion method
            </p>
          </div>
          
          <Card className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-indigo-200 dark:from-blue-900/50 dark:to-indigo-900/50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Target className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                Get Started
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Sign in or create an account to start building better habits
              </p>
              <Button
                onClick={() => setShowAuthModal(true)}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl py-3"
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
      <div className="max-w-2xl mx-auto px-4 py-6 pb-24">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-3">
            <h1 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Invertly
            </h1>
            <Button
              variant={testMode ? "default" : "outline"}
              size="sm"
              onClick={() => setTestMode(!testMode)}
              className="rounded-full text-sm"
            >
              <Beaker size={14} className="mr-1" />
              {testMode ? "Test Mode" : "Live Mode"}
            </Button>
          </div>
          <p className="text-base text-gray-600 dark:text-gray-400">Transform ways to fail into habits using the inversion method</p>
          
          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <AlertTriangle size={16} className="text-white" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2 text-base">Why This Method Works</h3>
                <p className="text-sm text-blue-800 dark:text-blue-200 leading-relaxed">
                  Our brains are naturally wired to spot danger and avoid failure. By first identifying what could go wrong, 
                  we activate this powerful instinct. Then we flip those ways to fail into positive habits that prevent them - 
                  creating a bulletproof path to success.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center mb-8">
          {[1, 2, 3, 4, 5].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                step <= currentStep 
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-md' 
                  : 'bg-white dark:bg-gray-700 text-gray-400 dark:text-gray-500 border-2 border-gray-200 dark:border-gray-600'
              }`}>
                {step}
              </div>
              {step < 5 && (
                <div className={`w-6 h-0.5 transition-all ${
                  step < currentStep ? 'bg-gradient-to-r from-blue-500 to-indigo-500' : 'bg-gray-200 dark:bg-gray-600'
                }`} />
              )}
            </div>
          ))}
        </div>

        <Card className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-white/90 to-gray-50/90 dark:from-gray-700/90 dark:to-gray-800/90 border-b border-gray-100 dark:border-gray-600">
            <CardTitle className="text-center text-lg font-semibold text-gray-800 dark:text-gray-200">
              {stepTitles[currentStep - 1]}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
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
              <div className="text-center space-y-6">
                <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
                <div>
                  <h3 className="text-xl font-semibold text-green-600 dark:text-green-400 mb-2">Success!</h3>
                  <p className="text-base text-gray-600 dark:text-gray-400">Your habits are ready to track!</p>
                </div>
                <div className="flex gap-3 justify-center">
                  <Button onClick={resetFlow} className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-xl px-6">
                    <Plus size={16} className="mr-2" />
                    New Goal
                  </Button>
                  <Button variant="outline" onClick={() => setCurrentView('habits')} className="rounded-xl px-6">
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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-200 rounded-full animate-spin border-t-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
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
            <HabitTracker />
          </div>
        )}
        {currentView === 'account' && (
          <div className="max-w-2xl mx-auto px-4 py-6 pb-24">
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

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          setPendingHabitSave(false);
          setPendingHabits([]);
        }}
        onSuccess={() => {
          console.log('Auth modal success');
          setShowAuthModal(false);
        }}
      />
      
      <PaywallModal
        isOpen={showPaywall}
        onClose={handlePaywallClose}
        onUpgrade={handleUpgrade}
      />
    </div>
  );
};

export default Index;
