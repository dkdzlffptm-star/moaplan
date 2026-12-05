// =====================================================================
// 모아플랜 · 한국어 장소명 변환 Edge Function (Gemini Flash)
//
// Photon 은 한국어를 지원하지 않고, Nominatim 도 `도쿄 시부야 스카이`처럼 도시 접두어가
// 붙으면 놓친다. 검색 결과가 부족할 때만 이 함수를 불러 한국어 장소명을
// {현지어명, 영문명, 도시, 별칭[]} 으로 바꾼 뒤 Photon/Nominatim 으로 다시 찾는다.
//
// 좌표는 절대 AI에게 받지 않는다 — 할루시네이션 좌표를 막기 위해 이름만 변환한다.
// 배포: supabase functions deploy resolve-place-query --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
// =====================================================================

import { callGemini, firstText } from '../_shared/gemini.ts';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    candidates: {
      type: 'ARRAY',
      description: '가능성이 높은 순서대로 최대 3개',
      items: {
        type: 'OBJECT',
        properties: {
          local_name: { type: 'STRING', description: '현지 공식 표기 (일본어·태국어·베트남어 등)' },
          en_name: { type: 'STRING', description: '영문 공식 표기 또는 로마자 표기' },
          city: { type: 'STRING', description: '도시·지역 영문명 (예: Osaka)' },
          country_code: { type: 'STRING', description: 'ISO 3166-1 alpha-2 (예: JP)' },
          aliases: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: 'OSM 검색에 도움이 되는 다른 표기·별칭 (최대 4개)',
          },
        },
        required: ['local_name', 'en_name', 'city', 'aliases'],
      },
    },
  },
  required: ['candidates'],
};

const cache = new Map<string, { at: number; rows: unknown[] }>();
const CACHE_TTL = 10 * 60 * 1000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function buildPrompt(query: string, destination: string): string {
  return `너는 OpenStreetMap(Photon/Nominatim) 검색을 돕는 지명 변환기다.
사용자가 해외 여행지에서 한국어로 검색한 장소명을, OSM이 실제로 찾을 수 있는 현지어 공식명·영문명·도시로 바꿔라.

여행지(사용자가 입력한 목적지): "${destination || '알 수 없음'}"
한국어 검색어: "${query}"

규칙:
1. 실제로 존재하는 장소만. 확실하지 않으면 가장 널리 쓰이는 공식 표기를 쓰고, 지어내지 마.
2. local_name 은 그 나라 문자 그대로(일본어는 一蘭 道頓堀店, 태국어는 วัดอรุณ 등), en_name 은 영문/로마자(Ichiran Dotonbori Shop).
3. city 는 영문 도시·가까운 읍 이름(Osaka, Panglao, Badian). 나라 코드는 ISO 2자리(JP, TH, VN, TW, US...).
4. aliases 에는 한국어 로마자 표기·흔한 영어 이름·프랜차이즈명·현지 별칭 등 OSM 검색에 도움이 되는 표기를 넣어라.
5. 좌표는 절대 넣지 마. 모르면 빈 문자열로 두고, 추측하지 마.
6. 후보는 최대 3개. 가장 가능성 높은 것을 첫 번째로.
7. 식당·카페뿐 아니라 자연 명소·스노클링/다이빙 포인트·폭포·전망대·해변도 실제 지명으로 바꿔라.
   '나팔링'은 필리핀 보홀 팡라오의 Napaling Reef, '가와산'은 세부 바디안의 Kawasan Falls처럼
   활동 이름이 아니라 그 장소의 고유명을 찾아라. '호핑투어'처럼 여러 곳을 도는 상품이면
   대표 출발지나 대표 섬(예: Balicasag Island, Virgin Island)을 후보로 제시해라.

예시:
- "이치란 도톤보리" (오사카) → local_name "一蘭 道頓堀店", en_name "Ichiran Dotonbori Shop", city "Osaka", aliases ["Ichiran","Ichiran Ramen","一蘭"]
- "도쿄 시부야 스카이" → local_name "SHIBUYA SKY", en_name "Shibuya Sky", city "Tokyo", aliases ["渋谷スカイ","Shibuya Scramble Square"]
- "나팔링" (필리핀 보홀) → local_name "Napaling Reef", en_name "Napaling Reef", city "Panglao", aliases ["Napaling","Napaling Point","나팔링"]
- "가와산 폭포" (필리핀 세부) → local_name "Kawasan Falls", en_name "Kawasan Falls", city "Badian", aliases ["Kawasan","카와산"]
- "파타야 수상시장" → local_name "ตลาดน้ำสี่ภาค", en_name "Pattaya Floating Market", city "Pattaya", aliases ["Four Regions Floating Market"]`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ candidates: [], error: 'no_key' });

  let query = '';
  let destination = '';
  try {
    const body = (await req.json()) as { query?: unknown; destination?: unknown };
    query = String(body.query ?? '').trim().slice(0, 120);
    destination = String(body.destination ?? '').trim().slice(0, 80);
  } catch {
    return json({ candidates: [], error: 'bad_json' }, 400);
  }
  if (query.length < 2) return json({ candidates: [] });
  if (!/[가-힣]/.test(query)) return json({ candidates: [] });

  const cacheKey = `${destination.toLowerCase()}|${query.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL) return json({ candidates: hit.rows });

  const result = await callGemini(
    apiKey,
    {
      contents: [{ role: 'user', parts: [{ text: buildPrompt(query, destination) }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 },
      },
    },
    { timeoutMs: 6000 },
  );

  if (!result.ok) return json({ candidates: [], error: 'gemini_failed' });

  const text = firstText(result.data);
  if (!text) return json({ candidates: [] });

  try {
    const parsed = JSON.parse(text) as { candidates?: Array<Record<string, unknown>> };
    const rows = (parsed.candidates ?? [])
      .map((item) => ({
        local_name: String(item.local_name ?? '').trim().slice(0, 80),
        en_name: String(item.en_name ?? '').trim().slice(0, 80),
        city: String(item.city ?? '').trim().slice(0, 40),
        country_code: String(item.country_code ?? '').trim().slice(0, 2),
        aliases: Array.isArray(item.aliases)
          ? item.aliases.map((a) => String(a).trim().slice(0, 60)).filter(Boolean).slice(0, 4)
          : [],
      }))
      .filter((row) => row.local_name || row.en_name || row.aliases.length > 0)
      .slice(0, 3);
    cache.set(cacheKey, { at: Date.now(), rows });
    return json({ candidates: rows, model: result.model });
  } catch {
    return json({ candidates: [] });
  }
});
