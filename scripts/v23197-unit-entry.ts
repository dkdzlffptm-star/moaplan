/**
 * v23.204 단위 검증 — 모아플랜 디자인·UI 개편 64탄(토요 컨설팅 Q5·Q4 + D-20/D-21 원인 규명 · 무료·웹 · 목표 9.5).
 *   ① D-20 vs D-21 불일치 — 원인: 서버 RPC seed_starter_plans 의 current_date(UTC) vs 앱 dday(기기 로컬 오늘).
 *      starterDates: upcomingSaturdayISO · intendedStarterDates · starterDateCorrection(±1일 보정 · 2일 이상 무시) ·
 *      HomeScreen 이 시드 직후 보정한다 · SQL 초안에 v_today(KST·p_today) 반영.
 *   ② Q5 복원 미리보기 통일 — 다른 계정 파일도 restore-preview 경유(restore-preview-other 노란 줄 · '그래도 복원') ·
 *      backupFileFingerprint(SHA-256/대체 지문) · backupMemory moaplan.restore.history.v1(최대 10건) ·
 *      같은 지문이면 restore-preview-duplicate 노란 줄 · 복원 성공 시 지문 기록 · 옛 restore-other-backup 모달 제거.
 *   ③ Q4 삭제 실행 취소 통일 — optimisticDelete 큐(8초 지연 · undo · 연속 N · flush(pagehide) · 실패 onError) ·
 *      StashScreen 단건/선택 삭제 · ChecklistTab 준비물 · MapPickerSheet 내 저장 장소.
 *   ④ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록 · 단위 20라운드 3차(1,900 · 0x20a3) / A10 32라운드 3차(180 · 0x32a3).
 *
 *   npm run verify:v23197:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { OPTIMISTIC_DELETE_MS, createOptimisticDeleteQueue } from '../src/lib/optimisticDelete';
import { fallbackBackupFingerprint, backupFileFingerprint } from '../src/lib/backup';
import {
  RESTORE_HISTORY_LIMIT,
  clearRestoreHistory,
  findRestoreHistory,
  formatRestoreDay,
  markRestoreHistory,
  readRestoreHistory,
} from '../src/lib/backupMemory';
import { intendedStarterDates, starterDateCorrection, upcomingSaturdayISO } from '../src/lib/starterDates';

const store = new Map<string, string>();
try {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  };
  (globalThis as any).sessionStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
} catch {
  /* ignore */
}

const results: { name: string; ok: boolean; detail: string }[] = [];
async function check(name: string, fn: () => string | Promise<string>) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const runChecks = async () => {

/* ① */
await check('① D-20 vs D-21 — starterDates 계산(다음 토요일 · +21일 · UTC 하루 밀림 보정 ±1일)', () => {
  ok(upcomingSaturdayISO('2027-01-02') === '2027-01-02', '토요일은 오늘 그대로여야 함');
  ok(upcomingSaturdayISO('2027-01-03') === '2027-01-09', '일요일 → 다음 토요일');
  ok(upcomingSaturdayISO('2027-01-04') === '2027-01-09', '월요일 → 토요일');
  ok(upcomingSaturdayISO('2027-01-08') === '2027-01-09', '금요일 → 내일 토요일');
  const want = intendedStarterDates('2027-01-02');
  ok(want.osaka.start_date === '2027-01-23' && want.osaka.end_date === '2027-01-25', `오사카 목표 날짜 ${JSON.stringify(want.osaka)}`);
  ok(want.seongsu.start_date === '2027-01-02' && want.seongsu.end_date === '2027-01-02', '성수동 목표 날짜');
  /* KST 01-02 09:00 이전 시드 → 서버 UTC 01-01 → 01-22 로 박힘: 기기 오늘 01-02 기준 01-23~25 로 보정 */
  const shifted = starterDateCorrection({ id: 'p1', share_slug: 'osaka-2n3d-a1b2c', start_date: '2027-01-22', end_date: '2027-01-24' }, '2027-01-02');
  ok(shifted?.start_date === '2027-01-23' && shifted?.end_date === '2027-01-25', `밀린 오사카 보정 실패 ${JSON.stringify(shifted)}`);
  /* 이미 맞으면 손대지 않는다 */
  ok(starterDateCorrection({ id: 'p2', share_slug: 'osaka-2n3d-a1b2c', start_date: '2027-01-23', end_date: '2027-01-25' }, '2027-01-02') === null, '맞는 날짜에 보정');
  /* 사용자가 고친 듯 2일 이상 다르면 손대지 않는다 */
  ok(starterDateCorrection({ id: 'p3', share_slug: 'osaka-2n3d-a1b2c', start_date: '2027-01-10', end_date: '2027-01-12' }, '2027-01-02') === null, '2일 이상 차이에 보정');
  /* 성수동: KST 일요일 아침 UTC 토요일 시드 → 어제 날짜가 박힘 → 다음 토요일로 보정 */
  const sat = starterDateCorrection({ id: 'p4', share_slug: 'seongsu-date-0f0f0', start_date: '2027-01-02', end_date: '2027-01-02' }, '2027-01-03');
  ok(sat?.start_date === '2027-01-09' && sat?.end_date === '2027-01-09', `밀린 성수동 보정 실패 ${JSON.stringify(sat)}`);
  /* 시작 일정이 아니면 null */
  ok(starterDateCorrection({ id: 'p5', share_slug: 'osaka-trip-1234', start_date: '2027-01-22', end_date: '2027-01-24' }, '2027-01-02') === null, '일반 일정에 보정');
  /* HomeScreen 이 시드 직후 보정 · 서버 SQL 초안 반영 */
  const hs = code('src/components/HomeScreen.tsx');
  ok(/starterDateCorrection\(plan, today\)/.test(hs) && /db\.updatePlan\(plan\.id, fix\)/.test(hs), 'HomeScreen 시드 직후 보정이 없다');
  const sql = read('supabase/migrations/2027-01-02-v23197-seed-starter-local-date.sql');
  ok(/v_today date := coalesce\(p_today, \(now\(\) at time zone 'Asia\/Seoul'\)::date\)/.test(sql), 'SQL 초안 v_today 없음');
  ok(/v_osaka := v_today \+ 21;/.test(sql) && !/current_date \+ 21/.test(sql), 'SQL 초안이 아직 UTC current_date 를 쓴다');
  return '토요일·+21일·±1일 보정 9케이스 · HomeScreen 보정 · SQL 초안 v_today';
});

/* ② */
{
  const name = '② Q5 — 파일 지문(SHA-256 · 대체 지문) + 복원 이력(최대 10건 · 중복 · 날짜 표기) · 미리보기 통일 계약';
  try {
    const a = await backupFileFingerprint('{"plans":[]}');
    const b = await backupFileFingerprint('{"plans":[]}');
    const c = await backupFileFingerprint('{"plans":[] }');
    ok(typeof a === 'string' && a.length > 0 && a === b, '같은 파일 지문이 다르다');
    ok(a !== c, '다른 파일 지문이 같다');
    ok(a.startsWith('sha256:') || a.startsWith('len'), `지문 형식 ${a.slice(0, 20)}`);
    ok(fallbackBackupFingerprint('abc') === fallbackBackupFingerprint('abc'), '대체 지문 비결정');
    ok(fallbackBackupFingerprint('abc') !== fallbackBackupFingerprint('abd'), '대체 지문 충돌');
    ok(/^len3-/.test(fallbackBackupFingerprint('abc')), '대체 지문 형식');
    clearRestoreHistory();
    ok(readRestoreHistory().length === 0 && findRestoreHistory(a) === null, '초기 이력');
    markRestoreHistory(a, 2, new Date(2027, 1, 3, 10, 0));
    const found = findRestoreHistory(a);
    ok(found?.plans === 2 && found?.at === new Date(2027, 1, 3, 10, 0).getTime(), '이력 조회');
    ok(formatRestoreDay(found!.at) === '2월 3일', `날짜 표기 ${formatRestoreDay(found!.at)}`);
    for (let i = 0; i < 12; i += 1) markRestoreHistory(`fp-${i}`, 1, new Date(2027, 0, i + 1));
    ok(readRestoreHistory().length === RESTORE_HISTORY_LIMIT, `최대 10건 유지 실패 ${readRestoreHistory().length}`);
    ok(readRestoreHistory()[0].fingerprint === 'fp-11', '최신이 앞이 아니다');
    markRestoreHistory(a, 5, new Date(2027, 0, 20));
    ok(readRestoreHistory().length === RESTORE_HISTORY_LIMIT && readRestoreHistory()[0].fingerprint === a, '같은 지문 맨 앞 이동');
    ok(readRestoreHistory().filter((e) => e.fingerprint === a).length === 1, '같은 지문 중복 저장');
    const ss = code('src/components/SettingsScreen.tsx');
    ok(ss.includes('data-testid="restore-preview-other"'), 'restore-preview-other 없음');
    ok(/님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요\(기존 일정은 그대로\)/.test(ss), '다른 계정 노란 줄 문구가 없다');
    ok(/이 파일로 이미 \$\{formatRestoreDay\(restorePreview\.duplicateAt\)\}에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요/.test(ss), '중복 복원 경고 문구가 없다');
    /* v23.204 ① — 중복 파일(duplicateAt)도 [그래도 복원]으로 통일했다. */
    ok(ss.includes("restorePreview.other || restorePreview.duplicateAt ? tr('그래도 복원', 'Restore anyway')"), "'그래도 복원' 라벨 통일이 없다");
    ok(!ss.includes('data-testid="restore-other-backup"'), '옛 restore-other-backup 모달이 남았다');
    ok(/backupFileFingerprint\(rawText\)/.test(ss) && /applyRestore\(pending\.entries, pending\.data, pending\.fingerprint\)/.test(ss), '지문 계산·전달이 없다');
    ok(/if \(parts\.length > 0\) markRestoreHistory\(fingerprint, summary\.plans\)/.test(ss), '복원 성공 뒤 지문 기록이 없다');
    results.push({ name, ok: true, detail: '지문 동일/다름 · 이력 10건 상한·중복 이동 · 날짜 2월 3일 · 미리보기 노란 줄 2종 · 옛 모달 제거' });
    console.log(`PASS · ${name} — 지문 동일/다름 · 이력 10건 상한·중복 이동 · 날짜 2월 3일 · 미리보기 노란 줄 2종 · 옛 모달 제거`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}

/* ③ */
await check('③ Q4 optimisticDelete 큐 — 8초 지연 · undo · 연속 N · flush · 실패 onError · keys', async () => {
  ok(OPTIMISTIC_DELETE_MS === 8000, `상수 ${OPTIMISTIC_DELETE_MS}`);
  const committed: string[] = [];
  const undone: string[][] = [];
  const errors: string[] = [];
  const counts: number[] = [];
  const q = createOptimisticDeleteQueue<{ id: string }>({
    ms: 30,
    commit: async (item) => {
      if (item.id === 'boom') throw new Error('fail');
      committed.push(item.id);
    },
    onUndo: (items) => undone.push(items.map((i) => i.id)),
    onError: (item, err) => errors.push(`${item.id}:${(err as Error).message}`),
    onChange: (n) => counts.push(n),
    flushOnPageHide: false,
  });
  ok(q.enqueue({ id: 'a' }) === 1, 'enqueue 반환');
  await sleep(60);
  ok(committed.join(',') === 'a', `지연 커밋 ${committed.join(',')}`);
  /* 연속 2건 → 실행 취소 한 번에 둘 다 되살림 (커밋 0) */
  ok(q.enqueue({ id: 'b' }) === 1 && q.enqueue({ id: 'c' }) === 2, '연속 카운트');
  ok(q.has('b') && q.has('c') && q.keys().join(',') === 'b,c', 'keys/has');
  const restored = q.undo();
  ok(restored.map((i) => i.id).join(',') === 'b,c' && undone[0].join(',') === 'b,c', 'undo 반환');
  ok(q.size() === 0, 'undo 뒤 비워짐');
  await sleep(60);
  ok(committed.join(',') === 'a', `undo 뒤 커밋되면 안 됨 ${committed.join(',')}`);
  /* flush 는 대기 중인 것을 바로 커밋 */
  q.enqueueMany([{ id: 'd' }, { id: 'e' }]);
  q.flush();
  ok(q.size() === 0, 'flush 뒤 비워짐');
  await sleep(10);
  ok(committed.join(',') === 'a,d,e', `flush 커밋 ${committed.join(',')}`);
  /* 실패는 onError, 그 뒤 커밋은 계속 */
  q.enqueue({ id: 'boom' });
  q.enqueue({ id: 'f' });
  await sleep(60);
  ok(errors.length === 1 && errors[0].startsWith('boom:fail'), `onError ${errors.join(',')}`);
  ok(committed.join(',') === 'a,d,e,f', `실패 뒤 커밋 ${committed.join(',')}`);
  q.dispose();
  ok(counts.length > 0, 'onChange 기록');
  return '지연 커밋 · undo 2건 · flush 2건 · 실패 1 뒤 계속 · keys/has';
});

await check('③ Q4 화면 부착 — 보관함 단건/선택 삭제 · 준비물 항목 · 내 저장 장소', () => {
  const stash = code('src/components/stash/StashScreen.tsx');
  ok(stash.includes('createOptimisticDeleteQueue<StashItem>'), 'StashScreen 큐 없음');
  ok(stash.includes('보관함에서 삭제했어요 · ${s.name}'), '보관함 단건 토스트 문구');
  ok(/deleteStashWithUndo\(s\)/.test(stash) && /enqueueMany\(chosen\)/.test(stash), '단건/일괄 부착');
  ok(/action: \{ label: undoLabel\(queued\), onClick: undoStashDeletes \}/.test(stash), '실행 취소 버튼');
  ok(/duration: OPTIMISTIC_DELETE_MS/.test(stash), '8초 duration');
  ok(/queueRef\.current\?\.keys\(\)/.test(stash), '재불러오기에서 대기 항목 숨김');
  const ck = code('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes('createOptimisticDeleteQueue<ChecklistEntry>'), 'ChecklistTab 큐 없음');
  ok(ck.includes('준비물에서 삭제했어요 · ${item.text}') && /deleteItemWithUndo\(item\)/.test(ck), '준비물 삭제 부착');
  ok(/const fullList = plan\.checklist \?\? \[\];/.test(ck) && /fullList\.map\(/.test(ck), '대기 중 삭제 항목 보존(전체 목록 기반 persist)');
  const mp = code('src/components/map/MapPickerSheet.tsx');
  ok(mp.includes('createOptimisticDeleteQueue<SavedPlace>'), 'MapPickerSheet 큐 없음');
  ok(mp.includes('내 장소에서 지웠어요') && /savedQueueRef\.current\?\.enqueue\(place\)/.test(mp), '내 저장 장소 부착');
  ok(/createOptimisticDeleteQueue/.test(read('src/lib/optimisticDelete.ts')) && read('src/lib/optimisticDelete.ts').includes('pagehide'), 'pagehide 확정 없음');
  return '보관함 단건·선택 · 준비물 · 내 저장 장소 · pagehide';
});

/* ④ */
await check('④ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록 · 새 라운드 표본', () => {
  ok(APP_VERSION === '0.8.204' && BUILD_TAG === 'v23.204' && APP_VERSION_LABEL === '0.8.204 (v23.204)' && SW_CACHE_VERSION === 'moaplan-v23.204', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.204', 'package.json 버전');
  ok(pkg.scripts['verify:v23197:unit'] && pkg.scripts['verify:v23197'] && pkg.scripts['v23197-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.204'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b3-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.seed === 0x20a3 && new Set(r20.ids).size === 1900, `round20b3 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev1 = new Set(JSON.parse(read('qa-results/round20b1-ids.json')).ids);
  const prev2 = new Set(JSON.parse(read('qa-results/round20b2-ids.json')).ids);
  ok(r20.ids.every((id: string) => !prev1.has(id) && !prev2.has(id)), 'round20b3 가 1·2차 표본과 겹친다');
  const r32 = JSON.parse(read('qa-results/a10-r32b3-ids.json'));
  ok(r32.size === 180 && r32.round === 32 && r32.seed === 0x32a3 && new Set(r32.ids).size === 180, `a10-r32b3 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  const p32a = new Set(JSON.parse(read('qa-results/a10-r32b1-ids.json')).ids);
  const p32b = new Set(JSON.parse(read('qa-results/a10-r32b2-ids.json')).ids);
  ok(r32.ids.every((id: string) => !p32a.has(id) && !p32b.has(id)), 'a10-r32b3 가 1·2차 표본과 겹친다');
  return '0.8.204 (v23.204) · SW moaplan-v23.204 · round20b3 1,900(0x20a3) · a10-r32b3 180(0x32a3)';
});

};
await runChecks();
const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.204 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
