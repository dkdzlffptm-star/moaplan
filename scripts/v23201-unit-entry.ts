/**
 * v23.202 단위 검증 — 모아플랜 디자인·UI 개편 68탄(v23.202 · 무료·웹 · 목표 9.5).
 *   ① 준비물 탭 상단 '0 / 7 완료' 잘림 해소 — 일회성 '위치 공유' 말풍선(live-hint)은 일정 탭(timeline) 전용으로 좁히고,
 *      ChecklistTab 컨테이너에 sticky 헤더(약 104px)만큼 scroll-mt 를 둔다(진행 카드 data-testid="checklist-progress").
 *   ② 06a 백업 성공 토스트를 상단 알약(placement:'top' · wrap 2줄 · hint false)으로 올려 06a 카드 버튼 줄을 덮지 않는다 —
 *      Toast.tsx 에 wrap 옵션(기본 false: 기존 상단 알약 한 줄 truncate 그대로 · wrap 도 glueToastDots 적용 · rounded-2xl).
 *   ③ 17 배너 펼침 알약 — 1행은 '카카오는 1→2→3' 으로 끝나고 행말 '·' 가 없다(두 줄 block span 유지).
 *   ④ 버전 0.8.202 (v23.202) · SW moaplan-v23.202 · 스크립트 등록 · 단위 20라운드 7차(1,900 · 0x20a7 · 1~6차 11,400 제외) /
 *      A10 33라운드 1차(180 · 0x33a1 · 새 순환 전체 1,004 에서 180).
 *
 *   npm run verify:v23201:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { glueToastDots } from '../src/lib/toastText';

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

await check("① live-hint 는 일정 탭 전용 — 조건 {liveHintOpen && subTab === 'timeline' && !compactTop && !(landmarkFollowUp && dayItems.length > 0) && !guestStripShown && (", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/\{liveHintOpen && subTab === 'timeline' && !compactTop && !\(landmarkFollowUp && dayItems\.length > 0\) && !guestStripShown && \(/.test(ps), 'live-hint 조건이 일정 탭 전용이 아니다');
  ok(!/!\(guestStripShown && subTab === 'timeline'\)/.test(ps), '옛 게스트 띠 조건이 남았다');
  ok(/data-testid="live-hint"/.test(ps) && /onClick=\{dismissLiveHint\}/.test(ps), 'live-hint 렌더·닫기 유지가 깨졌다');
  ok(/const guestStripShown = guestFirstSaveStrip\(user\.is_guest, items, \{/.test(ps), 'guestStripShown 계산이 바뀌었다');
  /* 타임라인 안에서 게스트 띠가 우선(띠를 닫으면 말풍선 복귀)은 !guestStripShown 으로 그대로다. */
  ok(ps.includes("subTab === 'timeline' && !compactTop"), '타임라인 전용 조건이 없다');
  return 'liveHintOpen && subTab === timeline && !compactTop && !landmark && !guestStripShown · 닫기 유지';
});

await check('①-1 ChecklistTab — 진행 카드 checklist-progress · 컨테이너 scroll-mt(env(safe-area-inset-top)+104px) · undo slack 유지', () => {
  const ck = read('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes('data-testid="checklist-progress"'), '진행 카드 testid 없음');
  ok(ck.includes('scroll-mt-[calc(env(safe-area-inset-top,0px)+104px)]'), 'scroll-mt 클래스 없음');
  ok(/scroll-mt-\[calc\(env\(safe-area-inset-top,0px\)\+104px\)\] space-y-3 \$\{pendingIds\.length > 0 \? 'pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+120px\)\]' : 'pb-4'\}/.test(ck), 'scroll-mt·pb·slack 순서가 바뀌었다');
  ok(/data-testid="checklist-progress">\s*\n\s*<div className="flex items-end justify-between">/.test(ck), 'checklist-progress 가 진행 카드 div 가 아니다');
  ok(ck.includes(' / {list.length} 완료'), '완료 문구가 바뀌었다');
  return 'checklist-progress 카드 · scroll-mt env(safe)+104 · pb 120/slack 유지';
});

await check("② Toast.tsx — wrap 옵션(기본 false: top truncate 유지) · wrap 상단 알약 rounded-2xl·두 줄·glueToastDots · show 가 wrap 전달", () => {
  const src = code('src/components/ui/Toast.tsx');
  ok(/wrap\?: boolean;/.test(src), 'wrap 옵션 없음');
  ok(src.includes('wrap: options.wrap') && src.includes('wrap?: boolean;'), 'show 가 wrap 을 싣지 않는다');
  /* v23.202 ① 계약 갱신 — wrap 알약은 py-1.5·leading-[18px](360 3줄도 배너 제목 위에서 끝나게 압축). */
  ok(src.includes("toast.wrap\n                  ? 'max-w-full rounded-2xl px-3.5 py-1.5 text-[13px] font-bold leading-[18px] shadow-md'\n                  : 'max-w-full rounded-full px-3.5 py-2 text-[13px] font-bold shadow-md'"), 'wrap 상단 알약 모서리 클래스 없음');
  ok(src.includes("toast.placement === 'top' && !toast.wrap ? 'min-w-0 truncate' : 'min-w-0 break-keep text-balance'"), 'wrap span 클래스 없음');
  ok(src.includes("toast.placement === 'top' && !toast.wrap ? toast.message : glueToastWords(glueToastDots(toast.message))"), 'wrap 메시지 glue 없음');
  ok(src.includes("toast.tone === 'success'"), 'success 톤 유지');
  const gm = glueToastDots('일정 3개 · 장소 10곳 · 보관함 1개를 백업했어요 · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요');
  ok(gm.includes('백업했어요' + String.fromCharCode(0xa0) + '· 숙소') && !gm.includes(' · '), 'wrap 토스트 glue 결과 이상');
  return 'wrap 옵션 · rounded-2xl 2줄 · glue 적용 · 일반 top truncate 유지';
});

await check("②-1 SettingsScreen — 백업 성공 토스트 상단 알약(placement:'top' · wrap:true · hint:false · 5200ms) · 배지 me-last-backup 유지", () => {
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes("{ duration: 5200, placement: 'top', wrap: true, hint: false, topOffset: LAYOUT.toastTopOffsetAboveBanner },"), '백업 토스트 옵션이 상단 wrap 이 아니다');
  ok(ss.includes('보관함 ${result.boards}개를 백업했어요`'), '백업 성공 문구가 바뀌었다');
  ok(ss.includes('숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요'), '민감정보 경고 꼬리가 없다');
  ok(ss.includes('setLastBackupAt(readLastBackupAt());') && ss.includes('data-testid="me-last-backup"'), '배지 갱신/표시가 사라졌다');
  /* 백업 성공 토스트에만 붙었는지(다른 토스트는 그대로) */
  ok((ss.match(/placement: 'top', wrap: true/g) ?? []).length === 1, '상단 wrap 토스트가 백업 성공 외에도 붙었다');
  return "백업 토스트 top+wrap+hint:false · 5200ms · 문구·배지 유지 · 1곳만";
});

await check("③ 17 배너 펼침 알약 — 1행 '아래 '백업·복원'에서 — 카카오는 1→2→3' (행말 '·' 없음) / 2행 'Google은 백업 없이 1탭' 두 줄 block span", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr(\"아래 '백업·복원'에서 — 카카오는 1→2→3\", \"In 'Backup & restore' below — Kakao 1→2→3\")"), '1행 문구가 없다');
  ok(ss.includes("tr('Google은 백업 없이 1탭', 'Google one tap, no backup')"), '2행 문구가 없다');
  ok(!ss.includes('카카오는 1→2→3 ·'), "행말 '·'가 남았다");
  const at = ss.indexOf("아래 '백업·복원'에서 — 카카오는 1→2→3");
  const block = ss.slice(at - 400, at + 500);
  ok((block.match(/className="block"/g) ?? []).length >= 2, '두 줄 block span 이 아니다');
  return "카카오는 1→2→3 / Google은 백업 없이 1탭 (행말 '·' 0 · block 2줄)";
});

await check('④ 버전 0.8.202 (v23.202) · SW moaplan-v23.202 · 스크립트 등록 · 20r7 1,900(0x20a7) / 33r1 180(0x33a1)', () => {
  ok(APP_VERSION === '0.8.202' && BUILD_TAG === 'v23.202' && APP_VERSION_LABEL === '0.8.202 (v23.202)' && SW_CACHE_VERSION === 'moaplan-v23.202', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.202', 'package.json 버전');
  ok(pkg.scripts['verify:v23201:unit'] && pkg.scripts['verify:v23201'] && pkg.scripts['v23201-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.202'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b7-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 7 && r20.seed === 0x20a7 && new Set(r20.ids).size === 1900, `round20b7 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b5-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b6-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b7 가 1~6차 표본과 겹친다');
  const union20 = new Set([...prev, ...r20.ids]);
  ok(union20.size === 13300, `단위 누적 합집합 ${union20.size} ≠ 13300`);
  const r33 = JSON.parse(read('qa-results/a10-r33b1-ids.json'));
  ok(r33.size === 180 && r33.round === 33 && r33.batch_no === 1 && r33.seed === 0x33a1 && new Set(r33.ids).size === 180, `a10-r33b1 표본 이상 ${r33.size}/${r33.round}/${r33.seed}`);
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r33.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r33b1 에 풀 밖 id 가 있다');
  ok(r33.halves?.chunk1 === 91 && r33.halves?.chunk2 === 89, '33r1 청크 91+89 아님');
  return '0.8.202 (v23.202) · round20b7 1,900(0x20a7 · 누적 13,300) · a10-r33b1 180(0x33a1 · 91+89)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.202 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
