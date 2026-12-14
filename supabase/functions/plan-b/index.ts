// =====================================================================
// 모아플랜 · 현장 플랜 B 대체 장소 추천 Edge Function (Gemini · 폴백 체인)
// 배포: node scripts/deploy-function.mjs plan-b
//
// ※ 이 배포 경로는 index.ts **한 파일만** 올리므로 import 를 쓸 수 없다.
//   (v23.11 에서 `_shared/gemini.ts` 를 import 하던 배포가 BOOT_ERROR 로 부팅에 실패해
//    공통 호출부를 이 파일 안에 그대로 두었다. 공통 모듈을 고치면 여기도 함께 고친다.)
// =====================================================================

/**
 * CORS — 앱이 배포된 오리진에서만 브라우저가 응답을 읽을 수 있다.
 * (비브라우저 클라이언트는 Origin 을 보내지 않으므로 이 설정과 무관하다. 남용은 아래 레이트리밋이 막는다.)
 * 2026-12-14: Vercel 무료 호스팅(moaplan-app.vercel.app)을 병행 서비스하면서 허용 오리진을 목록으로 관리한다.
 *   GitHub Pages(github.io) 오리진은 그대로 유지한다.
 */
const DEFAULT_CORS_ORIGIN = 'https://dkdzlffptm-star.github.io';
const ALLOWED_CORS_ORIGINS = new Set([
  DEFAULT_CORS_ORIGIN,
  'https://moaplan-app.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
]);

/** 요청 Origin 이 허용 목록에 있으면 그대로, 아니면 기본(github.io) 오리진을 돌려준다. */
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_CORS_ORIGINS.has(origin) ? origin : DEFAULT_CORS_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

// ── 남용 방어: IP + 함수 버킷 기준 레이트리밋 (Postgres RPC) ──────────────
const RL_URL = Deno.env.get('SUPABASE_URL') ?? '';
const RL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

async function bumpRate(key: string, windowSec: number, limit: number): Promise<boolean> {
  if (!RL_URL || !RL_KEY) return true;
  try {
    const res = await fetch(`${RL_URL}/rest/v1/rpc/bump_rate_limit`, {
      method: 'POST',
      headers: { apikey: RL_KEY, Authorization: `Bearer ${RL_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_bucket: 'plan-b', p_subject: key, p_window_seconds: windowSec, p_limit: limit }),
    });
    if (!res.ok) return true;
    return (await res.json()) !== false;
  } catch {
    return true;
  }
}

async function rateLimited(req: Request): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (!(await bumpRate(`${ip}:m`, 60, 8))) return true;
  if (!(await bumpRate(`${ip}:h`, 3600, 60))) return true;
  return false;
}

// ── Gemini 호출 (모델 폴백 체인) ────────────────────────────────────────
const GEMINI_MODELS: string[] = (Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

const RETRY_STATUS = new Set([404, 408, 429, 500, 502, 503, 504]);

type GeminiResult = { ok: boolean; status: number; data?: unknown; detail?: string; model?: string };

async function callGemini(
  apiKey: string,
  payload: { contents: unknown[]; generationConfig?: Record<string, unknown> },
  opts: { timeoutMs?: number } = {},
): Promise<GeminiResult> {
  const errors: string[] = [];
  const timeoutMs = opts.timeoutMs ?? 25000;
  for (const model of GEMINI_MODELS) {
    const gen = payload.generationConfig ? { ...payload.generationConfig } : undefined;
    if (gen && /-lite/.test(model)) delete gen.thinkingConfig;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ ...payload, generationConfig: gen }),
        signal: controller.signal,
      });
      if (res.ok) return { ok: true, status: 200, data: await res.json(), model };
      const detail = (await res.text()).slice(0, 300);
      errors.push(`${model}:${res.status}`);
      if (!RETRY_STATUS.has(res.status)) return { ok: false, status: 502, detail, model };
    } catch (error) {
      errors.push(`${model}:${(error as Error).name}`);
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 502, detail: `all models failed (${errors.join(', ')})` };
}

function firstText(data: unknown): string | undefined {
  const candidate = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })?.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const text = parts.map((p) => p.text ?? '').join('');
  return text.trim() ? text : undefined;
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    options: {
      type: 'ARRAY',
      description: '대체 장소 3곳',
      items: {
        type: 'OBJECT',
        properties: {
          placeName: { type: 'STRING', description: '대체 장소명 (실제 상호 또는 일반 명칭)' },
          category: { type: 'STRING', enum: ['food', 'cafe', 'stay', 'move', 'sight', 'etc'] },
          memo: { type: 'STRING', description: '왜 이곳이 대체안인지 한 문장' },
          cost: { type: 'INTEGER', description: '예상 비용(원화, 1인)' },
        },
        required: ['placeName', 'category', 'memo', 'cost'],
      },
    },
  },
  required: ['options'],
};

const REASON_LABEL: Record<string, string> = {
  rain: '갑자기 비가 와서 실내로 옮겨야 함',
  waiting: '웨이팅이 너무 길어 바로 들어갈 대체 식당이 필요함',
  closed: '휴무일이라 오늘 문을 닫음',
};

const REASON_EN: Record<string, string> = {
  rain: 'Rain started suddenly and the plan must move indoors',
  waiting: 'The wait is too long and a walk-in alternative is needed',
  closed: 'The place is closed today',
};

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function promptFor(lang: 'ko' | 'en', destination: string, placeName: string, reason: string): string {
  if (lang === 'en') {
    return [
      'You plan travel and date itineraries for the MoaPlan app feature "Plan B in one tap".',
      '',
      `Area: ${destination || 'near the current location'}`,
      `Current plan stop: ${placeName}`,
      `Situation: ${REASON_EN[reason] ?? REASON_EN.waiting}`,
      '',
      'Rules:',
      '1. Three realistic alternatives within a 10-minute walk or drive of the current stop.',
      '2. Make them different in character (indoor exhibition, local restaurant, cafe) — no duplicates.',
      '3. Do not invent business names you are unsure exist; use generic names like "Seongsu indoor gallery".',
      '4. memo is one sentence on why it is a good backup and any caveat.',
      '5. Write every text in natural English. Respond only with the given JSON schema.',
    ].join('\n');
  }
  return [
    '너는 한국인 여행·데이트 플래너야. 모아플랜 앱의 플랜 B 1초 교체를 돕는다.',
    '',
    `지역: ${destination || '현재 위치 근처'}`,
    `현재 일정 장소: ${placeName}`,
    `상황: ${REASON_LABEL[reason] ?? REASON_LABEL.waiting}`,
    '',
    '조건:',
    '1. 현재 장소에서 도보·차량으로 10분 이내 거리라고 가정한 현실적인 대체안 3곳.',
    '2. 서로 다른 성격(예: 실내 전시, 로컬 맛집, 카페)으로 겹치지 않게.',
    '3. 실제 존재가 불확실한 상호명은 만들지 말고 일반 명칭을 써.',
    '4. memo에는 대체 이유와 주의점을 한 문장으로.',
    '5. 응답은 지정된 JSON 스키마만.',
  ].join('\n');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (await rateLimited(req)) return json(req, { error: 'too many requests', code: 'rate_limited' }, 429);
  if (req.method !== 'POST') return json(req, { error: 'POST only' }, 405);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.placeName !== 'string') return json(req, { error: 'placeName required' }, 400);

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return json(req, { error: 'GEMINI_API_KEY missing' }, 500);

    const destination = String(body.destination ?? '').slice(0, 40);
    const placeName = String(body.placeName).slice(0, 80);
    const reason = String(body.reason ?? 'waiting');
    // 화면 언어 — EN 모드에서는 대체안 이름·메모도 영문으로 돌려준다(v23.11).
    const lang: 'ko' | 'en' = String(body.lang ?? 'ko') === 'en' ? 'en' : 'ko';

    const result = await callGemini(apiKey, {
      contents: [{ role: 'user', parts: [{ text: promptFor(lang, destination, placeName, reason) }] }],
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingLevel: 'low' },
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    if (!result.ok) {
      console.error('Gemini error', result.status, result.detail);
      return json(req, { error: 'recommendation failed', detail: result.detail }, 502);
    }

    const raw = firstText(result.data);
    if (!raw) return json(req, { error: 'empty response' }, 502);

    const parsed = JSON.parse(raw);
    parsed.options = (Array.isArray(parsed.options) ? parsed.options : []).slice(0, 3).map((opt: Record<string, unknown>) => ({
      placeName: String(opt.placeName ?? '').trim(),
      category: ['food', 'cafe', 'stay', 'move', 'sight', 'etc'].includes(String(opt.category)) ? opt.category : 'etc',
      memo: String(opt.memo ?? ''),
      cost: Math.max(0, Math.round(Number(opt.cost) || 0)),
    }));

    if (parsed.options.length === 0) return json(req, { error: 'no options' }, 502);
    return json(req, parsed);
  } catch (error) {
    console.error('plan-b failed', error);
    return json(req, { error: 'plan-b failed' }, 500);
  }
});
