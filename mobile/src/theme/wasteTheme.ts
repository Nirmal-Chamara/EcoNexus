import type { ViewStyle } from 'react-native';
import { Platform } from 'react-native';
import { fontFamily } from './typography';

export const colors = {
  primary: '#006C49',
  lime: '#ACF847',
  ink: '#131B2E',
  textMuted: '#5B6478',
  background: '#FAF8FF',
  surface: '#FFFFFF',
  lavender: '#E2E7FF',
  lavenderSoft: '#EEF1FF',
  mint: '#D5F7E6',
  mintBorder: '#9FE3C3',
  amberBg: '#FDE8AF',
  amberSoft: '#FFF3D1',
  amberText: '#6B4A00',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  border: '#E3E5F0',
  white: '#FFFFFF',
  overlay: 'rgba(19, 27, 46, 0.65)',
};

export const fonts = fontFamily;

export const radii = { sm: 10, md: 16, lg: 22, pill: 999 };
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const shadows: { card: ViewStyle } = {
  card: Platform.select({
    ios: {
      shadowColor: '#131B2E',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    default: { elevation: 3 },
  }) as ViewStyle,
};
