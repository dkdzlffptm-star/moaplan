// =====================================================================
// 모아플랜 · 영수증/예약 캡처 인식 Edge Function (Gemini 3.6 Flash 비전 · 폴백 체인)
// 배포: supabase functions deploy scan-receipt --no-verify-jwt
// 환경변수: supabase secrets set GEMINI_API_KEY=...
// 요청: { image: base64(데이터 URL 접두어 제외), mimeType: 'image/jpeg', hintCurrency?: 'JPY' }
// 응답: { title, amount, currency, amount_krw, category, note }
//
// amount 는 영수증에 적힌 결제 통화(currency) 기준 금액이다. 원화 환산은 앱이 환율로 계산하고,
// 영수증에 원화 금액이 함께 찍혀 있으면 amount_krw 로 그 값을 돌려준다.
// (예전에는 엔·달러 영수증도 숫자만 읽어 원화로 저장해 ¥1,800 이 1,800원이 되는 버그가 있었다.)
// =====================================================================

import { callGemini, firstText } from '../_shared/gemini.ts';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/** 앱(CURRENCY_RATES)이 환율을 아는 통화만 돌려준다. 모르는 통화는 hintCurrency → KRW 로 정리. */
const SUPPORTED = ['KRW', 'JPY', 'USD', 'EUR', 'CNY', 'THB', 'VND', 'TWD', 'HKD', 'SGD'];

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING', description: '상호명 또는 예약명 (한국어)' },
    amount: { type: 'NUMBER', description: '영수증에 적힌 결제 통화 기준 총 결제 금액. 읽을 수 없으면 0' },
    currency: {
      type: 'STRING',
      enum: SUPPORTED,
      description: '영수증에 적힌 결제 통화 코드. 판단할 수 없으면 hintCurrency',
    },
    amount_krw: { type: 'INTEGER', description: '영수증에 원화 금액이 함께 찍혀 있으면 그 값, 없으면 0' },
    category: { type: 'STRING', enum: ['food', 'cafe', 'stay', 'move', 'etc'] },
    note: { type: 'STRING', description: '날짜·결제수단 등 짧은 메모' },
  },
  required: ['title', 'amount', 'currency', 'amount_krw', 'category', 'note'],
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function normalizeCurrency(value: unknown, hint?: string | null): string {
  const code = String(value ?? '').trim().toUpperCase();
  if (SUPPORTED.includes(code)) return code;
  const fallback = String(hint ?? '').trim().toUpperCase();
  return SUPPORTED.includes(fallback) ? fallback : 'KRW';
}

const ZERO_DECIMAL = ['KRW', 'JPY', 'VND'];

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
    const hint = typeof body.hintCurrency === 'string' ? body.hintCurrency.trim().toUpperCase() : '';
    const hintCurrency = SUPPORTED.includes(hint) ? hint : 'KRW';

    const prompt = `이 이미지는 식당·카페·숙소·교통 영수증이거나 예약 캡처야. 아래를 읽어 줘.

1. title: 상호명 또는 예약명(한국어). 사람 이름·카드 번호는 넣지 마.
2. currency: 영수증에 적힌 결제 통화 코드. 다음 근거를 순서대로 봐.
   - 통화 코드/기호: JPY ¥, USD $, EUR €, CNY ¥/元, THB ฿, VND ₫, TWD NT$, HKD HK$, SGD S$, KRW ₩/원
   - 언어·표기: 일본어(消費税·お会計·円) → JPY, 중국어 간체(增值税·元) → CNY, 중국어 번체(臺灣·發票) → TWD, 태국어 → THB, 베트남어(₫·đồng) → VND, 한국어(부가세·합계·원) → KRW
   - ¥ 하나만 있으면 언어로 구분해(일본어면 JPY, 중국어면 CNY). 그래도 모르면 이 일정의 현지 통화 힌트(${hintCurrency})를 써.
   - 판단할 수 없으면 ${hintCurrency}.
3. amount: currency 기준 총 결제 금액(부가세 포함, 숫자만). 소수점 통화(USD·EUR 등)는 소수점 유지, 엔·원·동은 정수.
4. amount_krw: 영수증에 원화 금액도 함께 찍혀 있으면 그 숫자(정수). 없으면 0.
5. category: 식비(food) / 카페(cafe) / 숙박(stay) / 교통(move) / 그 외(etc)
6. note: 날짜·결제수단·좌석 등 20자 이내 요약. 없으면 빈 문자열.
읽을 수 없는 항목은 추측하지 말고 비워 둬. 응답은 지정된 JSON 스키마만.`;

    const result = await callGemini(apiKey, {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingLevel: 'low' },
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    });

    if (!result.ok) {
      console.error('Gemini error', result.status, result.detail);
      return json({ error: '영수증 인식에 실패했어요.', detail: result.detail }, 502);
    }

    const raw = firstText(result.data);
    if (!raw) return json({ error: 'AI 응답이 비어 있어요.' }, 502);

    const parsed = JSON.parse(raw);
    const currency = normalizeCurrency(parsed.currency, hintCurrency);
    const rawAmount = Math.max(0, Number(parsed.amount) || 0);
    const amount = ZERO_DECIMAL.includes(currency) ? Math.round(rawAmount) : Math.round(rawAmount * 100) / 100;
    return json({
      title: String(parsed.title ?? '').trim(),
      amount,
      currency,
      amount_krw: Math.max(0, Math.round(Number(parsed.amount_krw) || 0)),
      category: ['food', 'cafe', 'stay', 'move', 'etc'].includes(String(parsed.category)) ? parsed.category : 'etc',
      note: String(parsed.note ?? ''),
    });
  } catch (error) {
    console.error('scan-receipt failed', error);
    return json({ error: '영수증을 읽지 못했어요.' }, 500);
  }
});
