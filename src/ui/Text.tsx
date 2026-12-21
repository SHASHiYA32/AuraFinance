import React from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { font } from '../theme/tokens';

export type Variant = 'hero' | 'display' | 'title' | 'heading' | 'body' | 'bodyMed' | 'caption' | 'label' | 'num';
export type Tone = 'ink' | 'soft' | 'mute' | 'accent' | 'income' | 'expense' | 'onAccent';

const base: Record<Variant, TextStyle> = {
  hero: { fontFamily: font.displayBold, fontSize: 46, letterSpacing: -1.8, lineHeight: 50 },
  display: { fontFamily: font.display, fontSize: 30, letterSpacing: -0.9, lineHeight: 35 },
  title: { fontFamily: font.display, fontSize: 22, letterSpacing: -0.5, lineHeight: 27 },
  heading: { fontFamily: font.display, fontSize: 17, letterSpacing: -0.2, lineHeight: 22 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  bodyMed: { fontFamily: font.bodyMed, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: font.body, fontSize: 12.5, lineHeight: 17 },
  label: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase' },
  num: { fontFamily: font.display, fontSize: 16, fontVariant: ['tabular-nums'] },
};

export interface TProps extends TextProps {
  v?: Variant;
  tone?: Tone;
  color?: string;
  align?: TextStyle['textAlign'];
}

export function T({ v = 'body', tone = 'ink', color, align, style, ...rest }: TProps) {
  const { c } = useTheme();
  const map: Record<Tone, string> = {
    ink: c.ink,
    soft: c.inkSoft,
    mute: c.inkMute,
    accent: c.accent,
    income: c.income,
    expense: c.expense,
    onAccent: c.accentInk,
  };
  return (
    <RNText
      allowFontScaling={v !== 'hero'}
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[base[v], { color: color ?? map[tone] }, align ? { textAlign: align } : null, style]}
    />
  );
}
