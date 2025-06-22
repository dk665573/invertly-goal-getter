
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
        "Create and stick to a structured daily schedule with dedicated work blocks",
        "Use website blockers and put phone in airplane mode during focus sessions",
        "Set up weekly progress reviews and find an accountability partner",
        "Break down large tasks into smaller, manageable 25-minute chunks",
        "Take online courses and practice skills for 30 minutes daily"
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
        },
        body: JSON.stringify({ 
          goal,
          failures: failures.filter(f => f.trim() !== '')
        }),
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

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
      // Fallback to some default successes
      setSuccesses([
        "Create and maintain a structured daily routine with specific time blocks",
        "Eliminate distractions by using focus tools and dedicated workspaces",
        "Set up regular accountability check-ins and progress tracking systems",
        "Break down large goals into smaller, actionable daily tasks",
        "Invest in continuous learning and skill development in the target area"
      ]);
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
      <div className="relative overflow-hidden bg-gradient-to-br from-green-50/80 via-emerald-50/60 to-teal-50/40 rounded-2xl border border-green-100/50 p-6">
        <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 to-emerald-500/5"></div>
        <div className="relative">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <CheckCircle size={20} className="text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-green-900 mb-2">Your personalized action plan</h3>
              <p className="text-sm text-green-800 leading-relaxed">
                Based on your potential obstacles, here are specific strategies to help you achieve: <span className="font-medium">{goal}</span>
              </p>
            </div>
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
              <p className="text-sm text-gray-600">Analyzing your obstacles and creating actionable strategies...</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h4 className="text-lg font-medium text-gray-900">Success strategies</h4>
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
                  Strategy {index + 1}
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
        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-2xl py-6 h-auto shadow-lg shadow-green-500/25 transition-all group"
      >
        Generate Daily Habits
        <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
      </Button>
    </div>
  );
};

export default SuccessEditor;
