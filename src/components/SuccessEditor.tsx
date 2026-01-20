import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Loader2, RotateCcw, ArrowRight } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { motion } from 'framer-motion';

interface SuccessEditorProps {
  goal: string;
  failures: string[];
  onSubmit: (successes: string[]) => void;
  testMode?: boolean;
}

const SuccessEditor = ({ goal, failures, onSubmit, testMode = false }: SuccessEditorProps) => {
  const [successes, setSuccesses] = useState<string[]>(['', '', '', '', '']);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateSuccesses = async () => {
    if (failures.length === 0) return;
    
    setIsGenerating(true);
    
    try {
      if (testMode) {
        const testSuccesses = [
          'Create a detailed daily schedule and stick to it',
          'Set up a distraction-free workspace and time blocks',
          'Track progress weekly with specific metrics',
          'Build a support system and ask for help early',
          'Plan for obstacles and have backup strategies'
        ];
        setSuccesses(testSuccesses);
      } else {
        const response = await supabase.functions.invoke('generate-successes', {
          body: { goal, failures }
        });

        if (response.data?.successes) {
          setSuccesses(response.data.successes);
        }
      }
    } catch (error) {
      console.error('Error generating successes:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (failures.length > 0) {
      generateSuccesses();
    }
  }, [failures]);

  const handleSubmit = () => {
    const filledSuccesses = successes.filter(s => s.trim() !== '');
    if (filledSuccesses.length > 0) {
      onSubmit(successes);
    }
  };

  const handleRegenerate = () => {
    generateSuccesses();
  };

  const filledSuccessesCount = successes.filter(s => s.trim() !== '').length;

  return (
    <motion.div 
      className="space-y-6"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="text-center space-y-3">
        <p className="text-muted-foreground text-sm leading-relaxed">
          Your obstacles have been inverted into actionable strategies.
        </p>
      </div>

      {isGenerating ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center space-y-4">
            <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground text-sm">Generating success strategies...</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Your success strategies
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
            {successes.filter(s => s.trim() !== '').map((success, index) => (
              <motion.div 
                key={index} 
                className="text-sm text-foreground/90 bg-primary/5 px-4 py-3 rounded-xl border border-primary/10 leading-relaxed"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1, duration: 0.4 }}
              >
                {success}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {!isGenerating && (
        <Button 
          onClick={handleSubmit}
          disabled={filledSuccessesCount === 0}
          className="w-full bg-primary/90 hover:bg-primary text-primary-foreground rounded-2xl py-6 h-auto transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))] text-sm group"
        >
          Create habits from {filledSuccessesCount} strategies
          <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform duration-300" />
        </Button>
      )}
    </motion.div>
  );
};

export default SuccessEditor;
