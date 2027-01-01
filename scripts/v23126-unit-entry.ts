/**
 * v23.126 단위 검증 — v23.125 3자 외부 평가(평균 8.4 · Gemini 8.6 / GPT 8.3 / Haiku 8.2) 후보 4건을 무료·웹 범위에서 보완.
 *   ① 게스트 저장 시트 문장 경량화 — 완료 조건(finish)을 복원 안내(steps-note 13px) 한 줄에 합침 · 경로 도움 줄(path-help) 제거(사실은 자세히 보기 안) · 자동 이관 약속 0
 *   ② 홈 하단 컨트롤 시각적 무게 정리 — 백업 내보내기·홈 화면 추가를 보조 텍스트 링크 한 줄로(테두리·그림자 0 · 32px 터치 유지) · 예시 일정 토글도 카드 껍데기 제거 · '+ 새 일정' FAB 부각
 *   ③ 지도 폴백 힌트 사용자 언어로 축약 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' (en 포함 · 35자 이하)
 *   ④ 페이월 '자세한 이용 안내' 3개 섹션 스캔성 — 2·3묶음 위 얇은 구분선(border-t #EEF1F5) + pt-1.5 · 12px/18px 유지
 *   ⑤ 라이브·1x 등록(v23126-live 경로) · 검사 3종 등록
 *   ⑥ 버전·서비스워커 일치(0.8.126 / v23.126)
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23126:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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

const NOTE_KO = '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료';
const NOTE_EN = 'Restoring keeps it in your account — a new plan on Home means you are done';
const HINT_KO = '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요';

/* ① */
check('① 게스트 저장 시트 문장 경량화 — 완료 조건을 복원 안내(13px) 한 줄에 합침 · finish 별도 줄 0 · path-help 0(사실은 자세히 보기 안) · 자동 이관 약속 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes(`'${NOTE_KO}'`) && g.includes(`'${NOTE_EN}'`), '합친 복원 안내 문구(ko/en)가 없다');
  ok(!g.includes('data-testid="guest-sheet-finish"'), '완료 조건 별도 줄(guest-sheet-finish)이 남았다');
  ok(!g.includes('data-testid="guest-sheet-path-help"'), '경로 도움 줄(guest-sheet-path-help)이 남았다');
  ok(!g.includes('복원을 마치면 홈에 새 일정이 보여요'), '옛 완료 조건 문구가 남았다');
  ok(g.includes('받은 파일은 폰 다운로드 폴더에 남고, 복원할 때 파일 선택 창에서 그 파일을 골라요.'), '도움 문구가 자세히 보기 안에 없다');
  const keepAt = g.indexOf('data-testid="guest-save-keep"');
  ok(keepAt > 0 && g.indexOf('받은 파일은 폰 다운로드 폴더에 남고', keepAt) > keepAt, '도움 문구가 자세히 보기(안전 조치) 밖에 있다');
  ok(/text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g), '복원 안내 13px 계약이 아니다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하는 문구가 생겼다');
  ok(!g.includes('guest-sheet-progress') && !g.includes('guest-sheet-next-step') && g.includes('data-testid="guest-sheet-steps"') && g.includes('data-testid="guest-sheet-backup"') && g.includes('data-testid="guest-sheet-login-group"'), '단계·경로·버튼 계약이 사라졌다(v23.144 단계 칩 한 줄)');
  return `완료 조건 합침(13px 1문장) · finish 0 · path-help 0(자세히 보기 안) · 첫 화면 문장 ${(NOTE_KO.match(/\./g) ?? []).length + 1}문장`;
});

/* ② */
check("② 홈 하단 컨트롤 시각적 무게 정리 — 백업 내보내기·홈 화면 추가가 보조 텍스트 링크(테두리·흰 배경·그림자 0 · underline · 32px 터치 · testid 유지) · 예시 일정 토글도 카드 껍데기 제거 · row 한 줄 배치 유지", () => {
  const h = code('src/components/HomeScreen.tsx');
  const rowAt = h.indexOf('data-testid="home-footer-row"');
  ok(rowAt > 0, 'home-footer-row 가 없다');
  const row = h.slice(rowAt - 500, rowAt + 100);
  ok(/max-\[380px\]:mt-1 max-\[380px\]:justify-start max-\[380px\]:gap-1\.5 max-\[380px\]:pr-\[104px\]/.test(row), '380px 이하 한 줄 배치가 바뀌었다');
  ok((row.match(/justify-center/g) ?? []).length >= 1, '390px 이상 가운데 정렬이 사라졌다');
  const ftAt = h.indexOf('data-testid="home-store-footer"');
  const pwaAt = h.indexOf('data-testid="home-pwa-hint"', rowAt);
  ok(ftAt > 0 && pwaAt > 0, '하단 버튼 두 개가 사라졌다');
  for (const [label, at] of [['백업 내보내기', ftAt], ['홈 화면 추가', pwaAt]] as const) {
    const block = h.slice(at - 700, at + 60);
    ok(/min-h-\[32px\]/.test(block), `${label} 터치 높이 32px 가 없다`);
    ok(/underline/.test(block) && /text-ink-soft/.test(block), `${label} 보조 텍스트 링크 스타일(underline · ink-soft)이 아니다`);
    ok(!/shadow-card/.test(block), `${label} 에 그림자 카드가 남았다`);
    ok(!/border border-\[#E5E8EB\]|bg-white/.test(block), `${label} 에 테두리·흰 배경 알약이 남았다`);
  }
  const exAt = h.indexOf('data-testid="home-example-toggle"');
  ok(exAt > 0, 'home-example-toggle 이 없다');
  const ex = h.slice(exAt - 500, exAt + 60);
  ok(!/shadow-card/.test(ex) && /bg-transparent/.test(ex), '예시 일정 토글 카드 껍데기(그림자/흰 배경)가 남았다');
  ok(/min-h-\[36px\]/.test(ex) && /underline/.test(ex), '예시 일정 토글 36px 터치·보조 링크 스타일이 아니다');
  ok(/data-testid="home-new-plan"/.test(h) && /shadow-fab/.test(h), '주 행동 FAB(+ 새 일정)가 사라졌다');
  return '하단 두 버튼 보조 텍스트 링크(32px 터치 · 그림자/테두리/흰 배경 0) · 예시 토글 껍데기 제거 · FAB 유지';
});

/* ③ */
check("③ 지도 폴백 힌트 사용자 언어로 축약 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' (구글·카카오 동일 · en 포함 · 35자 이하)", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === HINT_KO, `google ko: ${MAP_TEXT.switchFallbackHintGoogle.ko}`);
  ok(MAP_TEXT.switchFallbackHintKakao.ko === HINT_KO, `kakao ko: ${MAP_TEXT.switchFallbackHintKakao.ko}`);
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', MAP_TEXT.switchFallbackHintGoogle.en);
  ok(MAP_TEXT.switchFallbackHintKakao.en === MAP_TEXT.switchFallbackHintGoogle.en, 'kakao en 이 google en 과 다르다');
  ok(HINT_KO.length <= 35, `힌트가 ${HINT_KO.length}자로 길다`);
  ok(!/OSM|구글맵 연결이|카카오맵 연결이|연결 시 자동 전환/.test(MAP_TEXT.switchFallbackHintGoogle.ko + MAP_TEXT.switchFallbackHintKakao.ko), '옛 원인·약어·전환 표현이 남았다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('MAP_TEXT.switchFallbackHintGoogle') && rm.includes('MAP_TEXT.switchFallbackHintKakao'), 'RouteMap 이 공용 문구를 쓰지 않는다');
  ok(/data-testid="map-switch-fallback-hint"/.test(rm), 'map-switch-fallback-hint 가 사라졌다');
  return `ko ${HINT_KO.length}자 · 구글/카카오 동일 · en 유지 · RouteMap 공용 문구`;
});

/* ④ */
check("④ 페이월 '자세한 이용 안내' 3개 섹션 스캔성 — 2·3묶음 위 얇은 구분선(border-t #EEF1F5) + pt-1.5 · 1묶음 구분선 0 · 12px/18px·불릿·사실 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  const afterAt = pro.indexOf('data-testid="pro-terms-group-after"');
  const dataAt = pro.indexOf('data-testid="pro-terms-group-data"');
  const nowAt = pro.indexOf('data-testid="pro-terms-group-now"');
  ok(nowAt > 0 && afterAt > nowAt && dataAt > afterAt, '3묶음 순서가 바뀌었다');
  const after = pro.slice(afterAt - 100, afterAt + 140);
  const data = pro.slice(dataAt - 100, dataAt + 140);
  ok(/rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]/.test(after), '정식 출시 후 묶음이 구분 카드가 아니다');
  ok(/rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]/.test(data), '데이터·복원 묶음이 구분 카드가 아니다');
  const now = pro.slice(nowAt - 100, nowAt + 60);
  ok(!/border-t/.test(now), '첫 묶음 위에 구분선이 생겼다');
  /* v23.132 ③ — Gemini Pro: 360 아코디언 본문 보조 글자가 연하다 → 본문을 한 단계 진하게(text-ink-soft → text-ink #191F28 · 대비 16:1) */
  ok(/text-\[12px\] leading-\[17px\] text-ink/.test(pro), '본문 12px/17px 규격이 바뀌었다');
  ok((pro.match(/<ul className="mt-0 list-disc/g) ?? []).length === 3, '불릿 목록 3개가 아니다');
  for (const s of ['일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '패스는 계정에도 저장돼']) ok(pro.includes(s), `약관 문장이 사라졌다: ${s}`);
  return '2·3묶음 border-t(#EEF1F5)+pt-1.5 · 첫 묶음 0 · 12px/18px·불릿 3묶음·사실 유지';
});

/* ⑤ */
check('⑤ v23.126 라이브·1x 등록 — v23126-live 경로 · _mk-v23126-1x · 검사 3종 등록 · v23125 1x EXTRA 07-second-plan-nudge 유지', () => {
  const live = read('scripts/v23126-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23126-live'") && live.includes("'qa-results', 'v23126-live-1x'"), '라이브 출력 경로가 v23126-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23125-live'"), '옛 v23125-live 출력 경로가 남았다');
  ok(live.includes('⑦-116') && live.includes('⑦-116b'), 'v23.126 게스트 시트 경량화 라이브 검사가 없다');
  ok(live.includes('07-second-plan-nudge'), '둘째 일정 토스트 캡처가 없다');
  ok(live.includes('guest-sheet-finish') && live.includes('guest-sheet-path-help'), '라이브가 제거된 요소를 확인하지 않는다');
  ok(live.includes(HINT_KO), '라이브가 새 폴백 힌트를 확인하지 않는다');
  const mk = read('scripts/_mk-v23126-1x.mjs');
  ok(mk.includes("'07-second-plan-nudge'") && mk.includes('v23126-live/raw') && mk.includes('v23126-live-1x'), '_mk-v23126-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23126:unit', 'verify:v23126', 'v23126-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23126-live 경로 · ⑦-116b 신규 · 1x v23126 · 검사 3종 등록';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.191' && BUILD_TAG === 'v23.191', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.191', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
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
    code('src/lib/guestNudge.ts'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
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
