/**
 * auth.users 와치독 — 회차 말에 "정말 보호 7계정만 남았는가"를 SQL 로 확인한다 (v23.55 ⑤).
 *
 *   npm run verify:accounts            조회만: 보호 7계정 외 계정이 있으면 목록을 보여 주고 exit 1
 *   npm run verify:accounts -- --sweep  보호 계정이 아닌 **익명** 계정만 SQL 로 삭제한 뒤 다시 확인
 *
 * 왜 만들었나
 *   2026-12-16 v23.53 회차에서 스크립트가 `delete_my_account` 204 를 받았다고 기록했는데도
 *   다음 회차 시작 시 auth.users 가 7 → 15 로 늘어 있었다(익명 게스트 8개 잔존).
 *   원인은 '204 가 거짓말'을 한 것이 아니라, **앞선 실행이 만든 다른 토큰의 계정**이 남은 것이었다
 *   (진단 스크립트 재실행·try/finally 없는 정리·세션 파일 잔존·재시도 중복 가입 — 상세는 notes.md).
 *   회차가 끝날 때 실제 DB 행 수를 SQL 로 세어 보는 것이 마지막 그물이다.
 *
 * 사용 키: /workspace/.secrets/moaplan.env 의 SUPABASE_ACCESS_TOKEN (Management API SQL, 비밀값은 출력하지 않는다)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
/** 보존 계정 7개 — 박성우·게스트·초대 테스트로 확인된 실사용 흔적(삭제 대상 아님). */
const PROTECTED = new Set([
  '6e6744d7', // 게스트 moa6e6744d (2026-11-29)
  '681900d1', // 박성우 (Google)
  'beef658d', // '꾸꾸' 게스트
  '2d828ae7', // 게스트
  '94ca3c8f', // 게스트 2196
  '8532998f', // dkdzlffptm (카카오)
  '534ac790', // 게스트 6389 (2026-12-15)
]);
const SWEEP = process.argv.includes('--sweep');
const OUT = path.join(ROOT, 'qa-results', 'auth-users-check.json');

function readSecrets() {
  try {
    return Object.fromEntries(
      readFileSync('/workspace/.secrets/moaplan.env', 'utf8')
        .split('\n')
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
const secrets = readSecrets();

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${secrets.SUPABASE_PROJECT_REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secrets.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Management API ${res.status}: ${text.slice(0, 200)}`);
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

const listQuery = `select id, substring(id::text,1,8) as sid, coalesce(raw_user_meta_data->>'name','?') as name, is_anonymous, to_char(created_at at time zone 'Asia/Seoul','MM-DD HH24:MI') as created_kst from auth.users order by created_at`;
let rows;
try {
  rows = await sql(listQuery);
} catch (error) {
  console.log(`FAIL · auth.users 조회 실패 — ${String(error).slice(0, 200)}`);
  process.exit(1);
}
const extra = rows.filter((r) => !PROTECTED.has(String(r.sid)));
const missing = [...PROTECTED].filter((id) => !rows.some((r) => String(r.sid) === id));
console.log(`auth.users ${rows.length}계정 · 보호 ${rows.length - extra.length}/${PROTECTED.size} · 보호 외 ${extra.length}${missing.length ? ` · 보호 계정 누락 ${missing.join(',')}` : ''}`);
for (const r of rows) console.log(`  ${PROTECTED.has(String(r.sid)) ? '보호' : '!!잔존'} ${r.sid} ${r.is_anonymous ? '익명' : '계정'} ${r.name} ${r.created_kst}`);
let sweep = null;
if (SWEEP && extra.length > 0) {
  const anonIds = extra.filter((r) => r.is_anonymous).map((r) => r.id);
  if (anonIds.length > 0) {
    const inList = anonIds.map((id) => `'${String(id).replace(/'/g, '')}'`).join(',');
    await sql(`delete from auth.users where id in (${inList}) and id::text is not null and coalesce(is_anonymous,false) = true`);
    sweep = { deleted: anonIds.length };
    rows = await sql(listQuery);
    sweep.remaining = rows.length;
    sweep.extraRemaining = rows.filter((r) => !PROTECTED.has(String(r.sid))).map((r) => r.sid);
    console.log(`--sweep: 익명 잔존 ${anonIds.length}개 삭제 → auth.users ${rows.length}계정`);
  } else {
    sweep = { deleted: 0, note: '보호 외 계정이 있으나 익명이 아니어서 자동 삭제하지 않음' };
    console.log('--sweep: 보호 외 계정이 모두 익명이 아니어서 자동 삭제하지 않음');
  }
}
const finalRows = sweep ? rows : rows;
const ok = finalRows.length === PROTECTED.size && finalRows.every((r) => PROTECTED.has(String(r.sid)));
const report = {
  at: new Date().toISOString(),
  ok,
  total: finalRows.length,
  protectedCount: PROTECTED.size,
  accounts: finalRows.map((r) => ({ sid: r.sid, isAnonymous: r.is_anonymous, name: r.name, createdKst: r.created_kst, protected: PROTECTED.has(String(r.sid)) })),
  extra: finalRows.filter((r) => !PROTECTED.has(String(r.sid))).map((r) => r.sid),
  missing,
  sweep,
};
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1));
console.log(`${ok ? 'PASS' : 'FAIL'} · auth.users = ${finalRows.length} (보호 ${PROTECTED.size}계정만 남아야 함) → ${OUT}`);
if (!ok) process.exitCode = 1;
