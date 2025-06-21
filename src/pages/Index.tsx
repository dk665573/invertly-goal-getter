
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import GoalInput from '@/components/GoalInput';
import FailureInput from '@/components/FailureInput';
import SuccessEditor from '@/components/SuccessEditor';
import GoalHistory from '@/components/GoalHistory';
import { Plus, History } from 'lucide-react';

export interface GoalSession {
  goal: string;
  failures: string[];
  successes: string[];
  date: string;
}

const Index = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [showHistory, setShowHistory] = useState(false);
  const [goal, setGoal] = useState('');
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [goalHistory, setGoalHistory] = useState<GoalSession[]>([]);

  // Load history from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('invertly-history');
    if (savedHistory) {
      setGoalHistory(JSON.parse(savedHistory));
    }
  }, []);

  // Save to localStorage whenever history changes
  useEffect(() => {
    localStorage.setItem('invertly-history', JSON.stringify(goalHistory));
  }, [goalHistory]);

  const handleGoalSubmit = (goalText: string) => {
    setGoal(goalText);
    setCurrentStep(2);
  };

  const handleFailuresSubmit = (failureList: string[]) => {
    setFailures(failureList);
    setCurrentStep(3);
  };

  const handleSuccessesSubmit = (editedSuccesses: string[]) => {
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

  const resetFlow = () => {
    setCurrentStep(1);
    setGoal('');
    setFailures(['', '', '', '', '']);
    setShowHistory(false);
  };

  const toggleHistory = () => {
    setShowHistory(!showHistory);
  };

  if (showHistory) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <GoalHistory 
            history={goalHistory}
            onBack={() => setShowHistory(false)}
            onAddAnother={resetFlow}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-semibold text-gray-900 mb-2">Invertly</h1>
          <p className="text-gray-600 text-sm">Use Charlie Munger's inversion method to reach your goals</p>
          <div className="flex justify-center mt-6">
            <Button 
              variant="outline" 
              size="sm"
              onClick={toggleHistory}
              className="flex items-center gap-2 bg-white/80 backdrop-blur-sm border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-4 py-2 shadow-sm"
            >
              <History size={14} />
              History ({goalHistory.length})
            </Button>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex justify-center mb-8">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                step <= currentStep 
                  ? 'bg-blue-500 text-white shadow-sm' 
                  : 'bg-white text-gray-400 border border-gray-200'
              }`}>
                {step}
              </div>
              {step < 4 && (
                <div className={`w-8 h-0.5 transition-all ${
                  step < currentStep ? 'bg-blue-500' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-xl rounded-3xl overflow-hidden">
          <CardHeader className="bg-white/50 border-b border-gray-100">
            <CardTitle className="text-center text-xl font-semibold text-gray-800">
              {currentStep === 1 && "What's your goal?"}
              {currentStep === 2 && "AI-Generated Failure Analysis"}
              {currentStep === 3 && "Your AI success plan"}
              {currentStep === 4 && "Goal saved!"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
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
              <div className="text-center space-y-6">
                <div className="text-green-600 text-lg font-medium">
                  ✅ Your goal and AI-powered success plan have been saved!
                </div>
                <div className="space-y-3">
                  <Button 
                    onClick={resetFlow} 
                    className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white rounded-full px-6 py-3 shadow-lg"
                  >
                    <Plus size={16} />
                    Add Another Goal
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={toggleHistory}
                    className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-6 py-3"
                  >
                    View History
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;
