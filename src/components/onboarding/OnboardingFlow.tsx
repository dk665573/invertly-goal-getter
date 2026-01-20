import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { FadeIn, TypewriterText } from '@/components/animations';
import { ArrowRight } from 'lucide-react';

interface OnboardingFlowProps {
  onComplete: () => void;
}

interface Screen {
  id: number;
  type: 'hook' | 'empathy' | 'insight' | 'solution';
  headline: string;
  subtext?: string;
  showCta?: boolean;
}

const screens: Screen[] = [
  {
    id: 1,
    type: 'hook',
    headline: "Have you ever set a goal...",
    subtext: "...and watched it slip away?",
  },
  {
    id: 2,
    type: 'empathy',
    headline: "You're not alone.",
    subtext: "Most goals fail because we focus only on what to do—not what could go wrong.",
  },
  {
    id: 3,
    type: 'insight',
    headline: "What if you could see exactly how you'll fail...",
    subtext: "...before it happens?",
  },
  {
    id: 4,
    type: 'solution',
    headline: "Inverso flips your failures into bulletproof habits.",
    showCta: true,
  },
];

const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const [currentScreen, setCurrentScreen] = useState(0);
  const [textPhase, setTextPhase] = useState<'headline' | 'subtext' | 'complete'>('headline');

  const handleNext = useCallback(() => {
    if (currentScreen < screens.length - 1) {
      setCurrentScreen(prev => prev + 1);
      setTextPhase('headline');
    } else {
      onComplete();
    }
  }, [currentScreen, onComplete]);

  const handleHeadlineComplete = () => {
    const screen = screens[currentScreen];
    if (screen.subtext) {
      setTimeout(() => setTextPhase('subtext'), 400);
    } else {
      setTextPhase('complete');
    }
  };

  const handleSubtextComplete = () => {
    setTextPhase('complete');
  };

  const screen = screens[currentScreen];

  const handleTap = () => {
    if (textPhase !== 'complete') {
      setTextPhase('complete');
      return;
    }
    if (screen.showCta) return;
    handleNext();
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center overflow-hidden"
      onClick={handleTap}
    >
      {/* Subtle animated gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute -top-1/4 -left-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-br from-primary/8 to-transparent blur-3xl"
          animate={{
            x: [0, 50, 0],
            y: [0, 30, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 rounded-full bg-gradient-to-tl from-primary/6 to-transparent blur-3xl"
          animate={{
            x: [0, -40, 0],
            y: [0, -20, 0],
            scale: [1, 1.15, 1],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-md mx-auto px-6 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScreen}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-8"
          >
            {/* Headline */}
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-medium tracking-tight text-foreground leading-snug">
              {textPhase === 'headline' ? (
                <TypewriterText
                  text={screen.headline}
                  speed={35}
                  onComplete={handleHeadlineComplete}
                  cursor={true}
                />
              ) : (
                screen.headline
              )}
            </h1>

            {/* Subtext */}
            {screen.subtext && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ 
                  opacity: textPhase !== 'headline' ? 1 : 0, 
                  y: textPhase !== 'headline' ? 0 : 8 
                }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="text-lg sm:text-xl text-muted-foreground/80 font-normal leading-relaxed"
              >
                {textPhase === 'subtext' ? (
                  <TypewriterText
                    text={screen.subtext}
                    speed={30}
                    onComplete={handleSubtextComplete}
                    cursor={true}
                  />
                ) : textPhase === 'complete' ? (
                  screen.subtext
                ) : null}
              </motion.p>
            )}

            {/* CTA Button */}
            {screen.showCta && (
              <FadeIn delay={textPhase === 'complete' ? 0 : 1.5} duration={0.6}>
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onComplete();
                  }}
                  size="lg"
                  className="mt-6 px-8 py-6 text-base font-medium rounded-full bg-foreground hover:bg-foreground/90 text-background shadow-sm hover:shadow-md transition-all duration-300 group"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                </Button>
              </FadeIn>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-32">
        <div className="h-0.5 bg-muted/40 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-foreground/60 rounded-full"
            initial={false}
            animate={{
              width: `${((currentScreen + 1) / screens.length) * 100}%`,
            }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Skip button */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        onClick={(e) => {
          e.stopPropagation();
          onComplete();
        }}
        className="absolute top-8 right-8 text-xs uppercase tracking-widest text-muted-foreground/60 hover:text-foreground/80 transition-colors"
      >
        Skip
      </motion.button>

      {/* Tap indicator */}
      {!screen.showCta && textPhase === 'complete' && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="absolute bottom-28 text-xs uppercase tracking-widest text-muted-foreground/50"
        >
          Tap to continue
        </motion.p>
      )}
    </div>
  );
};

export default OnboardingFlow;
