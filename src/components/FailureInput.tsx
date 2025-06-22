
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';

interface FailureInputProps {
  goal: string;
  onSubmit: (failures: string[]) => void;
  testMode?: boolean;
}

const FailureInput = ({ goal, onSubmit, testMode = false }: FailureInputProps) => {
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleFailureChange = (index: number, value: string) => {
    const newFailures = [...failures];
    newFailures[index] = value;
    setFailures(newFailures);
  };

  const generateFailures = async () => {
    setIsGenerating(true);
    
    if (testMode) {
      // Test mode: Use predefined failures
      const testFailures = [
        "Lack of consistent daily routine and planning",
        "Getting distracted by social media and entertainment",
        "Not having clear milestones and accountability measures",
        "Procrastinating on important but difficult tasks",
        "Insufficient knowledge or skills in the required area"
      ];
      
      setTimeout(() => {
        setFailures(testFailures);
        setIsGenerating(false);
      }, 1500);
      return;
    }

    try {
      const response = await fetch('https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/generate-failures', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ goal }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate failures');
      }

      const data = await response.json();
      if (data.failures && Array.isArray(data.failures)) {
        setFailures(data.failures);
      }
    } catch (error) {
      console.error('Error generating failures:', error);
      // Fallback to manual entry
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = () => {
    const nonEmptyFailures = failures.filter(f => f.trim() !== '');
    if (nonEmptyFailures.length === 0) {
      alert('Please add at least one failure point.');
      return;
    }
    onSubmit(failures);
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-red-50 to-pink-50 p-4 rounded-2xl border border-red-100">
        <h3 className="font-semibold text-gray-800 mb-2">Think backwards - what could go wrong?</h3>
        <p className="text-sm text-gray-600">
          Let's identify the potential failure points that could prevent you from achieving: <strong>{goal}</strong>
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h4 className="font-medium text-gray-700">Potential failure points:</h4>
          <Button
            onClick={generateFailures}
            disabled={isGenerating}
            variant="outline"
            size="sm"
            className="text-xs bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
          >
            {isGenerating ? (
              <>
                <Loader2 size={12} className="mr-1 animate-spin" />
                Generating...
              </>
            ) : (
              'Generate Ideas'
            )}
          </Button>
        </div>

        {failures.map((failure, index) => (
          <div key={index} className="space-y-2">
            <label className="text-sm text-gray-600 font-medium">
              Failure point {index + 1}:
            </label>
            <Textarea
              value={failure}
              onChange={(e) => handleFailureChange(index, e.target.value)}
              placeholder={`What could cause you to fail at ${goal}?`}
              className="min-h-[80px] bg-red-50/50 border-red-200 focus:border-red-300 rounded-xl resize-none"
              rows={3}
            />
          </div>
        ))}
      </div>

      <div className="flex gap-3 pt-4">
        <Button
          onClick={handleSubmit}
          className="flex-1 bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white rounded-xl py-3 shadow-lg"
        >
          Continue to Success Planning
          <ArrowRight size={16} className="ml-2" />
        </Button>
      </div>
    </div>
  );
};

export default FailureInput;
