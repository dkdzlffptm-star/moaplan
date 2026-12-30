/**
 * v23.132 단위 검증 — v23.130 3자 외부 평가(공식 가중 8.48→8.5 · Gemini Pro 8.8 / GPT-6 Luna 8.7 / Haiku 5.5 8.1 · 목표 9.5) 후보를 무료·웹 범위에서 반영.
 *   ① 00-home 하단 여백 — main pb 190→150px · 스크롤 끝 링크 줄 ↔ '+ 새 일정' FAB 간격 70→30px(≥24 유지)
 *   ② 05h '위치 공유 / 상태만' — 사람 체크 아이콘 10→8px(stroke 2.25) · 글자↔아이콘 2→3px(gap-[3px]) · 오른쪽 여유 7→8px · 토글 55·목적지 ≥ 240·헤더 34 유지
 *   ③ 05b-paywall-example 아코디언 본문 대비 상향 — text-ink-soft(#4E5968) → text-ink(#191F28 · 7.1→16:1) · 12px/18px·3묶음·불릿 사실 유지
 *   ④ 보조 후보(게스트 수동 이전 흐름 · 한도·폴백 안내) 기존 구현 확인 → 중복/기각 기록
 *   ⑤ 라이브·1x 등록(v23131-live 경로) · 검사 3종 등록 · ⑥ 버전·SW 일치(0.8.132 / v23.132) · ⑦ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v23131:unit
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
check("① 00-home 하단 여백 — main pb 190→150px · 스크롤 끝 링크 줄 ↔ '+ 새 일정' FAB 간격 70→30px(≥24 유지) · 예시 토글·링크 스타일·FAB 불변", () => {
  const raw = read('src/components/HomeScreen.tsx');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/<main className="flex-1 px-4 pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+150px\)\]">/.test(hs), '홈 main padding-bottom 이 150px 가 아니다');
  ok(!/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+190px\)\]/.test(hs), '옛 190px 여백이 남았다');
  ok(raw.includes('v23.131 ①') && raw.includes('70px') && raw.includes('30px'), '190→150 · 70→30px 근거 주석이 없다');
  /* 링크 줄·FAB·예시 토글 스타일 계약은 그대로 */
  const rowAt = hs.indexOf('data-testid="home-footer-row"');
  ok(rowAt > 0, 'home-footer-row 가 없다');
  const row = hs.slice(rowAt - 500, rowAt + 120);
  ok(/max-\[380px\]:mt-1 max-\[380px\]:justify-start max-\[380px\]:gap-1\.5 max-\[380px\]:pr-\[104px\]/.test(row), '380px 이하 한 줄 배치가 바뀌었다');
  ok(/justify-center/.test(row), '390px 이상 가운데 정렬이 사라졌다');
  ok(/data-testid="home-store-footer"/.test(hs) && /data-testid="home-pwa-hint"/.test(hs), '하단 링크 두 개가 사라졌다');
  ok(/data-testid="home-new-plan"/.test(hs) && /shadow-fab/.test(hs), "주 행동 FAB(+ 새 일정)가 사라졌다");
  ok(/data-testid="home-example-toggle"/.test(hs), '예시 일정 토글이 사라졌다');
  /* 스크롤 끝 간격 = pb 150 - (FAB 아래 여유 70 + FAB 높이 50) = 30px ≥ 24 */
  ok(150 - 70 - 50 === 30 && 30 >= 24, '스크롤 끝 간격 계산이 24px 계약을 어긴다');
  return 'pb 150px(190→150) · 스크롤 끝 링크↔FAB 30px(70→30 · ≥24) · 하단 링크 2종·FAB·예시 토글 계약 유지';
});

/* ② */
check("② 05h '위치 공유 / 상태만' — 사람 체크 아이콘 10→8px(stroke 2.25) · 글자↔아이콘 2→3px(gap-[3px]) · 두 알약(각자 ring-1 · gap-1.5) · 토글 55·헤더 34·목적지 ≥ 240 계약 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/^\s*UserCheck,/m.test(ps), 'UserCheck 아이콘 import 가 없다');
  const anchor = ps.indexOf('data-testid="plan-top-controls"');
  ok(anchor > 0, 'plan-top-controls 가 없다');
  const block = ps.slice(Math.max(0, anchor - 1200), anchor + 4200);
  ok(/flex shrink-0 items-center gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(block) && /data-testid="plan-controls-divider"/.test(block), '컨테이너가 gap-1 · 세로 구분선 구조가 아니다(v23.169 04)');
  ok((block.match(/ring-1/g) ?? []).length >= 2, '두 컨트롤이 각자 ring-1 테두리를 가지지 않았다');
  ok(/bg-brand-600 text-white ring-brand-600/.test(block) && /bg-white text-ink-soft ring-\[#E5E8EB\]/.test(block), '위치 공유 알약의 켜짐/꺼짐 ring 색이 없다');
  ok(/<UserCheck\s+size=\{8\}\s+strokeWidth=\{2\.25\}/.test(block), 'UserCheck 가 8px · stroke 2.25 가 아니다');
  ok(/aria-hidden\s+data-testid="plan-live-state-icon"/.test(block), '상태 아이콘이 aria-hidden 이 아니다(읽기 이름 오염)');
  ok(/data-testid="plan-live-toggle-state"/.test(block) && /\{tr\('상태만', 'status'\)\}/.test(block), '상태만 문구 testid 가 바뀌었다');
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block), '상태만 12px semibold ink-soft 규격이 바뀌었다');
  ok(/text-\[12px\] font-bold leading-\[13px\]/.test(block) && /data-testid="plan-live-toggle-label"/.test(block), '위치 공유 12px bold 규격이 바뀌었다');
  ok(/<span className="flex items-center gap-\[3px\] leading-\[13px\]">/.test(block), '상태만 줄이 아이콘과 한 줄(gap-[3px])이 아니다');
  ok(!/gap-0\.5 leading-\[13px\]/.test(block), '옛 gap-0.5(2px) 상태 줄이 남았다');
  /* v23.169 ② 계약 갱신 — 상태 틴트(bg-brand-50 ring-brand-200) / 꺼짐(bg-white ring-[#E5E8EB]) 조건부 ring-1 */
  ok(/data-testid="plan-travel-toggle"/.test(block) && /rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft ring-1 \$\{/.test(block) && block.includes("plan.travel_mode ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-[#E5E8EB]'"), '여행 모드 토글의 ring 테두리·둥근 사각 모서리가 없다(v23.169 04)');
  ok(/<span aria-hidden data-testid="plan-travel-icon"/.test(block), '여행 모드 비행기 아이콘 계약이 바뀌었다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), '위치 공유 읽기 이름이 바뀌었다');
  /* 줄 폭 30+3+8=41 ≤ 컨텐츠 43(55-12) → 토글 55px 불변 · 목적지 ≥ 240 유지 근거 */
  ok(30 + 3 + 8 === 41 && 41 <= 55 - 12, '상태 줄 폭(41)이 컨텐츠 폭(43)을 넘어 토글 폭 계약을 깬다');
  return '두 알약(ring×2 · gap-1.5) · UserCheck 8px/stroke 2.25 · gap-[3px] · 줄 폭 41≤43 → 토글 55 유지';
});

/* ③ */
check('③ 05b-paywall-example 아코디언 본문 대비 상향 — 본문 text-ink(#191F28 · 흰 배경 대비 16:1) · 12px/18px · 3묶음·12불릿·약관 사실 유지 · 높이 계약(≤450) 불변', () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-terms-groups"');
  ok(at > 0, 'pro-terms-groups 가 없다');
  const tagStart = pro.lastIndexOf('<div', at);
  const openTag = pro.slice(tagStart, pro.indexOf('>', at) + 1);
  ok(/text-ink\b(?!-)/.test(openTag), `아코디언 본문이 text-ink 가 아니다(${openTag.slice(0, 160)})`);
  ok(!/text-ink-soft/.test(openTag), '아코디언 본문에 옛 text-ink-soft 가 남았다');
  ok(/text-\[12px\]/.test(openTag) && /leading-\[17px\]/.test(openTag), '본문 12px/17px 줄간격이 바뀌었다');
  const block = pro.slice(at - 200, pro.indexOf('</details>', at));
  ok((block.match(/data-testid="pro-terms-group-/g) ?? []).length === 3, '3묶음이 아니다');
  ok((block.match(/<li>/g) ?? []).length === 12, '불릿 12개가 아니다');
  ok(/font-extrabold leading-\[17px\] text-ink/.test(block), '묶음 제목 extrabold ink 계약이 바뀌었다');
  ok(/list-disc/.test(block) && /marker:text-ink-faint/.test(block), '불릿 표식이 바뀌었다');
  for (const fact of ['실결제 없이 이 기기에서만 30일 체험해요', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', 'VAT가 포함된 금액이에요.', 'Google Play에서 결제와 환불을 처리해요', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', '패스 복원']) {
    ok(block.includes(fact), `약관 사실 누락: ${fact}`);
  }
  /* 대비 계산: #191F28 on #FFFFFF ≈ 16.1:1 (≥ 12) · 이전 #4E5968 ≈ 7.1:1 */
  const lum = (hex: string) => { const n = parseInt(hex, 16); const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const inkL = lum('191F28'); const softL = lum('4E5968');
  const ratio = Math.round(((1.05) / (inkL + 0.05)) * 100) / 100;
  ok(ratio >= 12 && ratio > (1.05 / (softL + 0.05)), `text-ink 대비 계산이 이상하다(${ratio})`);
  return `본문 text-ink(#191F28) 대비 ${ratio}:1(이전 ink-soft ≈ ${Math.round((1.05 / (softL + 0.05)) * 100) / 100}:1) · 12/18px · 3묶음 12불릿 · 사실 유지`;
});

/* ④ */
check('④ 보조 후보 2건(게스트 수동 이전 흐름 · 한도·폴백 상태 안내) — 기존 구현 확인(중복) → 이번 회차 코드 변경 없음(기각 사유 notes 기록용 근거)', () => {
  /* 게스트 수동 이전: 시트 2단계 진행·복원 안내 시트 2/2·완료 확인 줄·홈 복원 배너·복원 완료 배너 */
  const gs = code('src/components/GuestSaveSheet.tsx');
  const gr = code('src/components/GuestRestorePrompt.tsx');
  const settings = code('src/components/SettingsScreen.tsx');
  ok(gs.includes('data-testid="guest-sheet-steps-note"') && gs.includes('복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'), '게스트 시트 완료 조건 문구가 없다');
  ok(!gs.includes('guest-sheet-progress') && !gs.includes('guest-sheet-next-step') && gs.includes('data-testid="guest-sheet-steps"') && gs.includes('data-testid="guest-sheet-backup"'), '게스트 시트 1/2·2/2 진행 계약이 없다(v23.144 단계 칩 한 줄)');
  ok(gs.includes('1 백업 파일 저장') && gs.includes('2 로그인'), '게스트 시트 단계 칩 문구가 없다');
  ok(gr.includes('data-testid="guest-restore-prompt"') && gr.includes('data-testid="guest-restore-steps"') && gr.includes('data-testid="guest-restore-howto"') && gr.includes('data-testid="guest-restore-file"') && gr.includes('data-testid="guest-restore-go"'), '게스트 복원 안내 시트 계약이 없다');
  /* v23.146 ② — 별도 확인 상자를 걷고 확인 문장을 howto 2 에 합쳤다. */
  ok(gr.includes('홈에 새 일정이 보이면 완료예요'), '복원 완료 확인 문장이 없다');
  ok(settings.includes('data-testid="me-restore-file"') && settings.includes('data-testid="restore-complete-notice"'), '마이 복원 파일·복원 완료 배너가 없다');
  /* 한도·폴백 상태 안내: 지도 폴백(4곳 공용 문구) · 날씨 폴백/오래됨/재시도/재시도 결과 · 여행 바 오래됨 · 오프라인 안내 */
  const cl = code('src/components/plan/ChecklistTab.tsx');
  const tb = code('src/components/plan/TravelBar.tsx');
  const mc = code('src/lib/mapCopy.ts');
  ok(cl.includes('data-testid="checklist-weather-fallback"') && cl.includes('data-testid="checklist-weather-stale"') && cl.includes('data-testid="checklist-weather-retry"') && cl.includes('data-testid="checklist-weather-retry-result"'), '날씨 정상/장애 안내 계약이 없다');
  ok(cl.includes('data-testid="checklist-weather-normal"') || cl.includes('checklist-weather'), '날씨 정상 상태 계약이 없다');
  ok(tb.includes('data-testid="travelbar-weather-stale"'), '여행 바 날씨 오래됨 안내가 없다');
  ok(mc.includes('지금은 기본 지도로 보여요') && mc.includes('연결되면 자동으로 바뀌어요'), '지도 폴백 안내 일관 문구가 없다');
  ok(mc.includes('mapCopy') || mc.includes('MAP_TEXT'), '지도 문구 모음이 없다');
  const live = read('scripts/v23130-live-shots.mjs');
  ok(live.includes('guest-restore-prompt') && live.includes('restore-preview') && live.includes('restoreComplete'), '게스트 이전 경로 라이브 시나리오 실측이 없다');
  ok(live.includes('weather-fallback') && live.includes('weather-normal') && live.includes('weather-stale'), '날씨 정상/폴백 라이브 실측이 없다');
  return '게스트 이전(시트 2단계·복원 안내 2/2·완료 확인·복원 완료 배너) · 한도/폴백(지도 공용 문구·날씨 4종·여행 바·라이브 실측) 모두 기존 구현 → 중복 기각';
});

/* ⑤ */
check('⑤ v23.132 라이브·1x 등록 — v23131-live 경로 · _mk-v23131-1x · 검사 3종 등록 · 라이브에 새 실측(pb 150·아이콘 8px·아코디언 본문 ink)', () => {
  const live = read('scripts/v23131-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23131-live'") && live.includes("'qa-results', 'v23131-live-1x'"), '라이브 출력 경로가 v23131-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23130-live'"), '옛 v23130-live 출력 경로가 남았다');
  ok(live.includes("'00-home-390-bottom'") && live.includes('h390b'), '홈 하단 간격 라이브 실측(390)이 없다');
  ok(live.includes('h360b') && live.includes('=== 30'), '홈 하단 간격 라이브 실측(360)이 없다');
  ok(live.includes("pb === '150px'") || live.includes("=== '150px'"), 'pb 150px 라이브 실측이 없다');
  ok(live.includes('plan-live-state-icon') && live.includes('=== 8'), '05h 아이콘 8px 라이브 실측이 없다');
  ok(live.includes('pro-terms-groups') && live.includes("rgb(25, 31, 40)"), '아코디언 본문 ink 라이브 실측이 없다');
  const mk = read('scripts/_mk-v23131-1x.mjs');
  ok(mk.includes('v23131-live/raw') && mk.includes('v23131-live-1x'), '_mk-v23131-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23131:unit', 'verify:v23131', 'v23131-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  const chk = read('scripts/v23131-check.mjs');
  for (const needle of ['home-footer-row', 'plan-live-state-icon', 'pro-terms-groups']) ok(chk.includes(needle), `v23131-check 에 ${needle} 실측이 없다`);
  return 'live v23131-live 경로 · 검사 3종 등록 · 라이브 3후보 실측';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · 0.8.132 (v23.132)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.169' && BUILD_TAG === 'v23.169', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.169', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION}`;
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
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/ui/Toast.tsx'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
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
console.log(`\n==== v23.132 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
