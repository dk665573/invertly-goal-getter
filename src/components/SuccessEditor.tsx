
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, RotateCcw } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  onSubmit: (successes: string[]) => void;
  testMode?: boolean;
}

const SuccessEditor = ({ goal, failures, onSubmit, testMode = false }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateSuccesses = async () => {
    if (failures.length === 0) return;
    
    setIsGenerating(true);
    
    try {
      if (testMode) {
        const testSuccesses = [
          'Create a detailed daily schedule and stick to it',
          'Set up a distraction-free workspace and time blocks',
          'Track progress weekly with specific metrics',
          'Build a support system and ask for help early',
          'Plan for obstacles and have backup strategies'
        ];
        setSuccesses(testSuccesses);
      } else {
        const response = await supabase.functions.invoke('generate-successes', {
          body: { goal, failures }
        });

        if (response.data?.successes) {
          setSuccesses(response.data.successes);
        }
      }
    } catch (error) {
      console.error('Error generating successes:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (failures.length > 0) {
      generateSuccesses();
    }
  }, [failures]);

  const handleSubmit = () => {
    const filledSuccesses = successes.filter(s => s.trim() !== '');
    if (filledSuccesses.length > 0) {
      onSubmit(successes);
    }
  };

  const handleRegenerate = () => {
    generateSuccesses();
  };

  const filledSuccessesCount = successes.filter(s => s.trim() !== '').length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="text-center space-y-2 sm:space-y-3">
        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-green-200 to-emerald-300 dark:from-green-800 dark:to-emerald-900 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 text-green-800 dark:text-green-200" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1 sm:mb-2">Your Ways to Succeed</h3>
          <p className="text-gray-700 dark:text-gray-300 text-xs sm:text-sm leading-relaxed">
            We've inverted your obstacles into actionable strategies. These are your personalized ways to succeed.
          </p>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-6 sm:py-8">
          <div className="text-center space-y-3 sm:space-y-4">
            <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 animate-spin text-green-600 dark:text-green-400 mx-auto" />
            <p className="text-gray-700 dark:text-gray-300 text-sm">Inverting obstacles into success strategies...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200 flex-1">
              Your personalized ways to succeed:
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
            {successes.filter(s => s.trim() !== '').map((success, index) => (
              <div key={index} className="bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg sm:rounded-xl p-3 sm:p-4">
                <div className="flex items-start gap-2 sm:gap-3">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 bg-green-200 dark:bg-green-800 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                    <span className="text-[10px] sm:text-xs font-semibold text-green-800 dark:text-green-200">
                      {index + 1}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed flex-1 text-gray-900 dark:text-gray-100 font-medium">
                    {success}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Button 
        onClick={handleSubmit}
        disabled={filledSuccessesCount === 0}
        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl py-4 sm:py-6 h-auto shadow-lg transition-all text-sm sm:text-base touch-manipulation"
      >
        Create habits from {filledSuccessesCount} ways to succeed →
      </Button>
    </div>
  );
};

export default SuccessEditor;
