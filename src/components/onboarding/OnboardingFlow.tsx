import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ArrowRight } from 'lucide-react';

interface OnboardingFlowProps {
  onComplete: () => void;
}

interface Screen {
  id: number;
  headline: string;
  subtext?: string;
  showCta?: boolean;
}

const screens: Screen[] = [
  {
    id: 1,
    headline: "Have you ever set a goal",
    subtext: "and watched it slip away?",
  },
  {
    id: 2,
    headline: "What if you could see exactly how you'll fail",
    subtext: "before it happens?",
  },
  {
    id: 3,
    headline: "Inverso flips your failures into bulletproof habits.",
    showCta: true,
  },
];

const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const [currentScreen, setCurrentScreen] = useState(0);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Small delay before starting animations
    const timer = setTimeout(() => setIsReady(true), 100);
    return () => clearTimeout(timer);
  }, [currentScreen]);

  const handleNext = () => {
    if (currentScreen < screens.length - 1) {
      setIsReady(false);
      setTimeout(() => {
        setCurrentScreen(prev => prev + 1);
      }, 300);
    } else {
      onComplete();
    }
  };

  const screen = screens[currentScreen];

  const handleTap = (e: React.MouseEvent) => {
    // Don't advance if clicking on button
    if ((e.target as HTMLElement).closest('button')) return;
    if (screen.showCta) return;
    handleNext();
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center overflow-hidden cursor-pointer"
      onClick={handleTap}
    >
      {/* Ambient flowing gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute -top-1/3 -left-1/4 w-2/3 h-2/3 rounded-full bg-gradient-to-br from-primary/8 to-transparent blur-3xl"
          animate={{
            x: [0, 60, 0],
            y: [0, 30, 0],
            scale: [1, 1.15, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          className="absolute -bottom-1/3 -right-1/4 w-2/3 h-2/3 rounded-full bg-gradient-to-tl from-primary/6 to-transparent blur-3xl"
          animate={{
            x: [0, -40, 0],
            y: [0, -20, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 18,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-md mx-auto px-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScreen}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="space-y-6"
          >
            {/* Headline */}
            <div className="overflow-hidden">
              <motion.h1 
                className="text-2xl sm:text-3xl font-light tracking-tight text-foreground leading-relaxed"
                initial={{ opacity: 0, y: 24 }}
                animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
                transition={{ 
                  duration: 1.2, 
                  delay: 0.3,
                  ease: [0.25, 0.1, 0.25, 1] 
                }}
              >
                {screen.headline}
              </motion.h1>
            </div>

            {/* Subtext */}
            {screen.subtext && (
              <div className="overflow-hidden">
                <motion.p
                  className="text-lg sm:text-xl text-muted-foreground font-light leading-relaxed"
                  initial={{ opacity: 0, y: 20 }}
                  animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ 
                    duration: 1.2, 
                    delay: 0.8,
                    ease: [0.25, 0.1, 0.25, 1] 
                  }}
                >
                  {screen.subtext}
                </motion.p>
              </div>
            )}

            {/* CTA Button */}
            {screen.showCta && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={{ 
                  duration: 1.0, 
                  delay: 1.2,
                  ease: [0.25, 0.1, 0.25, 1] 
                }}
                className="pt-4"
              >
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onComplete();
                  }}
                  size="lg"
                  className="px-10 py-6 text-base font-medium rounded-full bg-primary/90 hover:bg-primary text-primary-foreground transition-all duration-500 hover:shadow-[0_0_40px_-10px_hsl(var(--primary))] group"
                >
                  Start
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform duration-300" />
                </Button>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress indicator - subtle dots */}
      <div className="absolute bottom-16 left-1/2 -translate-x-1/2 flex gap-2">
        {screens.map((_, index) => (
          <motion.div
            key={index}
            className="w-1.5 h-1.5 rounded-full"
            animate={{
              backgroundColor: index === currentScreen 
                ? 'hsl(var(--primary) / 0.8)' 
                : 'hsl(var(--muted-foreground) / 0.3)',
              scale: index === currentScreen ? 1.2 : 1,
            }}
            transition={{ duration: 0.3 }}
          />
        ))}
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
        className="absolute top-8 right-8 text-xs uppercase tracking-[0.2em] text-muted-foreground/40 hover:text-muted-foreground transition-colors duration-300"
      >
        Skip
      </motion.button>

      {/* Tap indicator */}
      {!screen.showCta && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: isReady ? 0.4 : 0 }}
          transition={{ delay: 1.2, duration: 0.5 }}
          className="absolute bottom-28 text-xs uppercase tracking-[0.15em] text-muted-foreground"
        >
          Tap to continue
        </motion.p>
      )}
    </div>
  );
};

export default OnboardingFlow;