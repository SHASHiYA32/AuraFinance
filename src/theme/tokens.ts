export type Mode = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  trackOff: string;
  ink: string;
  inkSoft: string;
  inkMute: string;
  line: string;
  accent: string; // blue
  accent2: string; // purple
  gradient: [string, string];
  accentInk: string;
  accentSoft: string;
  income: string;
  expense: string;
  expenseSoft: string;
  warn: string;
  scrim: string;
  chart: string[];
  menuBg: string;
  menuInk: string;
  menuMute: string;
}

export const light: Palette = {
  bg: '#F3F2FA',
  surface: '#FCFBFF',
  surface2: '#E9E8F5',
  trackOff: '#D3D2E6',
  ink: '#15152B',
  inkSoft: '#575877',
  inkMute: '#8D8EA9',
  line: 'rgba(21,21,43,0.09)',
  accent: '#3F5BE8',
  accent2: '#7B4FE0',
  gradient: ['#3F5BE8', '#7B4FE0'],
  accentInk: '#FFFFFF',
  accentSoft: 'rgba(63,91,232,0.12)',
  income: '#3F5BE8',
  expense: '#D8466A',
  expenseSoft: 'rgba(216,70,106,0.12)',
  warn: '#D98A1E',
  scrim: 'rgba(10,10,24,0.5)',
  chart: ['#3F5BE8', '#7B4FE0', '#D8466A', '#1F9BD6', '#E0902B', '#B04FD0', '#2B6FD0', '#E5694A'],
  menuBg: '#0E0E1F',
  menuInk: '#EEF0FF',
  menuMute: '#8283A3',
};

export const dark: Palette = {
  bg: '#0A0A15',
  surface: '#131322',
  surface2: '#1C1C30',
  trackOff: '#2D2D46',
  ink: '#EEF0FF',
  inkSoft: '#A9ABCB',
  inkMute: '#6F7194',
  line: 'rgba(238,240,255,0.09)',
  accent: '#7D90FF',
  accent2: '#A07CFF',
  gradient: ['#5B72F5', '#9368F0'],
  accentInk: '#0A0A1E',
  accentSoft: 'rgba(125,144,255,0.16)',
  income: '#7D90FF',
  expense: '#FF7A97',
  expenseSoft: 'rgba(255,122,151,0.15)',
  warn: '#F0B04C',
  scrim: 'rgba(0,0,0,0.62)',
  chart: ['#7D90FF', '#A07CFF', '#FF7A97', '#52BDF0', '#F0B04C', '#D28CF0', '#5C9BFF', '#FF9275'],
  menuBg: '#06060E',
  menuInk: '#EEF0FF',
  menuMute: '#6F7194',
};

export const font = {
  display: 'SpaceGrotesk_600SemiBold',
  displayBold: 'SpaceGrotesk_700Bold',
  displayMed: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMed: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const radius = { sm: 14, md: 20, lg: 30, xl: 38, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
