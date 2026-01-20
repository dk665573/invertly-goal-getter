import React from 'react';
import { motion } from 'framer-motion';

interface SmoothRevealTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  onComplete?: () => void;
}

const SmoothRevealText: React.FC<SmoothRevealTextProps> = ({
  text,
  className = '',
  delay = 0,
  duration = 0.8,
  onComplete,
}) => {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 0, filter: 'blur(8px)' }}
      animate={{ opacity: 1, filter: 'blur(0px)' }}
      transition={{
        duration,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      onAnimationComplete={onComplete}
    >
      {text}
    </motion.span>
  );
};

export default SmoothRevealText;