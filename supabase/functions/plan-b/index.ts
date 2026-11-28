// =====================================================================
// 모아플랜 · 현장 플랜 B 대체 장소 추천 Edge Function (Gemini 2.5 Flash)
// 배포: supabase functions deploy plan-b --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
// =====================================================================

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MODEL = 'gemini-2.5-flash';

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

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 1024,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      },
    );

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 500);
      return json({ error: '대체 장소 추천에 실패했어요.', detail }, 502);
    }

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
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
