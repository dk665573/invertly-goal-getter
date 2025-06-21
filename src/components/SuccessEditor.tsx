
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  initialSuccesses: string[];
  onSubmit: (successes: string[]) => void;
}

const SuccessEditor = ({ goal, failures, initialSuccesses, onSubmit }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(initialSuccesses);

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
      <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
        <p className="text-amber-800 font-medium mb-2">Your Goal:</p>
        <p className="text-amber-900">{goal}</p>
      </div>

      <div className="bg-green-50 p-4 rounded-lg border border-green-200">
        <p className="text-green-800 font-medium mb-3">Your Success Plan (Inverted Failures):</p>
        <p className="text-sm text-green-700">
          We've automatically inverted your failures into success actions. Feel free to edit them to make them more specific and actionable.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {successes.map((success, index) => (
          <div key={index} className="space-y-3">
            <div className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
              <div className="flex-1">
                <Label className="text-xs text-gray-500 uppercase tracking-wide">
                  Failure #{index + 1}
                </Label>
                <p className="text-sm text-gray-700 mt-1">{failures[index]}</p>
              </div>
              <div className="text-2xl text-gray-400">→</div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor={`success-${index}`} className="text-sm font-medium text-green-700">
                Success Action #{index + 1}
              </Label>
              <Input
                id={`success-${index}`}
                type="text"
                value={success}
                onChange={(e) => handleSuccessChange(index, e.target.value)}
                className="h-11 border-green-200 focus:border-green-400"
                placeholder="Edit this success action..."
              />
            </div>
          </div>
        ))}

        <div className="pt-4">
          <Button 
            type="submit" 
            className="w-full text-lg py-6 bg-green-600 hover:bg-green-700"
            disabled={!isValid}
          >
            Save Goal & Success Plan
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SuccessEditor;
