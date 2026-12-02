import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const envText = readFileSync('/workspace/.secrets/moaplan.env', 'utf8');
const KEY = envText.split('\n').find((l) => l.startsWith('GEMINI_API_KEY='))?.split('=').slice(1).join('=').trim();
const MODEL = process.env.MODEL || 'gemini-3.1-pro-preview';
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
const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${KEY}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const json = await res.json();
if (!res.ok) {
  console.error('HTTP', res.status, JSON.stringify(json).slice(0, 800));
  process.exit(1);
}
const cand = json.candidates?.[0];
const text = (cand?.content?.parts ?? []).map((p) => p.text ?? '').join('');
writeFileSync(path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT), text);
console.log(
  `ok ${(Date.now() - started) / 1000}s model=${MODEL} finish=${cand?.finishReason} chars=${text.length} tokens=${json.usageMetadata?.totalTokenCount}`,
);
