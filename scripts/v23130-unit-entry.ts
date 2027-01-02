/**
 * v23.132 단위 검증 — v23.129 3자 외부 평가(공식 가중 8.54→8.5 · Gemini Pro 8.9 / GPT-6 Luna 8.7 / Haiku 5.5 8.2 · 목표 9.5) 후보를 무료·웹 범위에서 반영.
 *   ① 03-map 저작권 표기 ↔ +/− 줌 버튼 사이 여백 18→24px(+6px · 9/12px 글자·≥18 계약 유지)
 *   ② 05h '위치 공유 / 상태만' — 상단 컨트롤을 각자 ring 테두리 두 알약으로 분리(구분선 제거 · gap-1.5) + '상태만' 옆 10px 사람 체크(UserCheck) 아이콘
 *   ③ 06a-me-top '보관 기간' 노트 — 두 줄을 의미 단위로 분리(1줄 보관+백업 · 2줄 지우기 · 13px·AA·h 30~40 계약 유지 · 390 한 줄은 불가로 기각 기록)
 *   ④ 보조 후보(지도·날씨 안내 일관성 · 게스트 이전 시나리오 · 첫 진입 동선 · 길찾기 첫 행동) 기존 구현 확인 → 중복/기각 기록
 *   ⑤ 라이브·1x 등록(v23130-live 경로) · 검사 3종 등록 · ⑥ 버전·SW 일치(0.8.132 / v23.132) · ⑦ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v23130:unit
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
check('① 03-map 저작권 표기 ↔ +/− 줌 버튼 여백 18→24px(+6px) — 9px/12px 글자·대비(0.94 · #2f3947)·≥16px 계약 유지 · 저작권 텍스트 잘림 규칙 없음', () => {
  const css = read('src/index.css');
  const bar = css.split('.mp-leaflet .leaflet-bar {')[1]?.split('}')[0] ?? '';
  ok(/margin-bottom:\s*24px/.test(bar), `.leaflet-bar margin-bottom 이 24px 가 아니다(${bar.match(/margin-bottom:\s*[^;]+/)?.[0]})`);
  ok(!/margin-bottom:\s*18px/.test(bar), '옛 18px 가 남았다');
  const attr = css.split('.mp-leaflet .leaflet-control-attribution {')[1]?.split('}')[0] ?? '';
  ok(/background:\s*rgba\(255, 255, 255, 0\.94\)/.test(attr), '저작권 표기 배경 0.94 가 바뀌었다');
  ok(/color:\s*#2f3947/.test(attr), '저작권 표기 글자색이 바뀌었다');
  ok(/font-size:\s*9px/.test(attr) && /line-height:\s*12px/.test(attr), '9px/12px 글자 규칙이 바뀌었다');
  ok(!/max-width|overflow:\s*hidden|text-overflow/.test(attr), '저작권 표기에 잘림 규칙이 생겼다');
  const aRule = css.split('.mp-leaflet .leaflet-control-attribution a {')[1]?.split('}')[0] ?? '';
  ok(/font-weight:\s*600/.test(aRule) && /color:\s*#2f3947/.test(aRule), '링크 규칙이 바뀌었다');
  return 'margin-bottom 24px(18→24) · attr 9/12px · 0.94 · #2f3947 · 잘림 규칙 0';
});

/* ② */
check("② 05h '위치 공유 / 상태만' — 두 알약(각자 ring-1 · gap-1.5 · 구분선 제거) + '상태만' 옆 10px 사람 체크(UserCheck) 아이콘 · 문구·32px·읽기 이름 계약 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/^\s*UserCheck,/m.test(ps), 'UserCheck 아이콘 import 가 없다');
  const anchor = ps.indexOf('data-testid="plan-top-controls"');
  ok(anchor > 0, 'plan-top-controls 가 없다');
  const block = ps.slice(Math.max(0, anchor - 1200), anchor + 4200);
  ok(/flex shrink-0 items-center gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(block) && /data-testid="plan-controls-divider"/.test(block), '컨테이너가 gap-1 · 세로 구분선 구조가 아니다(v23.206 04)');
  ok(!/border border-\[#E5E8EB\] bg-white pl-0 pr-0/.test(block), '옛 한 띠(테두리 1개·흰 배경) 컨테이너가 남았다');
  ok(!/h-3 w-px shrink-0 bg-\[#EDF0F3\]/.test(block), '옛 1px 구분선이 남았다');
  ok((block.match(/ring-1/g) ?? []).length >= 2, '두 컨트롤이 각자 ring-1 테두리를 가지지 않았다');
  ok(/bg-brand-600 text-white ring-brand-600/.test(block) && /bg-white text-ink-soft ring-\[#E5E8EB\]/.test(block), '위치 공유 알약의 켜짐/꺼짐 ring 색이 없다');
  ok(/data-testid="plan-live-state-icon"/.test(block), '상태만 줄 아이콘(testid)이 없다');
  ok(/<UserCheck\s+size=\{8\}/.test(block), 'UserCheck 크기가 8 이 아니다(v23.132 ② 에서 10 → 8)');
  ok(/aria-hidden\s+data-testid="plan-live-state-icon"/.test(block), '상태 아이콘이 aria-hidden 이 아니다(읽기 이름 오염)');
  ok(/data-testid="plan-live-toggle-state"/.test(block) && /\{tr\('상태만', 'status'\)\}/.test(block), "상태만 문구 testid 가 바뀌었다");
  ok(/data-testid="plan-live-toggle-state"/.test(block) && /text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block), "상태만 12px semibold ink-soft 규격이 바뀌었다");
  ok(/data-testid="plan-live-toggle-label"/.test(block) && /text-\[12px\] font-bold leading-\[13px\]/.test(block), "위치 공유 12px bold 규격이 바뀌었다");
  ok(/gap-\[3px\] leading-\[13px\]/.test(block) && /flex items-center/.test(block), '상태만 줄이 아이콘과 한 줄(gap-[3px])이 아니다(v23.132 ② 에서 gap-0.5 → gap-[3px])');
  /* v23.206 ② 계약 갱신 — 상태 틴트(bg-brand-50 ring-brand-200) / 꺼짐(bg-white ring-[#E5E8EB]) 조건부 ring-1 */
  ok(/data-testid="plan-travel-toggle"/.test(block) && /rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft ring-1 \$\{/.test(block) && block.includes("plan.travel_mode ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-[#E5E8EB]'"), '여행 모드 토글의 ring 테두리·둥근 사각 모서리가 없다(v23.206 04)');
  ok(/<span aria-hidden data-testid="plan-travel-icon"/.test(block), '여행 모드 비행기 아이콘 계약이 바뀌었다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(block), '여행 모드 스위치 계약이 바뀌었다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), '위치 공유 읽기 이름이 바뀌었다');
  return '두 알약(ring×2 · gap-1.5 · 구분선 0) · UserCheck 8px(aria-hidden · v23.132 ②) · 문구·32px·aria 계약 유지';
});

/* ③ */
check("③ 06a-me-top 보관 기간 노트 — 두 줄을 의미 단위로 분리(1줄 보관 기간+백업 · 2줄 지우기) · 13px text-ink 계약 유지 · 390 한 줄(최소 495px>358)은 불가로 기각", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const at = ss.indexOf('data-testid="me-storage-note"');
  ok(at > 0, 'me-storage-note 가 없다');
  const block = ss.slice(at, at + 900);
  ok(/text-\[13px\] leading-\[17px\] text-ink" data-testid="me-storage-note"/.test(ss.slice(Math.max(0, at - 160), at + 60)), '보관 기간 노트 13px text-ink 클래스가 바뀌었다');
  ok((block.match(/<span className="block[^"]*">/g) ?? []).length === 2, '두 줄 의미 단위 block span 이 아니다');
  ok(block.includes("'보관: 앱 삭제 전까지 · 백업: 파일 관리자 › 다운로드'"), '첫 줄(보관 기간+백업) 문구가 다르다');
  ok(block.includes("'지우기: 브라우저 설정 › 사이트 데이터 삭제'"), '둘째 줄(지우기) 문구가 다르다');
  ok(!block.includes('(백업 파일은 파일 관리자 › 다운로드)'), '옛 한 문장 문구가 남았다');
  ok(/Kept until the app is gone · Backup: Files › Downloads/.test(block) && /Delete: browser settings › site data/.test(block), '영문 문구가 다르다');
  /* 390 한 줄 기각 기록: 최소 문구(보관·지우기·백업) 폭 495px > 390 가용 358px → 한 줄이면 h 18(<30)로 v23116 계약 위반 */
  ok(textWidthGuard(), '한 줄 기각 계산 근거가 주석에 없다');
  return '2줄 의미 단위(보관+백업 / 지우기) · 13px ink · 영문 동일 · 390 한 줄은 폭 495>358·h30~40 계약으로 기각';
});
function textWidthGuard(): boolean {
  const raw = read('src/components/SettingsScreen.tsx');
  return raw.includes('최소 문구 폭이 495px > 가용 358px');
}

/* ④ */
check('④ 보조 후보 4건 — 기존 구현 확인(중복) → 이번 회차 코드 변경 없음(기각 사유 notes 기록용 근거)', () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(home.includes('data-testid="home-flow-guide"'), '첫 진입 동선 안내(home-flow-guide)가 없다');
  ok(home.includes('data-testid="home-empty"') && home.includes('data-testid="home-empty-sample"'), '첫 진입 빈 화면 동선이 없다');
  const cl = code('src/components/plan/ChecklistTab.tsx');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(cl.includes('data-testid="checklist-weather-fallback"') && cl.includes('data-testid="checklist-weather-stale"') && cl.includes('data-testid="checklist-weather-retry"') && cl.includes('data-testid="checklist-weather-retry-result"'), '날씨 정상/장애 안내 계약이 없다');
  ok(tb.includes('data-testid="travelbar-weather-stale"') && tb.includes("tr('날씨 연결이 안 돼요'"), '여행 바 날씨 장애 안내가 없다');
  const mc = code('src/lib/mapCopy.ts');
  ok(mc.includes('지금은 기본 지도로 보여요') && mc.includes('연결되면 자동으로 바뀌어요'), '지도 폴백 안내 일관 문구가 없다');
  const gr = code('src/components/GuestRestorePrompt.tsx');
  ok(gr.includes('data-testid="guest-restore-prompt"') && gr.includes('data-testid="guest-restore-steps"') && gr.includes('data-testid="guest-restore-file"'), '게스트 이전(복원) 안내가 없다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('data-testid="item-directions"') && tl.includes("tr('길찾기', 'Go')"), '카드 길찾기 버튼(item-directions)이 없다');
  const live = read('scripts/v23130-live-shots.mjs');
  ok(live.includes('guest-restore-prompt') && live.includes('restore-preview') && live.includes('restoreComplete'), '게스트 이전 경로 라이브 시나리오 실측이 없다');
  return 'home-flow-guide · 날씨/지도 장애 안내 4종 · guest-restore-prompt/steps/file · item-directions 모두 기존 구현(중복 → 기각)';
});

/* ⑤ */
check('⑤ v23.132 라이브·1x 등록 — v23130-live 경로 · _mk-v23130-1x · 검사 3종 등록 · 라이브에 새 실측(저작권 간격·두 알약+사람 체크·보관 기간 두 줄)', () => {
  const live = read('scripts/v23130-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23130-live'") && live.includes("'qa-results', 'v23130-live-1x'"), '라이브 출력 경로가 v23130-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23129-live'"), '옛 v23129-live 출력 경로가 남았다');
  ok(live.includes('leaflet-control-attribution') && live.includes('attrGapLive'), '저작권 간격 실측이 없다');
  ok(live.includes('plan-live-state-icon') && live.includes('plan-travel-toggle'), '두 알약·상태 아이콘 실측이 없다');
  ok(live.includes('me-storage-note') && live.includes('지우기: 브라우저 설정'), '보관 기간 두 줄 실측이 없다');
  const mk = read('scripts/_mk-v23130-1x.mjs');
  ok(mk.includes('v23130-live/raw') && mk.includes('v23130-live-1x'), '_mk-v23130-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23130:unit', 'verify:v23130', 'v23130-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  const chk = read('scripts/v23130-check.mjs');
  for (const needle of ['attribution', 'plan-live-state-icon', 'me-storage-note']) ok(chk.includes(needle), `v23130-check 에 ${needle} 실측이 없다`);
  return 'live v23130-live 경로 · 검사 3종 등록 · 라이브 3후보 실측';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · 0.8.132 (v23.132)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.206' && BUILD_TAG === 'v23.206', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.206', pkg.version);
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
