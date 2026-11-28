import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { authStorage } from './authStorage';

/**
 * The one Supabase client. It only ever holds the publishable key: what a signed-in person
 * can read or change is decided by row-level security and the RPC functions in
 * supabase/migrations, never by this app.
 */
export function createSupabaseClient(url: string, publishableKey: string): SupabaseClient {
  const client = createClient(url, publishableKey, {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      // Android and iOS have no URL to read a session from.
      detectSessionInUrl: false,
    },
  });

  // Refresh tokens only while the app is in the foreground (Supabase's recommendation).
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
  }

  return client;
}
