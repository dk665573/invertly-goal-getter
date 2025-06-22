
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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

  const handleSuccessChange = (index: number, value: string) => {
    const newSuccesses = [...successes];
    newSuccesses[index] = value;
    setSuccesses(newSuccesses);
  };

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
    <div className="space-y-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 bg-gradient-to-br from-green-100 to-emerald-200 rounded-2xl flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">Your Ways to Succeed</h3>
          <p className="text-gray-600 text-sm">
            We've inverted your obstacles into actionable strategies. Review and edit these to make them perfectly fit your situation.
          </p>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-8">
          <div className="text-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-green-500 mx-auto" />
            <p className="text-gray-600">Inverting obstacles into success strategies...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-gray-700">
              Your personalized ways to succeed:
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
          
          {successes.map((success, index) => (
            <div key={index} className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Way to succeed #{index + 1}
              </label>
              <Textarea
                value={success}
                onChange={(e) => handleSuccessChange(index, e.target.value)}
                placeholder="Edit this success strategy to fit your specific situation..."
                className="min-h-[80px] bg-white border-green-200 focus:border-green-400 focus:ring-2 focus:ring-green-200 rounded-xl resize-none"
              />
            </div>
          ))}
        </div>
      )}

      <Button 
        onClick={handleSubmit}
        disabled={filledSuccessesCount === 0}
        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl py-6 h-auto shadow-lg transition-all"
      >
        Create habits from {filledSuccessesCount} ways to succeed →
      </Button>
    </div>
  );
};

export default SuccessEditor;
