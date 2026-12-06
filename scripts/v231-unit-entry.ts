/**
 * v23.1 (0.8.1) 단위 테스트 — 홈 화면 '종료된 일정 따로 모으기'.
 *
 *   node_modules/.bin/esbuild scripts/v231-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v231-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v231-unit.mjs qa-results/v231-unit.json
 *
 * 영역:
 *  ① 종료 판정(어제/오늘/내일·당일·진행 중·기간 역전·종료일 없음)
 *  ② 현지 시간대 경계(한국·도쿄·LA·오클랜드·DST 전환일)
 *  ③ 목적지 시간대 해석(저장된 tz·도시명·나라명·없음·잘못된 tz)
 *  ④ 두 묶음 나누기(순서·입력 불변·빈 목록·전부 종료·전부 다가오는)
 *  ⑤ 며칠 지났는지(경계·현지 날짜)
 */
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: (globalThis as any).sessionStorage,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost' },
  navigator: { language: 'ko-KR' },
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};
try {
  // Node 22 부터 navigator 는 읽기 전용 접근자다 — 브라우저 흉내는 덮어쓰기로만 가능하다.
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch {
  /* 이미 다른 값이 있으면 그대로 쓴다 */
}

const results: { id: string; area: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `G-${String(seq).padStart(3, '0')}`, area, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL G-${String(seq).padStart(3, '0')} · [${area}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(area, name, a === b, `actual=${a} expected=${b}`);
}
function ok(area: string, name: string, cond: unknown, detail = '') {
  rec(area, name, Boolean(cond), detail);
}

/** 테스트용 일정 — 필요한 필드만. */
const plan = (patch: any = {}) => ({
  id: 'p',
  title: '일정',
  start_date: '2026-12-06',
  end_date: '2026-12-06',
  destination: '',
  destination_meta: null,
  ...patch,
});

/** 한국 시각 문자열을 그대로 순간으로 — 테스트 가독성용. */
const at = (iso: string) => new Date(iso);

async function main() {
  const groups = await import('../src/lib/planGroups');

  const { isPlanEnded, planEndISO, planLocalToday, planDaysEnded, splitPlansByEnd } = groups;

  // ── ① 기본 종료 판정 (한국 기준) ─────────────────────────────
  const noonKST = at('2026-12-06T12:00:00+09:00');
  const A = '종료 판정';
  eq(A, '어제 끝난 일정 → 종료', isPlanEnded(plan({ start_date: '2026-12-04', end_date: '2026-12-05' }), noonKST), true);
  eq(A, '오늘 끝나는 일정 → 아직 진행 중', isPlanEnded(plan({ start_date: '2026-12-04', end_date: '2026-12-06' }), noonKST), false);
  eq(A, '오늘 하루 일정 → 진행 중', isPlanEnded(plan({ start_date: '2026-12-06', end_date: '2026-12-06' }), noonKST), false);
  eq(A, '내일 시작 일정 → 다가오는 일정', isPlanEnded(plan({ start_date: '2026-12-07', end_date: '2026-12-08' }), noonKST), false);
  eq(A, '어제 시작해 오늘 끝나는 일정 → 진행 중', isPlanEnded(plan({ start_date: '2026-12-02', end_date: '2026-12-06' }), noonKST), false);
  eq(A, '지난달 일정 → 종료', isPlanEnded(plan({ start_date: '2026-11-01', end_date: '2026-11-03' }), noonKST), true);
  eq(A, '자정 직전(23:59) 오늘 끝나는 일정 → 진행 중', isPlanEnded(plan({ end_date: '2026-12-06' }), at('2026-12-06T23:59:00+09:00')), false);
  eq(A, '자정 정각(00:00)이 지나면 어제 일정은 종료', isPlanEnded(plan({ end_date: '2026-12-06' }), at('2026-12-07T00:00:00+09:00')), true);

  // ── 종료일 없는/잘못된 데이터 ─────────────────────────────
  const D = '종료일 보정';
  eq(D, 'end_date 빈 문자열 → 시작일 사용', planEndISO(plan({ start_date: '2026-12-05', end_date: '' })), '2026-12-05');
  eq(D, 'end_date 없음 → 시작일 사용', planEndISO(plan({ start_date: '2026-12-05', end_date: undefined })), '2026-12-05');
  eq(D, 'end_date 가 시작일보다 앞(역전) → 시작일 사용', planEndISO(plan({ start_date: '2026-12-05', end_date: '2026-12-01' })), '2026-12-05');
  eq(D, '빈 end_date + 과거 시작일 → 종료', isPlanEnded(plan({ start_date: '2026-12-01', end_date: '' }), noonKST), true);
  eq(D, '빈 end_date + 오늘 시작일 → 진행 중', isPlanEnded(plan({ start_date: '2026-12-06', end_date: '' }), noonKST), false);

  // ── ② 현지 시간대 경계 ──────────────────────────────────
  const B = '현지 시간대';
  const LA = { tz: 'America/Los_Angeles' };
  // 2026-12-07 00:30 KST = 2026-12-06 07:30 PST (서머타임 없음, UTC-8)
  const kstJustAfterMidnight = at('2026-12-07T00:30:00+09:00');
  eq(B, 'LA 현지 12/6 — 12/6 종료 일정은 아직 진행 중', isPlanEnded(plan({ end_date: '2026-12-06', destination_meta: LA }), kstJustAfterMidnight), false);
  eq(B, 'LA 현지 12/6 — 12/5 종료 일정은 종료', isPlanEnded(plan({ start_date: '2026-12-03', end_date: '2026-12-05', destination_meta: LA }), kstJustAfterMidnight), true);
  // 서울은 아직 12/6, 오클랜드는 이미 12/7 (UTC+13)
  const kstLateNight = at('2026-12-06T23:30:00+09:00');
  const AKL = { tz: 'Pacific/Auckland' };
  eq(B, '오클랜드 현지 12/7 — 12/6 종료 일정은 종료', isPlanEnded(plan({ end_date: '2026-12-06', destination_meta: AKL }), kstLateNight), true);
  eq(B, '오클랜드 현지 12/7 — 12/7 종료 일정은 진행 중', isPlanEnded(plan({ end_date: '2026-12-07', destination_meta: AKL }), kstLateNight), false);
  eq(B, '같은 순간 서울 일정은 12/6 이라 12/6 종료가 진행 중', isPlanEnded(plan({ end_date: '2026-12-06' }), kstLateNight), false);
  eq(B, '도쿄(UTC+9) — 서울과 같은 날짜', planLocalToday(plan({ destination_meta: { tz: 'Asia/Tokyo' } }), kstLateNight), '2026-12-06');
  eq(B, 'LA 현지 오늘 계산', planLocalToday(plan({ destination_meta: LA }), kstJustAfterMidnight), '2026-12-06');

  // DST — 파리 서머타임 종료 2026-10-25 03:00 → 02:00 (CEST +2 → CET +1)
  const CEST = at('2026-10-24T22:30:00Z'); // 파리 2026-10-25 00:30 CEST
  const CET = at('2026-10-25T23:30:00Z'); // 파리 2026-10-26 00:30 CET
  eq(B, '파리 DST 종료일 00:30(CEST) — 10/25 종료 일정은 진행 중', isPlanEnded(plan({ start_date: '2026-10-23', end_date: '2026-10-25', destination_meta: { tz: 'Europe/Paris' } }), CEST), false);
  eq(B, '파리 DST 다음 날 00:30(CET) — 10/25 종료 일정은 종료', isPlanEnded(plan({ start_date: '2026-10-23', end_date: '2026-10-25', destination_meta: { tz: 'Europe/Paris' } }), CET), true);
  eq(B, '파리 DST 다음 날 현지 날짜', planLocalToday(plan({ destination_meta: { tz: 'Europe/Paris' } }), CET), '2026-10-26');
  // 뉴욕 DST 시작 2027-03-14 02:00 → 03:00 (EST -5 → EDT -4)
  eq(B, '뉴욕 DST 시작 전날 23:30 — 3/13 종료는 진행 중', isPlanEnded(plan({ start_date: '2027-03-12', end_date: '2027-03-13', destination_meta: { tz: 'America/New_York' } }), at('2027-03-14T04:30:00Z')), false);
  eq(B, '뉴욕 DST 시작 후 01:30 — 3/13 종료는 종료', isPlanEnded(plan({ start_date: '2027-03-12', end_date: '2027-03-13', destination_meta: { tz: 'America/New_York' } }), at('2027-03-14T05:30:00Z')), true);
  eq(B, '뉴욕 DST 시작 후 현지 날짜', planLocalToday(plan({ destination_meta: { tz: 'America/New_York' } }), at('2027-03-14T05:30:00Z')), '2027-03-14');

  // ── ③ 목적지 시간대 해석 ────────────────────────────────
  const C = '시간대 해석';
  eq(C, '저장된 tz 우선', planLocalToday(plan({ destination: '도쿄', destination_meta: LA }), kstJustAfterMidnight), '2026-12-06');
  eq(C, 'tz 없으면 도시명으로', planLocalToday(plan({ destination: '도쿄' }), kstLateNight), '2026-12-06');
  eq(C, '나라+도시 문자열로(파리)', planLocalToday(plan({ destination: '프랑스 파리' }), cetLike()), '2026-10-26');
  eq(C, '목적지 없음 → 한국', planLocalToday(plan({}), kstLateNight), '2026-12-06');
  eq(C, '잘못된 tz → 도시명 대체', planLocalToday(plan({ destination: '도쿄', destination_meta: { tz: 'Mars/Olympus' } }), kstLateNight), '2026-12-06');
  eq(C, 'tz·목적지 모두 없음 → 한국', planLocalToday(plan({ destination: '', destination_meta: { tz: '' } as any }), kstLateNight), '2026-12-06');

  // ── ④ 두 묶음 나누기 ────────────────────────────────────
  const E = '묶음 나누기';
  const pastA = plan({ id: 'pastA', title: '지난 여행 A', start_date: '2026-11-01', end_date: '2026-11-03' });
  const pastB = plan({ id: 'pastB', title: '지난 여행 B', start_date: '2026-12-01', end_date: '2026-12-03' });
  const ongoing = plan({ id: 'ongoing', title: '진행 중', start_date: '2026-12-05', end_date: '2026-12-08' });
  const today = plan({ id: 'today', title: '오늘', start_date: '2026-12-06', end_date: '2026-12-06' });
  const future = plan({ id: 'future', title: '다가오는', start_date: '2026-12-20', end_date: '2026-12-22' });
  const input = [pastA, future, pastB, today, ongoing];
  const snapshot = input.map((p) => p.id);
  const split = splitPlansByEnd(input, noonKST);
  eq(E, '다가오는 묶음 구성', split.upcoming.map((p) => p.id), ['ongoing', 'today', 'future']);
  eq(E, '다가오는 묶음은 시작일 빠른 순', split.upcoming.map((p) => p.start_date), ['2026-12-05', '2026-12-06', '2026-12-20']);
  eq(E, '종료된 묶음 구성', split.ended.map((p) => p.id), ['pastB', 'pastA']);
  eq(E, '종료된 묶음은 최근에 끝난 순', split.ended.map((p) => p.end_date), ['2026-12-03', '2026-11-03']);
  eq(E, '입력 배열 순서는 바뀌지 않음', input.map((p) => p.id), snapshot);
  eq(E, '빈 목록', splitPlansByEnd([], noonKST), { upcoming: [], ended: [] });
  eq(E, '전부 종료', splitPlansByEnd([pastA, pastB], noonKST).upcoming.length, 0);
  eq(E, '전부 다가오는', splitPlansByEnd([future, today], noonKST).ended.length, 0);
  // 같은 종료일이면 최근에 시작한 일정이 먼저 — 순서가 흔들리지 않는지.
  const sameEnd1 = plan({ id: 'same1', start_date: '2026-11-28', end_date: '2026-12-01' });
  const sameEnd2 = plan({ id: 'same2', start_date: '2026-12-01', end_date: '2026-12-01' });
  eq(E, '같은 종료일은 늦게 시작한 일정이 먼저', splitPlansByEnd([sameEnd1, sameEnd2], noonKST).ended.map((p) => p.id), ['same2', 'same1']);
  // 해외 일정만 종료 — 서울 기준으로는 어제지만 LA 에서는 아직 오늘인 섞인 목록.
  const mixed = splitPlansByEnd(
    [
      plan({ id: 'laToday', end_date: '2026-12-06', destination_meta: LA }),
      plan({ id: 'aklPast', end_date: '2026-12-06', destination_meta: AKL }),
      plan({ id: 'seoulToday', end_date: '2026-12-06' }),
    ],
    kstLateNight,
  );
  eq(E, '같은 종료일도 현지 날짜에 따라 다른 묶음', mixed.ended.map((p) => p.id), ['aklPast']);
  eq(E, 'LA·서울 일정은 다가오는 묶음', mixed.upcoming.map((p) => p.id), ['laToday', 'seoulToday']);

  // ── ⑤ 며칠 지났는지 ────────────────────────────────────
  const F = '경과일';
  eq(F, '3일 전 종료', planDaysEnded(plan({ start_date: '2026-12-02', end_date: '2026-12-03' }), noonKST), 3);
  eq(F, '오늘 종료 → 0', planDaysEnded(plan({ end_date: '2026-12-06' }), noonKST), 0);
  eq(F, '다가오는 일정 → 0', planDaysEnded(plan({ end_date: '2026-12-20' }), noonKST), 0);
  eq(F, 'LA 현지 기준 경과일', planDaysEnded(plan({ start_date: '2026-12-03', end_date: '2026-12-04', destination_meta: LA }), kstJustAfterMidnight), 2);

  const out = {
    version: 'v23.1',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'qa-results/v231-unit.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

/** 파리 2026-10-26 00:30 CET */
function cetLike() {
  return at('2026-10-25T23:30:00Z');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
