// =====================================================================
// 모아플랜 · 영수증/예약 캡처 인식 Edge Function (Gemini 2.5 Flash 비전)
// 배포: supabase functions deploy scan-receipt --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
// 요청: { image: base64(데이터 URL 접두어 제외), mimeType: 'image/jpeg' }
// 응답: { title, amount, category, note }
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
    title: { type: 'STRING', description: '상호명 또는 예약명 (한국어)' },
    amount: { type: 'INTEGER', description: '총 결제 금액(원화). 읽을 수 없으면 0' },
    category: { type: 'STRING', enum: ['food', 'cafe', 'stay', 'move', 'etc'] },
    note: { type: 'STRING', description: '날짜·결제수단 등 짧은 메모' },
  },
  required: ['title', 'amount', 'category', 'note'],
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'POST 요청만 지원해요.' }, 405);

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.image !== 'string' || body.image.length < 100) {
      return json({ error: '영수증 이미지(image, base64)가 필요해요.' }, 400);
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) return json({ error: 'GEMINI_API_KEY가 설정되지 않았어요.' }, 500);

    // 앱에서 1,080px WebP로 압축해 보내므로 6MB면 충분하다.
    const base64 = body.image.replace(/^data:[^,]+,/, '').slice(0, 8_000_000);
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'image/webp';

    const prompt = `이 이미지는 식당·카페·숙소 영수증이거나 예약 캡처야.
다음을 읽어 줘.
1. title: 상호명 또는 예약명. 사람 이름·카드 번호는 넣지 마.
2. amount: 총 결제 금액(원화 정수). 통화가 엔·달러면 숫자만 읽고 note에 통화를 적어.
3. category: 식비(food) / 카페(cafe) / 숙박(stay) / 교통(move) / 그 외(etc)
4. note: 날짜·결제수단·좌석 등 20자 이내 요약. 없으면 빈 문자열.
읽을 수 없는 항목은 추측하지 말고 비워 둬. 응답은 지정된 JSON 스키마만.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 512,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      },
    );

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 500);
      return json({ error: '영수증 인식에 실패했어요.', detail }, 502);
    }

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return json({ error: 'AI 응답이 비어 있어요.' }, 502);

    const parsed = JSON.parse(raw);
    return json({
      title: String(parsed.title ?? '').trim(),
      amount: Math.max(0, Math.round(Number(parsed.amount) || 0)),
      category: ['food', 'cafe', 'stay', 'move', 'etc'].includes(String(parsed.category)) ? parsed.category : 'etc',
      note: String(parsed.note ?? ''),
    });
  } catch (error) {
    console.error('scan-receipt failed', error);
    return json({ error: '영수증을 읽지 못했어요.' }, 500);
  }
});
