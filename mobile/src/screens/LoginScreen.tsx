import axios from 'axios';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { API_BASE_URL, api, setApiAuthToken } from '../services/api';
import { setAuthToken } from '../storage/tokenStorage';

type LoginScreenProps = {
  onLoginSuccess: () => void;
};

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
    <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
      <Text style={{ fontSize: 28, fontWeight: '600', marginBottom: 16 }}>Owner Login</Text>

      <Text style={{ marginBottom: 6 }}>Username</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isLoading}
        onChangeText={setUsername}
        placeholder="Enter username"
        style={{
          borderWidth: 1,
          borderColor: '#ccc',
          borderRadius: 8,
          paddingHorizontal: 12,
          paddingVertical: 10,
          marginBottom: 12,
        }}
        value={username}
      />

      <Text style={{ marginBottom: 6 }}>Password</Text>
      <TextInput
        editable={!isLoading}
        onChangeText={setPassword}
        placeholder="Enter password"
        secureTextEntry
        style={{
          borderWidth: 1,
          borderColor: '#ccc',
          borderRadius: 8,
          paddingHorizontal: 12,
          paddingVertical: 10,
          marginBottom: 12,
        }}
        value={password}
      />

      {errorMessage ? (
        <Text style={{ color: '#c62828', marginBottom: 12 }}>{errorMessage}</Text>
      ) : null}

      <Pressable
        disabled={isLoading}
        onPress={handleLogin}
        style={{
          backgroundColor: isLoading ? '#9bbcf5' : '#1d4ed8',
          borderRadius: 8,
          paddingVertical: 12,
          alignItems: 'center',
        }}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: '#fff', fontWeight: '600' }}>Sign In</Text>
        )}
      </Pressable>
    </View>
  );
}
