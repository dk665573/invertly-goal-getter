
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  onSubmit: (successes: string[]) => void;
}

const SuccessEditor = ({ goal, failures, onSubmit }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateSuccesses = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-successes', {
        body: { goal, failures }
      });

      if (error) {
        console.error('Error generating successes:', error);
        return;
      }

      if (data?.successes) {
        setSuccesses(data.successes);
      }
    } catch (error) {
      console.error('Error generating successes:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    generateSuccesses();
  }, [failures]);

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
      <div className="bg-amber-50/80 p-4 rounded-2xl border border-amber-100">
        <p className="text-amber-800 font-medium mb-2 text-sm">Your Goal:</p>
        <p className="text-amber-900 text-sm">{goal}</p>
      </div>

      <div className="bg-green-50/80 p-4 rounded-2xl border border-green-100">
        <div className="flex justify-between items-center mb-3">
          <p className="text-green-800 font-medium text-sm">Your AI-Generated Success Plan:</p>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={generateSuccesses}
            disabled={isGenerating}
            className="bg-white/80 border-gray-200 text-gray-700 hover:bg-white/90 rounded-full px-3 py-1 text-xs"
          >
            {isGenerating ? 'Generating...' : 'Regenerate'}
          </Button>
        </div>
        <p className="text-sm text-green-700">
          AI has analyzed your failures and generated specific success actions. Edit them to make them more personal and actionable.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {successes.map((success, index) => (
          <div key={index} className="space-y-3">
            <div className="flex items-start gap-4 p-3 bg-gray-50/80 rounded-xl border border-gray-100">
              <div className="flex-1">
                <Label className="text-xs text-gray-500 uppercase tracking-wide font-medium">
                  Failure #{index + 1}
                </Label>
                <p className="text-sm text-gray-700 mt-1">{failures[index]}</p>
              </div>
              <div className="text-xl text-gray-400 mt-2">→</div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor={`success-${index}`} className="text-sm font-medium text-green-700">
                Success Action #{index + 1}
              </Label>
              <textarea
                id={`success-${index}`}
                value={success}
                onChange={(e) => handleSuccessChange(index, e.target.value)}
                className="w-full p-3 bg-white/80 border border-green-200 rounded-xl focus:border-green-400 focus:ring-green-400/20 transition-all resize-none text-sm"
                placeholder={isGenerating ? "Generating..." : "Edit this success action..."}
                disabled={isGenerating}
                rows={2}
              />
            </div>
          </div>
        ))}

        <div className="pt-4">
          <Button 
            type="submit" 
            className="w-full text-base py-4 h-12 bg-green-500 hover:bg-green-600 text-white rounded-2xl shadow-lg transition-all"
            disabled={!isValid || isGenerating}
          >
            Save Goal & Success Plan
          </Button>
        </div>
      </form>
    </div>
  );
};

export default SuccessEditor;
