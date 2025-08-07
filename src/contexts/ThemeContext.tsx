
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

  // Initialize with system preference if no saved preference
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme') as Theme;
      if (saved && (saved === 'light' || saved === 'dark')) {
        console.log(`🎨 Using saved theme: ${saved}`);
        return saved;
      }
      // If no saved preference, use system preference
      const systemTheme = getSystemTheme();
      console.log(`🎨 No saved preference, using system theme: ${systemTheme}`);
      return systemTheme;
    }
    return 'light';
  });

  // SYSTEM THEME LISTENER: Auto-update when device theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      // Only auto-update if user hasn't explicitly set a preference
      const savedTheme = localStorage.getItem('theme');
      if (!savedTheme) {
        const newTheme = e.matches ? 'dark' : 'light';
        setTheme(newTheme);
        console.log(`🎨 Auto-switched to ${newTheme} mode (device preference changed)`);
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, []);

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

  // SYSTEM THEME LISTENER: Only auto-update if NO saved preference exists
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      // CRITICAL: Only auto-update if user has NEVER saved a preference
      const savedTheme = localStorage.getItem('theme');
      if (!savedTheme) {
        const newTheme = e.matches ? 'dark' : 'light';
        setTheme(newTheme);
        console.log(`🎨 Auto-switched to ${newTheme} mode (device preference changed, no user override)`);
      } else {
        console.log(`🎨 Ignoring system change - user has manual preference: ${savedTheme}`);
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, []);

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
