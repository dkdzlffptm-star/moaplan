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

/** 429 응답인지 — supabase-js AuthApiError 의 status 를 본다. */
export function isRateLimitStatus(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  if (status === 429) return true;
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit';
}
