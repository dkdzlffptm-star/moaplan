// =====================================================================
// 모아플랜 · Gemini 호출 공통 모듈
// - 모델 폴백 체인: 높은 수요(503)·레이트리밋(429)·모델 미제공(404)에서 다음 모델로 넘어간다.
// - API 키는 `supabase secrets set GEMINI_API_KEY=...` 로만 넣고, 요청 헤더로 보낸다.
// - 모델 목록은 GEMINI_MODEL 시크릿(쉼표 구분)으로 바꿀 수 있다.
// =====================================================================

const DEFAULT_MODELS = 'gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite';

export const GEMINI_MODELS: string[] = (Deno.env.get('GEMINI_MODEL') ?? DEFAULT_MODELS)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

export interface GeminiResult {
  ok: boolean;
  status: number;
  data?: unknown;
  detail?: string;
  model?: string;
}

const RETRY_STATUS = new Set([404, 408, 429, 500, 502, 503, 504]);

/** Gemini generateContent 를 모델 폴백 체인으로 호출한다. */
export async function callGemini(
  apiKey: string,
  payload: { contents: unknown[]; generationConfig?: Record<string, unknown> },
  opts: { timeoutMs?: number } = {},
): Promise<GeminiResult> {
  const errors: string[] = [];
  const timeoutMs = opts.timeoutMs ?? 25_000;

  for (const model of GEMINI_MODELS) {
    const gen = payload.generationConfig ? { ...payload.generationConfig } : undefined;
    // lite 모델은 thinkingConfig 를 받지 않을 수 있어 제거한다.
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

      if (res.ok) {
        return { ok: true, status: 200, data: await res.json(), model };
      }

      const detail = (await res.text()).slice(0, 300);
      errors.push(`${model}:${res.status}`);
      if (!RETRY_STATUS.has(res.status)) {
        return { ok: false, status: 502, detail, model };
      }
    } catch (error) {
      errors.push(`${model}:${(error as Error).name}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, status: 502, detail: `모든 모델 호출 실패 (${errors.join(', ')})` };
}

/** 응답 JSON 에서 첫 번째 텍스트 파트를 꺼낸다. */
export function firstText(data: unknown): string | undefined {
  const candidate = (data as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
    ?.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  const text = parts.map((p) => p.text ?? '').join('');
  return text.trim() ? text : undefined;
}
