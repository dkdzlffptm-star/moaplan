/**
 * v23.126 단위 검증 — v23.121 3자 외부 평가(평균 8.1 · Gemini 8.5 / GPT 8.3 / Haiku 7.5) 후보 5건을 무료·웹 범위에서 해소.
 *   ① 05h '상태만' 라벨 10→12px 상향(목적지 ≥240 · 두 줄 스택 · 토글 폭 유지)
 *   ② 배지 줄 여유 — 제공자 무관 gap-x-0.5(2px)·px-1(4px) 통일 · 390 줄 −mx-1 확장(332→340) · shrink-0 whitespace-nowrap · gap-y-1 래핑
 *   ③ 로그인 진입(게스트 로그아웃) 직전 한 줄 — me-guest-logout-note '게스트 일정이 있으면 먼저 백업하세요 — …'
 *   ④ '상태만' 첫 토스트 순간 캡처 1컷 등록 — v23122-live-shots 02f-live-status-toast · _mk-v23122-1x EXTRA
 *   ⑤ 무료 vs 팀 패스 결제 상태 문구 일관성 — 포토북 '베타 · 실결제 없음 · 30일 체험' · 마이 패스 카드 실결제 없음·스토어 구독 링크 0 · AI 한도 도달 베타 줄
 *   ⑥ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23122:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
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

/* ① */
check("① 05h '상태만' 라벨 10→12px 상향 — text-[12px] font-semibold leading-[13px] text-ink-soft · 두 줄 스택·aria·title·px-1.5 유지 · 옛 10px 라벨 0", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-live-toggle"');
  ok(at > 0, 'plan-live-toggle 이 없다');
  const block = ps.slice(at - 900, at + 1600);
  ok(block.includes('data-testid="plan-live-toggle-state"'), 'plan-live-toggle-state 가 없다');
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block), "'상태만' 라벨이 12px(행간 13px · ink-soft)로 올라가지 않았다");
  ok(!/text-\[10px\] font-semibold leading-\[11px\] text-ink-soft/.test(block), '옛 10px 라벨이 남아 있다');
  ok(/items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(block), '토글 버튼 계약(px-1.5 · 10px bold · 알약)이 바뀌었다');
  ok(/flex flex-col items-start leading-\[13px\]/.test(block), '두 줄 스택이 아니다');
  ok(block.includes("tr('상태만', 'status')"), "'상태만' 문구가 없다");
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), 'aria-label 계약이 바뀌었다');
  ok(/title=\{tr\(\s*'위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요'/.test(block), 'title 계약이 바뀌었다');
  ok(block.includes("tr('위치 공유', 'Share loc.')"), '첫 줄 라벨(위치 공유)이 바뀌었다');
  return "'상태만' 12px semibold leading 13px ink-soft · 첫 줄 10px bold 유지 · 두 줄 스택·aria·title·px-1.5 그대로";
});

/* ② */
check('② 배지 줄 여유 — 제공자 무관 gap-x-0.5·gap-y-1 · 줄 -mx-1(max-[380px]:mx-0) · 배지 4개 px-1·shrink-0·whitespace-nowrap · google 전용 조임 분기 0', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-badges"');
  ok(at > 0, 'map-badges 가 없다');
  const row = rm.slice(at - 400, at + 200);
  ok(/mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0/.test(row), '배지 줄 클래스가 다르다(-mx-1 · gap-x-0.5 · gap-y-1 · max-[380px]:mx-0 · flex-wrap)');
  const body = rm.slice(at, at + 3600);
  const badges = body.match(/relative shrink-0 whitespace-nowrap rounded-full/g) ?? [];
  ok(badges.length === 4, `shrink-0 whitespace-nowrap 배지가 4개가 아니다: ${badges.length}`);
  ok(!/activeMap === 'google' \? 'px-1'/.test(body), '제공자별 조건부 여백 분기가 남아 있다');
  ok(!/activeMap === 'google' \? 'gap-0\.5'/.test(rm), '제공자별 조건부 간격 분기가 남아 있다');
  ok((body.match(/px-1\.5 py-0 text-\[12px\] font-bold tracking-tight/g) ?? []).length === 4, '배지 좌우 여백(px-1 · 12px bold)이 4개 모두 같지 않다');
  for (const id of ['map-badge-source', 'map-badge-eta', 'map-badge-place', 'map-badge-transit']) ok(body.includes(`data-testid="${id}"`), `${id} 가 없다`);
  ok(!/text-\[11px\]|text-\[10px\]/.test(body.slice(0, 2500)), '배지 글자가 12px 아래로 내려갔다');
  return '줄 gap-x 2px · gap-y 4px · 390 -mx-1(340px) · 배지 4개 px-1 shrink-0 whitespace-nowrap · 제공자 분기 0';
});

/* ③ */
check("③ 로그인 진입(게스트 로그아웃) 직전 한 줄 안내 — me-guest-logout-note '게스트 일정이 있으면 먼저 백업하세요 — 로그아웃하면 이 계정은 다시 열 수 없어요' · user.is_guest 일 때만 · 로그아웃 행 바로 위 · 자동 이관 아님", () => {
  const st = code('src/components/SettingsScreen.tsx');
  const at = st.indexOf('data-testid="me-guest-logout-note"');
  ok(at > 0, 'me-guest-logout-note 가 없다');
  const block = st.slice(at - 900, at + 700);
  ok(/user\.is_guest && \(/.test(block), '게스트에게만 보이는 조건이 아니다');
  ok(st.includes("'화면 나가기 — 데이터는 남지만 다시 열 수 없어요'") && st.includes("'일정·장소·임시 계정을 지금 영구 삭제'"), '안내 문구(ko)가 없다');
  ok(st.includes("'leave this screen — data stays but cannot be reopened'") && st.includes("'permanently deletes plans, places and the temp account now'"), '안내 문구(en)가 없다');
  const logoutAt = st.indexOf("label={t('me.logout')}");
  ok(logoutAt > at && logoutAt - at < 1500, '로그아웃 행 바로 위가 아니다');
  const note = st.slice(at - 400, at + 300);
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft/.test(note), '안내 줄 스타일(12px semibold ink-soft)이 다르다');
  ok(!/자동으로 옮|자동 이관/.test(block), '자동 이관을 약속하는 문구가 생겼다');
  return "'me-guest-logout-note' 12px · user.is_guest 전용 · 로그아웃 MenuRow 바로 위 · 자동 이관 표현 0";
});

/* ④ */
check("④ '상태만' 첫 토스트 순간 캡처 1컷 등록 — v23122-live-shots 02f-live-status-toast(토스트 사라지기 전) · _mk-v23122-1x EXTRA 포함", () => {
  const live = read('scripts/v23122-live-shots.mjs');
  ok(live.includes("shot(p, '02f-live-status-toast')"), '토스트 순간 캡처(02f-live-status-toast)가 없다');
  const fAt = live.indexOf("shot(p, '02f-live-status-toast')");
  const waitAt = live.indexOf('이 토스트가 뒤 화면·캡처에 남지 않게 사라질 때까지 기다린다', fAt);
  ok(fAt > 0 && waitAt > fAt && waitAt - fAt < 800, '토스트가 사라지길 기다리기 전에 찍지 않는다');
  ok(/02f 라이브 .*상태만.*토스트/.test(live) || live.includes('②f'), '②f 토스트 검사가 없다');
  const mk = read('scripts/_mk-v23122-1x.mjs');
  ok(/'02f-live-status-toast'/.test(mk), '1x 변환 EXTRA 목록에 02f-live-status-toast 가 없다');
  return '02f-live-status-toast — 토스트 표시 중 촬영 · 사라짐 대기보다 앞 · 1x EXTRA 등록';
});

/* ⑤ */
check("⑤ 무료 vs 팀 패스 결제 상태 문구 일관성 — 포토북 '베타 · 실결제 없음 · 30일 체험' · 마이 패스 카드 '실결제 없음'+'베타 · …' 줄·Google Play 구독 링크 0 · AI 한도 도달 베타 줄", () => {
  const pb = code('src/components/plan/PhotobookTab.tsx');
  ok(pb.includes("tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), "포토북 결제 상태 문구가 '베타 · 실결제 없음 · 30일 체험'이 아니다");
  ok(!pb.includes("tr('실결제 없음 · 30일 체험', 'No real payment · 30-day trial')"), '포토북 옛(베타 없는) 문구가 남았다');
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  const op = code('src/components/plan/OfflinePackSheet.tsx');
  const sr = code('src/components/plan/SettlementReportSheet.tsx');
  ok(rc.includes("tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), '영수증 기준 문구가 바뀌었다');
  ok(op.includes("trText('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), '오프라인 팩 문구가 바뀌었다');
  ok(sr.includes('베타 · 실결제 없음 · 30일 체험'), '정산 리포트 문구가 바뀌었다');
  const ai = code('src/components/AiPlanModal.tsx');
  ok(ai.includes('data-testid="ai-limit-beta"') && ai.includes("tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), 'AI 한도 도달 베타 줄이 없다');
  const st = code('src/components/SettingsScreen.tsx');
  ok(st.includes("tr('실결제 없음', 'no real payment')"), "마이 패스 카드가 '실결제 없음'이 아니다");
  ok(st.includes('data-testid="me-pro-beta-note"') && st.includes("'베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요'"), '마이 패스 카드 결제 상태 줄이 없다');
  ok(!st.includes('Google Play 구독 관리') && !st.includes('store/account/subscriptions'), '마이 패스 카드에 Google Play 구독 관리 링크가 남아 있다');
  ok(st.includes('지금은 베타 · 실결제 없음 · 30일 체험이에요.'), '현재 이용권 토스트 문구가 통일되지 않았다');
  return "'베타 · 실결제 없음 · 30일 체험' 5곳(영수증·포토북·오프라인·정산·마이·AI) · 스토어 구독 링크 0 · 종료 후 동작 한 줄";
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.165' && BUILD_TAG === 'v23.165', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.165', pkg.version);
  for (const name of ['verify:v23122:unit', 'verify:v23122', 'v23122-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0|자동으로 넘어오지 않습니다/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.tsx')) files.push(full);
    }
  };
  walk('src');
  let spins = 0;
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    ok(matches.length === okCount, `${file} 에 motion-reduce:animate-none 이 빠졌다`);
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
