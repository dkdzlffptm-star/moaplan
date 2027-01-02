/**
 * v23.206 단위 검증 — 모아플랜 디자인·UI 개편 70탄(v23.206 · 무료·웹 · 목표 9.5).
 *   ① 06a 백업 성공 알림을 상단 토스트(헤더 5.2초 덮임)에서 인라인 알림 띠(me-backup-notice)로 전환 —
 *      백업·복원 카드 직상단(흐름 안 · 헤더/배너/요약/카드/버튼 겹침 0) · role=status · data-placement=inline ·
 *      × 닫기(me-backup-notice-close) · 5200ms 자동 숨김 · 새 백업 시 갱신 · 상단 wrap 토스트 0.
 *   ② 백업 안내 숫자 ↔ 프로필 카드 숫자 혼동 해소 — backupExportFile 이 samples(예시 일정 수)를 세고,
 *      문구에 '(예시 포함)'을 조건부로 붙인다(EN ' (incl. samples)'). 수와 단위는 nbsp 로 묶어 '보관함 / 3개' 분리 방지.
 *   ③ glue — 안내 띠 본문도 glueToastWords(glueToastDots(text)) 로 '·' 행두 0 · '숙소 비번' 같은 줄.
 *   ④ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 · 단위 20라운드 9차(1,900 · 0x20a9 · 1~8차 15,200 제외 → 누적 17,100) /
 *      A10 33라운드 3차(180 · 0x33a3 · 1·2차 360 제외 → 누적 540).
 *
 *   npm run verify:v23203:unit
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

await check('① SettingsScreen — 백업 성공은 인라인 알림 띠(me-backup-notice · role=status · data-placement=inline) · 상단 wrap 토스트 0', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('data-testid="me-backup-notice"'), 'me-backup-notice 없음');
  ok(ss.includes('role="status"') && ss.includes('data-placement="inline"'), 'role/placement 없음');
  ok(ss.includes('data-testid="me-backup-notice-close"'), '× 닫기 버튼 없음');
  ok(ss.includes('onClick={dismissBackupNotice}'), '닫기 핸들러 없음');
  ok(ss.includes('window.setTimeout(() => setBackupNotice(null), 5200)'), '5200ms 자동 숨김 없음');
  ok(ss.includes('setBackupNotice({ id: Date.now(), text: glued, count, at })') && /showBackupNotice[\s\S]{0,500}clearTimeout\(backupNoticeTimer\.current\)[\s\S]{0,500}setBackupNotice\(\{ id: Date\.now\(\), text: glued, count, at \}\)/.test(ss), '새 백업 시 갱신(타이머 리셋) 없음');
  ok(!ss.includes("placement: 'top', wrap: true"), '옛 상단 wrap 토스트가 남아 있다');
  ok(!/toast\.show\(/.test(ss.slice(ss.indexOf('const exportBackup'), ss.indexOf('showBackupNotice('))), 'exportBackup 안에 toast.show 가 남아 있다');
  ok(ss.includes("data-testid=\"me-backup-notice\"") && ss.indexOf('data-testid="me-backup-notice"') < ss.indexOf('id="me-backup-section"') && ss.indexOf('id="me-backup-section"') - ss.indexOf('data-testid="me-backup-notice"') < 3000, '백업 카드 직상단이 아니다');
  ok(!/fixed|absolute/.test(ss.slice(ss.indexOf('data-testid="me-backup-notice"') - 300, ss.indexOf('data-testid="me-backup-notice"') + 600)), '인라인 띠에 fixed/absolute 가 있다');
  return 'me-backup-notice inline · × 닫기 · 5200ms · 새 백업 갱신 · 카드 직상단 · top wrap 0';
});

await check("② '(예시 포함)' — backupExportFile 이 samples(isStarterPlan) 를 세고 문구에 조건부 표기(EN incl. samples)", () => {
  const be = code('src/lib/backupExport.ts');
  ok(be.includes("import { isStarterPlan } from './starter';"), 'isStarterPlan import 없음');
  ok(be.includes('samples: number;') && be.includes('samples: sampleCount'), 'samples 필드 없음');
  ok(be.includes('planBundles.filter((bundle) => isStarterPlan(bundle.plan)).length'), 'samples 계산 없음');
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes("${result.samples > 0 ? '(예시 포함)' : ''}"), "'(예시 포함)' 조건부 표기 없음");
  ok(ss.includes("${result.samples > 0 ? ' (incl. samples)' : ''}"), 'EN incl. samples 없음');
  /* v23.206 ① 계약 갱신 — 1줄 요약 '… 보관함 N개 백업됨' + 2줄 경고 분리. */
  ok(ss.includes('`일정 ${result.plans}개${result.samples > 0 ? \'(예시 포함)\' : \'\'} · 장소 ${result.items}곳 · 보관함 ${result.boards}개 백업됨`'), '백업 문구 형태가 다르다');
  ok(ss.includes("text.replace(/(일정|장소|보관함) (\\d+)/g, '$1\\u00A0$2')"), '수+단위 nbsp 묶음 없음');
  const glued = '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개를 백업했어요'.replace(/(일정|장소|보관함) (\d+)/g, '$1\u00A0$2');
  ok(glued.includes(`일정${NBSP}3개(예시 포함)`) && glued.includes(`장소${NBSP}10곳`) && glued.includes(`보관함${NBSP}1개를`), 'nbsp 묶음 결과 이상');
  ok(glued.replace(/\u00A0/g, ' ') === '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개를 백업했어요', '글자가 달라졌다');
  return 'samples(isStarterPlan) · (예시 포함)/(incl. samples) · 수+단위 nbsp';
});

await check("③ 인라인 띠 본문 glue — glueToastWords(glueToastDots(text)) · '숙소 비번' nbsp · '·' 행두 0", () => {
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes("import { glueToastDots, glueToastWords } from '../lib/toastText';"), 'toastText import 없음');
  /* v23.206 ① 계약 갱신 — 두 block span 으로 나눠 그리며 각 줄에 glue 가 적용된다. */
  ok(ss.includes('{glueToastWords(glueToastDots(backupNotice.text)).split(') , '본문 glue 적용 없음');
  /* v23.206 ① 계약 갱신 — 새 2줄 문구(요약 \n 경고)에도 glue 가 적용되는지. */
  ok(ss.includes("glueToastWords(glueToastDots(backupNotice.text)).split('\\n')"), '2줄 분할 glue 렌더가 없다');
  const src = '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개 백업됨 · 숙소 비번·예약번호 포함 — 남에게 보내지 마세요';
  const glued = glueToastWords(glueToastDots(src));
  ok(glued.includes(`숙소${NBSP}비번`) && glued.includes(`백업됨${NBSP}· 숙소`), 'glue 결과 이상');
  ok(!canStartLineWithDot(glued), "'·' 앞에 줄바꿈 자리가 남았다");
  ok(glued.replace(/\u00A0/g, ' ').replace(/\u2060/g, '') === src, '문장이 달라졌다');
  return 'glueToastWords(glueToastDots) · 숙소 비번 nbsp · · 행두 0';
});

await check('④ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 · 20r9 1,900(0x20a9 · 누적 17,100) / 33r3 180(0x33a3 · 누적 540)', () => {
  ok(APP_VERSION === '0.8.206' && BUILD_TAG === 'v23.206' && APP_VERSION_LABEL === '0.8.206 (v23.206)' && SW_CACHE_VERSION === 'moaplan-v23.206', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.206', 'package.json 버전');
  ok(pkg.scripts['verify:v23203:unit'] && pkg.scripts['verify:v23203'] && pkg.scripts['v23203-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.206'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b9-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 9 && r20.seed === 0x20a9 && new Set(r20.ids).size === 1900, `round20b9 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b5-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b6-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b7-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b8-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b9 가 1~8차 표본과 겹친다');
  const union20 = new Set([...prev, ...r20.ids]);
  ok(union20.size === 17100, `단위 누적 합집합 ${union20.size} ≠ 17100`);
  const r33 = JSON.parse(read('qa-results/a10-r33b3-ids.json'));
  ok(r33.size === 180 && r33.round === 33 && r33.batch_no === 3 && r33.seed === 0x33a3 && new Set(r33.ids).size === 180, `a10-r33b3 표본 이상 ${r33.size}/${r33.round}/${r33.seed}`);
  const prev33 = new Set([
    ...JSON.parse(read('qa-results/a10-r33b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r33b2-ids.json')).ids,
  ]);
  ok(r33.ids.every((id: string) => !prev33.has(id)), 'a10-r33b3 가 33r1·r2 와 겹친다');
  ok(new Set([...prev33, ...r33.ids]).size === 540, 'A10 33라운드 누적 합집합 540 아님');
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r33.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r33b3 에 풀 밖 id 가 있다');
  ok(r33.halves?.chunk1 === 90 && r33.halves?.chunk2 === 90, '33r3 청크 90+90 아님');
  return '0.8.206 (v23.206) · round20b9 1,900(0x20a9 · 누적 17,100) · a10-r33b3 180(0x33a3 · 90+90 · 누적 540)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
