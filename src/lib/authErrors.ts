/**
 * 익명(게스트) 가입 한도 오류 표식(v23.20 ②-5).
 *
 * Supabase 는 같은 IP 에서 시간당 익명 가입이 한도를 넘으면 `POST /auth/v1/signup` 에 429 를 준다.
 * 예전에는 이 경우에도 "둘러보기를 시작하지 못했어요."만 떠서 이유를 알 수 없었다.
 * 백엔드가 이 코드로 던지고, 로그인 화면이 '한도 초과 · 잠시 후 재시도 / Google 로그인' 안내로 바꾼다.
 */
export const GUEST_RATE_LIMIT_CODE = 'guest_rate_limited';

export function isGuestRateLimitError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof Error && error.message === GUEST_RATE_LIMIT_CODE) return true;
  // 다른 경로(공유 링크 참여 등)에서 원문 메시지가 그대로 올라온 경우도 같은 안내로 모은다.
  const message = error instanceof Error ? error.message : String(error);
  return /rate limit|too many requests|429/i.test(message) && /anonymous|signup|sign up|guest/i.test(message);
}

/**
 * v23.199 ① — Google 연결(linkIdentity) 복귀 피드백.
 *
 * 게스트가 마이·05 시트에서 'Google로 로그인'(linkIdentity)을 누르면 페이지가 Google 동의 화면으로
 * 떠났다가 주소 `?error=…&error_description=…` 와 함께 돌아온다. 예전에는 App.tsx 가 그 파라미터를
 * 토스트 없이 지워, 이미 다른 계정에 쓰인 Google 이메일(충돌)·취소·실패가 모두 조용했다.
 * 연결을 시작한 직후 60초만 유효한 표식을 남겨, 돌아왔을 때 성공/취소/충돌을 구분해 알린다.
 */
export const LINK_INTENT_KEY = 'moaplan.linkIntent';
const LINK_INTENT_TTL_MS = 60_000;

export function markLinkIntent(provider: string, now: number = Date.now()): void {
  try {
    sessionStorage.setItem(LINK_INTENT_KEY, JSON.stringify({ provider, at: now }));
  } catch {
    /* 저장소를 못 쓰면 표식 없이 진행한다(복귀 피드백만 생략) */
  }
}

/** 60초 안에 시작한 연결 표식의 provider — 만료·손상이면 null(표식도 지운다). */
export function readLinkIntent(now: number = Date.now()): string | null {
  try {
    const raw = sessionStorage.getItem(LINK_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { provider?: unknown; at?: unknown };
    if (typeof parsed?.provider !== 'string' || typeof parsed?.at !== 'number' || now - parsed.at > LINK_INTENT_TTL_MS || now - parsed.at < -5000) {
      sessionStorage.removeItem(LINK_INTENT_KEY);
      return null;
    }
    return parsed.provider;
  } catch {
    return null;
  }
}

export function clearLinkIntent(): void {
  try {
    sessionStorage.removeItem(LINK_INTENT_KEY);
  } catch {
    /* ignore */
  }
}

export type OAuthReturnKind = 'conflict' | 'cancelled' | 'failed';

/**
 * OAuth 복귀 주소의 오류 파라미터를 세 갈래로 나눈다.
 *   conflict — 이미 다른 모아플랜 계정에 연결된 Google 계정(identity_already_exists · email_exists …)
 *   cancelled — 사용자가 동의 화면에서 취소(access_denied …)
 *   failed — 그 밖의 실패
 * 오류 파라미터가 하나도 없으면 null.
 */
export function classifyOAuthReturn(params: {
  error?: string | null;
  error_code?: string | null;
  error_description?: string | null;
}): OAuthReturnKind | null {
  const error = (params.error ?? '').trim();
  const code = (params.error_code ?? '').trim();
  const desc = (params.error_description ?? '').trim();
  if (!error && !code && !desc) return null;
  const hay = `${error} ${code} ${desc}`.toLowerCase();
  if (
    /identity_already_exists|email_exists|user_already_exists|already registered|already been registered|already linked|already linked to another|identity is already linked|multiple accounts/.test(
      hay,
    )
  ) {
    return 'conflict';
  }
  if (/access_denied|user_cancelled|user_canceled|user_denied|\bcancell?ed\b|\bdenied\b/.test(hay)) return 'cancelled';
  return 'failed';
}

/** 429 응답인지 — supabase-js AuthApiError 의 status 를 본다. */
export function isRateLimitStatus(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 429) return true;
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit';
}
