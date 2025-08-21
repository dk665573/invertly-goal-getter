import { useState, useEffect } from 'react';

export const useDebugPanel = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check for debug URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    const debugParam = urlParams.get('debug');
    
    if (debugParam === 'true') {
      setIsVisible(true);
    }

    // Keyboard shortcut: Ctrl+Shift+D (or Cmd+Shift+D on Mac)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key === 'D') {
        event.preventDefault();
        setIsVisible(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    isVisible,
    show: () => setIsVisible(true),
    hide: () => setIsVisible(false),
    toggle: () => setIsVisible(prev => !prev)
  };
};