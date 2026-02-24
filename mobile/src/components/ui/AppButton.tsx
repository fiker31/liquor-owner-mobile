import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';

import { tokens } from '@/src/theme/tokens';

type AppButtonProps = ComponentProps<typeof Button>;

export default function AppButton({ mode = 'contained', contentStyle, style, ...props }: AppButtonProps) {
  return (
    <Button
      mode={mode}
      contentStyle={[styles.content, contentStyle]}
      style={[styles.button, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: tokens.radii.md,
  },
  content: {
    minHeight: 44,
  },
});
