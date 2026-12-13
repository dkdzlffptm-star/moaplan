/**
 * 카카오 로그인 (OIDC id_token 방식) — v23.34
 *
 * 왜 signInWithOAuth({provider:'kakao'}) 가 아니라 이 방식인가
 *   Supabase 의 Kakao provider 는 authorize 요청에 account_email 을 항상 포함한다
 *   (scopes 옵션은 기본값에 '추가'만 된다 — supabase/auth#2574). account_email 은
 *   카카오 비즈 앱 전환 전에는 허용되지 않아 KOE205 로 로그인 자체가 막힌다.
 *   그래서 카카오가 공식 안내하는 OIDC 경로를 쓴다:
 *     카카오 인가(openid) → 리다이렉트로 code 수신 → Edge Function(kakao-oidc)이
 *     client_secret 으로 id_token 교환 → supabase.auth.signInWithIdToken({provider:'kakao'})
 *   세션·리프레시 토큰·identity 는 Supabase 가 정식으로 관리한다.
 *
 * 요청 스코프는 'openid profile_nickname profile_image' — 이메일은 요청하지 않는다
 * (비즈 앱 전 아님 + 모아플랜은 user.id 로 사용자를 식별한다).
 */

import { supabase } from '../services/supabaseClient';
import { supabaseEnabled } from '../services/supabaseClient';
import { t } from './i18n';

/** 카카오 REST API 키(=OAuth client_id). 브라우저에 노출되어도 되는 공개 식별자다. */
export const KAKAO_REST_API_KEY = (import.meta.env.VITE_KAKAO_REST_API_KEY ?? '').trim();

/** 실제로 카카오 로그인 버튼을 열 수 있는 상태인지. */
export const kakaoLoginAvailable = supabaseEnabled && Boolean(KAKAO_REST_API_KEY);

const STATE_KEY = 'moaplan.kakaoState';
const REDIRECT_KEY = 'moaplan.kakaoRedirect';
const AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';

/** 로그인 후 돌아올 주소 — 카카오 콘솔에 등록된 값과 정확히 같아야 한다. */
export function kakaoRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

/** 카카오 인가 화면으로 이동한다(전체 페이지 리다이렉트 — 팝업 차단 없이 동작). */
export function startKakaoLogin(): void {
  const state = crypto.randomUUID();
  const redirectUri = kakaoRedirectUri();
  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(REDIRECT_KEY, redirectUri);
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('client_id', KAKAO_REST_API_KEY);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid profile_nickname profile_image');
  url.searchParams.set('state', state);
  window.location.assign(url.toString());
}

/** 돌아온 주소가 우리가 시작한 카카오 로그인 콜백인지. */
export function isKakaoCallback(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state) return false;
  return sessionStorage.getItem(STATE_KEY) === state;
}

/** 시작하며 저장한 state·redirect 정보를 지운다(성공·실패 모두). */
export function clearKakaoLoginState(): void {
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(REDIRECT_KEY);
}

/**
 * 콜백의 code 를 id_token 으로 바꾸고 그 토큰으로 Supabase 세션을 만든다.
 * 성공하면 세션이 저장되고(true), 실패하면 Error 를 던진다.
 */
export async function completeKakaoLogin(code: string): Promise<void> {
  if (!kakaoLoginAvailable || !supabase) throw new Error(t('login.kakaoFail'));

  const redirectUri = sessionStorage.getItem(REDIRECT_KEY) ?? kakaoRedirectUri();
  const base = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  const res = await fetch(`${base}/functions/v1/kakao-oidc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    body: JSON.stringify({ code, redirect_uri: redirectUri }),
  });
  const payload = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!res.ok || !payload.id_token) {
    throw new Error(payload.error === 'rate_limited' ? t('login.kakaoRateLimit') : t('login.kakaoFail'));
  }

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'kakao', token: payload.id_token });
  if (error) throw new Error(error.message);
}
