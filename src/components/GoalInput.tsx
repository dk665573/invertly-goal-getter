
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
      <div className="space-y-2">
        <Label htmlFor="goal" className="text-base font-medium">
          Enter your goal:
        </Label>
        <Input
          id="goal"
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="e.g., Get in better shape, Learn a new skill, Start a business..."
          className="text-lg p-4 h-12"
          maxLength={200}
        />
        <div className="text-sm text-gray-500 text-right">
          {goal.length}/200 characters
        </div>
      </div>
      
      <div className="bg-blue-50 p-4 rounded-lg">
        <p className="text-sm text-blue-800">
          <strong>Tip:</strong> Be specific but concise. Think about what success would look like for you.
        </p>
      </div>

      <Button 
        type="submit" 
        className="w-full text-lg py-6"
        disabled={!goal.trim()}
      >
        Continue to Failure Analysis
      </Button>
    </form>
  );
};

export default GoalInput;
