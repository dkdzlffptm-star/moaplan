// =====================================================================
// 모아플랜 · 현장 플랜 B 대체 장소 추천 Edge Function (Gemini 3.6 Flash · 폴백 체인)
// 배포: supabase functions deploy plan-b --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
// =====================================================================

import { callGemini, firstText } from '../_shared/gemini.ts';

/**
 * CORS — 앱이 배포된 오리진에서만 브라우저가 응답을 읽을 수 있다.
 * (비브라우저 클라이언트는 Origin 을 보내지 않으므로 이 설정과 무관하다. 남용은 아래 레이트리밋이 막는다.)
 */
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': 'https://dkdzlffptm-star.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};

// ── 남용 방어: IP + 함수 버킷 기준 레이트리밋 (Postgres RPC) ──────────────
// 공개 함수(verify_jwt=false)라 누구나 호출할 수 있으므로, 한 사람이 Gemini·공공데이터
// 한도를 통째로 태워 다른 사용자가 못 쓰게 만드는 일을 막는다.
const RL_URL = Deno.env.get('SUPABASE_URL') ?? '';
const RL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

async function bumpRate(key: string, windowSec: number, limit: number): Promise<boolean> {
  if (!RL_URL || !RL_KEY) return true; // 시크릿이 없으면 기능을 막지 않는다(가용성 우선).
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

/** 같은 IP 의 분당·시간당 호출 수를 함께 본다. */
async function rateLimited(req: Request): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (!(await bumpRate(`${ip}:m`, 60, 8))) return true;
  if (!(await bumpRate(`${ip}:h`, 3600, 60))) return true;
  return false;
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
          placeName: { type: 'STRING', description: '대체 장소명 (한국어, 실제 상호 또는 일반 명칭)' },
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

const REASON_LABEL: Record<string, string> = {
  rain: '갑자기 비가 와서 실내로 옮겨야 함',
  waiting: '웨이팅이 너무 길어 바로 들어갈 대체 식당이 필요함',
  closed: '휴무일이라 오늘 문을 닫음',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (await rateLimited(req)) {
    return json({ error: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.', code: 'rate_limited' }, 429);
  }
  if (req.method !== 'POST') return json({ error: 'POST 요청만 지원해요.' }, 405);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.placeName !== 'string') {
      return json({ error: '현재 장소(placeName)가 필요해요.' }, 400);
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return json({ error: 'GEMINI_API_KEY가 설정되지 않았어요.' }, 500);
    }

    const destination = String(body.destination ?? '').slice(0, 40);
    const placeName = String(body.placeName).slice(0, 80);
    const reason = String(body.reason ?? 'waiting');
    const reasonText = REASON_LABEL[reason] ?? REASON_LABEL.waiting;

    const prompt = `너는 한국인 여행·데이트 플래너야. 모아플랜 앱의 '플랜 B 1초 교체'를 돕는다.

지역: ${destination || '현재 위치 근처'}
현재 일정 장소: ${placeName}
상황: ${reasonText}

조건:
1. 현재 장소에서 도보·차량으로 10분 이내 거리라고 가정한 현실적인 대체안 3곳.
2. 서로 다른 성격(예: 실내 전시, 로컬 맛집, 카페)으로 겹치지 않게.
3. 실제 존재가 불확실한 상호명은 만들지 말고 '성수동 실내 전시관' 같은 일반 명칭을 써.
4. memo에는 대체 이유와 주의점을 한 문장으로.
5. 모든 텍스트는 자연스러운 한국어, 응답은 지정된 JSON 스키마만.`;

    const result = await callGemini(apiKey, {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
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
      return json({ error: '대체 장소 추천에 실패했어요.', detail: result.detail }, 502);
    }

    const raw = firstText(result.data);
    if (!raw) return json({ error: 'AI 응답이 비어 있어요.' }, 502);

    const parsed = JSON.parse(raw);
    parsed.options = (Array.isArray(parsed.options) ? parsed.options : []).slice(0, 3).map((opt: Record<string, unknown>) => ({
      placeName: String(opt.placeName ?? '').trim(),
      category: ['food', 'cafe', 'stay', 'move', 'sight', 'etc'].includes(String(opt.category)) ? opt.category : 'etc',
      memo: String(opt.memo ?? ''),
      cost: Math.max(0, Math.round(Number(opt.cost) || 0)),
    }));

    if (parsed.options.length === 0) return json({ error: '대체 장소를 만들지 못했어요.' }, 502);
    return json(parsed);
  } catch (error) {
    console.error('plan-b failed', error);
    return json({ error: '플랜 B 추천에 실패했어요.' }, 500);
  }
});
