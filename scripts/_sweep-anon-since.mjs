/**
 * 회차 안전망 — **이 검사가 시작된 뒤 만들어진 익명 계정만** SQL 로 지운다.
 *
 *   node scripts/_sweep-anon-since.mjs 2026-12-17T05:17:00Z
 *
 * 왜 필요한가
 *   `verify:invite` 는 게스트 A·B 의 토큰을 지우지만, 앱이 한 번 더 익명 세션을 만드는 경우
 *   (토큰이 새 값으로 덮여 추적 불가) 1개가 남는다. 2026-12-17 04:53·05:17 회차에서 실제로
 *   1개씩 남아 `verify:accounts` 가 8계정으로 잡았다. 전체 `--sweep` 은 보호 7계정 외 **모든**
 *   익명 계정을 지우므로 사용자가 그 사이 게스트로 들어오면 위험하다 — 그래서 **검사 시작 시각
 *   이후에 만들어진 익명 계정**만 지운다(검사가 만든 것이라는 근거가 시각에 있다).
 *
 * 보호 7계정은 절대 지우지 않는다. 키: /workspace/.secrets/moaplan.env 의 SUPABASE_ACCESS_TOKEN.
 */
import { readFileSync } from 'node:fs';

const PROTECTED = [
  '6e6744d7', '681900d1', 'beef658d', '2d828ae7', '94ca3c8f', '8532998f', '534ac790',
];
const since = process.argv[2];
if (!since || !/^\d{4}-\d{2}-\d{2}T/.test(since)) {
  console.error('사용: node scripts/_sweep-anon-since.mjs <ISO 시각>  예) 2026-12-17T05:17:00Z');
  process.exit(2);
}
const secrets = Object.fromEntries(
  readFileSync('/workspace/.secrets/moaplan.env', 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const TOKEN = secrets.SUPABASE_ACCESS_TOKEN;
const REF = secrets.SUPABASE_PROJECT_REF;
if (!TOKEN || !REF) {
  console.error('SUPABASE_ACCESS_TOKEN / SUPABASE_PROJECT_REF 없음 — 건너뜀');
  process.exit(0);
}
const sql = async (query) => {
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 160)}`);
  return JSON.parse(text);
};
const guard = `('${PROTECTED.join("','")}')`;
const rows = await sql(
  `select id::text, coalesce(is_anonymous,false) as anon, created_at from auth.users where created_at >= '${since}'::timestamptz`,
).catch((error) => {
  console.error('조회 실패:', error.message);
  process.exit(1);
});
const targets = rows.filter(
  (r) => r.anon && !PROTECTED.some((p) => String(r.id).startsWith(p)),
);
if (targets.length === 0) {
  console.log(`0건 — ${since} 이후 만들어진 익명 계정 없음`);
  process.exit(0);
}
const ids = targets.map((r) => `'${r.id}'`).join(',');
await sql(`delete from auth.users where id in (${ids}) and coalesce(is_anonymous,false) and id::text not in ${guard}`);
const left = await sql(`select count(*)::int as n from auth.users`);
console.log(`${targets.length}건 삭제 → ${targets.map((t) => String(t.id).slice(0, 8)).join(', ')} · 남은 계정 ${left[0]?.n}`);
