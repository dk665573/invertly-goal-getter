
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, ArrowLeft, Loader2, Lightbulb } from 'lucide-react';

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
      console.log('Generating failures for goal:', goal);
      
      const response = await fetch('https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/generate-failures', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ goal }),
      });

      console.log('Response status:', response.status);
      console.log('Response ok:', response.ok);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API error response:', errorText);
        throw new Error(`Failed to generate failures: ${response.status}`);
      }

      const data = await response.json();
      console.log('Generated failures data:', data);
      
      if (data.failures && Array.isArray(data.failures)) {
        setFailures(data.failures);
      } else {
        console.error('Invalid response format:', data);
        throw new Error('Invalid response format from API');
      }
    } catch (error) {
      console.error('Error generating failures:', error);
      // Fallback to some default failures
      setFailures([
        "Lack of consistent daily routine and planning",
        "Getting distracted by competing priorities",
        "Not having clear milestones and progress tracking",
        "Procrastinating on difficult or uncomfortable tasks",
        "Insufficient preparation and skill development"
      ]);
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
    <div className="space-y-8">
      <div className="relative overflow-hidden bg-gradient-to-br from-red-50/80 via-pink-50/60 to-orange-50/40 rounded-2xl border border-red-100/50 p-6">
        <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 to-pink-500/5"></div>
        <div className="relative">
          <div className="flex items-start gap-4 mb-4">
            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <div className="text-red-600 text-lg">⚠️</div>
            </div>
            <div>
              <h3 className="font-semibold text-red-900 mb-2">Think backwards - what could go wrong?</h3>
              <p className="text-sm text-red-800 leading-relaxed">
                Let's identify potential obstacles that could prevent you from achieving: <span className="font-medium">{goal}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h4 className="text-lg font-medium text-gray-900">Potential failure points</h4>
          <Button
            onClick={generateFailures}
            disabled={isGenerating}
            variant="outline"
            size="sm"
            className="bg-white border-red-200 text-red-700 hover:bg-red-50 hover:border-red-300 rounded-xl transition-all"
          >
            {isGenerating ? (
              <>
                <Loader2 size={14} className="mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Lightbulb size={14} className="mr-2" />
                Generate Ideas
              </>
            )}
          </Button>
        </div>

        <div className="space-y-4">
          {failures.map((failure, index) => (
            <div key={index} className="space-y-3">
              <label className="text-sm font-medium text-gray-700">
                Failure point {index + 1}
              </label>
              <Textarea
                value={failure}
                onChange={(e) => handleFailureChange(index, e.target.value)}
                placeholder={`What could prevent you from achieving ${goal}?`}
                className="min-h-[100px] bg-white border-gray-200 focus:border-red-300 focus:ring-red-300/20 rounded-xl resize-none transition-all shadow-sm"
                rows={3}
              />
            </div>
          ))}
        </div>
      </div>

      <Button
        onClick={handleSubmit}
        className="w-full bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white rounded-2xl py-6 h-auto shadow-lg shadow-red-500/25 transition-all group"
      >
        Continue to Success Planning
        <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
      </Button>
    </div>
  );
};

export default FailureInput;
