
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, RefreshCw } from 'lucide-react';

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  onSubmit: (successes: string[]) => void;
}

const SuccessEditor = ({ goal, failures, onSubmit }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateSuccesses = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-successes', {
        body: { goal, failures }
      });

      if (error) {
        console.error('Error generating successes:', error);
        return;
      }

      if (data?.successes) {
        // Make successes more concise and habit-like
        const habitLikeSuccesses = data.successes.map((success: string) => {
          // Convert to more actionable, habit-like language
          return success
            .replace(/^Create a detailed/, 'Set up')
            .replace(/^Establish/, 'Create')
            .replace(/^Develop a/, 'Build')
            .replace(/regularly review and adjust/, 'review weekly')
            .replace(/consistently track/, 'track daily')
            .replace(/maintain discipline/, 'stay disciplined')
            .replace(/avoid the temptation/, 'resist')
            .replace(/focus on long-term/, 'think long-term')
            .split('.')[0]; // Take only first sentence for conciseness
        });
        setSuccesses(habitLikeSuccesses);
      }
    } catch (error) {
      console.error('Error generating successes:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    generateSuccesses();
  }, [failures]);

  const handleSuccessChange = (index: number, value: string) => {
    const newSuccesses = [...successes];
    newSuccesses[index] = value;
    setSuccesses(newSuccesses);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(successes.map(s => s.trim()));
  };

  const isValid = successes.every(s => s.trim() !== '');

  return (
    <div className="space-y-6">
      <div className="bg-amber-50/80 p-4 rounded-xl border border-amber-100">
        <p className="text-amber-800 font-medium mb-1 text-sm">Goal:</p>
        <p className="text-amber-900 text-sm">{goal}</p>
      </div>

      <div className="bg-green-50/80 p-4 rounded-xl border border-green-100">
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-green-600" />
            <p className="text-green-800 font-medium text-sm">Success Actions</p>
          </div>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={generateSuccesses}
            disabled={isGenerating}
            className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-3 py-1 text-xs h-7"
          >
            <RefreshCw size={12} className={`mr-1 ${isGenerating ? 'animate-spin' : ''}`} />
            {isGenerating ? 'Generating...' : 'Regenerate'}
          </Button>
        </div>
        <p className="text-sm text-green-700">
          AI created actionable habits from your failures.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {successes.map((success, index) => (
          <div key={index} className="space-y-2">
            <div className="flex items-start gap-3 p-3 bg-gray-50/80 rounded-lg border border-gray-100">
              <div className="flex-1">
                <Label className="text-xs text-gray-500 uppercase tracking-wide font-medium">
                  Problem #{index + 1}
                </Label>
                <p className="text-sm text-gray-700 mt-1">{failures[index]}</p>
              </div>
              <div className="text-lg text-gray-400">→</div>
            </div>
            
            <div className="space-y-1">
              <Label htmlFor={`success-${index}`} className="text-sm font-medium text-green-700">
                Action #{index + 1}
              </Label>
              <textarea
                id={`success-${index}`}
                value={success}
                onChange={(e) => handleSuccessChange(index, e.target.value)}
                className="w-full p-3 bg-white/90 border border-green-200 rounded-lg focus:border-green-400 focus:ring-green-400/20 transition-all resize-none text-sm"
                placeholder={isGenerating ? "Generating..." : "Edit this action..."}
                disabled={isGenerating}
                rows={2}
              />
            </div>
          </div>
        ))}

        <Button 
          type="submit" 
          className="w-full py-3 bg-green-500 hover:bg-green-600 text-white rounded-xl shadow-lg transition-all"
          disabled={!isValid || isGenerating}
        >
          Create Habits
        </Button>
      </form>
    </div>
  );
};

export default SuccessEditor;
