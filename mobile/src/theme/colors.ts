// EcoNexus Design System: colour palette (light theme, from the module designs)

export const colors = {
  // ── Brand ─────────────────────────────────────
  primary: '#006C49',
  primaryDark: '#064E3B',
  primaryLight: '#6EE7B7', // Soft accent
  primaryMuted: '#D5F7E6',
  lime: '#ACF847', // Highlight buttons ("+ New Waste", Publish)
  mintBackground: '#ECFDF5',
  neutral50: '#F9FAFB',
  neutral100: '#F3F4F6',
  neutral200: '#E5E7EB',
  neutral300: '#D1D5DB',
  neutral400: '#9CA3AF',
  neutral500: '#6B7280',
  neutral600: '#4B5563',
  neutral700: '#374151',
  neutral800: '#1F2937',
  neutral900: '#111827',

  // ── Backgrounds ───────────────────────────────
  background: '#F1FAF6',
  surface: '#FFFFFF',
  surfaceAlt: '#ECF8F2',
  lavender: '#DFF4EB',
  border: '#D6E9E0',
  borderFocus: '#10B981', // Focused input border

  // ── Text ──────────────────────────────────────
  textPrimary: '#132E27',
  textSecondary: '#426459',
  textMuted: '#526960',
  textInverse: '#FFFFFF',

  // ── Status ────────────────────────────────────
  error: '#B42318',
  errorSurface: '#FEF2F2',
  warning: '#F59E0B',
  warningText: '#B26A00',
  warningSurface: '#FFF7E5',
  success: '#22C55E',
  successSurface: '#DCFCE7',
  info: '#3B82F6',

  // ── Role Badges ───────────────────────────────
  roleUser: '#047857',
  roleCollector: '#047857',
  roleCenter: '#047857',
  roleAdmin: '#047857',

  // ── Utility ───────────────────────────────────
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
  overlay: 'rgba(0,0,0,0.6)',
  
};

export type ColorKey = keyof typeof colors;
