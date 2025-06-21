
import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-3">
        <Label htmlFor="goal" className="text-base font-medium text-gray-800">
          Enter your goal:
        </Label>
        <Input
          id="goal"
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="e.g., Get in better shape, Learn a new skill, Start a business..."
          className="text-base p-4 h-14 bg-white/80 border-gray-200 rounded-2xl focus:border-blue-400 focus:ring-blue-400/20 transition-all"
          maxLength={200}
        />
        <div className="text-xs text-gray-500 text-right">
          {goal.length}/200 characters
        </div>
      </div>
      
      <div className="bg-blue-50/80 p-4 rounded-2xl border border-blue-100">
        <p className="text-sm text-blue-800">
          <strong>Tip:</strong> Be specific but concise. Think about what success would look like for you.
        </p>
      </div>

      <Button 
        type="submit" 
        className="w-full text-base py-4 h-12 bg-blue-500 hover:bg-blue-600 text-white rounded-2xl shadow-lg transition-all"
        disabled={!goal.trim()}
      >
        Continue to Failure Analysis
      </Button>
    </form>
  );
};

export default GoalInput;
