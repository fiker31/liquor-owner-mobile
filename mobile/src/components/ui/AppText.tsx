import type { TextProps } from 'react-native';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';

import { tokens } from '@/src/theme/tokens';

type AppTextVariant = 'title' | 'subtitle' | 'body' | 'caption';

type AppTextProps = TextProps & {
  variant?: AppTextVariant;
  muted?: boolean;
};

export default function AppText({
  variant = 'body',
  muted = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        variant === 'title' && styles.title,
        variant === 'subtitle' && styles.subtitle,
        variant === 'caption' && styles.caption,
        muted && styles.muted,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    color: tokens.colors.textPrimary,
    fontSize: tokens.typography.sizeMd,
  },
  title: {
    fontSize: tokens.typography.sizeXl,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: tokens.typography.sizeLg,
    fontWeight: '600',
  },
  caption: {
    color: tokens.colors.textSecondary,
    fontSize: tokens.typography.sizeSm,
  },
  muted: {
    color: tokens.colors.textMuted,
  },
});
