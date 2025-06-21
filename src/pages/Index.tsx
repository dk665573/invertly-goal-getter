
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
  const [successes, setSuccesses] = useState<string[]>([]);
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
    // Generate initial success inversions
    const invertedSuccesses = failureList.map(failure => 
      `Do the opposite of: ${failure.toLowerCase()}`
    );
    setSuccesses(invertedSuccesses);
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

  const resetFlow = () => {
    setCurrentStep(1);
    setGoal('');
    setFailures(['', '', '', '', '']);
    setSuccesses([]);
    setShowHistory(false);
  };

  const toggleHistory = () => {
    setShowHistory(!showHistory);
  };

  if (showHistory) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-4xl mx-auto">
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Invertly</h1>
          <p className="text-gray-600">Use Charlie Munger's inversion method to reach your goals</p>
          <div className="flex justify-center gap-4 mt-4">
            <Button 
              variant="outline" 
              size="sm"
              onClick={toggleHistory}
              className="flex items-center gap-2"
            >
              <History size={16} />
              View History ({goalHistory.length})
            </Button>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex justify-center mb-8">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step <= currentStep 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 text-gray-600'
              }`}>
                {step}
              </div>
              {step < 4 && (
                <div className={`w-12 h-1 ${
                  step < currentStep ? 'bg-blue-600' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-center">
              {currentStep === 1 && "What's your goal?"}
              {currentStep === 2 && "How could you fail?"}
              {currentStep === 3 && "Your success plan"}
              {currentStep === 4 && "Goal saved!"}
            </CardTitle>
          </CardHeader>
          <CardContent>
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
                initialSuccesses={successes}
                onSubmit={handleSuccessesSubmit}
              />
            )}
            
            {currentStep === 4 && (
              <div className="text-center space-y-6">
                <div className="text-green-600 text-lg">
                  ✅ Your goal and success plan have been saved!
                </div>
                <div className="space-y-4">
                  <Button onClick={resetFlow} className="flex items-center gap-2">
                    <Plus size={16} />
                    Add Another Goal
                  </Button>
                  <Button variant="outline" onClick={toggleHistory}>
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
