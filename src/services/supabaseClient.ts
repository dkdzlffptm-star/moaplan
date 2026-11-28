import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

// .env.example 의 자리표시자가 그대로 남아 있으면 데모 모드로 유지한다.
const looksLikePlaceholder =
  !url ||
  !anonKey ||
  url.includes('your-project-ref') ||
  anonKey.startsWith('your-') ||
  !/^https?:\/\//.test(url);

export const supabaseEnabled = !looksLikePlaceholder;

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;
