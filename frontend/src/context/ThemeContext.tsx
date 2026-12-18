import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { darkTheme, lightTheme, readingTheme } from '../theme';

type ThemeMode = 'dark' | 'light' | 'reading';

interface ThemeContextType {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'dark',
  setMode: () => {},
});

export const useThemeContext = () => useContext(ThemeContext);

export const CustomThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    const savedMode = localStorage.getItem('app_theme') as ThemeMode;
    if (savedMode && ['dark', 'light', 'reading'].includes(savedMode)) {
      setMode(savedMode);
    }
  }, []);

  const changeMode = (newMode: ThemeMode) => {
    setMode(newMode);
    localStorage.setItem('app_theme', newMode);
  };

  const getTheme = () => {
    switch (mode) {
      case 'light': return lightTheme;
      case 'reading': return readingTheme;
      default: return darkTheme;
    }
  };

  return (
    <ThemeContext.Provider value={{ mode, setMode: changeMode }}>
      <ThemeProvider theme={getTheme()}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeContext.Provider>
  );
};
