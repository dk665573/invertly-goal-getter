
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight } from 'lucide-react';

interface GoalInputProps {
  onSubmit: (goal: string) => void;
}

const GoalInput = ({ onSubmit }: GoalInputProps) => {
  const [goal, setGoal] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (goal.trim()) {
      onSubmit(goal.trim());
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
        <div className="space-y-3 sm:space-y-4">
          <Label htmlFor="goal" className="text-base sm:text-lg font-medium text-foreground block">
            What would you like to achieve?
          </Label>
          <div className="relative">
            <Input
              id="goal"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Get in better shape, Learn a new skill..."
              className="text-sm sm:text-base p-4 sm:p-6 h-auto bg-background border-border rounded-xl sm:rounded-2xl focus:border-blue-400 focus:ring-blue-400/20 transition-all placeholder:text-muted-foreground shadow-sm"
              maxLength={200}
            />
            <div className="absolute bottom-2 right-3 text-xs text-muted-foreground bg-background/80 px-1 rounded">
              {goal.length}/200
            </div>
          </div>
        </div>
        
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-50/80 via-indigo-50/60 to-purple-50/40 rounded-xl sm:rounded-2xl border border-blue-100/50 p-4 sm:p-6">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-indigo-500/5"></div>
          <div className="relative text-center">
            <div>
              <p className="text-xs sm:text-sm font-medium text-blue-900 mb-2">Pro tip</p>
              <p className="text-xs sm:text-sm text-blue-800 leading-relaxed">
                Be specific but concise. Think about what success would actually look like for you.
              </p>
            </div>
          </div>
        </div>

        <Button 
          type="submit" 
          className="w-full text-sm sm:text-base py-4 sm:py-6 h-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl sm:rounded-2xl shadow-lg shadow-blue-500/25 transition-all group touch-manipulation"
          disabled={!goal.trim()}
        >
          Continue to Analysis
          <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform sm:w-[18px] sm:h-[18px]" />
        </Button>
      </form>
    </div>
  );
};

export default GoalInput;
