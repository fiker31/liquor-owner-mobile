import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../types';

let memoryToken: string | null = null;
let warnedUnavailable = false;

function warnStorageUnavailable() {
  if (!warnedUnavailable) {
    warnedUnavailable = true;
    console.warn(
      'AsyncStorage is unavailable in this runtime. Falling back to in-memory token storage.'
    );
  }
}

export async function getAuthToken(): Promise<string | null> {
  try {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.authToken);
    memoryToken = token;
    return token;
  } catch {
    warnStorageUnavailable();
    return memoryToken;
  }
}

export async function setAuthToken(token: string): Promise<void> {
  memoryToken = token;
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.authToken, token);
  } catch {
    warnStorageUnavailable();
  }
}

export async function clearAuthToken(): Promise<void> {
  memoryToken = null;
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.authToken);
  } catch {
    warnStorageUnavailable();
  }
}
