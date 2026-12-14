/**
 * Supabase Edge Function 배포 (Management API · 멀티파트) — `_shared` 를 쓰는 함수용.
 *
 *   node scripts/deploy-function-multi.mjs generate-plan
 *
 * - 함수 폴더의 index.ts 와, ../_shared/* 중 실제로 import 된 파일을 함께 올린다.
 * - JSON body 로 배포하면 index.ts 만 올라가 import 가 깨진다(BOOT_ERROR).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const env = {};
for (const line of fs.readFileSync('/workspace/.secrets/moaplan.env', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const ref = env.SUPABASE_PROJECT_REF;
const token = env.SUPABASE_ACCESS_TOKEN;

const slug = process.argv[2];
if (!slug) {
  console.error('usage: node scripts/deploy-function-multi.mjs <slug>');
  process.exit(1);
}
const dir = path.join(ROOT, 'supabase/functions', slug);
const entry = path.join(dir, 'index.ts');
if (!fs.existsSync(entry)) {
  console.error('index.ts 없음:', entry);
  process.exit(1);
}

// ── 수집할 파일: index.ts + import 로 참조하는 _shared 파일 ──────────
const files = [{ name: `${slug}/index.ts`, abs: entry }];
const src = fs.readFileSync(entry, 'utf8');
for (const m of src.matchAll(/from '(\.\.\/_shared\/[^']+)'/g)) {
  const rel = m[1].replace('../', ''); // _shared/gemini.ts
  const abs = path.join(ROOT, 'supabase/functions', rel);
  if (fs.existsSync(abs)) files.push({ name: rel, abs });
}
console.log('업로드 파일:', files.map((f) => f.name).join(', '));

// ── 함수 존재 확인 ────────────────────────────────────────────────
const listRes = await fetch(`https://api.supabase.com/v1/projects/${ref}/functions`, {
  headers: { Authorization: `Bearer ${token}` },
});
const list = await listRes.json();
const exists = Array.isArray(list) && list.some((fn) => fn.slug === slug);

const form = new FormData();
form.append(
  'metadata',
  JSON.stringify({ name: slug, verify_jwt: false, entrypoint_path: `${slug}/index.ts` }),
);
for (const f of files) {
  form.append('file', new Blob([fs.readFileSync(f.abs)], { type: 'application/typescript' }), f.name);
}

const url = `https://api.supabase.com/v1/projects/${ref}/functions/deploy?slug=${encodeURIComponent(slug)}`;
const res = await fetch(url, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: form,
});
const text = await res.text();
if (!res.ok) {
  console.error(`배포 실패 (${res.status})`, text.slice(0, 800));
  process.exit(1);
}
let parsed = {};
try {
  parsed = JSON.parse(text);
} catch { /* empty */ }
console.log(`${exists ? '수정' : '생성'} 완료: ${slug} · version=${parsed.version ?? '?'} · status=${parsed.status ?? '?'}`);
