import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimation } from 'framer-motion';

interface LineRevealTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  onComplete?: () => void;
  lineColor?: string;
}

const LineRevealText: React.FC<LineRevealTextProps> = ({
  text,
  className = '',
  delay = 0,
  duration = 2,
  onComplete,
  lineColor = 'hsl(var(--primary))',
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const controls = useAnimation();
  const textRef = useRef<HTMLSpanElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
      controls.start('visible');
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, [delay, controls]);

  useEffect(() => {
    if (textRef.current) {
      setDimensions({
        width: textRef.current.offsetWidth,
        height: textRef.current.offsetHeight,
      });
    }
  }, [text, isVisible]);

  const pathVariants = {
    hidden: {
      pathLength: 0,
      opacity: 0,
    },
    visible: {
      pathLength: 1,
      opacity: 1,
      transition: {
        pathLength: {
          duration: duration,
          ease: 'easeInOut',
        },
        opacity: {
          duration: 0.3,
        },
      },
    },
  };

  const textVariants = {
    hidden: {
      opacity: 0,
    },
    visible: {
      opacity: 1,
      transition: {
        duration: duration * 0.8,
        delay: duration * 0.1,
        ease: 'easeOut',
      },
    },
  };

  // Create a wavy path that follows the text
  const createPath = () => {
    const w = dimensions.width;
    const h = dimensions.height;
    const amplitude = 3;
    const frequency = 0.02;
    
    let path = `M 0 ${h / 2}`;
    for (let x = 0; x <= w; x += 5) {
      const y = h / 2 + Math.sin(x * frequency) * amplitude;
      path += ` L ${x} ${y}`;
    }
    return path;
  };

  return (
    <span className={`relative inline-block ${className}`}>
      <motion.span
        ref={textRef}
        initial="hidden"
        animate={controls}
        variants={textVariants}
        onAnimationComplete={onComplete}
        className="relative z-10"
      >
        {text}
      </motion.span>
      
      {dimensions.width > 0 && (
        <svg
          className="absolute inset-0 pointer-events-none overflow-visible"
          width={dimensions.width + 20}
          height={dimensions.height}
          style={{ left: -10, top: 0 }}
        >
          <motion.path
            d={createPath()}
            fill="none"
            stroke={lineColor}
            strokeWidth="2"
            strokeLinecap="round"
            initial="hidden"
            animate={controls}
            variants={pathVariants}
            style={{ filter: 'drop-shadow(0 0 4px ' + lineColor + ')' }}
          />
        </svg>
      )}
    </span>
  );
};

export default LineRevealText;
