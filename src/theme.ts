import { Platform } from 'react-native';

export type ThemeKey = 'light' | 'dark';

// Visual language: near-black canvas, charcoal cards, one bright mint accent, big type.
export const palettes = {
  light: {
    bg: '#F3F3EF',
    surface: '#FFFFFF',
    surfaceAlt: '#E7E7E1',
    ink: '#111311',
    inkSoft: '#3A3D3A',
    muted: '#636863',
    line: '#DBDBD5',
    accent: '#0B7A5C',
    accentInk: '#FFFFFF',
    accentSoft: '#D9F1E8',
    danger: '#B03A2B',
    scrim: 'rgba(12, 14, 13, 0.46)',
  },
  dark: {
    bg: '#0B0B0C',
    surface: '#1A1A1C',
    surfaceAlt: '#27272B',
    ink: '#F4F4F2',
    inkSoft: '#CFCFCC',
    muted: '#98989D',
    line: '#2A2A2E',
    accent: '#4FE3B4',
    accentInk: '#06251C',
    accentSoft: '#16332B',
    danger: '#FF8B7A',
    scrim: 'rgba(0, 0, 0, 0.68)',
  },
};

export type Colors = { [K in keyof typeof palettes.light]: string };

// Fixed cinema palette for the quest film: camera, player and exported frames look the same in both themes.
export const filmColors = {
  bg: '#0B0B0C',
  surface: '#1A1A1C',
  surfaceAlt: '#27272B',
  ink: '#F4F4F2',
  soft: '#CFCFCC',
  muted: '#98989D',
  line: '#2A2A2E',
  accent: '#4FE3B4',
  accentInk: '#06251C',
  accentSoft: '#16332B',
  danger: '#FF8B7A',
  scrim: 'rgba(0, 0, 0, 0.68)',
} as const;

export const fontBody = Platform.select({
  web: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  default: undefined,
});
