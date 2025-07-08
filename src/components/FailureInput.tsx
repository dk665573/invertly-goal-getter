
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Loader2, AlertTriangle, RotateCcw } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";

interface FailureInputProps {
  goal: string;
  onSubmit: (failures: string[]) => void;
  testMode?: boolean;
}

const FailureInput = ({ goal, onSubmit, testMode = false }: FailureInputProps) => {
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateFailures = async () => {
    if (!goal.trim()) return;
    
    setIsGenerating(true);
    
    try {
      if (testMode) {
        const testFailures = [
          'Lack of consistent daily routine leads to procrastination and missed opportunities',
          'Not setting clear, measurable milestones makes progress impossible to track',
          'Trying to do everything at once without prioritizing leads to burnout',
          'Avoiding uncomfortable tasks and challenges prevents real growth',
          'Not seeking feedback or help when stuck wastes valuable time and energy'
        ];
        setFailures(testFailures);
      } else {
        const response = await supabase.functions.invoke('generate-failures', {
          body: { goal }
        });

        if (response.data?.failures) {
          setFailures(response.data.failures);
        }
      }
    } catch (error) {
      console.error('Error generating failures:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (goal.trim()) {
      generateFailures();
    }
  }, [goal, testMode]);

  const handleSubmit = () => {
    const filledFailures = failures.filter(f => f.trim() !== '');
    if (filledFailures.length > 0) {
      onSubmit(failures);
    }
  };

  const handleRegenerate = () => {
    generateFailures();
  };

  const filledFailuresCount = failures.filter(f => f.trim() !== '').length;

  return (
    <div className="space-y-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 bg-gradient-to-br from-amber-100 to-orange-200 rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-amber-600" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">Ways You Could Fail</h3>
          <p className="text-gray-600 text-sm">
            Here are the most common ways people fail at this goal. Understanding these helps us create a bulletproof plan.
          </p>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-8">
          <div className="text-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-amber-500 mx-auto" />
            <p className="text-gray-600">Analyzing potential obstacles...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-gray-700">
              Common ways people fail at this goal:
            </h4>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              className="text-gray-600 hover:text-gray-800 border-gray-300 rounded-lg"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Regenerate
            </Button>
          </div>
          
          <div className="space-y-3">
            {failures.filter(f => f.trim() !== '').map((failure, index) => (
              <div key={index} className="bg-yellow-50/80 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-yellow-100 dark:bg-yellow-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-xs font-semibold text-yellow-700 dark:text-yellow-300">
                      {index + 1}
                    </span>
                  </div>
                  <p className="text-sm text-yellow-800 dark:text-yellow-200 leading-relaxed flex-1">
                    {failure}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-200 dark:border-gray-700">
            <div className="text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Don't worry - everyone faces these challenges. The difference is that now you're prepared for them. 
                In the next step, we'll transform each potential failure into a powerful success strategy.
              </p>
            </div>
          </div>
        </div>
      )}

      <Button 
        onClick={handleSubmit}
        disabled={filledFailuresCount === 0}
        className="w-full bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 text-white rounded-xl py-6 h-auto shadow-lg transition-all"
      >
        Continue with {filledFailuresCount} ways to fail →
      </Button>
    </div>
  );
};

export default FailureInput;
