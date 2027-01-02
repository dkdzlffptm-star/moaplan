/**
 * v23.206 단위 검증 — 모아플랜 디자인·UI 개편 73탄(v23.206 · 무료·웹 · 목표 9.5).
 *   ① 세 번째(이상) 게스트 백업 권유를 **한 줄 요약**으로 → 인라인 알림 띠 2줄(48px) 유지(4줄 확장 해소).
 *   ② 탭바 바로 위 16px 스크롤 페이드(nav-scroll-fade · pointer-events none · 레이아웃 무변) —
 *      마이의 '닉네임' 카드가 탭바에 중간에서 잘려 보이던 경계를 부드럽게 덮는다(06a 44px 노출 계약 불변).
 *   ③ 복원 실패 원인 분류(backupRestoreError.ts) — parse · foreign · newer-version · invalid · bad-data ·
 *      bad-state · empty · io 8종 + 화면 인라인 경고(me-restore-error · role=alert · 안전 복귀 문장 · × 닫기).
 *   ④ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 ·
 *      단위 21라운드 1차(1,900 · 0x21a1 · 475×4) / A10 실서버 34라운드 1차(180 · 0x34a1 · 47+45+44+44).
 *   ⑤ 마스터 풀 실행 리포트 — round21b1 c1~c4 1,900 통과 · a10-r34b1 c1~c4 180 통과 · 실패 0.
 *
 *   npm run verify:v23206:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { classifyRestoreFailure, compareAppVersion } from '../src/lib/backupRestoreError';
import { validateBackupFile } from '../src/lib/backup';
import { glueToastWords, glueToastDots, NBSP } from '../src/lib/toastText';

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

await check('① 세 번째(이상) 게스트 백업 권유 — 한 줄 요약(thirdLine)으로 띠 2줄(48px) 유지 · 4줄 확장 코드 제거 · 1·2회 경고 문구 불변', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('const isThirdGuestBackup = backupCount === BACKUP_RECOMMEND_AT && user.is_guest;'), '3회째 게스트 판정 없음');
  ok(ss.includes("const thirdLine = tr('3회째 백업 — 계정 연결하면 어디서든 이어져요', 'Backup #3 — link an account and keep going anywhere');"), '한 줄 권유 문구 없음');
  ok(ss.includes('showBackupNotice(`${summaryLine}\\n${isThirdGuestBackup ? thirdLine : warnLine}`);'), '2줄 조립이 아니다');
  ok(ss.includes('const stored = readBackupCount();') && ss.includes('const count = stored > 0 ? stored : (backupSeqRef.current += 1);'), "'N회' 알약이 기기 백업 총 횟수 기준이 아니다(3회째 권유와 어긋남)");
  ok(!ss.includes('thirdBackupNote'), '옛 3번째 줄(thirdBackupNote)이 남아 있다');
  ok(ss.includes("tr('숙소 비번·예약번호 포함 — 남에게 보내지 마세요', \"Contains door codes and booking numbers — don't share\")"), '1·2회 경고 문구가 바뀌었다');
  ok(ss.includes("`일정 ${result.plans}개${result.samples > 0 ? '(예시 포함)' : ''} · 장소 ${result.items}곳 · 보관함 ${result.boards}개 백업됨`"), '1줄 요약 문구가 바뀌었다');
  const third = '3회째 백업 — 계정 연결하면 어디서든 이어져요';
  const glued = glueToastWords(glueToastDots(third));
  ok(glued.replace(/\u00A0/g, ' ') === third, '권유 문구 글자가 달라졌다');
  ok(!glued.includes('·'), '권유 문구에 가운뎃점이 생겼다');
  ok(third.length <= 28, `권유 문구가 390/360 한 줄 예산을 넘는다 (${third.length}자)`);
  return 'thirdLine 3회째 백업 — 계정 연결하면 어디서든 이어져요 · 2줄 48px 유지 · thirdBackupNote 제거';
});

await check('② 탭바 위 스크롤 페이드 — BottomNav nav-scroll-fade(16px · pointer-events none · from-white/95 to-transparent · max-w 480 · aria-hidden) · 레이아웃 무변', () => {
  const nav = code('src/components/BottomNav.tsx');
  ok(nav.includes('data-testid="nav-scroll-fade"'), 'nav-scroll-fade 없음');
  ok(nav.includes('aria-hidden="true"'), 'aria-hidden 없음');
  ok(nav.includes('pointer-events-none absolute inset-x-0 bottom-full mx-auto h-4 max-w-[480px] bg-gradient-to-t from-white/95 to-transparent'), '페이드 클래스가 다르다');
  ok(nav.includes('bottom-full'), '탭바 바로 위(bottom-full)가 아니다');
  ok(!nav.includes('h-5 '), '페이드 높이가 16px(h-4)이 아니다');
  /* 06a 44px 노출 계약의 바탕(390 여백 정돈)은 손대지 않았다 */
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes('flex-1 space-y-1.5 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+104px)] pt-2 max-[380px]:pt-1.5'), 'main space-y-1.5 계약이 깨졌다');
  ok(ss.includes('card p-3 ${guestWarnOpen ? \'max-[380px]:px-2.5 max-[380px]:py-2\' : \'max-[380px]:p-2.5\'}'), '카드 p-3 계약이 깨졌다');
  return 'nav-scroll-fade h-4 bottom-full · 06a 390 여백 계약 불변';
});

await check('③ 복원 실패 원인 분류 8종 — parse · foreign · newer-version · invalid · bad-data · bad-state · empty · io (+ compareAppVersion)', () => {
  ok(classifyRestoreFailure(new SyntaxError('Unexpected end of JSON input')) === 'parse', 'parse 분류 실패');
  ok(classifyRestoreFailure({ name: 'SyntaxError', message: 'x' }) === 'parse', 'SyntaxError 이름 분류 실패');
  ok(classifyRestoreFailure(new Error('invalid'), { app: 'other-app' }) === 'foreign', 'foreign 분류 실패');
  ok(classifyRestoreFailure(new Error('invalid'), { app: 'moaplan', version: '9.9.9' }) === 'newer-version', 'newer-version 분류 실패');
  ok(classifyRestoreFailure(new Error('invalid'), { app: 'moaplan', version: APP_VERSION }) === 'invalid', 'same-version invalid 분류 실패');
  ok(classifyRestoreFailure(new Error('bad-data'), { app: 'moaplan', version: APP_VERSION }) === 'bad-data', 'bad-data 분류 실패');
  ok(classifyRestoreFailure(new Error('bad-state'), { app: 'moaplan', version: APP_VERSION }) === 'bad-state', 'bad-state 분류 실패');
  ok(classifyRestoreFailure(new Error('empty'), { app: 'moaplan', version: APP_VERSION, items: {}, data: { plans: [], boards: [], saved_places: [] } }) === 'empty', 'empty 분류 실패');
  ok(classifyRestoreFailure(new Error('empty'), { hello: 'world' }) === 'invalid', '표시 없는 JSON → invalid 분류 실패');
  ok(classifyRestoreFailure(new Error('boom')) === 'io', 'io 분류 실패');
  ok(compareAppVersion('0.8.206', '0.8.206') === 0 && compareAppVersion('0.8.207', '0.8.206') === 1 && compareAppVersion('0.8.9', '0.8.206') === -1 && compareAppVersion('1.0', '0.8.206') === 1, 'compareAppVersion 이상');
  /* validateBackupFile 실제 반환 코드와 이어지는지 */
  const badData = validateBackupFile({ app: 'moaplan', version: APP_VERSION, data: { plans: [{ plan: { id: 3 }, items: 'x' }] } });
  ok(!badData.ok && badData.error === 'bad-data', `validate bad-data 아님 (${badData.error})`);
  const badState = validateBackupFile({ app: 'moaplan', version: APP_VERSION, items: { 'moaplan.demo.state.v1': '{broken' } });
  ok(!badState.ok && badState.error === 'bad-state', `validate bad-state 아님 (${badState.error})`);
  const empty = validateBackupFile({ app: 'moaplan', version: APP_VERSION, items: {}, data: { plans: [], boards: [], saved_places: [] } });
  ok(!empty.ok && empty.error === 'empty', `validate empty 아님 (${empty.error})`);
  ok(classifyRestoreFailure(new Error(badData.error), { app: 'moaplan', version: APP_VERSION }) === 'bad-data', 'validate→classify 연결 실패');
  return '8종 + compareAppVersion + validateBackupFile 연결';
});

await check('③-b 화면 계약 — me-restore-error(role=alert · data-error-code) · 원인별 제목/안내 8종 · 안전 복귀 문장 · 파일명 · × 닫기 · 새 파일 선택/백업 시 초기화 · 중앙 스크롤', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('data-testid="me-restore-error"') && ss.includes('role="alert"') && ss.includes('data-error-code={restoreError.code}'), 'me-restore-error 속성 없음');
  ok(ss.includes("setRestoreError({ code: classifyRestoreFailure(error, parsedJson), fileName: file.name || '', at: Date.now() });"), '원인 분류 저장 없음');
  ok(ss.includes("tr('파일이 깨져 열 수 없어요', 'This file is broken and cannot be opened')"), 'parse 제목 없음');
  ok(ss.includes("tr('모아플랜 백업 파일이 아니에요', 'This is not a MoaPlan backup')"), 'foreign 제목 없음');
  ok(ss.includes("tr('더 새 버전에서 만든 백업이에요', 'This backup was made by a newer version')"), 'newer-version 제목 없음');
  ok(ss.includes("tr('백업 내용이 손상됐어요', 'The backup content is damaged')"), 'bad-data 제목 없음');
  ok(ss.includes("tr('기기 설정 항목이 손상됐어요', 'The device settings in this backup are damaged')"), 'bad-state 제목 없음');
  ok(ss.includes("tr('복원할 내용이 없어요', 'Nothing to restore')"), 'empty 제목 없음');
  ok(ss.includes("tr('백업 파일 모양이 맞지 않아요', 'This backup is missing what MoaPlan needs')"), 'invalid 제목 없음');
  ok(ss.includes("tr('파일을 읽지 못했어요', 'Could not read this file')"), 'io 제목 없음');
  ok(ss.includes("tr('아무것도 바뀌지 않았어요 — 지금 일정은 그대로예요', 'Nothing was changed — your plans stay as they are')"), '안전 복귀 문장 없음');
  ok(ss.includes('data-testid="me-restore-error-safe"') && ss.includes('data-testid="me-restore-error-file"') && ss.includes('data-testid="me-restore-error-close"'), '안전/파일명/닫기 요소 없음');
  ok(ss.includes("restoreErrorRef.current?.scrollIntoView({ block: 'center' })"), '오류 앙커 스크롤 없음');
  ok((ss.match(/setRestoreError\(null\);/g) ?? []).length >= 2, '새 파일 선택/백업 성공 시 초기화가 없다');
  ok(!ss.includes("} catch {\n      toast.show(t('me.restoreInvalid'), 'error');\n      return;\n    }"), '옛 뭉뚱그린 복원 실패 토스트가 남아 있다');
  return 'role=alert · 8종 문구 · 안전 복귀 · 파일명 · 닫기 · 초기화 2곳 · 앙커 스크롤';
});

await check('④ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 · 21r1 1,900(0x21a1 · 475×4) / 34r1 180(0x34a1 · 47+45+44+44)', () => {
  ok(APP_VERSION === '0.8.206' && BUILD_TAG === 'v23.206' && APP_VERSION_LABEL === '0.8.206 (v23.206)' && SW_CACHE_VERSION === 'moaplan-v23.206', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.206', 'package.json 버전');
  ok(pkg.scripts['verify:v23206:unit'] && pkg.scripts['verify:v23206'] && pkg.scripts['v23206-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.206'"), 'SW 캐시 버전');
  const r21 = JSON.parse(read('qa-results/round21b1-ids.json'));
  ok(r21.size === 1900 && r21.round === 21 && r21.batch_no === 1 && r21.seed === 0x21a1 && new Set(r21.ids).size === 1900, `round21b1 표본 이상 ${r21.size}/${r21.round}/${r21.seed}`);
  ok(r21.pool_total === 22437, `round21b1 풀 ${r21.pool_total} ≠ 22437`);
  const all = new Set<string>();
  ok(r21.ids.every((id: string) => !all.has(id) && all.add(id)), 'round21b1 자체 중복');
  const chunks = [1, 2, 3, 4].map((c) => read(`qa-results/round21b1-chunk${c}-ids.txt`).split(',').filter(Boolean).length);
  ok(chunks.every((n) => n === 475), `21r1 청크 ${chunks.join('+')} ≠ 475×4`);
  const r34 = JSON.parse(read('qa-results/a10-r34b1-ids.json'));
  ok(r34.size === 180 && r34.round === 34 && r34.batch_no === 1 && r34.seed === 0x34a1 && new Set(r34.ids).size === 180, `a10-r34b1 표본 이상 ${r34.size}/${r34.round}/${r34.seed}`);
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r34.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r34b1 에 풀 밖 id 가 있다');
  ok(r34.halves?.chunk1 === 47 && r34.halves?.chunk2 === 45 && r34.halves?.chunk3 === 44 && r34.halves?.chunk4 === 44, `34r1 청크 ${JSON.stringify(r34.halves)}`);
  return '0.8.206 (v23.206) · round21b1 1,900(0x21a1 · 475×4) · a10-r34b1 180(0x34a1 · 47+45+44+44)';
});

await check('⑤ 마스터 풀 실행 리포트 — round21b1 c1~c4 = 1,900 통과 · a10-r34b1 c1~c4 = 180 통과 · 실패 0', () => {
  let uT = 0; let uP = 0; let uF = 0;
  for (let c = 1; c <= 4; c += 1) {
    const r = JSON.parse(read(`qa-results/round21b1-c${c}.json`));
    uT += r.size; uP += r.passed; uF += r.failed;
  }
  ok(uT === 1900 && uP === 1900 && uF === 0, `단위 리포트 ${uP}/${uT} 실패 ${uF}`);
  let aT = 0; let aP = 0; let aF = 0;
  for (let c = 1; c <= 4; c += 1) {
    const r = JSON.parse(read(`qa-results/a10-r34b1-c${c}.json`));
    aT += r.total; aP += r.passed; aF += r.failed;
  }
  ok(aT === 180 && aP === 180 && aF === 0, `A10 리포트 ${aP}/${aT} 실패 ${aF}`);
  return `단위 21r1 ${uP}/${uT} · A10 34r1 ${aP}/${aT} · 실패 0 → 누적 1,900/22,437 · 180/1,004`;
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
