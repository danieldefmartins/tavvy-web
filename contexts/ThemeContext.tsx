import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getThemeColors, tavvyTheme } from '../styles/tavvyTheme';
import type { Theme } from '../styles/tavvyTheme';
import design from '../config/design.json';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  themeMode: ThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@tavvy_theme_mode';

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved theme preference on mount
  useEffect(() => {
    loadThemePreference();
    
    // Listen for system theme changes
    if (typeof window !== 'undefined') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      setSystemPrefersDark(mediaQuery.matches);
      
      const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, []);

  const loadThemePreference = () => {
    try {
      if (typeof window !== 'undefined') {
        const savedMode = localStorage.getItem(THEME_STORAGE_KEY);
        if (savedMode && ['light', 'dark', 'system'].includes(savedMode)) {
          setThemeModeState(savedMode as ThemeMode);
        }
      }
    } catch (error) {
      console.error('Error loading theme preference:', error);
    } finally {
      setIsLoaded(true);
    }
  };

  const setThemeMode = (mode: ThemeMode) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
      setThemeModeState(mode);
    } catch (error) {
      console.error('Error saving theme preference:', error);
    }
  };

  // Determine if we should use dark theme
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);
  
  // Select the appropriate theme
  const theme = getThemeColors(isDark);

  useEffect(() => {
    const root = document.documentElement;
    const palette = isDark ? design.dark : design.light;
    const variables: Record<string, string> = {
      '--background': palette.background, '--surface': palette.surface,
      '--text': palette.text, '--text-secondary': palette.textSecondary,
      '--text-tertiary': palette.textTertiary, '--border': palette.border,
      '--link': palette.link,
    };
    const previous = Object.fromEntries(Object.keys(variables).map(key => [key, root.style.getPropertyValue(key)]));
    const previousScheme = root.style.colorScheme;
    Object.entries(variables).forEach(([key, value]) => root.style.setProperty(key, value));
    root.style.colorScheme = isDark ? 'dark' : 'light';
    return () => {
      Object.entries(previous).forEach(([key, value]) => value ? root.style.setProperty(key, value) : root.style.removeProperty(key));
      root.style.colorScheme = previousScheme;
    };
  }, [isDark]);

  // Pages are sent with their content already in them, drawn in the light theme. For people who
  // use dark, _document hides the page until this runs, so the light version never flashes.
  useEffect(() => { if (isLoaded) document.documentElement.removeAttribute('data-theme-wait'); }, [isLoaded, isDark]);

  return (
    <ThemeContext.Provider value={{ theme, themeMode, isDark, setThemeMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useThemeContext must be used within a ThemeProvider');
  }
  return context;
}

// Export a simple hook that just returns the theme object
export function useAppTheme() {
  const { theme } = useThemeContext();
  return theme;
}
