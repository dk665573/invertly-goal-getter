
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
      const prompt = `Given the goal: "${goal}" and these failure scenarios:
${failures.map((failure, index) => `${index + 1}. ${failure}`).join('\n')}

For each failure scenario, generate a specific, actionable success strategy that directly counteracts that failure. Each success action should be concrete and implementable. Return exactly 5 success actions, one per line, without numbering.

Example:
Failure: "Delaying action due to fear, perfectionism, or overthinking"
Success: "Taking imperfect action and iterating based on feedback"`;

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.REACT_APP_OPENAI_API_KEY || 'your-api-key-here'}`
        },
        body: JSON.stringify({
          model: 'gpt-4',
          messages: [
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 400,
          temperature: 0.7
        })
      });

      if (response.ok) {
        const data = await response.json();
        const generatedSuccesses = data.choices[0].message.content
          .split('\n')
          .filter((line: string) => line.trim())
          .slice(0, 5);
        
        // Pad with empty strings if we got less than 5
        while (generatedSuccesses.length < 5) {
          generatedSuccesses.push('');
        }
        
        setSuccesses(generatedSuccesses);
      } else {
        // Fallback to simple inversion if API fails
        const fallbackSuccesses = failures.map(failure => 
          `Address: ${failure.toLowerCase()}`
        );
        setSuccesses(fallbackSuccesses);
      }
    } catch (error) {
      console.error('Error generating successes:', error);
      // Fallback to simple inversion if error occurs
      const fallbackSuccesses = failures.map(failure => 
        `Address: ${failure.toLowerCase()}`
      );
      setSuccesses(fallbackSuccesses);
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
      <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
        <p className="text-amber-800 font-medium mb-2">Your Goal:</p>
        <p className="text-amber-900">{goal}</p>
      </div>

      <div className="bg-green-50 p-4 rounded-lg border border-green-200">
        <div className="flex justify-between items-center mb-3">
          <p className="text-green-800 font-medium">Your AI-Generated Success Plan:</p>
          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={generateSuccesses}
            disabled={isGenerating}
          >
            {isGenerating ? 'Generating...' : 'Regenerate'}
          </Button>
        </div>
        <p className="text-sm text-green-700">
          AI has analyzed your failures and generated specific success actions. Edit them to make them more personal and actionable.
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
                placeholder={isGenerating ? "Generating..." : "Edit this success action..."}
                disabled={isGenerating}
              />
            </div>
          </div>
        ))}

        <div className="pt-4">
          <Button 
            type="submit" 
            className="w-full text-lg py-6 bg-green-600 hover:bg-green-700"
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
