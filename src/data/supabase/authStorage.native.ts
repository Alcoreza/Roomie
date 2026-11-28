// Android/iOS: Expo's recommended session store for Supabase. expo-sqlite provides a
// localStorage that lives in the app's private sandbox and survives restarts.
import 'expo-sqlite/localStorage/install';

export const authStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> =
  globalThis.localStorage;
