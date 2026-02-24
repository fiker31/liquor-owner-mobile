import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { TextInput as PaperTextInput } from 'react-native-paper';

import { AppButton, AppCard, AppInput, AppScreen, AppText } from '../components/ui';
import { API_BASE_URL, api, setApiAuthToken } from '../services/api';
import { setAuthToken } from '../storage/tokenStorage';
import { tokens } from '../theme/tokens';
import { AppIcon } from '../ui/icons';

type LoginScreenProps = {
  onLoginSuccess: () => void;
};

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }),
    ]).start();
  }, [cardOpacity, cardTranslateY]);

  async function handleLogin() {
    setErrorMessage('');

    if (!username.trim() || !password.trim()) {
      setErrorMessage('Username and password are required.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/auth/login/', {
        username: username.trim(),
        password,
      });

      const token = response.data?.token as string | undefined;
      if (!token) {
        setErrorMessage('Login succeeded but no token was returned.');
        return;
      }

      await setAuthToken(token);
      setApiAuthToken(token);
      onLoginSuccess();
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (!error.response) {
          setErrorMessage(`Cannot reach server at ${API_BASE_URL}.`);
          return;
        }
        const detail = error.response?.data?.detail;
        if (typeof detail === 'string') {
          setErrorMessage(detail);
        } else {
          setErrorMessage('Login failed. Please check your credentials.');
        }
      } else {
        setErrorMessage('Unexpected error. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AppScreen padded={false}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <View style={styles.backgroundGlowTop} />
        <View style={styles.backgroundGlowBottom} />

        <View style={styles.hero}>
          <View style={styles.brandBadge}>
            <AppIcon name="dashboard" size="lg" color={tokens.colors.primary} />
          </View>
          <AppText variant="title">Owner Portal</AppText>
          <AppText muted style={styles.subtitle}>
            Sign in to manage stock, sales, and daily operations.
          </AppText>
        </View>

        <Animated.View
          style={[
            styles.cardWrap,
            {
              opacity: cardOpacity,
              transform: [{ translateY: cardTranslateY }],
            },
          ]}
        >
          <AppCard>
            <View style={styles.formHeader}>
              <AppText variant="subtitle">Welcome back</AppText>
              <AppText muted>Use your owner credentials</AppText>
            </View>

            <View style={styles.formFields}>
              <AppInput
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
                label="Username"
                left={<PaperTextInput.Icon icon="account-outline" />}
                onChangeText={setUsername}
                placeholder="Enter username"
                returnKeyType="next"
                value={username}
              />
              <AppInput
                editable={!isLoading}
                label="Password"
                left={<PaperTextInput.Icon icon="lock-outline" />}
                onChangeText={setPassword}
                placeholder="Enter password"
                secureTextEntry
                value={password}
              />
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <AppIcon color={tokens.colors.error} name="warning" size="sm" />
                <AppText style={styles.errorText}>{errorMessage}</AppText>
              </View>
            ) : null}

            <AppButton
              disabled={isLoading}
              loading={isLoading}
              mode="contained"
              onPress={handleLogin}
              style={styles.submitButton}
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </AppButton>

            <AppText muted style={styles.apiHint}>
              API: {API_BASE_URL}
            </AppText>
          </AppCard>
        </Animated.View>
      </KeyboardAvoidingView>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.lg,
  },
  backgroundGlowTop: {
    backgroundColor: '#DCE9FF',
    borderRadius: tokens.radii.pill,
    height: 180,
    left: -65,
    opacity: 0.55,
    position: 'absolute',
    top: 70,
    width: 180,
  },
  backgroundGlowBottom: {
    backgroundColor: '#D8F2E2',
    borderRadius: tokens.radii.pill,
    bottom: 85,
    height: 150,
    opacity: 0.5,
    position: 'absolute',
    right: -55,
    width: 150,
  },
  hero: {
    alignItems: 'center',
    marginBottom: tokens.spacing.xl,
  },
  brandBadge: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radii.pill,
    borderWidth: 1,
    height: 72,
    justifyContent: 'center',
    marginBottom: tokens.spacing.md,
    width: 72,
    ...tokens.shadows.card,
  },
  subtitle: {
    marginTop: tokens.spacing.sm,
    textAlign: 'center',
  },
  cardWrap: {
    width: '100%',
  },
  formHeader: {
    gap: tokens.spacing.xs,
    marginBottom: tokens.spacing.md,
  },
  formFields: {
    gap: tokens.spacing.sm,
  },
  errorBox: {
    alignItems: 'center',
    backgroundColor: '#FFF1F0',
    borderColor: '#F3C8C5',
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.sm,
  },
  errorText: {
    color: tokens.colors.error,
    flex: 1,
    fontSize: tokens.typography.sizeSm,
  },
  submitButton: {
    marginTop: tokens.spacing.lg,
  },
  apiHint: {
    fontSize: tokens.typography.sizeXs,
    marginTop: tokens.spacing.md,
    textAlign: 'center',
  },
});
