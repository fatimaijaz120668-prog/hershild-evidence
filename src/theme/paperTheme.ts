import { MD3LightTheme } from 'react-native-paper';

import { colors } from './tokens';

export const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    background: colors.background,
    surface: colors.surface,
    onSurface: colors.text,
    outline: colors.border,
    error: colors.error,
  },
};
