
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

  if (currentStep === 'goal') {
    return (
      <>
        <Navigation 
          onStartOver={handleStartOver} 
          onViewHistory={handleViewHistory}
          onStartFreeTrial={handleStartFreeTrial}
          user={user}
        />
        <GoalInput onSubmit={handleGoalSubmit} />
      </>
    );
  }

  if (currentStep === 'failures') {
    return (
      <>
        <Navigation 
          onStartOver={handleStartOver} 
          onViewHistory={handleViewHistory}
          onStartFreeTrial={handleStartFreeTrial}
          user={user}
        />
        <FailureInput goal={goal} onComplete={handleFailuresComplete} />
      </>
    );
  }

  if (currentStep === 'successes') {
    return (
      <>
        <Navigation 
          onStartOver={handleStartOver} 
          onViewHistory={handleViewHistory}
          onStartFreeTrial={handleStartFreeTrial}
          user={user}
        />
        <SuccessEditor failures={failures} onComplete={handleSuccessesComplete} />
      </>
    );
  }

  if (currentStep === 'habits') {
    return (
      <>
        <Navigation 
          onStartOver={handleStartOver} 
          onViewHistory={handleViewHistory}
          onStartFreeTrial={handleStartFreeTrial}
          user={user}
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
          onStartOver={handleStartOver} 
          onViewHistory={handleViewHistory}
          onStartFreeTrial={handleStartFreeTrial}
          user={user}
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
