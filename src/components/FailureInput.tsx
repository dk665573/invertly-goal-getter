
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, AlertTriangle, Lightbulb } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";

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
    if (!goal.trim()) return;
    
    setIsGenerating(true);
    
    try {
      if (testMode) {
        const testFailures = [
          'Lack of clear planning and structure',
          'Getting distracted by other priorities',
          'Not tracking progress regularly',
          'Giving up when facing obstacles',
          'Not seeking help when needed'
        ];
        setFailures(testFailures);
      } else {
        const response = await supabase.functions.invoke('generate-failures', {
          body: { goal }
        });

        if (response.data?.failures) {
          setFailures(response.data.failures);
        }
      }
    } catch (error) {
      console.error('Error generating failures:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (goal) {
      generateFailures();
    }
  }, [goal]);

  const handleSubmit = () => {
    const filledFailures = failures.filter(f => f.trim() !== '');
    if (filledFailures.length > 0) {
      onSubmit(failures);
    }
  };

  const filledFailuresCount = failures.filter(f => f.trim() !== '').length;
  const showEmpathyHook = filledFailuresCount >= 5;

  return (
    <div className="space-y-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 bg-gradient-to-br from-amber-100 to-orange-200 rounded-2xl flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-amber-600" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-2">Identify Ways to Fail</h3>
          <p className="text-gray-600 text-sm leading-relaxed">
            Our brains are naturally wired to spot danger and obstacles. Let's use this superpower to identify what could go wrong, then flip it to create your success plan.
          </p>
        </div>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-8">
          <div className="text-center space-y-4">
            <Loader2 className="w-8 h-8 animate-spin text-amber-500 mx-auto" />
            <p className="text-gray-600">Analyzing potential obstacles...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {failures.map((failure, index) => (
            <div key={index} className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Way to fail #{index + 1}
              </label>
              <Textarea
                value={failure}
                onChange={(e) => handleFailureChange(index, e.target.value)}
                placeholder={`What could prevent you from achieving: "${goal}"?`}
                className="min-h-[80px] bg-white border-amber-200 focus:border-amber-400 focus:ring-2 focus:ring-amber-200 rounded-xl resize-none"
              />
            </div>
          ))}
          
          {showEmpathyHook && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 mt-6">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Lightbulb className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-blue-800 text-sm font-medium mb-1">
                    Sound familiar? You're not alone.
                  </p>
                  <p className="text-blue-700 text-sm leading-relaxed">
                    It's incredibly hard to catch ourselves falling into these patterns. That's exactly why this method works - we're turning your natural ability to spot problems into your success strategy.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Button 
        onClick={handleSubmit}
        disabled={filledFailuresCount === 0}
        className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl py-6 h-auto shadow-lg transition-all"
      >
        Continue with {filledFailuresCount} ways to fail →
      </Button>
    </div>
  );
};

export default FailureInput;
