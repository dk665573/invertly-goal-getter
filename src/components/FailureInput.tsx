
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
    <div className="space-y-4 sm:space-y-6">
      <div className="text-center space-y-2 sm:space-y-3">
        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-amber-200 to-orange-300 dark:from-amber-800 dark:to-orange-900 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-amber-800 dark:text-amber-200" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1 sm:mb-2">Ways You Could Fail</h3>
          <p className="text-gray-700 dark:text-gray-300 text-xs sm:text-sm leading-relaxed">
            Here are the most common ways people fail at this goal. Understanding these helps us create a bulletproof plan.
          </p>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-6 sm:py-8">
          <div className="text-center space-y-3 sm:space-y-4">
            <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 animate-spin text-amber-600 dark:text-amber-400 mx-auto" />
            <p className="text-gray-700 dark:text-gray-300 text-sm">Analyzing potential obstacles...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 flex-1">
              Common ways people fail at this goal:
            </h4>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRegenerate}
              className="text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 border-gray-300 dark:border-gray-600 rounded-lg px-2 py-1.5 text-xs flex-shrink-0"
            >
              <RotateCcw className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-2" />
              <span className="hidden sm:inline">Regenerate</span>
            </Button>
          </div>
          
          <div className="space-y-2 sm:space-y-3">
            {failures.filter(f => f.trim() !== '').map((failure, index) => (
              <div key={index} className="bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700 rounded-lg sm:rounded-xl p-3 sm:p-4">
                <div className="flex items-start gap-2 sm:gap-3">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 bg-yellow-200 dark:bg-yellow-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-[10px] sm:text-xs font-semibold text-yellow-800 dark:text-yellow-200">
                      {index + 1}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed flex-1 text-gray-900 dark:text-gray-100 font-medium">
                    {failure}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 sm:mt-6 p-3 sm:p-4 bg-gray-100 dark:bg-gray-800 rounded-xl sm:rounded-2xl border border-gray-300 dark:border-gray-600">
            <div className="text-center">
              <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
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
        className="w-full bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 text-white rounded-xl py-4 sm:py-6 h-auto shadow-lg transition-all text-sm sm:text-base touch-manipulation"
      >
        Continue with {filledFailuresCount} ways to fail →
      </Button>
    </div>
  );
};

export default FailureInput;
