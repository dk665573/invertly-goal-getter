
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Loader2 } from 'lucide-react';

interface FailureInputProps {
  goal: string;
  onSubmit: (failures: string[]) => void;
  testMode?: boolean;
}

const FailureInput = ({ goal, onSubmit, testMode = false }: FailureInputProps) => {
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  // Auto-generate failures when component mounts or goal changes
  useEffect(() => {
    if (goal && goal.trim() !== '') {
      generateFailures();
    }
  }, [goal]);

  const handleFailureChange = (index: number, value: string) => {
    const newFailures = [...failures];
    newFailures[index] = value;
    setFailures(newFailures);
  };

  const generateFailures = async () => {
    setIsGenerating(true);
    
    if (testMode) {
      const testFailures = [
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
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
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBoZmJjZnJrZGZqa2FlbmVlYnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA1NDU4MDQsImV4cCI6MjA2NjEyMTgwNH0.YqcCVARFFB5ojgAmifRbHPJWiZyll0RvgIUJ4SuzLf4'}`,
        },
        body: JSON.stringify({ goal }),
      });

      console.log('Response status:', response.status);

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
      // Fallback failures
      setFailures([
        `Lack of consistent daily routine for achieving: ${goal}`,
        `Getting distracted from focus on: ${goal}`,
        `Not tracking progress properly toward: ${goal}`,
        `Procrastinating on important tasks for: ${goal}`,
        `Insufficient preparation and planning for: ${goal}`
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

  if (isGenerating) {
    return (
      <div className="space-y-8">
        <div className="relative overflow-hidden bg-red-50 rounded-2xl border border-red-100 p-6">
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

        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="relative">
              <div className="w-12 h-12 border-4 border-red-200 rounded-full animate-spin border-t-red-500 mx-auto"></div>
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-medium text-gray-900">Analyzing potential obstacles...</h3>
              <p className="text-sm text-gray-600">Finding what could prevent your success</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden bg-red-50 rounded-2xl border border-red-100 p-6">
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

      <div className="space-y-6">
        <h4 className="text-lg font-medium text-gray-900">Potential failure points</h4>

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
        className="w-full bg-red-600 hover:bg-red-700 text-white rounded-2xl py-6 h-auto shadow-lg transition-all group"
      >
        Continue to Success Planning
        <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
      </Button>
    </div>
  );
};

export default FailureInput;
