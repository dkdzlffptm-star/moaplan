/** v23.203 외부 평가(대체) — Gemini API(무료 키 · 브라우저 사용량 크레딧 소진 대체) · 20장 JPEG + 증빙 4장 + 팩트시트 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const envText = readFileSync('/workspace/.secrets/moaplan.env', 'utf8');
const KEY = envText.split('\n').find((l) => l.startsWith('GEMINI_API_KEY='))?.split('=').slice(1).join('=').trim();
const MODELS = (process.env.MODEL || 'gemini-3.8-flash,gemini-3.5-flash-lite').split(',').map((m) => m.trim());
const PROMPT_FILE = process.argv[2];
const OUT = process.argv[3];
const DIR = path.join(ROOT, 'qa-results/v23196-live-1x-jpg');
const files = readdirSync(DIR).filter((f) => f.endsWith('.jpg')).sort();
const prompt = readFileSync(PROMPT_FILE, 'utf8') + '\n\n[첨부 이미지 순서] ' + files.join(' · ');
const parts = [{ text: prompt }];
for (const f of files) {
  const data = readFileSync(path.join(DIR, f));
  parts.push({ inline_data: { mime_type: 'image/jpeg', data: data.toString('base64') } });
}
const body = { contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.6, maxOutputTokens: 32768, topP: 0.95 } };
let modelIndex = 0;
let text = '';
let json = null;
for (let attempt = 1; attempt <= 10; attempt += 1) {
  const MODEL = MODELS[Math.min(modelIndex, MODELS.length - 1)];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  json = await res.json();
  if (!res.ok) {
    console.error(`HTTP ${res.status} (try ${attempt}, ${MODEL})`, JSON.stringify(json).slice(0, 300));
    if (res.status === 503 || res.status === 429) {
      if (attempt % 3 === 0 && modelIndex < MODELS.length - 1) modelIndex += 1;
      await new Promise((r) => setTimeout(r, 5000 * Math.min(attempt, 4)));
      continue;
    }
    process.exit(1);
  }
  const cand = json.candidates?.[0];
  text = (cand?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  console.error(`try ${attempt} ${MODEL} chars=${text.length} finish=${cand?.finishReason} tokens=${json.usageMetadata?.totalTokenCount}`);
  if (text.trim()) break;
  await new Promise((r) => setTimeout(r, 2000));
}
if (!text.trim()) { console.error('빈 응답'); process.exit(1); }
writeFileSync(OUT, text);
console.log(text.slice(0, 300));
