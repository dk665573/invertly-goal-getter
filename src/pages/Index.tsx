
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
import { Plus } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";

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

  // Load history from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('invertly-history');
    if (savedHistory) {
      setGoalHistory(JSON.parse(savedHistory));
    }
    loadHabitCount();
  }, []);

  // Save to localStorage whenever history changes
  useEffect(() => {
    localStorage.setItem('invertly-history', JSON.stringify(goalHistory));
  }, [goalHistory]);

  const loadHabitCount = async () => {
    try {
      // Use type assertion to work around missing types
      const { count } = await (supabase as any)
        .from('habits')
        .select('*', { count: 'exact', head: true });
      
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
    
    // Save the complete session
    const newSession: GoalSession = {
      goal,
      failures,
      successes: editedSuccesses,
      date: new Date().toISOString()
    };
    
    setGoalHistory(prev => [newSession, ...prev]);
    setCurrentStep(4);
  };

  const handleHabitsComplete = () => {
    setCurrentStep(5);
    loadHabitCount();
  };

  const resetFlow = () => {
    setCurrentStep(1);
    setGoal('');
    setFailures(['', '', '', '', '']);
    setSuccesses(['', '', '', '', '']);
    setCurrentView('goals');
  };

  const renderGoalsFlow = () => {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent mb-3">
            Invertly
          </h1>
          <p className="text-gray-600 text-base">Use Charlie Munger's inversion method to reach your goals</p>
        </div>

        {/* Progress Indicator */}
        <div className="flex justify-center mb-8">
          {[1, 2, 3, 4, 5].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                step <= currentStep 
                  ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-lg transform scale-110' 
                  : 'bg-white text-gray-400 border-2 border-gray-200'
              }`}>
                {step}
              </div>
              {step < 5 && (
                <div className={`w-8 h-1 transition-all ${
                  step < currentStep ? 'bg-gradient-to-r from-blue-500 to-indigo-500' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <Card className="bg-white/90 backdrop-blur-xl border-0 shadow-2xl rounded-3xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-white/80 to-gray-50/80 border-b border-gray-100">
            <CardTitle className="text-center text-xl font-semibold text-gray-800">
              {currentStep === 1 && "What's your goal?"}
              {currentStep === 2 && "AI-Generated Failure Analysis"}
              {currentStep === 3 && "Your AI Success Plan"}
              {currentStep === 4 && "Generate Habits"}
              {currentStep === 5 && "All Done! 🎉"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-8">
            {currentStep === 1 && (
              <GoalInput onSubmit={handleGoalSubmit} />
            )}
            
            {currentStep === 2 && (
              <FailureInput 
                goal={goal}
                onSubmit={handleFailuresSubmit} 
              />
            )}
            
            {currentStep === 3 && (
              <SuccessEditor 
                goal={goal}
                failures={failures}
                onSubmit={handleSuccessesSubmit}
              />
            )}
            
            {currentStep === 4 && (
              <HabitGenerator 
                successes={successes}
                onComplete={handleHabitsComplete}
              />
            )}
            
            {currentStep === 5 && (
              <div className="text-center space-y-6">
                <div className="text-6xl mb-4">🎯</div>
                <div className="text-green-600 text-xl font-semibold">
                  Success! Your goal and habits are ready!
                </div>
                <p className="text-gray-600 max-w-md mx-auto">
                  Your AI-powered success plan and habits have been saved. 
                  Start tracking your progress in the Habits section.
                </p>
                <div className="space-y-3">
                  <Button 
                    onClick={resetFlow} 
                    className="flex items-center gap-2 bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white rounded-2xl px-8 py-4 shadow-lg transform hover:scale-105 transition-all"
                  >
                    <Plus size={18} />
                    Create Another Goal
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setCurrentView('habits')}
                    className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-2xl px-8 py-4"
                  >
                    View Habit Tracker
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
      {/* Navigation */}
      <div className="sticky top-0 z-50 bg-white/20 backdrop-blur-lg border-b border-white/20 p-4">
        <div className="max-w-4xl mx-auto">
          <Navigation 
            currentView={currentView}
            onViewChange={setCurrentView}
            goalCount={goalHistory.length}
            habitCount={habitCount}
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="pb-8">
        {currentView === 'goals' && renderGoalsFlow()}
        
        {currentView === 'history' && (
          <div className="max-w-4xl mx-auto px-4 py-6">
            <GoalHistory 
              history={goalHistory}
              onBack={() => setCurrentView('goals')}
              onAddAnother={resetFlow}
            />
          </div>
        )}
        
        {currentView === 'habits' && (
          <div className="max-w-4xl mx-auto px-4 py-6">
            <HabitTracker />
          </div>
        )}
        
        {currentView === 'account' && (
          <div className="max-w-2xl mx-auto px-4 py-6">
            <Account />
          </div>
        )}
      </div>
    </div>
  );
};

export default Index;
