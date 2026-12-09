import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getLang } from '../lib/i18n';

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

/**
 * 서버 요청이 영원히 기다리지 않게 한다.
 *
 * 예전에는 지하철·비행기 모드에서 장소를 저장하면 요청이 끝나지 않아 시트가 '저장 중…'에
 * 갇혔고, 연결이 돌아오면 그때 조용히 저장됐다(v23.9). 이제는 오프라인이면 바로 안내하고,
 * 응답이 20초 넘게 없으면 실패로 알린다.
 */
const REQUEST_TIMEOUT_MS = 20000;

function offlineMessage(): string {
  return getLang() === 'en'
    ? 'You are offline. Try again when the connection is back.'
    : '오프라인 상태예요. 연결이 돌아오면 다시 시도해 주세요.';
}

function timeoutMessage(): string {
  return getLang() === 'en'
    ? 'The server is not responding. Please try again in a moment.'
    : '서버 응답이 없어요. 잠시 후 다시 시도해 주세요.';
}

const guardedFetch: typeof fetch = async (input, init) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(offlineMessage());
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...(init ?? {}), signal: init?.signal ?? controller.signal });
  } catch (error) {
    if ((error as { name?: string } | null)?.name === 'AbortError') throw new Error(timeoutMessage());
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
      global: { fetch: guardedFetch },
    })
  : null;
