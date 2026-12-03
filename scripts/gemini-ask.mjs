import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const envText = readFileSync('/workspace/.secrets/moaplan.env', 'utf8');
const KEY = envText.split('\n').find((l) => l.startsWith('GEMINI_API_KEY='))?.split('=').slice(1).join('=').trim();
const MODELS = (process.env.MODEL || 'gemini-3.8-flash,gemini-3.5-flash-lite').split(',').map((m) => m.trim());
let MODEL = MODELS[0];
const PROMPT_FILE = process.argv[2];
const OUT = process.argv[3];
const IMAGES = process.argv.slice(4);

const prompt = readFileSync(PROMPT_FILE, 'utf8');
const parts = [{ text: prompt }];
for (const img of IMAGES) {
  const data = readFileSync(path.isAbsolute(img) ? img : path.join(ROOT, img));
  parts.push({ inline_data: { mime_type: 'image/png', data: data.toString('base64') } });
}

const body = {
  contents: [{ role: 'user', parts }],
  generationConfig: { temperature: 0.6, maxOutputTokens: 32768, topP: 0.95 },
};

const started = Date.now();
// 503(과부하)·429(분당 한도)는 잠깐 뒤 다시 시도한다. 모델이 thinking 토큰만 쓰고 빈 답을 주면 한 번 더.
let json = null;
let res = null;
let text = '';
let modelIndex = 0;
for (let attempt = 1; attempt <= 10; attempt += 1) {
  MODEL = MODELS[Math.min(modelIndex, MODELS.length - 1)];
  res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  json = await res.json();
  if (!res.ok) {
    console.error(`HTTP ${res.status} (try ${attempt})`, JSON.stringify(json).slice(0, 300));
    if (res.status === 503 || res.status === 429) {
      // 과부하·한도: 같은 모델 몇 번 뒤, 다음 모델로 넘어간다(무료 티어는 pro 사용 불가).
      if (attempt % 3 === 0 && modelIndex < MODELS.length - 1) modelIndex += 1;
      await new Promise((r) => setTimeout(r, 5000 * Math.min(attempt, 4)));
      continue;
    }
    process.exit(1);
  }
  const candTry = json.candidates?.[0];
  text = (candTry?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  if (text.trim()) break;
  if (candTry?.finishReason === 'MAX_TOKENS' && text.trim()) break;
  console.error(`빈 응답 (try ${attempt}) finish=${candTry?.finishReason} tokens=${json.usageMetadata?.totalTokenCount}`);
  await new Promise((r) => setTimeout(r, 2000));
}
if (!text.trim()) {
  console.error('제미나이 응답이 비어 있습니다.');
  process.exit(1);
}
const cand = json.candidates?.[0];
writeFileSync(path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT), text);
console.log(
  `ok ${(Date.now() - started) / 1000}s model=${MODEL} finish=${cand?.finishReason} chars=${text.length} tokens=${json.usageMetadata?.totalTokenCount}`,
);
