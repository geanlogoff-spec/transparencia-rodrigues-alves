import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type PlatformTheme = 'dark-emerald' | 'light-orange';

const THEME_STORAGE_KEY = 'ra_platform_theme_v1';

interface ThemeContextValue {
  theme: PlatformTheme;
  isLight: boolean;
  setTheme: (next: PlatformTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark-emerald',
  isLight: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

function loadStoredTheme(): PlatformTheme {
  if (typeof window === 'undefined') return 'dark-emerald';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light-orange' || raw === 'dark-emerald') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark-emerald';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<PlatformTheme>(() => loadStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme === 'light-orange' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const setTheme = useCallback((next: PlatformTheme) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((curr) =>
      curr === 'dark-emerald' ? 'light-orange' : 'dark-emerald'
    );
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isLight: theme === 'light-orange',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function usePlatformTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
