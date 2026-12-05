/**
 * Supabase Edge Function 배포 (Management API) — supabase CLI 없이 배포한다.
 *
 *   node scripts/deploy-function.mjs search-flights
 *   node scripts/deploy-function.mjs search-flights --secret DATA_GO_KR_API_KEY=...
 *
 * - 함수 폴더(예: supabase/functions/search-flights)의 모든 파일을 올리고 verify_jwt=false 로 둔다.
 *   (앱은 로그인 전에도 항공편 목록을 볼 수 있어야 한다 — 데이터는 공개 정보이고 쓰기 권한이 없다.)
 * - --secret 을 주면 배포 전에 시크릿을 함께 등록한다(기존 시크릿은 유지).
 *   시크릿 값은 명령행 기록에 남으므로, 값이 있는 파일을 쓰려면 --secret-file 을 권장.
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
  console.error('usage: node scripts/deploy-function.mjs <function-slug> [--secret KEY=VALUE] [--secret-file path]');
  process.exit(1);
}
const dir = path.join(ROOT, 'supabase', 'functions', slug);
if (!fs.existsSync(dir)) {
  console.error('함수 폴더가 없습니다:', dir);
  process.exit(1);
}

// ── 시크릿 등록 ──────────────────────────────────────────────
const secrets = [];
const secretArg = process.argv.find((a) => a.startsWith('--secret='));
if (secretArg) secrets.push(secretArg.slice('--secret='.length));
const secretFileArg = process.argv.find((a) => a.startsWith('--secret-file='));
if (secretFileArg) {
  const text = fs.readFileSync(secretFileArg.slice('--secret-file='.length), 'utf8');
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    secrets.push(trimmed);
  }
}
if (secrets.length) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/secrets`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(secrets.map((pair) => {
      const idx = pair.indexOf('=');
      return { name: pair.slice(0, idx), value: pair.slice(idx + 1) };
    })),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error('시크릿 등록 실패', res.status, text.slice(0, 400));
    process.exit(1);
  }
  console.log(`시크릿 등록: ${secrets.map((s) => s.split('=')[0]).join(', ')}`);
}

// ── 파일 수집 ────────────────────────────────────────────────
// 이 배포 경로(JSON body)는 단일 파일만 올린다 — 함수는 self-contained 여야 한다.
// (import 가 필요하면 supabase CLI 로 배포한다.)
const entryFile = path.join(dir, 'index.ts');
if (!fs.existsSync(entryFile)) {
  console.error('index.ts 가 없습니다:', entryFile);
  process.exit(1);
}
const body = fs.readFileSync(entryFile, 'utf8');

// ── 기존 함수 확인 후 생성/수정 ─────────────────────────────
const listRes = await fetch(`https://api.supabase.com/v1/projects/${ref}/functions`, {
  headers: { Authorization: `Bearer ${token}` },
});
const list = await listRes.json();
const exists = Array.isArray(list) && list.some((fn) => fn.slug === slug);

const url = exists
  ? `https://api.supabase.com/v1/projects/${ref}/functions/${slug}`
  : `https://api.supabase.com/v1/projects/${ref}/functions`;
const payload = exists
  ? { body }
  : { slug, name: slug, verify_jwt: false, body };
const res = await fetch(url, {
  method: exists ? 'PATCH' : 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
});
const text = await res.text();
if (!res.ok) {
  console.error(`배포 실패 (${res.status})`, text.slice(0, 800));
  process.exit(1);
}
let parsed = {};
try {
  parsed = JSON.parse(text);
} catch {
  /* 응답이 비어 있을 수 있다 */
}
console.log(`${exists ? '수정' : '생성'} 완료: ${slug} · version=${parsed.version ?? '?'} · verify_jwt=${parsed.verify_jwt ?? '?'}`);
