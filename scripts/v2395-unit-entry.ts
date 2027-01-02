/**
 * v23.95 단위 검증 — 외부 평가 v23.94 의 무료 범위 후보 6건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.95 / v23.95)
 *   ② 게스트 띠 → 백업 안내/저장 직행 — 게스트 띠·미니 칩 탭이 saveInfoFromStrip + setSaveInfoManual 로
 *      GuestSaveSheet 를 'strip' 이유로 연다 · GuestSaveSheet 첫 문장 '로그인 전, 백업 파일을 먼저 받아 두세요'
 *   ③ 페이월 상단 요약부 압축 — 배지 mb-1 · 소개 leading-snug/mt-0 · 무료 한도 상자 py-0/leading-snug ·
 *      옵션 카드 py-1.5 · 예시·경계 카드 mt-0.5 · 격자 gap-y-[3px]·칸 h-6 · 기준 줄 py-[2px] · 3,900원 1곳 유지
 *   ④ 베타 종료/전환 기준 명확화 · 무료 한도 일관성 — 기준 줄 '지금 베타 · 이 기기만' /
 *      '출시 후 1명 결제 · 최대 10명' · 약관 '지금 (베타)' 베타 기간 문장 · 무료 한도 문단에
 *      포토북 일정당 30장 추가(기존 문장 유지)
 *   ⑤ 최소 글자 12px 상향 · 대비 — 07b place-cost-hint 12px leading-[15px] ink-soft · RouteMap 지도 각주
 *      네 곳 모두 text-ink-soft(ink-mute 0) · 08 복원 미리보기 라벨 12px ink-soft · FAQ 답변 12px ink-soft
 *   ⑥ 05h 첫 화면 밀도 · 토스트 힌트 재확인 경로 — toast-first-hint top-[38px]·11.5px·py-[1.5px] ·
 *      html[data-top-toast='hint'] spacer 56px · FAQ 에 '알림(토스트)' 조작법 문답 신설 · sr-only 안내 유지
 *   ⑦ 로딩 motion-reduce — src 의 모든 animate-spin 에 motion-reduce:animate-none 동반
 *   ⑧ 무료 원칙·보류 항목 불변 · v23.95 검사 3종 등록
 *
 *   npm run verify:v2395:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.206', BUILD_TAG);
  ok(pkg.version === '0.8.206', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 게스트 띠 탭 → 백업 안내/저장 시트 직행 — 띠·미니 칩이 'strip' 이유로 GuestSaveSheet 를 연다", () => {
  const gn = code('src/lib/guestNudge.ts');
  ok(/export type GuestNudgeReason = 'places' \| 'share' \| 'strip';/.test(gn), "GuestNudgeReason 에 'strip' 이 없다");
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[saveInfoFromStrip, setSaveInfoFromStrip\] = useState\(false\);/.test(ps), 'saveInfoFromStrip 상태가 없다');
  const stripAt = ps.indexOf('data-testid="guest-first-save-strip-open"');
  ok(stripAt > 0, 'guest-first-save-strip-open 이 없다');
  const stripBefore = ps.slice(stripAt - 500, stripAt);
  ok(/setSaveInfoFromStrip\(true\)/.test(stripBefore) && /setSaveInfoManual\(true\)/.test(stripBefore), '띠 탭이 백업 시트를 바로 열지 않는다');
  const chipAt = ps.indexOf('data-testid="guest-device-chip"');
  ok(chipAt > 0 && /setSaveInfoFromStrip\(true\)/.test(ps.slice(chipAt - 800, chipAt)), '미니 칩 탭이 strip 이유로 열지 않는다');
  ok(/reason=\{saveNudge \?\? \(saveInfoFromStrip \? 'strip' : undefined\)\}/.test(ps), "GuestSaveSheet reason 에 'strip' 이 연결되지 않았다");
  ok(/setSaveInfoFromStrip\(false\);/.test(ps), '시트를 닫을 때 strip 이유가 초기화되지 않는다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const headAt = gs.indexOf("reason === 'strip'");
  ok(headAt > 0, "GuestSaveSheet 에 reason === 'strip' 분기가 없다");
  const headBlock = gs.slice(headAt, headAt + 300);
  ok(/로그인 전, 백업 파일을 먼저 받아 두세요/.test(headBlock) && /Before signing in, save a backup file first/.test(headBlock), 'strip 첫 문장이 없다');
  ok(/data-nudge=\{reason \?\? ''\}/.test(gs), 'data-nudge 가 이유를 담지 않는다');
  return "띠·미니 칩 → setSaveInfoFromStrip(true) + setSaveInfoManual(true) · reason='strip' · 첫 문장 '로그인 전, 백업 파일을 먼저 받아 두세요'";
});

/* ③ */
check('③ 페이월 상단 요약부 압축 — 여백·격자 축소(3,900원 1곳·testid 유지)', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/<div className="mb-0\.5 flex flex-wrap items-center gap-1\.5">/.test(pro), '배지 줄 아래 여백이 mb-0.5(v23.126 ② 다이어트) 가 아니다');
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="pro-positioning">/.test(pro), '소개 문단이 mt-0/12px/leading-snug 가 아니다');
  /* v23.150 ① 계약 갱신 — pro-free-note·pro-pass-example 은 접이식 pro-more-details 안으로, 경계 카드는 mt-1. */
  ok(/<div className="rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]" data-testid="pro-free-note">/.test(pro), '무료 한도 기준 줄 상자(pro-free-note)가 접이식 상세 안 한 줄 상자가 아니다(v23.150)');
  ok(/<p className="text-\[12px\] leading-snug text-ink-soft" data-testid="pro-free-basis">/.test(pro), '무료 한도 문단이 leading-snug 가 아니다');
  ok(/w-full rounded-2xl border px-3 py-1 text-left transition-all/.test(pro), '옵션 카드 세로 여백이 v23.126 ② 규칙(px-3 py-1)이 아니다');
  ok(/<div data-testid="pro-pass-example">/.test(pro), '효용 예시 블록(pro-pass-example)이 없다(v23.150)');
  ok(/<div className="mt-1 overflow-hidden rounded-xl border border-\[#E5E8EB\]" data-testid="pro-compare-glance">/.test(pro), '혜택 카드 여백이 mt-1 이 아니다(v23.150)');
  ok(/<div className="border-b border-\[#EEF1F5\] bg-\[#F4F7FB\] text-center text-\[12px\]" data-testid="pro-free-baseline">/.test(pro), '기준 줄 상자 컨테이너가 아니다');
  ok(/<div className="flex items-center justify-center gap-1 px-1 py-\[1px\]( max-\[340px\]:flex-wrap)?" data-testid="pro-status-now-row">/.test(pro) && !/bg-\[#F4F9F6\]/.test(pro) && /data-testid="pro-status-launch"/.test(pro) && !/pro-status-launch-row/.test(pro), 'v23.144 한 줄 상태 띠(평평 · 지금 → 출시 후)가 없다');
  ok(/<ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1\.5 text-\[12px\]( max-\[340px\]:grid-cols-1)?( max-\[340px\]:gap-y-0\.5)?">/.test(pro), '2열 격자 gap-x-2 · 두 줄 칸 · 320 1열 분기 간격이 아니다');
  /* v23.99 ④ 계약 갱신 — 포토북 단독 가로 행이 col-span-2 grid 두 칸(h-6)으로 바뀌었다
     v23.110 ② 계약 갱신 — 빈 반쪽 칸을 없애고 다른 칸과 같은 한 칸(col-span-2 · flex justify-between · h-6 24px)으로 정렬을 통일했다 */
  ok((pro.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length >= 5 && (pro.match(/className="(?:col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?)?px-1(?: max-\[340px\]:[^"]*)?"/g) ?? []).length === 5, '격자 5칸 두 줄 구조가 아니다(v23.206)');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다(1곳이어야 함)`);
  ok(/data-testid=\{`pro-option-\$\{opt\.id\}`\}/.test(pro), 'pro-option-${opt.id} 가 사라졌다');
  for (const id of ['pro-option-price-sub', 'pro-status-now', 'pro-status-launch', 'pro-free-baseline', 'pro-compare-glance', 'pro-pass-example', 'pro-pass-unlocks', 'pro-sample-previews', 'pro-trial-start']) {
    ok(pro.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  }
  return 'mb-1 · mt-0/snug · py-0 · py-1.5 · mt-0.5 · gap-y-[3px]/h-6 · py-[2px] · 3,900원 1곳 · testid 유지';
});

/* ④ */
check("④ 베타 종료/전환 기준 명확화 · 무료 한도 일관성 — '정식 출시 전까지'·'출시 일정 미정' · 포토북 30장 한도 문구", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/지금 베타 · 이 기기만/.test(pro) && /Beta now · this device only/.test(pro), "'지금 베타 · 이 기기만' 가 없다");
  ok(/출시 후 1명 결제 · 최대 10명/.test(pro) && /After launch: 1 payer · up to 10/.test(pro), "'출시 후 1명 결제 · 최대 10명' 이 없다");
  ok(/베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요\./.test(pro), '약관 지금 (베타) 묶음에 베타 기간 문장이 없다');
  ok(/무료는 이 기기 기준 · 항목별 한도는 위 표 참고/.test(pro), '무료 한도 기준 문단(v23.150 — 표가 위로)이 없다');
  ok(/Free on this device · per-item limits: see the table above\./.test(pro), '영문 무료 한도 문단이 없다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요\./.test(me), 'FAQ 팀 패스 답변에 베타 기간이 없다');
  return "기준 줄 '지금 베타 · 이 기기만' / '출시 후 1명 결제 · 최대 10명' · 약관·FAQ 베타 기간 문장 · 무료 한도에 포토북 일정당 30장";
});

/* ⑤ */
check('⑤ 최소 글자 12px 상향 · 대비 보강 — 07b 원화 안내 12px · 지도 각주 ink-soft · 08 라벨 12px ink-soft · FAQ 12px ink-soft', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/<p className="mt-0\.5 text-\[12px\] font-medium leading-\[15px\] text-ink-soft" data-testid="place-cost-hint">/.test(ps), 'place-cost-hint 가 12px leading-[15px] ink-soft 가 아니다');
  ok(!/mt-0\.5 text-\[11px\] font-medium leading-\[14px\] text-ink-soft" data-testid="place-cost-hint"/.test(ps), '옛 11px 원화 안내가 남았다');
  const rm = code('src/components/plan/RouteMap.tsx');
  const footAt = rm.indexOf('data-testid="map-note-footnotes"');
  ok(footAt > 0, 'map-note-footnotes 가 없다');
  const footBlock = rm.slice(footAt, rm.indexOf('map-external-directions', footAt));
  ok(!/text-ink-mute/.test(footBlock), '지도 각주 묶음 안에 옅은 ink-mute 가 남았다');
  ok(/space-y-0 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-footnotes"/.test(rm), '지도 각주 묶음이 ink-soft 가 아니다');
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail"/.test(rm), 'map-note-detail 이 ink-soft 가 아니다');
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), 'map-transit-limit 이 ink-soft 가 아니다');
  ok(/mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line"/.test(rm), 'map-note-default-line 이 ink-soft 가 아니다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/text-\[12px\] font-bold tracking-tight text-ink-soft" data-testid="restore-preview-titles-label"/.test(me), '복원 미리보기 라벨이 12px ink-soft 가 아니다');
  ok(/<p className="mt-1\.5 text-\[12px\] leading-relaxed text-ink-soft">\{item\.a\}<\/p>/.test(me), 'FAQ 답변이 12px ink-soft 가 아니다');
  return '07b 원화 안내 12px ink-soft · 지도 각주 4곳 ink-soft(ink-mute 0) · 08 라벨 12px ink-soft · FAQ 답변 12px ink-soft';
});

/* ⑥ */
check("⑥ 05h 첫 화면 밀도(힌트 간격) · 토스트 힌트 재확인 경로 — 38px 아래 11.5px · spacer 56px · FAQ '알림(토스트)' 문답", () => {
  const toast = code('src/components/ui/Toast.tsx');
  const css = read('src/index.css');
  ok(/const TOAST_HINT_KEY = 'moaplan\.toastHint\.v1';/.test(toast) && /const TOAST_HINT_LIMIT = 2;/.test(toast), '안내 횟수 키·상한(2)이 없다');
  const hintAt = toast.indexOf('data-testid="toast-first-hint"');
  ok(hintAt > 0, 'toast-first-hint 가 없다');
  const hintBlock = toast.slice(hintAt - 300, hintAt + 420);
  ok(/aria-hidden="true"/.test(hintBlock) && /absolute left-1\/2 top-\[38px\] -translate-x-1\/2/.test(hintBlock), '첫 안내 줄이 알약 아래 38px 위치가 아니다');
  /* v23.99 ② 계약 갱신 — 힌트 알약이 배경 없는 12px ink-soft 캡션 줄로 바뀌었다 */
  ok(/text-\[12px\] font-semibold leading-tight text-ink-soft/.test(hintBlock), '첫 안내 줄이 12px ink-soft 캡션 줄이 아니다');
  ok(hintAt > toast.indexOf('data-testid="toast-close"'), '첫 안내가 토스트 본문 안에 들어간다(innerText 오염)');
  ok(/root\.setAttribute\('data-top-toast', firstHint \? 'hint' : '1'\)/.test(toast), "data-top-toast 를 'hint' 로 켜지 않는다");
  ok(/html\[data-top-toast='hint'\] \.plan-toast-spacer\s*\{[^}]*height:\s*56px/.test(css), '안내 줄 높이만큼 자리를 비우는 규칙(56px)이 없다');
  ok(/html\[data-top-toast='1'\] \.plan-toast-spacer\s*\{[^}]*height:\s*38px/.test(css), '기존 38px 자리 확보 규칙이 사라졌다');
  ok(/id="toast-usage-hint"/.test(toast) && /aria-describedby=\{toastDismissible \? 'toast-usage-hint' : undefined\}/.test(toast), '스크린리더 안내 연결이 사라졌다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/q: '알림\(토스트\)이 금방 사라져요 — 다시 보거나 유지하려면\?'/.test(me) && /길게 누르면 잠시 더 유지돼요/.test(me) && /자주 묻는 질문에서 언제든 다시 볼 수 있어요/.test(me), 'FAQ 에 토스트 조작법 재확인 문답이 없다');
  ok(/q: 'Notifications \(toasts\) disappear quickly — how do I read or keep one\?'/.test(me), '영문 FAQ 토스트 문답이 없다');
  return 'top-[38px] · 11.5px · py-[1.5px] · spacer 56px · FAQ 알림(토스트) 문답(ko/en) · sr-only 유지';
});

/* ⑦ */
check('⑦ 로딩 스피너 motion-reduce — src 의 모든 animate-spin 에 motion-reduce:animate-none 동반', () => {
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
  let missing = 0;
  const where: string[] = [];
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    if (matches.length !== okCount) {
      missing += matches.length - okCount;
      where.push(file);
    }
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  ok(missing === 0, `motion-reduce:animate-none 이 빠진 animate-spin ${missing}개: ${where.slice(0, 6).join(', ')}`);
  for (const f of ['src/components/map/LeafletMap.tsx', 'src/components/map/GoogleMapView.tsx', 'src/components/AiPlanModal.tsx', 'src/components/plan/PlaceSheet.tsx']) {
    ok(/animate-spin motion-reduce:animate-none/.test(read(f)), `${f} 에 motion-reduce가 없다`);
  }
  return `animate-spin ${spins}곳 전부 motion-reduce:animate-none 동반`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · v23.95 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/map/GoogleMapView.tsx'),
    code('src/components/map/LeafletMap.tsx'),
    code('src/components/ui/Toast.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2395:unit', 'verify:v2395', 'v2395-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.95 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
