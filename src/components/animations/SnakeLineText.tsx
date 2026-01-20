import React, { useEffect, useState } from 'react';
import { motion, useAnimation } from 'framer-motion';

interface SnakeLineTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  onComplete?: () => void;
}

const SnakeLineText: React.FC<SnakeLineTextProps> = ({
  text,
  className = '',
  delay = 0,
  duration = 1.5,
  onComplete,
}) => {
  const controls = useAnimation();
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      await controls.start('visible');
      setShowText(true);
      if (onComplete) {
        setTimeout(onComplete, 300);
      }
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, [delay, controls, onComplete]);

  const words = text.split(' ');

  return (
    <span className={`inline-block ${className}`}>
      {words.map((word, wordIndex) => (
        <span key={wordIndex} className="inline-block">
          {word.split('').map((char, charIndex) => {
            const totalIndex = words
              .slice(0, wordIndex)
              .reduce((acc, w) => acc + w.length, 0) + charIndex;
            const charDelay = delay + (totalIndex * duration) / (text.replace(/\s/g, '').length);
            
            return (
              <motion.span
                key={`${wordIndex}-${charIndex}`}
                initial={{ opacity: 0, y: 20 }}
                animate={showText || { opacity: 0, y: 20 }}
                transition={{
                  delay: charDelay,
                  duration: 0.3,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
                className="inline-block"
                style={{ opacity: showText ? 1 : 0, transform: showText ? 'translateY(0)' : 'translateY(20px)' }}
              >
                {char}
              </motion.span>
            );
          })}
          {wordIndex < words.length - 1 && <span>&nbsp;</span>}
        </span>
      ))}
      
      {/* Snake line underline effect */}
      <motion.div
        className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-primary via-primary/80 to-primary"
        initial={{ width: 0, opacity: 0 }}
        animate={controls}
        variants={{
          visible: {
            width: '100%',
            opacity: 1,
            transition: {
              duration: duration,
              ease: [0.25, 0.46, 0.45, 0.94],
            },
          },
        }}
        style={{
          boxShadow: '0 0 10px hsl(var(--primary) / 0.5)',
        }}
      />
    </span>
  );
};

export default SnakeLineText;
