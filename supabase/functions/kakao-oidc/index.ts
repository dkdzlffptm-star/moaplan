// =====================================================================
// 모아플랜 · 카카오 로그인(id_token) 교환 Edge Function — v23.34
//
// 왜 이 함수가 필요한가
//   Supabase 의 기본 Kakao provider(signInWithOAuth)는 authorize 요청에 account_email 을
//   항상 붙인다(scopes 옵션은 기본값에 추가만 된다 — supabase/auth#2574). account_email 은
//   비즈 앱 전환 전에는 카카오에서 아예 허용되지 않아 KOE205 로 막힌다.
//   그래서 카카오 OIDC(openid 스코프)로 인가 코드를 받아 오고, 이 함수가
//   client_secret 으로 id_token 만 교환해 준다. 세션 발급은 앱이
//   supabase.auth.signInWithIdToken({provider:'kakao'}) 로 정식 처리한다.
//
// 보안
//   - client_secret 은 Edge Function 시크릿에만 존재한다(브라우저로 나가지 않는다).
//   - 공개 함수라 redirect_uri 를 허용 목록으로 제한하고, IP 기준 레이트리밋으로
//     시크릿 대리 교환 남용을 막는다.
//   - 응답에는 id_token 만 담는다(카카오 access/refresh 토큰은 넘기지 않는다).
//
// 배포: node scripts/deploy-function.mjs kakao-oidc --secret-file=<시크릿파일>
//   KAKAO_CLIENT_ID      = 카카오 REST API 키 (모아플랜 앱 1673931)
//   KAKAO_CLIENT_SECRET  = 카카오 로그인 클라이언트 시크릿
// =====================================================================

/** 앱이 배포된 오리진에서만 브라우저가 응답을 읽을 수 있게 한다. */
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': 'https://dkdzlffptm-star.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

/** 이 함수로 id_token 을 교환할 수 있는 리다이렉트 URI — 카카오 콘솔 등록값과 같아야 한다. */
const ALLOWED_REDIRECT_URIS = new Set([
  'https://dkdzlffptm-star.github.io/moaplan/',
  'http://localhost:5173/',
]);

const KAKAO_TOKEN_URL = 'https://kauth.kakao.com/oauth/token';

// ── 남용 방어: IP + 함수 버킷 기준 레이트리밋 (Postgres RPC) ──────────────
const RL_URL = Deno.env.get('SUPABASE_URL') ?? '';
const RL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

async function bumpRate(key: string, windowSec: number, limit: number): Promise<boolean> {
  if (!RL_URL || !RL_KEY) return true; // 시크릿이 없으면 기능을 막지 않는다(가용성 우선).
  try {
    const res = await fetch(`${RL_URL}/rest/v1/rpc/bump_rate_limit`, {
      method: 'POST',
      headers: { apikey: RL_KEY, Authorization: `Bearer ${RL_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_bucket: 'kakao-oidc', p_subject: key, p_window_seconds: windowSec, p_limit: limit }),
    });
    if (!res.ok) return true;
    const allowed = await res.json();
    return allowed !== false;
  } catch {
    return true;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const clientId = Deno.env.get('KAKAO_CLIENT_ID') ?? '';
  const clientSecret = Deno.env.get('KAKAO_CLIENT_SECRET') ?? '';
  if (!clientId || !clientSecret) return json({ error: 'kakao_not_configured' }, 500);

  let body: { code?: string; redirect_uri?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const code = typeof body.code === 'string' ? body.code.trim() : '';
  const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri.trim() : '';
  if (!code) return json({ error: 'missing_code' }, 400);
  // 등록되지 않은 redirect_uri 로는 교환하지 않는다 — 공개 함수가 시크릿 대리 교환기가 되지 않게.
  if (!ALLOWED_REDIRECT_URIS.has(redirectUri)) return json({ error: 'redirect_uri_not_allowed' }, 400);

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (!(await bumpRate(ip, 60, 20))) return json({ error: 'rate_limited' }, 429);

  const form = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
  });

  let payload: { id_token?: string; error?: string; error_description?: string } = {};
  try {
    const res = await fetch(KAKAO_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: form.toString(),
    });
    payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      // 코드 만료·재사용 등은 앱이 '다시 시도해 주세요'로 안내한다.
      return json({ error: 'kakao_token_exchange_failed', detail: payload.error ?? `http_${res.status}` }, 400);
    }
  } catch (error) {
    return json({ error: 'kakao_unreachable', detail: (error as Error).name }, 502);
  }

  const idToken = typeof payload.id_token === 'string' ? payload.id_token : '';
  if (!idToken) return json({ error: 'kakao_no_id_token' }, 400);

  return json({ id_token: idToken });
});
