import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Loader2, Edit3 } from 'lucide-react';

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
      // Test mode: Use predefined successes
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

      if (!response.ok) {
        throw new Error('Failed to generate successes');
      }

      const data = await response.json();
      if (data.successes && Array.isArray(data.successes)) {
        setSuccesses(data.successes);
      }
    } catch (error) {
      console.error('Error generating successes:', error);
      // Keep the empty successes for manual entry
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
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-2xl border border-green-100">
        <h3 className="font-semibold text-gray-800 mb-2">Your action plan for success</h3>
        <p className="text-sm text-gray-600">
          Based on your potential failure points, here are specific actions to help you achieve: <strong>{goal}</strong>
        </p>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 size={32} className="animate-spin text-green-500 mx-auto mb-4" />
            <p className="text-gray-600">Generating your success plan...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="font-medium text-gray-700">Success actions:</h4>
            <Button
              onClick={generateSuccesses}
              disabled={isGenerating}
              variant="outline"
              size="sm"
              className="text-xs bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
            >
              <Edit3 size={12} className="mr-1" />
              Regenerate
            </Button>
          </div>

          {successes.map((success, index) => (
            <div key={index} className="space-y-2">
              <label className="text-sm text-gray-600 font-medium">
                Action {index + 1}:
              </label>
              <Textarea
                value={success}
                onChange={(e) => handleSuccessChange(index, e.target.value)}
                placeholder={`Specific action to avoid failure point ${index + 1}...`}
                className="min-h-[80px] bg-green-50/50 border-green-200 focus:border-green-300 rounded-xl resize-none"
                rows={3}
              />
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-3 pt-4">
        <Button
          onClick={handleSubmit}
          disabled={isGenerating}
          className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-xl py-3 shadow-lg"
        >
          Generate Habits
          <ArrowRight size={16} className="ml-2" />
        </Button>
      </div>
    </div>
  );
};

export default SuccessEditor;
