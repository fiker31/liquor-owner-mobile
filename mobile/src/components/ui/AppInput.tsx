import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';

import { tokens } from '@/src/theme/tokens';

type AppInputProps = ComponentProps<typeof TextInput>;

export default function AppInput({ mode = 'outlined', style, ...props }: AppInputProps) {
  return <TextInput mode={mode} style={[styles.input, style]} {...props} />;
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: tokens.colors.surface,
  },
});
