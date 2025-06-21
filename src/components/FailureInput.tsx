
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

interface FailureInputProps {
  goal: string;
  onSubmit: (failures: string[]) => void;
}

const FailureInput = ({ goal, onSubmit }: FailureInputProps) => {
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateFailures = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-failures', {
        body: { goal }
      });

      if (error) {
        console.error('Error generating failures:', error);
        return;
      }

      if (data?.failures) {
        setFailures(data.failures);
      }
    } catch (error) {
      console.error('Error generating failures:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    generateFailures();
  }, [goal]);

  const handleFailureChange = (index: number, value: string) => {
    const newFailures = [...failures];
    newFailures[index] = value;
    setFailures(newFailures);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const filledFailures = failures.filter(f => f.trim() !== '');
    if (filledFailures.length === 5) {
      onSubmit(failures.map(f => f.trim()));
    }
  };

  const filledCount = failures.filter(f => f.trim() !== '').length;
  const isValid = filledCount === 5;

  return (
    <div className="space-y-6">
      <div className="bg-amber-50/80 p-4 rounded-2xl border border-amber-100">
        <p className="text-amber-800 font-medium mb-2 text-sm">Your Goal:</p>
        <p className="text-amber-900 text-sm">{goal}</p>
      </div>

      <div className="bg-gray-50/80 p-4 rounded-2xl border border-gray-100">
        <p className="text-sm text-gray-700">
          <strong>Charlie Munger's Inversion Method:</strong> Instead of thinking about how to succeed, 
          first think about all the ways you could fail. This helps identify obstacles and create a more robust plan.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex justify-between items-center">
          <Label className="text-base font-medium text-gray-800">
            5 ways you could fail at this goal:
          </Label>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={generateFailures}
            disabled={isGenerating}
            className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-3 py-1 text-xs"
          >
            {isGenerating ? 'Generating...' : 'Regenerate'}
          </Button>
        </div>
        
        {failures.map((failure, index) => (
          <div key={index} className="space-y-2">
            <Label htmlFor={`failure-${index}`} className="text-sm text-gray-600 font-medium">
              Failure #{index + 1}
            </Label>
            <textarea
              id={`failure-${index}`}
              value={failure}
              onChange={(e) => handleFailureChange(index, e.target.value)}
              placeholder={isGenerating ? 'Generating...' : `Edit this failure scenario...`}
              className="w-full p-3 bg-white/80 border border-gray-200 rounded-xl focus:border-red-300 focus:ring-red-300/20 transition-all resize-none text-sm"
              disabled={isGenerating}
              rows={2}
            />
          </div>
        ))}

        <div className="flex justify-between items-center text-sm text-gray-600 pt-2">
          <span>Progress: {filledCount}/5 failures identified</span>
          {!isValid && filledCount > 0 && (
            <span className="text-amber-600">Fill all 5 to continue</span>
          )}
        </div>

        <Button 
          type="submit" 
          className="w-full text-base py-4 h-12 bg-blue-500 hover:bg-blue-600 text-white rounded-2xl shadow-lg transition-all"
          disabled={!isValid || isGenerating}
        >
          Generate Success Plan
        </Button>
      </form>
    </div>
  );
};

export default FailureInput;
