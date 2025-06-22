
import React, { useState, useEffect } from 'react';
import GoalInput from '../components/GoalInput';
import FailureInput from '../components/FailureInput';
import SuccessEditor from '../components/SuccessEditor';
import HabitGenerator from '../components/HabitGenerator';
import HabitTracker from '../components/HabitTracker';
import GoalHistory from '../components/GoalHistory';
import Navigation from '../components/Navigation';
import { supabase } from "@/integrations/supabase/client";
import { User } from '@supabase/supabase-js';

export interface GoalSession {
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
}

const Index = () => {
  const [currentStep, setCurrentStep] = useState('goal');
  const [goal, setGoal] = useState('');
  const [failures, setFailures] = useState<string[]>([]);
  const [successes, setSuccesses] = useState<string[]>([]);
  const [history, setHistory] = useState<GoalSession[]>([]);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
    };

    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('goalHistory');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (error) {
        console.error('Error parsing saved history:', error);
      }
    }
  }, []);

  const saveToHistory = () => {
    const session: GoalSession = {
      goal,
      failures,
      successes,
      date: new Date().toISOString()
    };
    
    const newHistory = [session, ...history];
    setHistory(newHistory);
    localStorage.setItem('goalHistory', JSON.stringify(newHistory));
  };

  const handleGoalSubmit = (goalText: string) => {
    setGoal(goalText);
    setCurrentStep('failures');
  };

  const handleFailuresComplete = (failureList: string[]) => {
    setFailures(failureList);
    setCurrentStep('successes');
  };

  const handleSuccessesComplete = (successList: string[]) => {
    setSuccesses(successList);
    saveToHistory();
    setCurrentStep('habits');
  };

  const handleHabitsComplete = () => {
    setCurrentStep('tracker');
  };

  const handleStartOver = () => {
    setGoal('');
    setFailures([]);
    setSuccesses([]);
    setCurrentStep('goal');
  };

  const handleViewHistory = () => {
    setCurrentStep('history');
  };

  const handleHistoryBack = () => {
    setCurrentStep('goal');
  };

  const handleSelectGoal = (session: GoalSession) => {
    setGoal(session.goal);
    setFailures(session.failures);
    setSuccesses(session.successes);
    setCurrentStep('habits');
  };

  const handleStartFreeTrial = () => {
    setCurrentStep('tracker');
  };

  const handleSaveAttempt = () => {
    if (!user) {
      return false;
    }
    return true;
  };

  const getCurrentView = () => {
    switch (currentStep) {
      case 'goal':
      case 'failures':
      case 'successes':
      case 'habits':
        return 'goals';
      case 'tracker':
        return 'habits';
      case 'history':
        return 'history';
      default:
        return 'goals';
    }
  };

  const getGoalCount = () => history.length;
  const getHabitCount = () => 0; // This would need to be calculated from actual habits

  if (currentStep === 'goal') {
    return (
      <>
        <Navigation 
          currentView={getCurrentView() as 'goals' | 'history' | 'habits' | 'account'}
          onViewChange={(view) => {
            if (view === 'goals') handleStartOver();
            if (view === 'history') handleViewHistory();
            if (view === 'habits') handleStartFreeTrial();
          }}
          goalCount={getGoalCount()}
          habitCount={getHabitCount()}
        />
        <GoalInput onSubmit={handleGoalSubmit} />
      </>
    );
  }

  if (currentStep === 'failures') {
    return (
      <>
        <Navigation 
          currentView={getCurrentView() as 'goals' | 'history' | 'habits' | 'account'}
          onViewChange={(view) => {
            if (view === 'goals') handleStartOver();
            if (view === 'history') handleViewHistory();
            if (view === 'habits') handleStartFreeTrial();
          }}
          goalCount={getGoalCount()}
          habitCount={getHabitCount()}
        />
        <FailureInput goal={goal} onSubmit={handleFailuresComplete} />
      </>
    );
  }

  if (currentStep === 'successes') {
    return (
      <>
        <Navigation 
          currentView={getCurrentView() as 'goals' | 'history' | 'habits' | 'account'}
          onViewChange={(view) => {
            if (view === 'goals') handleStartOver();
            if (view === 'history') handleViewHistory();
            if (view === 'habits') handleStartFreeTrial();
          }}
          goalCount={getGoalCount()}
          habitCount={getHabitCount()}
        />
        <SuccessEditor goal={goal} failures={failures} onSubmit={handleSuccessesComplete} />
      </>
    );
  }

  if (currentStep === 'habits') {
    return (
      <>
        <Navigation 
          currentView={getCurrentView() as 'goals' | 'history' | 'habits' | 'account'}
          onViewChange={(view) => {
            if (view === 'goals') handleStartOver();
            if (view === 'history') handleViewHistory();
            if (view === 'habits') handleStartFreeTrial();
          }}
          goalCount={getGoalCount()}
          habitCount={getHabitCount()}
        />
        <HabitGenerator 
          successes={successes} 
          onComplete={handleHabitsComplete}
          onSaveAttempt={handleSaveAttempt}
        />
      </>
    );
  }

  if (currentStep === 'tracker') {
    return (
      <>
        <Navigation 
          currentView={getCurrentView() as 'goals' | 'history' | 'habits' | 'account'}
          onViewChange={(view) => {
            if (view === 'goals') handleStartOver();
            if (view === 'history') handleViewHistory();
            if (view === 'habits') handleStartFreeTrial();
          }}
          goalCount={getGoalCount()}
          habitCount={getHabitCount()}
        />
        <div className="min-h-screen bg-gradient-to-br from-violet-50 via-purple-50 to-indigo-50">
          <div className="max-w-4xl mx-auto px-6 py-8">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent mb-4">
                Habit Tracker
              </h1>
              <p className="text-gray-600">Track your daily habits and build lasting success</p>
            </div>
            <HabitTracker />
          </div>
        </div>
      </>
    );
  }

  if (currentStep === 'history') {
    return (
      <GoalHistory 
        history={history}
        onBack={handleHistoryBack}
        onAddAnother={handleStartOver}
        onSelectGoal={handleSelectGoal}
      />
    );
  }

  return null;
};

export default Index;
