import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Loader2, RotateCcw, ArrowRight } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { motion } from 'framer-motion';

interface FailureInputProps {
  goal: string;
  onSubmit: (failures: string[]) => void;
  testMode?: boolean;
}

const FailureInput = ({ goal, onSubmit, testMode = false }: FailureInputProps) => {
  const [failures, setFailures] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateFailures = async () => {
    if (!goal.trim()) return;
    
    setIsGenerating(true);
    
    try {
      if (testMode) {
        const testFailures = [
          'Lack of consistent daily routine leads to procrastination and missed opportunities',
          'Not setting clear, measurable milestones makes progress impossible to track',
          'Trying to do everything at once without prioritizing leads to burnout',
          'Avoiding uncomfortable tasks and challenges prevents real growth',
          'Not seeking feedback or help when stuck wastes valuable time and energy'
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
    if (goal.trim()) {
      generateFailures();
    }
  }, [goal, testMode]);

  const handleSubmit = () => {
    const filledFailures = failures.filter(f => f.trim() !== '');
    if (filledFailures.length > 0) {
      onSubmit(failures);
    }
  };

  const handleRegenerate = () => {
    generateFailures();
  };

  const filledFailuresCount = failures.filter(f => f.trim() !== '').length;

  return (
    <motion.div 
      className="space-y-6"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="text-center space-y-3">
        <p className="text-muted-foreground text-sm leading-relaxed">
          Understanding potential obstacles helps us create a stronger plan.
        </p>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground text-sm">Analyzing potential obstacles...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Ways this could fail
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenerate}
              className="text-muted-foreground hover:text-foreground rounded-lg px-3 py-2 text-xs"
            >
              <RotateCcw className="w-3 h-3 mr-2" />
              Regenerate
            </Button>
          </div>
          
          <div className="space-y-3">
            {failures.filter(f => f.trim() !== '').map((failure, index) => (
              <motion.div 
                key={index} 
                className="text-sm text-foreground/80 bg-muted/30 px-4 py-3 rounded-xl border border-border/30 leading-relaxed"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1, duration: 0.4 }}
              >
                {failure}
              </motion.div>
            ))}
          </div>

          <div className="mt-6 p-4 inverso-glass rounded-2xl">
            <p className="text-sm text-muted-foreground leading-relaxed text-center">
              Next, we'll transform each obstacle into a success strategy.
            </p>
          </div>
        </div>
      )}

      {!isGenerating && (
        <Button 
          onClick={handleSubmit}
          disabled={filledFailuresCount === 0}
          className="w-full bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl py-6 h-auto transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))] text-sm group"
        >
          Continue with {filledFailuresCount} obstacles
          <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform duration-300" />
        </Button>
      )}
    </motion.div>
  );
};

export default FailureInput;
