/**
 * v23.202 단위 검증 — 모아플랜 디자인·UI 개편 69탄(v23.202 · 무료·웹 · 목표 9.5).
 *   ① 토스트 위치 규칙 — 'top' 알약에 topOffset 옵션(생략 시 LAYOUT.toastTopOffset 104 · 마이 백업 알약은
 *      LAYOUT.toastTopOffsetAboveBanner 8 로 화면 맨 위 → 접힌 경고 배너·'지우기:' 줄을 덮지 않는다) ·
 *      data-top-offset 노출 · wrap 알약 압축(py-1.5 · leading-[18px]).
 *   ② '숙소 비번' 복합어 줄바꿈 분리 해소 — glueToastWords 가 '숙소 비번' 공백을 nbsp 로 묶고,
 *      Toast wrap 알약은 glueToastWords(glueToastDots(message)) 순서로 적용한다.
 *   ③ SettingsScreen 백업 성공 토스트 옵션에 topOffset: LAYOUT.toastTopOffsetAboveBanner · 배지 유지.
 *   ④ 버전 0.8.202 (v23.202) · SW moaplan-v23.202 · 스크립트 등록 · 단위 20라운드 8차(1,900 · 0x20a8 · 1~7차 13,300 제외 → 누적 15,200) /
 *      A10 33라운드 2차(180 · 0x33a2 · 1차 180 제외 → 누적 360).
 *
 *   npm run verify:v23202:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT } from '../src/lib/layout';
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

await check('① LAYOUT — toastTopOffset 104 유지 · toastTopOffsetAboveBanner 8(마이 백업 알약 전용)', () => {
  ok(LAYOUT.toastTopOffset === 104, `toastTopOffset ${LAYOUT.toastTopOffset}`);
  ok(LAYOUT.toastTopOffsetAboveBanner === 8, `toastTopOffsetAboveBanner ${(LAYOUT as unknown as Record<string, number>).toastTopOffsetAboveBanner}`);
  ok(LAYOUT.toastTopOffsetAboveBanner < 66 - 46, '8px + wrap 알약(≤46~56) 이 배너(390 top 66 · 360 top 64) 위에서 끝나야 한다');
  return `top 104 유지 · aboveBanner 8 · 배너(64~66) 아래로 안 내려옴`;
});

await check("①-1 Toast.tsx — topOffset 옵션(ToastOptions·ToastItem·show 전달) · style top 이 toast.topOffset ?? LAYOUT.toastTopOffset · data-top-offset · wrap 압축(py-1.5 leading-[18px])", () => {
  const src = code('src/components/ui/Toast.tsx');
  ok(/topOffset\?: number;/.test(src), 'ToastOptions/ToastItem topOffset 타입 없음');
  ok(src.includes('topOffset: options.topOffset'), 'show 가 topOffset 을 싣지 않는다');
  ok(src.includes('top: `calc(env(safe-area-inset-top, 0px) + ${toast.topOffset ?? LAYOUT.toastTopOffset}px)`'), 'style top 이 topOffset 을 쓰지 않는다');
  ok(src.includes("data-top-offset={toast.placement === 'top' ? String(toast.topOffset ?? LAYOUT.toastTopOffset) : undefined}"), 'data-top-offset 없음');
  ok(src.includes("toast.wrap\n                  ? 'max-w-full rounded-2xl px-3.5 py-1.5 text-[13px] font-bold leading-[18px] shadow-md'"), 'wrap 압축 클래스(py-1.5 leading-[18px]) 없음');
  ok(src.includes(": 'max-w-full rounded-full px-3.5 py-2 text-[13px] font-bold shadow-md'"), '일반 top 알약 클래스가 바뀌었다');
  ok(src.includes("? 'top-[calc(env(safe-area-inset-top,0px)+104px)] px-4'"), '기본 top 클래스(104) 유지 누락');
  ok(src.includes('toast.placement === \'top\' && !toast.wrap ? \'min-w-0 truncate\' : \'min-w-0 break-keep text-balance\''), 'span 클래스 유지 누락');
  return 'topOffset 옵션 · style calc(... + topOffset ?? 104) · data-top-offset · wrap py-1.5 leading-[18px]';
});

await check("② glueToastWords — '숙소 비번' 공백을 nbsp(U+00A0)로 묶는다 · 문장·정규화 동일 · 다른 문구 무변", () => {
  const src = "일정 3개 · 장소 10곳 · 보관함 1개를 백업했어요 · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요";
  const glued = glueToastWords(glueToastDots(src));
  ok(glued.includes(`숙소${NBSP}비번`), "'숙소 비번' 이 nbsp 로 안 묶였다");
  ok(!/숙소 비번/.test(glued), "일반 공백 '숙소 비번' 이 남았다");
  ok(glued.replace(/\u00A0/g, ' ') === src, '글자·문장이 원문과 달라졌다');
  ok(glued.includes(`백업했어요${NBSP}· 숙소${NBSP}비번·예약번호가`), 'glueToastDots→glueToastWords 순서 결과가 다르다');
  ok(!canStartLineWithDot(glued), "'·' 앞에 줄바꿈 자리가 남았다");
  const other = '준비물에서 삭제했어요 · 렌터카 예약 확인';
  ok(glueToastWords(other) === other, "'숙소 비번' 없는 문구가 바뀌었다");
  ok(glueToastWords('숙소 비번·예약번호') === `숙소${NBSP}비번·예약번호`, '복합어 단독 치환 실패');
  return `glueToastWords nbsp · 정규화 동일 · canStartLineWithDot false`;
});

await check('②-1 Toast.tsx wrap 알약 — glueToastWords(glueToastDots(message)) 적용 · 한 줄 상단 알약은 원문 truncate 유지', () => {
  const src = code('src/components/ui/Toast.tsx');
  ok(src.includes('import { glueToastDots, glueToastWords } from'), 'glueToastWords import 없음');
  ok(src.includes("toast.placement === 'top' && !toast.wrap ? toast.message : glueToastWords(glueToastDots(toast.message))"), 'wrap glue 순서 없음');
  ok(src.includes("? toast.message : glueToastWords"), '상단 한 줄 알약은 원문이어야 한다');
  return 'wrap = glueToastWords(glueToastDots(message)) · truncate 알약 원문';
});

await check('③ SettingsScreen — 백업 성공 토스트 topOffset LAYOUT.toastTopOffsetAboveBanner · 배지 me-last-backup · 문구 유지', () => {
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes("import { LAYOUT } from '../lib/layout';"), 'LAYOUT import 없음');
  ok(ss.includes("{ duration: 5200, placement: 'top', wrap: true, hint: false, topOffset: LAYOUT.toastTopOffsetAboveBanner },"), '백업 토스트 topOffset 옵션 없음');
  ok((ss.match(/placement: 'top', wrap: true/g) ?? []).length === 1, '상단 wrap 토스트가 백업 성공 외에도 붙었다');
  ok(ss.includes('보관함 ${result.boards}개를 백업했어요`') && ss.includes('숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요'), '백업 문구가 바뀌었다');
  ok(ss.includes('setLastBackupAt(readLastBackupAt());') && ss.includes('data-testid="me-last-backup"'), '배지 갱신/표시가 사라졌다');
  ok(ss.includes("data-testid=\"me-storage-note\"") && ss.includes("지우기: 브라우저 설정 › 사이트 데이터 삭제"), '지우기 요약 줄이 사라졌다');
  ok(ss.includes('data-testid="guest-save-warning"'), '접힌 경고 배너가 사라졌다');
  return 'topOffset aboveBanner 8 · 5200ms · 배지·문구·배너·지우기 줄 유지 · 1곳만';
});

await check('④ 버전 0.8.202 (v23.202) · SW moaplan-v23.202 · 스크립트 등록 · 20r8 1,900(0x20a8 · 누적 15,200) / 33r2 180(0x33a2 · 누적 360)', () => {
  ok(APP_VERSION === '0.8.202' && BUILD_TAG === 'v23.202' && APP_VERSION_LABEL === '0.8.202 (v23.202)' && SW_CACHE_VERSION === 'moaplan-v23.202', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.202', 'package.json 버전');
  ok(pkg.scripts['verify:v23202:unit'] && pkg.scripts['verify:v23202'] && pkg.scripts['v23202-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.202'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b8-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 8 && r20.seed === 0x20a8 && new Set(r20.ids).size === 1900, `round20b8 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b5-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b6-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b7-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b8 가 1~7차 표본과 겹친다');
  const union20 = new Set([...prev, ...r20.ids]);
  ok(union20.size === 15200, `단위 누적 합집합 ${union20.size} ≠ 15200`);
  const r33 = JSON.parse(read('qa-results/a10-r33b2-ids.json'));
  ok(r33.size === 180 && r33.round === 33 && r33.batch_no === 2 && r33.seed === 0x33a2 && new Set(r33.ids).size === 180, `a10-r33b2 표본 이상 ${r33.size}/${r33.round}/${r33.seed}`);
  const prev33 = new Set(JSON.parse(read('qa-results/a10-r33b1-ids.json')).ids);
  ok(r33.ids.every((id: string) => !prev33.has(id)), 'a10-r33b2 가 33r1 과 겹친다');
  ok(new Set([...prev33, ...r33.ids]).size === 360, 'A10 33라운드 누적 합집합 360 아님');
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r33.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r33b2 에 풀 밖 id 가 있다');
  ok(r33.halves?.chunk1 === 91 && r33.halves?.chunk2 === 89, '33r2 청크 91+89 아님');
  return '0.8.202 (v23.202) · round20b8 1,900(0x20a8 · 누적 15,200) · a10-r33b2 180(0x33a2 · 91+89 · 누적 360)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.202 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
