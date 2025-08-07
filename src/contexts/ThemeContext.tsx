
import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // SYSTEM THEME DETECTION: Check device preference first
  const getSystemTheme = (): Theme => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  };

  // Initialize with light theme as default for non-logged users
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme') as Theme;
      if (saved && (saved === 'light' || saved === 'dark')) {
        console.log(`🎨 Using saved theme: ${saved}`);
        return saved;
      }
      // Default to light theme for better accessibility and consistency
      console.log(`🎨 No saved preference, defaulting to light theme`);
      return 'light';
    }
    return 'light';
  });

  // Remove automatic system theme switching - keep user choice persistent

  // CRITICAL FIX: Ensure manual overrides work properly
  useEffect(() => {
    const root = window.document.documentElement;
    
    // FORCE remove both classes first
    root.classList.remove('light', 'dark');
    
    // FORCE apply the chosen theme regardless of system preference
    root.classList.add(theme);
    
    // Save user's explicit choice
    localStorage.setItem('theme', theme);
    
    // CRITICAL: Force CSS custom properties to update immediately
    if (theme === 'light') {
      root.style.colorScheme = 'light';
    } else {
      root.style.colorScheme = 'dark';
    }
    
    console.log(`🎨 FORCED theme to: ${theme}, DOM classes: ${root.className}`);
  }, [theme]);

  // Remove duplicate system listener - theme persistence handled above

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    console.log(`🎨 User manually toggled theme: ${theme} → ${newTheme}`);
    setTheme(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
