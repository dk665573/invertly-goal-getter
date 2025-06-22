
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
import { Plus, Target, CheckCircle2 } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { User } from '@supabase/supabase-js';

export interface GoalSession {
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
}

const Index = () => {
  const [currentView, setCurrentView] = useState<'goals' | 'history' | 'habits' | 'account'>('goals');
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

  useEffect(() => {
    const savedHistory = localStorage.getItem('invertly-history');
    if (savedHistory) {
      setGoalHistory(JSON.parse(savedHistory));
    }
    loadHabitCount();
    
    // Check auth state
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (session?.user && showAuthModal) {
        setShowAuthModal(false);
        if (pendingHabitSave) {
          setShowPaywall(true);
          setPendingHabitSave(false);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [showAuthModal, pendingHabitSave]);

  useEffect(() => {
    localStorage.setItem('invertly-history', JSON.stringify(goalHistory));
  }, [goalHistory]);

  useEffect(() => {
    if (currentView === 'habits') {
      loadHabitCount();
    }
  }, [currentView]);

  const loadHabitCount = async () => {
    try {
      const { count, error } = await supabase
        .from('habits')
        .select('*', { count: 'exact', head: true });
      
      if (error) {
        console.error('Error loading habit count:', error);
        return;
      }
      
      setHabitCount(count || 0);
    } catch (error) {
      console.error('Error loading habit count:', error);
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
    
    setGoalHistory(prev => [newSession, ...prev]);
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
    loadHabitCount();
  };

  const handleHabitSaveAttempt = () => {
    if (!user) {
      setPendingHabitSave(true);
      setShowAuthModal(true);
      return false;
    }
    
    setShowPaywall(true);
    return false; // Prevent saving until paywall is handled
  };

  const handlePaywallClose = () => {
    setShowPaywall(false);
    // Continue with habit saving
    return true;
  };

  const handleUpgrade = () => {
    // Here you would integrate with your payment system
    console.log('Upgrade clicked');
    setShowPaywall(false);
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
    "What's been stopping you?",
    "Your action plan",
    "Build daily habits",
    "You're all set! 🎉"
  ];

  const renderGoalsFlow = () => {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6 pb-24">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-3">
            Invertly
          </h1>
          <p className="text-gray-600">Transform failures into habits using Charlie Munger's inversion method</p>
        </div>

        {/* Progress */}
        <div className="flex justify-center mb-8">
          {[1, 2, 3, 4, 5].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                step <= currentStep 
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-md' 
                  : 'bg-white text-gray-400 border-2 border-gray-200'
              }`}>
                {step}
              </div>
              {step < 5 && (
                <div className={`w-6 h-0.5 transition-all ${
                  step < currentStep ? 'bg-gradient-to-r from-blue-500 to-indigo-500' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Content */}
        <Card className="bg-white/95 backdrop-blur-xl border-0 shadow-xl rounded-2xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-white/90 to-gray-50/90 border-b border-gray-100">
            <CardTitle className="text-center text-lg font-semibold text-gray-800">
              {stepTitles[currentStep - 1]}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {currentStep === 1 && <GoalInput onSubmit={handleGoalSubmit} />}
            {currentStep === 2 && <FailureInput goal={goal} onSubmit={handleFailuresSubmit} />}
            {currentStep === 3 && <SuccessEditor goal={goal} failures={failures} onSubmit={handleSuccessesSubmit} />}
            {currentStep === 4 && (
              <HabitGenerator 
                successes={successes} 
                onComplete={handleHabitsComplete}
                onSaveAttempt={handleHabitSaveAttempt}
              />
            )}
            {currentStep === 5 && (
              <div className="text-center space-y-6">
                <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
                <div>
                  <h3 className="text-xl font-semibold text-green-600 mb-2">Success!</h3>
                  <p className="text-gray-600">Your habits are ready to track!</p>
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Content with bottom padding for navigation */}
      <div className="pb-20">
        {currentView === 'goals' && renderGoalsFlow()}
        {currentView === 'history' && (
          <div className="max-w-4xl mx-auto px-4 py-6 pb-24">
            <GoalHistory 
              history={goalHistory}
              onBack={() => setCurrentView('goals')}
              onAddAnother={resetFlow}
              onSelectGoal={handleSelectGoal}
            />
          </div>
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

      {/* Bottom Navigation */}
      <Navigation 
        currentView={currentView}
        onViewChange={setCurrentView}
        goalCount={goalHistory.length}
        habitCount={habitCount}
      />

      {/* Modals */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => setShowAuthModal(false)}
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
