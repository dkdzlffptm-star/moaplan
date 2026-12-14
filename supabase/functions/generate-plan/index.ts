// =====================================================================
// 모아플랜 · AI 코스 생성 Edge Function (Gemini 3.6 Flash · 폴백 체인)
// 배포: supabase functions deploy generate-plan --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
//          (선택) supabase secrets set GEMINI_MODEL=gemini-3.6-flash,gemini-3.5-flash-lite
// =====================================================================

import { callGemini, firstText } from '../_shared/gemini.ts';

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
      body: JSON.stringify({ p_bucket: 'generate-plan', p_subject: key, p_window_seconds: windowSec, p_limit: limit }),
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
    title: { type: 'STRING', description: '일정 제목 (한국어, 30자 이내)' },
    destination: { type: 'STRING', description: '대표 목적지 또는 지역명' },
    summary: { type: 'STRING', description: '코스 설명 한두 문장' },
    items: {
      type: 'ARRAY',
      description: '시간순 타임라인 항목',
      items: {
        type: 'OBJECT',
        properties: {
          day_index: { type: 'INTEGER', description: '1부터 시작하는 일차' },
          time: { type: 'STRING', description: 'HH:MM 24시간 형식' },
          title: { type: 'STRING', description: '장소 또는 활동명' },
          category: {
            type: 'STRING',
            enum: ['food', 'cafe', 'stay', 'move', 'sight', 'etc'],
            description: '식당/카페/숙소/이동/명소/기타',
          },
          memo: { type: 'STRING', description: '예약·웨이팅·이동 팁' },
          cost: { type: 'INTEGER', description: '예상 비용(원화, 1인 기준)' },
        },
        required: ['day_index', 'time', 'title', 'category', 'memo', 'cost'],
      },
    },
  },
  required: ['title', 'destination', 'summary', 'items'],
};

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function buildPrompt(input: {
  mode: string;
  text: string;
  kind: string;
  days: number;
  today: string;
}): string {
  const modeHint =
    input.mode === 'chat'
      ? '아래 붙여넣은 카톡/메모 대화에서 장소와 시간을 최대한 그대로 살리고, 빠진 이동 수단을 보완해 일정표로 정리해.'
      : '아래 한 줄 요청을 해석해서 현실적인 일정표로 만들어.';

  return `너는 한국인 여행 플래너야. 모바일 일정 앱 '모아플랜'의 AI 코스 생성기로 일정 초안을 만든다.

오늘 날짜: ${input.today}
일정 종류: ${input.kind === 'travel' ? '여행' : '일상(하루 외출)'}
일수: ${input.days}일
사용자 요청:
"""
${input.text}
"""

${modeHint}

규칙:
1. 모든 텍스트는 자연스러운 한국어. 장소명은 실제 존재하는 상호/지명을 사용하되, 확실하지 않으면 일반 명칭(예: '성수 브런치 카페')을 써.
2. 하루 4~6개 항목. 시간(HH:MM)은 오름차순이고, 식사 시간(점심 12시 전후, 저녁 18~19시)을 지켜.
3. 멀리 이동하는 구간에는 반드시 category 'move' 항목을 넣고 소요 시간을 memo에 적어.
4. 첫날은 도착·체크인, 마지막 날은 출발·공항 이동을 포함해.
5. cost는 1인 기준 원화 정수. 무료면 0. 숙소는 1박 요금.
6. day_index는 1부터 ${input.days}까지. 각 날 항목이 최소 3개가 되도록.
7. 사용자가 특정 장소·시간을 지정하면 그것을 우선하고 임의로 바꾸지 마.
8. title은 30자 이내로 간결하게. summary는 2문장 이내.
9. 응답은 지정된 JSON 스키마만. 설명 문장이나 마크다운을 붙이지 마.`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req) });
  }
  if (await rateLimited(req)) {
    return json(req, { error: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.', code: 'rate_limited' }, 429);
  }
  if (req.method !== 'POST') {
    return json(req, { error: 'POST 요청만 지원해요.' }, 405);
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.text !== 'string' || body.text.trim().length < 4) {
      return json(req, { error: '요청 문구(text)가 너무 짧아요.' }, 400);
    }

    const text = body.text.slice(0, 2000);
    const mode = body.mode === 'chat' ? 'chat' : 'line';
    const kind = body.kind === 'daily' ? 'daily' : 'travel';
    const days = Math.min(7, Math.max(1, Number(body.days) || 1));
    const today = typeof body.today === 'string' ? body.today : new Date().toISOString().slice(0, 10);

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return json(req, { error: 'GEMINI_API_KEY가 설정되지 않았어요. supabase secrets set GEMINI_API_KEY=...' }, 500);
    }

    const prompt = buildPrompt({ mode, text, kind, days, today });

    const result = await callGemini(apiKey, {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: 'low' },
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    if (!result.ok) {
      console.error('Gemini error', result.status, result.detail);
      return json(req, { error: 'AI 생성에 실패했어요. 잠시 후 다시 시도해 주세요.', detail: result.detail }, 502);
    }

    const raw = firstText(result.data);
    if (!raw) {
      return json(req, { error: 'AI 응답이 비어 있어요.' }, 502);
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
      return json(req, { error: '일정 항목을 만들지 못했어요.' }, 502);
    }

    // 일수 범위를 벗어난 항목 정리
    parsed.items = parsed.items
      .filter((item: { day_index?: number }) => Number(item.day_index) >= 1 && Number(item.day_index) <= days)
      .map((item: Record<string, unknown>) => ({
        day_index: Number(item.day_index) || 1,
        time: typeof item.time === 'string' ? item.time.slice(0, 5) : '10:00',
        title: String(item.title ?? '').trim(),
        category: ['food', 'cafe', 'stay', 'move', 'sight', 'etc'].includes(String(item.category))
          ? item.category
          : 'etc',
        memo: String(item.memo ?? ''),
        cost: Math.max(0, Math.round(Number(item.cost) || 0)),
      }))
      .filter((item: { title: string }) => item.title.length > 0);

    return json(req, parsed);
  } catch (error) {
    console.error('generate-plan failed', error);
    return json(req, { error: 'AI 코스를 생성하지 못했어요.' }, 500);
  }
});
