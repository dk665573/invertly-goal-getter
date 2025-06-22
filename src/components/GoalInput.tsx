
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
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <Label htmlFor="goal" className="text-lg font-medium text-gray-900">
            What would you like to achieve?
          </Label>
          <div className="relative">
            <Input
              id="goal"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Get in better shape, Learn a new skill, Start a business..."
              className="text-base p-6 h-auto bg-white border-gray-200 rounded-2xl focus:border-blue-400 focus:ring-blue-400/20 transition-all placeholder:text-gray-400 shadow-sm"
              maxLength={200}
            />
            <div className="absolute -bottom-6 right-0 text-xs text-gray-400">
              {goal.length}/200
            </div>
          </div>
        </div>
        
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-50/80 via-indigo-50/60 to-purple-50/40 rounded-2xl border border-blue-100/50 p-6">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-indigo-500/5"></div>
          <div className="relative flex items-start gap-3">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
            </div>
            <div>
              <p className="text-sm font-medium text-blue-900 mb-1">Pro tip</p>
              <p className="text-sm text-blue-800 leading-relaxed">
                Be specific but concise. Think about what success would actually look like for you.
              </p>
            </div>
          </div>
        </div>

        <Button 
          type="submit" 
          className="w-full text-base py-6 h-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl shadow-lg shadow-blue-500/25 transition-all group"
          disabled={!goal.trim()}
        >
          Continue to Analysis
          <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
        </Button>
      </form>
    </div>
  );
};

export default GoalInput;
