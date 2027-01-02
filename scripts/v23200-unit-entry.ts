/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 67탄(v23.205 · 무료·웹 · 목표 9.5).
 *   ① 하단 토스트 '·' 행두 줄바꿈 편차 해소 — glueToastDots 가 `" · "` 앞 공백만 nbsp(U+00A0)로 묶어
 *      줄바꿈이 '·' 뒤에서만 일어나게 한다(문장은 그대로 · `카카오·새 계정` 같은 공백 없는 '·' 는 무변).
 *      Toast.tsx 는 하단 토스트에만 glueToastDots 를 적용하고 상단 알약(한 줄 말줄임)에는 쓰지 않는다.
 *   ② 백업 성공 가시성 — formatLastBackupBadge(방금 전/오늘 HH:MM 백업됨/어제/날짜) ·
 *      SettingsScreen 이 백업 성공 직후 lastBackupAt 상태를 갱신해 06a 백업 카드 제목 줄 배지(me-last-backup)를 남긴다.
 *   ③ 06a 3번째 불릿~Google 구분선 +2px (390 8→10 · 360 접힘 6→8 · 360 펼침 20→22).
 *   ④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 단위 20라운드 6차(1,900 · 0x20a6 · 1~5차 제외) /
 *      A10 32라운드 6차(잔여 104 전수 · 0x32a6 · 1~5차 900 제외 → 1,004/1,004 완주).
 *
 *   npm run verify:v23200:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { glueToastDots, canStartLineWithDot } from '../src/lib/toastText';
import { formatLastBackupBadge } from '../src/lib/backupMemory';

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

await check('① glueToastDots — " · " 앞 공백만 nbsp 로 묶는다(줄바꿈은 · 뒤에서만) · 문장·정규화 동일 · 공백 없는 · 무변', () => {
  const ko = '보관함에서 삭제했어요 · 오코노미야키 미즈노';
  const glued = glueToastDots(ko);
  ok(glued === '보관함에서 삭제했어요\u00A0· 오코노미야키 미즈노', `glued=${JSON.stringify(glued)}`);
  ok(!glued.includes(' · ') && glued.includes('\u00A0· '), 'nbsp 앞묶음 아님');
  ok(canStartLineWithDot(glued) === false, 'glued 에 · 앞 일반 공백이 남는다');
  ok(canStartLineWithDot(ko) === true, '원문은 · 앞 일반 공백(위험)이어야 한다');
  ok(glued.replace(/\s+/g, ' ') === ko, '정규화 문장이 달라진다');
  /* 여러 구분자(백업 토스트) — 각 ' · ' 앞을 모두 묶고, 공백 없는 '·'(비번·예약번호/카카오·새 계정)는 그대로 */
  const multi = '일정 2개 · 장소 5곳 · 보관함 3개를 백업했어요 · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요';
  const gm = glueToastDots(multi);
  ok((gm.match(/\u00A0· /g) ?? []).length === 3 && !gm.includes(' · '), '다중 구분자 일부 누락');
  ok(gm.includes('비번·예약번호') && gm.includes('백업했어요\u00A0· 숙소'), '공백 없는 · 가 변했다');
  ok(canStartLineWithDot(gm) === false, '다중 glued 위험');
  ok(glueToastDots('준비물에서 삭제했어요 · 여권') === '준비물에서 삭제했어요\u00A0· 여권', '준비물 문구');
  ok(glueToastDots('\'{이름}\'을(를) 내 장소에서 지웠어요') === '\'{이름}\'을(를) 내 장소에서 지웠어요', '· 없는 문구가 변했다');
  ok(glueToastDots('카카오·새 계정으로 옮겨요') === '카카오·새 계정으로 옮겨요', '공백 없는 · 문구가 변했다');
  ok(glueToastDots('') === '', '빈 문자열');
  return 'glued 3형태 · nbsp 1/3 · 정규화 동일 · 공백 없는 · 무변';
});

await check('①-1 Toast.tsx — 하단 토스트만 glueToastDots 적용(상단 알약은 truncate 원문 유지) · break-keep+text-balance 유지', () => {
  const src = code('src/components/ui/Toast.tsx');
  ok(src.includes("import { glueToastDots } from '../../lib/toastText';") || src.includes('glueToastDots'), 'glueToastDots import 없음');
  /* v23.205 ② 계약 갱신 — wrap 상단 알약도 glueToastDots 를 거친다(한 줄 상단 알약만 원문 truncate). */
  /* v23.205 ① 계약 갱신 — wrap 상단 알약은 glueToastDots 뒤 glueToastWords('숙소 비번' nbsp)까지 거친다. */
  ok(/toast\.placement === 'top' && !toast\.wrap \? toast\.message : glueToastWords\(glueToastDots\(toast\.message\)\)/.test(src), '하단 토스트·wrap 상단 알약 glueToastDots+glueToastWords 적용 없음');
  ok(src.includes('min-w-0 break-keep text-balance'), 'break-keep+text-balance 유지 누락');
  ok(src.includes('min-w-0 truncate'), '상단 알약 truncate 누락');
  const lib = code('src/lib/toastText.ts');
  ok(lib.includes('/ · /g') && lib.includes('\\u00A0'), 'toastText 규칙 누락');
  return '하단 전용 glue · top truncate 유지';
});

await check('② formatLastBackupBadge — 방금 전(60초 내) · 오늘 HH:MM · 어제 HH:MM · M월 D일 HH:MM · 잘못된 값 null', () => {
  const now = new Date(2027, 0, 2, 17, 11, 30);
  ok(formatLastBackupBadge(null, now) === null, 'null 입력');
  ok(formatLastBackupBadge('not-a-date', now) === null, '잘못된 날짜');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 17, 11, 5).toISOString(), now) === '최근 백업 방금 전', '방금 전');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 17, 10, 45).toISOString(), now) === '최근 백업 방금 전', '45초 전 방금 전');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 17, 10, 45).toISOString(), now, 'en') === 'Last backup just now', '영문 방금 전');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 9, 5, 0).toISOString(), now) === '오늘 09:05 백업됨', '오늘 HH:MM');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 9, 5, 0).toISOString(), now, 'en') === 'Backed up today 09:05', '영문 오늘');
  ok(formatLastBackupBadge(new Date(2027, 0, 1, 23, 59, 0).toISOString(), now) === '어제 23:59 백업됨', '어제');
  ok(formatLastBackupBadge(new Date(2026, 11, 31, 9, 5, 0).toISOString(), now) === '12월 31일 09:05 백업됨', '그 이전 날짜');
  ok(formatLastBackupBadge(new Date(2027, 0, 2, 17, 11, 40).toISOString(), now) === '최근 백업 방금 전', '미래 시계 오차 60초 내 방금 전');
  return '방금 전·오늘 09:05·어제 23:59·12월 31일 09:05·null/영문';
});

await check('②-1 SettingsScreen — 백업 성공 직후 lastBackupAt 상태 갱신 + 제목 줄 배지 me-last-backup · 제목 줄(y 높이 추가 0)', () => {
  const src = read('src/components/SettingsScreen.tsx');
  ok(src.includes("const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => readLastBackupAt());"), 'lastBackupAt 상태 없음');
  ok(src.includes('setLastBackupAt(readLastBackupAt());'), '백업 성공 뒤 상태 갱신 없음');
  ok(src.includes('data-testid="me-last-backup"'), '배지 testid 없음');
  ok(src.includes('formatLastBackupBadge(lastBackupAt'), '배지 포맷터 사용 없음');
  ok(/const result = await exportBackupFile\(user\);\s*\n\s*\/\* v23\.205 ②[\s\S]{0,120}setLastBackupAt\(readLastBackupAt\(\)\);/.test(src), 'exportBackupFile 직후 갱신 아님');
  ok(src.includes('data-testid="me-last-backup"') && /flex items-center justify-between gap-2[\s\S]{0,400}me-last-backup/.test(src), '제목 줄(h2) 안 배지 아님');
  ok(src.includes('title={tr(\'이 기기에서 마지막으로 백업한 때\''), '배지 title 없음');
  return '상태 갱신 · 배지 me-last-backup · h2 줄';
});

await check('③ 06a Google 구분선 간격 +2px — 390 !mt-2.5(10) · 360 접힘 !mt-2(8) · 360 펼침 !mt-[22px](22)', () => {
  const src = read('src/components/SettingsScreen.tsx');
  ok(src.includes("${guestWarnOpen ? \'!mt-[36px] max-[380px]:!mt-[48px]\' : \'!mt-2.5 max-[380px]:!mt-2\'} flex items-center justify-center gap-1.5 text-[11.5px] font-semibold leading-none text-ink-soft max-[380px]:gap-1"), '구분선 간격 클래스 불일치');
  ok(!src.includes("!mt-2 flex items-center justify-center gap-1.5 text-[11.5px]"), '옛 !mt-2 가 남아 있다');
  ok(!src.includes("max-[380px]:!mt-1.5"), '옛 360 접힘 !mt-1.5 가 남아 있다');
  ok(!src.includes("max-[380px]:!mt-5'"), '옛 360 펼침 !mt-5 가 남아 있다');
  return '390 10 · 360 접힘 8 · 360 펼침 22';
});

await check('④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 20r6 / 32r6 표본(잔여 104 전수)', () => {
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23200:unit'] && pkg.scripts['verify:v23200'] && pkg.scripts['v23200-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.205'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b6-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 6 && r20.seed === 0x20a6 && new Set(r20.ids).size === 1900, `round20b6 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b5-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b6 가 1~5차 표본과 겹친다');
  const r32 = JSON.parse(read('qa-results/a10-r32b6-ids.json'));
  ok(r32.size === 104 && r32.round === 32 && r32.batch_no === 6 && r32.seed === 0x32a6 && new Set(r32.ids).size === 104, `a10-r32b6 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  const p32 = new Set([
    ...JSON.parse(read('qa-results/a10-r32b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b5-ids.json')).ids,
  ]);
  ok(r32.ids.every((id: string) => !p32.has(id)), 'a10-r32b6 가 1~5차 표본과 겹친다');
  const union = new Set([...p32, ...r32.ids]);
  ok(union.size === 1004, `32라운드 누적 합집합 ${union.size} ≠ 1004`);
  ok(r32.halves?.chunk1 === 52 && r32.halves?.chunk2 === 52, '32r6 청크 반반 아님');
  return '0.8.205 (v23.205) · SW moaplan-v23.205 · round20b6 1,900(0x20a6) · a10-r32b6 104(0x32a6 · 합집합 1,004)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
