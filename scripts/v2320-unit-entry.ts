/**
 * v23.20 단위 검증 — 이번 회차에 바꾼 순수 로직.
 *
 *   node_modules/.bin/esbuild scripts/v2320-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2320-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2320-unit.mjs qa-results/v2320-unit.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dayDistanceKm, optimizeRoute } from '../src/lib/geo';
import { validateBackupFile } from '../src/lib/backup';
import { APP_VERSION, BUILD_TAG, APP_VERSION_LABEL } from '../src/lib/version';

const ROOT = process.cwd();
const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    results.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
    console.log(`FAIL · ${name} — ${error instanceof Error ? error.message : String(error)}`);
  }
}
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
  }
}
const item = (patch: Record<string, unknown>) =>
  ({ id: 'x', plan_id: 'p', day_index: 1, sort_order: 0, time: '10:00', title: 't', category: 'etc', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: null, lng: null, open_hours: '', closed_day: '연중무휴', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch }) as never;

check('GEO-1 좌표 없는 장소는 거리 계산에서 건너뛴다', () => {
  const items = [
    item({ id: 'a', lat: 37.5445, lng: 127.056 }),
    item({ id: 'b' }),
    item({ id: 'c', lat: 37.5545, lng: 127.056 }),
  ];
  const km = dayDistanceKm({ destination: '서울' }, items);
  if (!(km > 1.0 && km < 1.3)) throw new Error(`거리 ${km}`);
  return `${km.toFixed(2)}km (가짜 좌표 영향 없음)`;
});

check('GEO-2 전부 좌표 없으면 거리 0 — 화면이 km 를 만들지 않는다', () => {
  const items = [item({ id: 'a' }), item({ id: 'b' }), item({ id: 'c' })];
  eq(dayDistanceKm({ destination: '부산' }, items), 0, '거리');
  return '0km';
});

check('GEO-3 최단 동선 정렬은 좌표 없는 장소의 자리를 지킨다', () => {
  const items = [
    item({ id: 'a', lat: 37.5, lng: 127.0, sort_order: 0 }),
    item({ id: 'x', sort_order: 1 }),
    item({ id: 'b', lat: 37.52, lng: 127.02, sort_order: 2 }),
    item({ id: 'c', lat: 37.51, lng: 127.01, sort_order: 3 }),
  ];
  const next = optimizeRoute({ destination: '서울' }, items);
  eq(next[1].id, 'x', '좌표 없는 항목 자리');
  eq(next.filter((row) => row.id !== 'x').map((row) => row.id).sort(), ['a', 'b', 'c'], '좌표 항목 보존');
  return next.map((row) => row.id).join(' → ');
});

const basePlan = {
  id: 'p1', title: '백업 일정', start_date: '2026-12-20', end_date: '2026-12-21', destination: '부산',
  kind: 'travel', owner_id: 'u1', memo: '', emoji: '🌊', share_slug: 's1', is_public: true,
  travel_mode: false, currency: 'KRW', exchange_rate: 1, checklist: [], budget_krw: 0, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
};
const newPayload = {
  app: 'moaplan',
  version: APP_VERSION,
  exported_at: '2026-12-12T00:00:00Z',
  mode: 'supabase',
  user: { id: 'u1', name: '검증', handle: 'tester' },
  items: {},
  data: {
    plans: [{ plan: basePlan, items: [item({ id: 'i1', title: '해운대', lat: 35.16, lng: 129.16 })], members: [], expenses: [] }],
    boards: [],
    saved_places: [],
  },
};

check('BACKUP-1 새 형식(서버 일정 포함) 백업 통과', () => {
  const checked = validateBackupFile(newPayload);
  eq(checked.ok, true, 'ok');
  eq(checked.data?.plans.length, 1, 'plans');
  return `plans=${checked.data?.plans.length}`;
});

check('BACKUP-2 서버 일정이 깨진 백업은 거부(bad-data)', () => {
  const bad = JSON.parse(JSON.stringify(newPayload));
  bad.data.plans[0].items = [{ id: 'i1' }];
  const checked = validateBackupFile(bad);
  eq(checked.ok, false, 'ok');
  eq(checked.error, 'bad-data', 'error');
  return checked.error ?? '';
});

check('BACKUP-3 예전 형식(문자열만)도 계속 복원 가능', () => {
  const old = { app: 'moaplan', version: '0.8.9', items: { 'moaplan.pro.v1': '{}' } };
  const checked = validateBackupFile(old);
  eq(checked.ok, true, 'ok');
  eq(checked.data, undefined, 'data');
  return `entries=${checked.entries.length}`;
});

check('BACKUP-4 빈 백업은 거부', () => {
  const checked = validateBackupFile({ app: 'moaplan', items: {} });
  eq(checked.ok, false, 'ok');
  eq(checked.error, 'empty', 'error');
  return checked.error ?? '';
});

check('VER-1 화면·패키지·서비스워커 버전 일치', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
  const sw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  eq(pkg.version, APP_VERSION, 'package.json');
  eq(APP_VERSION_LABEL, `${APP_VERSION} (${BUILD_TAG})`, 'label');
  if (!sw.includes(`moaplan-${BUILD_TAG}`)) throw new Error('sw.js 캐시 버전 불일치');
  return APP_VERSION_LABEL;
});

const out = process.argv[2];
if (out) {
  writeFileSync(out, JSON.stringify({ total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
}
console.log(`\n==== v23.20 단위 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length} ====`);
if (results.some((r) => !r.ok)) process.exitCode = 1;
