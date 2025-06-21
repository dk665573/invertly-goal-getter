
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
      <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
        <p className="text-amber-800 font-medium mb-2">Your Goal:</p>
        <p className="text-amber-900">{goal}</p>
      </div>

      <div className="bg-gray-50 p-4 rounded-lg">
        <p className="text-sm text-gray-700">
          <strong>Charlie Munger's Inversion Method:</strong> Instead of thinking about how to succeed, 
          first think about all the ways you could fail. This helps identify obstacles and create a more robust plan.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex justify-between items-center">
          <Label className="text-base font-medium">
            5 ways you could fail at this goal:
          </Label>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={generateFailures}
            disabled={isGenerating}
          >
            {isGenerating ? 'Generating...' : 'Regenerate'}
          </Button>
        </div>
        
        {failures.map((failure, index) => (
          <div key={index} className="space-y-2">
            <Label htmlFor={`failure-${index}`} className="text-sm text-gray-600">
              Failure #{index + 1}
            </Label>
            <Input
              id={`failure-${index}`}
              type="text"
              value={failure}
              onChange={(e) => handleFailureChange(index, e.target.value)}
              placeholder={isGenerating ? 'Generating...' : `Edit this failure scenario...`}
              className="h-11"
              disabled={isGenerating}
            />
          </div>
        ))}

        <div className="flex justify-between items-center text-sm text-gray-600">
          <span>Progress: {filledCount}/5 failures identified</span>
          {!isValid && filledCount > 0 && (
            <span className="text-amber-600">Fill all 5 to continue</span>
          )}
        </div>

        <Button 
          type="submit" 
          className="w-full text-lg py-6"
          disabled={!isValid || isGenerating}
        >
          Generate Success Plan
        </Button>
      </form>
    </div>
  );
};

export default FailureInput;
