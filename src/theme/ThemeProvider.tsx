import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useData } from '../store/data';
import { dark, light, type Mode, type Palette } from './tokens';

interface ThemeValue {
  c: Palette;
  mode: Mode;
  isDark: boolean;
}

const Ctx = createContext<ThemeValue>({ c: light, mode: 'light', isDark: false });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const pref = useData((s) => s.settings.theme);
  const mode: Mode = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  const value = useMemo<ThemeValue>(
    () => ({ c: mode === 'dark' ? dark : light, mode, isDark: mode === 'dark' }),
    [mode],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
