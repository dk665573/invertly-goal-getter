import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { FadeIn, TypewriterText } from '@/components/animations';
import { ArrowRight, Sparkles } from 'lucide-react';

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
      setTimeout(() => setTextPhase('subtext'), 300);
    } else {
      setTextPhase('complete');
    }
  };

  const handleSubtextComplete = () => {
    setTextPhase('complete');
  };

  const screen = screens[currentScreen];

  const handleTap = () => {
    // If animation is still playing, skip to complete
    if (textPhase !== 'complete') {
      setTextPhase('complete');
      return;
    }
    // If on last screen with CTA, don't auto-advance
    if (screen.showCta) return;
    // Otherwise advance
    handleNext();
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-center overflow-hidden"
      onClick={handleTap}
    >
      {/* Animated background gradient */}
      <motion.div
        className="absolute inset-0 opacity-30"
        animate={{
          background: [
            'radial-gradient(circle at 20% 80%, hsl(var(--primary) / 0.15) 0%, transparent 50%)',
            'radial-gradient(circle at 80% 20%, hsl(var(--primary) / 0.15) 0%, transparent 50%)',
            'radial-gradient(circle at 50% 50%, hsl(var(--primary) / 0.15) 0%, transparent 50%)',
            'radial-gradient(circle at 20% 80%, hsl(var(--primary) / 0.15) 0%, transparent 50%)',
          ],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'linear',
        }}
      />

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 bg-primary/20 rounded-full"
            initial={{
              x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 400),
              y: typeof window !== 'undefined' ? window.innerHeight + 50 : 900,
            }}
            animate={{
              y: -50,
              x: `+=${Math.sin(i) * 100}`,
            }}
            transition={{
              duration: 8 + Math.random() * 4,
              repeat: Infinity,
              delay: i * 1.5,
              ease: 'linear',
            }}
          />
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 max-w-lg mx-auto px-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScreen}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="space-y-6"
          >
            {/* Headline */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-light tracking-tight text-foreground leading-tight">
              {textPhase === 'headline' ? (
                <TypewriterText
                  text={screen.headline}
                  speed={40}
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
                initial={{ opacity: 0, y: 10 }}
                animate={{ 
                  opacity: textPhase !== 'headline' ? 1 : 0, 
                  y: textPhase !== 'headline' ? 0 : 10 
                }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="text-xl sm:text-2xl text-muted-foreground font-light"
              >
                {textPhase === 'subtext' ? (
                  <TypewriterText
                    text={screen.subtext}
                    speed={35}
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
              <FadeIn delay={textPhase === 'complete' ? 0 : 2} duration={0.8}>
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    onComplete();
                  }}
                  size="lg"
                  className="mt-8 px-8 py-6 text-lg rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg hover:shadow-xl transition-all duration-300 group"
                >
                  <Sparkles className="w-5 h-5 mr-2 group-hover:rotate-12 transition-transform" />
                  Get Started
                  <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </FadeIn>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress dots */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex gap-2">
        {screens.map((_, index) => (
          <motion.div
            key={index}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index === currentScreen 
                ? 'bg-primary w-8' 
                : index < currentScreen 
                  ? 'bg-primary/50 w-1.5' 
                  : 'bg-muted w-1.5'
            }`}
            initial={false}
            animate={{
              scale: index === currentScreen ? 1 : 0.8,
            }}
          />
        ))}
      </div>

      {/* Skip button */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        onClick={(e) => {
          e.stopPropagation();
          onComplete();
        }}
        className="absolute top-8 right-8 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        Skip
      </motion.button>

      {/* Tap indicator */}
      {!screen.showCta && textPhase === 'complete' && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ delay: 0.5 }}
          className="absolute bottom-24 text-sm text-muted-foreground"
        >
          Tap to continue
        </motion.p>
      )}
    </div>
  );
};

export default OnboardingFlow;
