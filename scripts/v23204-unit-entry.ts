/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 71탄(v23.205 · 무료·웹 · 목표 9.5).
 *   ① 06a 인라인 알림 띠 3줄(72px) → 2줄(≤52px) 압축 — text-[12px] leading-[17px] py-1.5 · 요약/경고 두 block span ·
 *      summary+warn 문구(간결형 '… 보관함 N개 백업됨' + '숙소 비번·예약번호 포함 — 남에게 보내지 마세요') ·
 *      × 닫기(me-backup-notice-close) · 5200ms 자동 숨김 · 새 백업 시 갱신 · role=status · data-placement=inline 유지.
 *   ② glueToastWords — '숙소 비번·예약번호' 복합어를 nbsp + WORD JOINER(U+2060)로 한 덩어리(줄 갈라짐 0).
 *   ③ ChecklistTab 준비물 스크롤 헤더 경계 여유 — 완료 줄 mt-1.5(2→6px) 로 360 scrollY 40 에서 여유 1px→5px(≥4) ·
 *      scroll-mt 104px 유지.
 *   ④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 단위 20라운드 10차(1,900 · 0x20aa · 1~9차 17,100 제외 → 누적 19,000) /
 *      A10 33라운드 4차(180 · 0x33a4 · 1~3차 540 제외 → 누적 720).
 *
 *   npm run verify:v23204:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { glueToastDots, glueToastWords, canStartLineWithDot, NBSP } from '../src/lib/toastText';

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

await check('① SettingsScreen — 인라인 알림 띠 2줄 압축(12px/17px · py-1.5 · block 두 줄) · role=status · inline · × 닫기 · 5200ms · 새 백업 갱신', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('data-testid="me-backup-notice"') && ss.includes('role="status"') && ss.includes('data-placement="inline"'), '인라인 띠 속성 없음');
  ok(ss.includes('text-[12px] font-bold leading-[17px]') && ss.includes('px-2.5 py-1.5') && ss.includes('rounded-2xl'), '2줄 압축 클래스(12px/17px/py-1.5) 없음');
  ok(ss.includes("glueToastWords(glueToastDots(backupNotice.text)).split('\\n')") && ss.includes('<span key={i} className="block">'), '두 줄 block span 렌더가 아니다');
  ok(ss.includes('data-testid="me-backup-notice-close"') && ss.includes('onClick={dismissBackupNotice}'), '× 닫기 버튼 없음');
  ok(ss.includes('window.setTimeout(() => setBackupNotice(null), 5200)'), '5200ms 자동 숨김 없음');
  ok(/showBackupNotice[\s\S]{0,500}clearTimeout\(backupNoticeTimer\.current\)[\s\S]{0,500}setBackupNotice\(\{ id: Date\.now\(\), text: glued, count, at \}\)/.test(ss), '새 백업 시 갱신(타이머 리셋) 없음');
  ok(!ss.includes("placement: 'top', wrap: true"), '옛 상단 wrap 토스트가 남아 있다');
  ok(ss.indexOf('data-testid="me-backup-notice"') < ss.indexOf('id="me-backup-section"'), '백업 카드 직상단이 아니다');
  return '2줄 압축 띠(12px/17px · py-1.5 · block 2줄) · inline · × · 5200ms · 갱신';
});

await check("② 문구 계약 — 1줄 '일정 N개(예시 포함) · 장소 N곳 · 보관함 N개 백업됨' + 2줄 '숙소 비번·예약번호 포함 — 남에게 보내지 마세요' · EN 동일 · 수+단위 nbsp", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('`일정 ${result.plans}개${result.samples > 0 ? \'(예시 포함)\' : \'\'} · 장소 ${result.items}곳 · 보관함 ${result.boards}개 백업됨`'), '1줄 요약 문구 형태가 다르다');
  ok(ss.includes("`Backed up ${result.plans} plans${result.samples > 0 ? ' (incl. samples)' : ''} · ${result.items} places · ${result.boards} boards`"), 'EN 요약 문구가 다르다');
  ok(ss.includes("tr('숙소 비번·예약번호 포함 — 남에게 보내지 마세요', \"Contains door codes and booking numbers — don't share\")"), '2줄 경고 문구가 다르다');
  ok(ss.includes('showBackupNotice(`${summaryLine}\\n${warnLine}${thirdBackupNote ? `\\n${thirdBackupNote.trim()}` : \'\'}`)'), '두 줄 연결(\\n) 방식이 다르다');
  ok(ss.includes("text.replace(/(일정|장소|보관함) (\\d+)/g, '$1\\u00A0$2')"), '수+단위 nbsp 묶음 없음');
  const glued = '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개 백업됨'.replace(/(일정|장소|보관함) (\d+)/g, `$1${NBSP}$2`);
  ok(glued.includes(`일정${NBSP}3개(예시 포함)`) && glued.includes(`장소${NBSP}10곳`) && glued.includes(`보관함${NBSP}1개`), 'nbsp 묶음 결과 이상');
  ok(glued.replace(/\u00A0/g, ' ') === '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개 백업됨', '글자가 달라졌다');
  return '1줄 요약 + 2줄 경고(\\n) · EN 동일 · 수+단위 nbsp';
});

await check("③ '숙소 비번·예약번호' 한 덩어리 — nbsp(숙소 비번) + JSX whitespace-nowrap 스팬 · 글자 동일 · '·' 행두 0", () => {
  const src = '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개 백업됨 · 숙소 비번·예약번호 포함 — 남에게 보내지 마세요';
  const glued = glueToastWords(glueToastDots(src));
  ok(glued.includes(`숙소${NBSP}비번·예약번호`), '숙소 비번 nbsp 묶음이 없다');
  ok(glued.replace(/\u00A0/g, ' ') === src, '글자·문장이 원문과 달라졌다');
  ok(!canStartLineWithDot(glued), "'·' 앞에 줄바꿈 자리가 남았다");
  ok(glueToastWords('숙소 비번') === `숙소${NBSP}비번`, '단독 숙소 비번 치환 실패');
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes('line.split(/(숙소\\u00A0비번·예약번호)/g)') && ss.includes('<span key={j} className="whitespace-nowrap">{part}</span>'), "인라인 띠 '숙소 비번·예약번호' nowrap 스팬이 없다");
  return 'nbsp(숙소 비번) + nowrap 스팬 · 정규화 동일 · · 행두 0';
});

await check('④ ChecklistTab — 완료 줄 mt-1.5(헤더 경계 여유 +4px) · scroll-mt 104px 유지', () => {
  const ck = read('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes('<p className="mt-1.5 text-[19px] font-extrabold text-ink">'), '완료 줄 mt-1.5 가 아니다');
  ok(ck.includes('scroll-mt-[calc(env(safe-area-inset-top,0px)+104px)]'), 'scroll-mt 104px 가 바뀌었다');
  return '완료 줄 mt-1.5(+4px) · scroll-mt 104 유지';
});

await check('⑤ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 20r10 1,900(0x20aa · 누적 19,000) / 33r4 180(0x33a4 · 누적 720)', () => {
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23204:unit'] && pkg.scripts['verify:v23204'] && pkg.scripts['v23204-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.205'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b10-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 10 && r20.seed === 0x20aa && new Set(r20.ids).size === 1900, `round20b10 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b5-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b6-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b7-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b8-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b9-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b10 가 1~9차 표본과 겹친다');
  ok(new Set([...prev, ...r20.ids]).size === 19000, `단위 누적 합집합 ${new Set([...prev, ...r20.ids]).size} ≠ 19000`);
  const r33 = JSON.parse(read('qa-results/a10-r33b4-ids.json'));
  ok(r33.size === 180 && r33.round === 33 && r33.batch_no === 4 && r33.seed === 0x33a4 && new Set(r33.ids).size === 180, `a10-r33b4 표본 이상 ${r33.size}/${r33.round}/${r33.seed}`);
  const prev33 = new Set([
    ...JSON.parse(read('qa-results/a10-r33b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r33b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r33b3-ids.json')).ids,
  ]);
  ok(r33.ids.every((id: string) => !prev33.has(id)), 'a10-r33b4 가 33r1~r3 와 겹친다');
  ok(new Set([...prev33, ...r33.ids]).size === 720, 'A10 33라운드 누적 합집합 720 아님');
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r33.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r33b4 에 풀 밖 id 가 있다');
  ok(r33.halves?.chunk1 === 91 && r33.halves?.chunk2 === 89, '33r4 청크 91+89 아님');
  return '0.8.205 (v23.205) · round20b10 1,900(0x20aa · 누적 19,000) · a10-r33b4 180(0x33a4 · 91+89 · 누적 720)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
