import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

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
    <motion.div 
      className="space-y-8"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-4">
          <Label htmlFor="goal" className="text-xs uppercase tracking-widest text-muted-foreground block">
            What would you like to achieve?
          </Label>
          <div className="relative">
            <Input
              id="goal"
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Get in better shape, Learn a new skill..."
              className="text-base p-5 h-auto bg-muted/50 border-border/50 rounded-2xl focus:border-primary/50 focus:ring-primary/20 transition-all duration-300 placeholder:text-muted-foreground/50"
              maxLength={200}
            />
          </div>
        </div>
        
        <div className="relative overflow-hidden inverso-glass rounded-2xl p-5">
          <div className="text-center">
            <p className="text-xs uppercase tracking-widest text-primary/70 mb-2">Pro tip</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Be specific but concise. Think about what success would actually look like for you.
            </p>
          </div>
        </div>

        <Button 
          type="submit" 
          className="w-full text-sm py-6 h-auto bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))] group"
          disabled={!goal.trim()}
        >
          Continue
          <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform duration-300" />
        </Button>
      </form>
    </motion.div>
  );
};

export default GoalInput;
