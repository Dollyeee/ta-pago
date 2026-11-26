import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** false enquanto o .env ainda estiver com os valores de exemplo */
export const isSupabaseConfigured =
  url.startsWith('https://') && !url.includes('SEU-PROJETO') && key.length > 20 && !key.includes('COLE');

export const supabase = createClient(
  isSupabaseConfigured ? url : 'https://example.supabase.co',
  isSupabaseConfigured ? key : 'not-configured',
  {
    auth: {
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

// Renova o token só com o app em primeiro plano (recomendação do Supabase pra mobile)
if (Platform.OS !== 'web' && isSupabaseConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export const PHOTOS_BUCKET = 'photos';

export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;
}
