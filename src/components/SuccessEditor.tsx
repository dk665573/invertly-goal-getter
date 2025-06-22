
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Loader2, Edit3, CheckCircle } from 'lucide-react';

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  onSubmit: (successes: string[]) => void;
  testMode?: boolean;
}

const SuccessEditor = ({ goal, failures, onSubmit, testMode = false }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (failures.some(f => f.trim() !== '')) {
      generateSuccesses();
    }
  }, []);

  const handleSuccessChange = (index: number, value: string) => {
    const newSuccesses = [...successes];
    newSuccesses[index] = value;
    setSuccesses(newSuccesses);
  };

  const generateSuccesses = async () => {
    setIsGenerating(true);
    
    if (testMode) {
      const testSuccesses = [
        `Create and stick to a structured daily schedule with dedicated work blocks for: ${goal}`,
        `Use website blockers and put phone in airplane mode during focus sessions for: ${goal}`,
        `Set up weekly progress reviews and find an accountability partner for: ${goal}`,
        `Break down ${goal} into smaller, manageable 25-minute chunks`,
        `Take online courses and practice skills for 30 minutes daily toward: ${goal}`
      ];
      
      setTimeout(() => {
        setSuccesses(testSuccesses);
        setIsGenerating(false);
      }, 2000);
      return;
    }

    try {
      console.log('Generating successes for goal:', goal);
      console.log('Using failures:', failures);
      
      const response = await fetch('https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/generate-successes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NDU4MDQsImV4cCI6MjA2NjEyMTgwNH0.YqcCVARFFB5ojgAmifRbHPJWiZyll0RvgIUJ4SuzLf4'}`,
        },
        body: JSON.stringify({ 
          goal,
          failures: failures.filter(f => f.trim() !== '')
        }),
      });

      console.log('Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`Failed to generate successes: ${response.status}`);
      }

      const data = await response.json();
      console.log('Generated successes data:', data);
      
      if (data.successes && Array.isArray(data.successes)) {
        setSuccesses(data.successes);
      } else {
        console.error('Invalid response format:', data);
        throw new Error('Invalid response format from API');
      }
    } catch (error) {
      console.error('Error generating successes:', error);
      // Dynamic fallback based on goal and failures
      const failuresList = failures.filter(f => f.trim() !== '');
      const fallbackSuccesses = failuresList.length > 0 ? 
        failuresList.map(failure => `Create specific action plan to overcome: ${failure}`) :
        [
          `Set up structured daily routine for achieving: ${goal}`,
          `Establish accountability system for: ${goal}`,
          `Break down ${goal} into manageable daily tasks`,
          `Create progress tracking system for: ${goal}`,
          `Develop consistent habits that support: ${goal}`
        ];
      
      setSuccesses(fallbackSuccesses.slice(0, 5));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = () => {
    const nonEmptySuccesses = successes.filter(s => s.trim() !== '');
    if (nonEmptySuccesses.length === 0) {
      alert('Please add at least one success action.');
      return;
    }
    onSubmit(successes);
  };

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden bg-green-50 rounded-2xl border border-green-100 p-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
            <CheckCircle size={20} className="text-green-600" />
          </div>
          <div>
            <h3 className="font-semibold text-green-900 mb-2">Your personalized action plan</h3>
            <p className="text-sm text-green-800 leading-relaxed">
              Based on your potential obstacles, here are specific actions to help you achieve: <span className="font-medium">{goal}</span>
            </p>
          </div>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="relative">
              <div className="w-12 h-12 border-4 border-green-200 rounded-full animate-spin border-t-green-500 mx-auto"></div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-gray-900">Crafting your success plan</h3>
              <p className="text-sm text-gray-600">Analyzing your obstacles and creating actionable solutions...</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h4 className="text-lg font-medium text-gray-900">Success actions</h4>
            <Button
              onClick={generateSuccesses}
              disabled={isGenerating}
              variant="outline"
              size="sm"
              className="bg-white border-green-200 text-green-700 hover:bg-green-50 hover:border-green-300 rounded-xl transition-all"
            >
              <Edit3 size={14} className="mr-2" />
              Regenerate
            </Button>
          </div>

          <div className="space-y-4">
            {successes.map((success, index) => (
              <div key={index} className="space-y-3">
                <label className="text-sm font-medium text-gray-700">
                  Action {index + 1}
                </label>
                <Textarea
                  value={success}
                  onChange={(e) => handleSuccessChange(index, e.target.value)}
                  placeholder={`Specific action to overcome obstacle ${index + 1}...`}
                  className="min-h-[100px] bg-white border-gray-200 focus:border-green-300 focus:ring-green-300/20 rounded-xl resize-none transition-all shadow-sm"
                  rows={3}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <Button
        onClick={handleSubmit}
        disabled={isGenerating}
        className="w-full bg-green-600 hover:bg-green-700 text-white rounded-xl py-6 h-auto shadow-sm transition-all group"
      >
        Generate Daily Habits
        <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
      </Button>
    </div>
  );
};

export default SuccessEditor;
