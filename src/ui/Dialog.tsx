import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { create } from 'zustand';
import { useTheme } from '../theme/ThemeProvider';
import { Sheet } from './Sheet';
import { T } from './Text';
import { Icon } from './Icon';
import { Press } from './Press';
import { Field } from './Field';
import type { IconName } from '../store/types';

export type DialogTone = 'danger' | 'warning' | 'info' | 'success';

export interface DialogOptions {
  title: string;
  message?: string;
  tone?: DialogTone;
  icon?: IconName;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Hide the cancel button (plain alert). */
  hideCancel?: boolean;
  /** The user must type this exact word before the confirm button unlocks. */
  requireText?: string;
}

interface Item extends DialogOptions {
  id: number;
  resolve: (ok: boolean) => void;
}

const useDialogs = create<{ queue: Item[] }>(() => ({ queue: [] }));
let seq = 0;

/** Bottom-drawer confirmation. Resolves true when confirmed, false when dismissed. */
export function confirm(o: DialogOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useDialogs.setState((s) => ({ queue: [...s.queue, { ...o, id: ++seq, resolve }] }));
  });
}

/** Bottom-drawer alert with a single button. */
export function notify(o: Omit<DialogOptions, 'hideCancel'>): Promise<void> {
  return confirm({ ...o, hideCancel: true, confirmLabel: o.confirmLabel ?? 'Got it' }).then(() => undefined);
}

const DEFAULT_ICON: Record<DialogTone, IconName> = {
  danger: 'alert-triangle',
  warning: 'alert-circle',
  info: 'info',
  success: 'check-circle',
};

export function DialogHost() {
  const { c } = useTheme();
  const current = useDialogs((s) => s.queue[0]);
  const [shown, setShown] = useState<Item | null>(null);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (current) {
      setShown(current);
      setTyped('');
    }
  }, [current]);

  const finish = (ok: boolean) => {
    const item = useDialogs.getState().queue[0];
    if (!item) return;
    useDialogs.setState((s) => ({ queue: s.queue.slice(1) }));
    item.resolve(ok);
  };

  const tone: DialogTone = shown?.tone ?? 'info';
  const tint = tone === 'danger' ? c.expense : tone === 'warning' ? c.warn : c.accent;
  const tintSoft = tone === 'danger' ? c.expenseSoft : tone === 'warning' ? c.warn + '24' : c.accentSoft;
  const locked = !!shown?.requireText && typed.trim().toUpperCase() !== shown.requireText.toUpperCase();

  return (
    <Sheet visible={!!current} onClose={() => finish(false)}>
      {shown ? (
        <View style={{ gap: 18, alignItems: 'center' }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: tintSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={shown.icon ?? DEFAULT_ICON[tone]} size={30} color={tint} />
          </View>
          <View style={{ gap: 8, alignItems: 'center' }}>
            <T v="title" align="center">
              {shown.title}
            </T>
            {shown.message ? (
              <T v="body" tone="soft" align="center">
                {shown.message}
              </T>
            ) : null}
          </View>
          {shown.requireText ? (
            <View style={{ alignSelf: 'stretch' }}>
              <Field value={typed} onChangeText={setTyped} placeholder={`Type ${shown.requireText} to continue`} autoCapitalize="characters" autoCorrect={false} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            {shown.hideCancel ? null : (
              <Press onPress={() => finish(false)} style={{ flex: 1, height: 56, borderRadius: 999, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <T v="bodyMed" style={{ fontFamily: 'Inter_600SemiBold' }}>
                  {shown.cancelLabel ?? 'Cancel'}
                </T>
              </Press>
            )}
            <Press
              disabled={locked}
              onPress={() => finish(true)}
              style={{ flex: 1.35, height: 56, borderRadius: 999, backgroundColor: tone === 'danger' ? c.expense : c.accent, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.4 : 1 }}
            >
              <T v="bodyMed" color={tone === 'danger' ? '#fff' : c.accentInk} style={{ fontFamily: 'Inter_600SemiBold' }}>
                {shown.confirmLabel ?? 'Confirm'}
              </T>
            </Press>
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}
