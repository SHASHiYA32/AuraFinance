import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BackHandler } from 'react-native';
import { useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

interface MenuValue {
  p: SharedValue<number>;
  open: boolean;
  toggle: () => void;
  close: () => void;
}

const Ctx = createContext<MenuValue | null>(null);

export function MenuProvider({ children }: { children: React.ReactNode }) {
  const p = useSharedValue(0);
  const [open, setOpen] = useState(false);

  const set = useCallback(
    (v: boolean) => {
      setOpen(v);
      p.value = withSpring(v ? 1 : 0, { damping: 24, stiffness: 200, mass: 0.9 });
    },
    [p],
  );
  const toggle = useCallback(() => set(!open), [open, set]);
  const close = useCallback(() => set(false), [set]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      set(false);
      return true;
    });
    return () => sub.remove();
  }, [open, set]);

  const value = useMemo(() => ({ p, open, toggle, close }), [p, open, toggle, close]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMenu(): MenuValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMenu must be used inside MenuProvider');
  return v;
}
