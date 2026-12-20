/**
 * Global design tokens for HerShield Evidence.
 *
 * Rules carried from the wireframes:
 * - minimum touch target 48 x 48 dp
 * - no colour-only meaning
 * - Urdu mode supports RTL and the Noto Nastaliq Urdu font family
 */
export const touchTarget = {
  minHeight: 48,
  minWidth: 48,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const colors = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  primary: '#1F4E79',
  onPrimary: '#FFFFFF',
  text: '#1B1F24',
  mutedText: '#5B6470',
  border: '#D6DCE4',
  success: '#1E6B45',
  warning: '#8A5A00',
  warningSurface: '#FFF6E0',
  error: '#A12626',
} as const;

export const typography = {
  bodyFontFamily: undefined,
  urduFontFamily: 'NotoNastaliqUrdu',
} as const;

export const rtl = {
  supported: true,
  writingDirection: (language: 'en' | 'ur'): 'rtl' | 'ltr' =>
    language === 'ur' ? 'rtl' : 'ltr',
  textAlign: (language: 'en' | 'ur'): 'right' | 'left' =>
    language === 'ur' ? 'right' : 'left',
} as const;
