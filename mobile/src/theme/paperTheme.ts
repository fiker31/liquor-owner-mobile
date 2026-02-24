import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

import { tokens } from './tokens';

export const appPaperTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: tokens.radii.md,
  colors: {
    ...MD3LightTheme.colors,
    primary: tokens.colors.primary,
    onPrimary: '#FFFFFF',
    secondary: '#4A607A',
    onSecondary: '#FFFFFF',
    background: tokens.colors.background,
    onBackground: tokens.colors.textPrimary,
    surface: tokens.colors.surface,
    onSurface: tokens.colors.textPrimary,
    outline: tokens.colors.border,
    error: tokens.colors.error,
  },
};
