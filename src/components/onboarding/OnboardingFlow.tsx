import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/animations';
import { ArrowRight, Sparkles } from 'lucide-react';

interface OnboardingFlowProps {
  onComplete: () => void;
}

interface Screen {
  id: number;
  lines: string[];
  showCta?: boolean;
}

const screens: Screen[] = [
  {
    id: 1,
    lines: ["Goals fail when we ignore", "what could go wrong."],
  },
  {
    id: 2,
    lines: ["Inverso flips failures", "into habits."],
    showCta: true,
  },
];

const HandwrittenLine: React.FC<{
  text: string;
  delay: number;
  speed?: number;
  onComplete?: () => void;
}> = ({ text, delay, speed = 60, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('');
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    const startTimer = setTimeout(() => {
      setHasStarted(true);
    }, delay);
    return () => clearTimeout(startTimer);
  }, [delay]);

  useEffect(() => {
    if (!hasStarted) return;

    if (displayedText.length < text.length) {
      const timer = setTimeout(() => {
        setDisplayedText(text.slice(0, displayedText.length + 1));
      }, speed);
      return () => clearTimeout(timer);
    } else if (onComplete) {
      onComplete();
    }
  }, [displayedText, text, speed, hasStarted, onComplete]);

  return (
    <span className="font-handwritten text-4xl sm:text-5xl md:text-6xl font-medium tracking-wide">
      {displayedText}
      {hasStarted && displayedText.length < text.length && (
        <motion.span
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.4, repeat: Infinity, repeatType: 'reverse' }}
          className="inline-block ml-1 w-0.5 h-[0.8em] bg-primary align-middle"
        />
      )}
    </span>
  );
};

const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const [currentScreen, setCurrentScreen] = useState(0);
  const [currentLine, setCurrentLine] = useState(0);
  const [linesComplete, setLinesComplete] = useState<boolean[]>([]);

  const screen = screens[currentScreen];

  // Initialize lines complete state when screen changes
  useEffect(() => {
    setLinesComplete(new Array(screen.lines.length).fill(false));
    setCurrentLine(0);
  }, [currentScreen, screen.lines.length]);

  const handleLineComplete = useCallback((lineIndex: number) => {
    setLinesComplete(prev => {
      const updated = [...prev];
      updated[lineIndex] = true;
      return updated;
    });

    // Move to next line
    if (lineIndex < screen.lines.length - 1) {
      setTimeout(() => {
        setCurrentLine(lineIndex + 1);
      }, 200);
    }
  }, [screen.lines.length]);

  // Auto-advance to next screen when all lines complete
  useEffect(() => {
    if (linesComplete.length > 0 && linesComplete.every(Boolean)) {
      // All lines complete
      if (!screen.showCta) {
        // Auto advance after a pause
        const timer = setTimeout(() => {
          if (currentScreen < screens.length - 1) {
            setCurrentScreen(prev => prev + 1);
          }
        }, 1200);
        return () => clearTimeout(timer);
      }
    }
  }, [linesComplete, screen.showCta, currentScreen]);

  const allLinesComplete = linesComplete.length > 0 && linesComplete.every(Boolean);

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center overflow-hidden">
      {/* Subtle animated gradient */}
      <motion.div
        className="absolute inset-0 opacity-20"
        animate={{
          background: [
            'radial-gradient(circle at 30% 70%, hsl(var(--primary) / 0.2) 0%, transparent 50%)',
            'radial-gradient(circle at 70% 30%, hsl(var(--primary) / 0.2) 0%, transparent 50%)',
            'radial-gradient(circle at 30% 70%, hsl(var(--primary) / 0.2) 0%, transparent 50%)',
          ],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-xl mx-auto px-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScreen}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-2"
          >
            {screen.lines.map((line, index) => (
              <div key={index} className="min-h-[1.4em]">
                {index <= currentLine && (
                  <HandwrittenLine
                    text={line}
                    delay={index === 0 ? 300 : 0}
                    speed={55}
                    onComplete={() => handleLineComplete(index)}
                  />
                )}
              </div>
            ))}

            {/* CTA Button */}
            {screen.showCta && allLinesComplete && (
              <FadeIn delay={0.3} duration={0.6}>
                <Button
                  onClick={onComplete}
                  size="lg"
                  className="mt-10 px-8 py-6 text-lg rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-300 group"
                >
                  <Sparkles className="w-5 h-5 mr-2 group-hover:rotate-12 transition-transform" />
                  Let's go
                  <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </FadeIn>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress line */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex gap-3">
        {screens.map((_, index) => (
          <motion.div
            key={index}
            className={`h-1 rounded-full transition-all duration-500 ${
              index === currentScreen 
                ? 'bg-primary w-10' 
                : index < currentScreen 
                  ? 'bg-primary/40 w-4' 
                  : 'bg-muted w-4'
            }`}
          />
        ))}
      </div>

      {/* Skip */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        transition={{ delay: 2 }}
        onClick={onComplete}
        className="absolute top-8 right-8 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        Skip
      </motion.button>
    </div>
  );
};

export default OnboardingFlow;
