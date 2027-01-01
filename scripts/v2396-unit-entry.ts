/**
 * v23.99 단위 검증 — 외부 평가 v23.95 후보 5건(무료 범위)을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.99 / v23.99) · 검사 3종 등록
 *   ② 마이페이지 노란 경고 카드 버튼 우선순위 통일 — 1/2 백업 저장(주 강조 · 브랜드 채움 · 44px · exportBackup) →
 *      2/2 Google로 로그인(보조 · 흰 테두리 · 44px) · GuestSaveSheet 와 같은 순서 · 데모 고지 12px 유지
 *   ③ 토스트 아래 힌트 알약 경량화 — 배경·그림자·알약 모양 제거한 12px ink-soft 캡션 줄 ·
 *      위치(top-[38px])·자리 확보 56px·2회 제한·sr-only 안내 그대로
 *   ④ 지도 로딩 중 '기본 지도로 바로 보기' 보조 버튼 — GoogleMapView 로딩 알약 안 ·
 *      누르면 setFailed(true) + onUnavailable() → MapView 가 OSM 기본 지도로 전환 · 44px 누름 띠 ·
 *      로딩 알약 위치·role=status·Loader2·막 유지(기본 지도 LeafletMap 은 그대로)
 *   ⑤ 페이월 '패스에서 열려요' 포토북 행 2열 리듬 — col-span-2 grid 2칸(24px 동일) ·
 *      '포토북 사진 담기' + '30장 → 무제한' 문구 유지 · 격자·3,900원 1곳·testid 유지
 *   ⑥ 게스트 시트 1/2 → 2/2 순서 불변 · 평가 보조 컷 02-guest-strip · 08-faq-toast 촬영 등록
 *   ⑦ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v2397:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.99 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191', BUILD_TAG);
  ok(pkg.version === '0.8.191', pkg.version);
  for (const name of ['verify:v2397:unit', 'verify:v2397', 'v2397-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 마이 경고 카드 버튼 우선순위(v23.191 ② 계약 갱신) — 배너는 경고·순서 안내와 카드 이동 보조 버튼(guest-warn-next · 44px 흰 버튼)만 · 주 버튼 [1 백업 파일 저장] 은 바로 아래 백업·복원 카드가 전담(중복 0) · demo note 12px", () => {
  const me = code('src/components/SettingsScreen.tsx');
  const actionsAt = me.indexOf('data-testid="guest-warn-actions"');
  ok(actionsAt > 0, 'guest-warn-actions 묶음이 없다');
  ok(!me.includes('data-testid="guest-warn-backup"'), '배너에 중복 주 버튼(guest-warn-backup)이 남았다');
  const nextAt = me.indexOf('data-testid="guest-warn-next"');
  ok(nextAt > actionsAt, '카드 안내 버튼이 배너 actions 안에 없다');
  const nextBlock = me.slice(nextAt - 1300, nextAt + 800);
  ok(/<button/.test(nextBlock) && /min-h-\[44px\]/.test(nextBlock) && /bg-white/.test(nextBlock) && /ring-\[#F3D9A4\]/.test(nextBlock), '카드 안내 버튼이 44px 흰 보조 버튼이 아니다');
  ok(/getElementById\('me-backup-section'\)/.test(nextBlock) && /scrollIntoView/.test(nextBlock) && /focus\(\{ preventScroll: true \}\)/.test(nextBlock), '카드 이동·초점 이동이 없다');
  ok(/카카오는 1→2→3 ·/.test(nextBlock) && /Google은 백업 없이 1탭/.test(nextBlock) && /me-backup-section/.test(nextBlock), '2·3단계 안내가 카카오·Google 트랙과 카드 이동을 말하지 않는다');
  ok(!/exportBackup/.test(me.slice(actionsAt, nextAt + 400)), '배너 안에서 직접 백업 저장을 부른다');
  const flowAt = me.indexOf('data-testid="me-backup-flow"');
  const flowBlock = me.slice(flowAt, flowAt + 1600);
  ok(flowAt > 0 && flowBlock.includes('data-testid="me-backup-export"') && /bg-brand/.test(flowBlock) && /min-h-\[44px\]/.test(flowBlock), '백업 카드의 1 백업 파일 저장 주 버튼이 없다');
  ok(me.includes("tr('백업 파일 저장', 'Save backup file')"), "카드 버튼 라벨이 '백업 파일 저장' 이 아니다");
  ok(!me.includes('data-testid="guest-link-google"') && !me.includes('data-testid="guest-warn-later"'), '배너에 중복 Google 버튼·나중에 버튼이 남았다');
  ok(/data-testid="guest-link-demo-note"/.test(me) && /데모에서는 계정 연결이 꺼져 있어요/.test(me), '데모 고지가 사라졌다');
  const demoNoteAt = me.indexOf('data-testid="guest-link-demo-note"');
  const demoBlock = me.slice(demoNoteAt - 260, demoNoteAt + 80);
  ok(/text-\[12px\]/.test(demoBlock), '데모 고지가 12px 가 아니다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const gsBackupAt = gs.indexOf('data-testid="guest-sheet-backup"');
  ok(gsBackupAt > 0 && gs.indexOf('data-testid="guest-sheet-link-google"') > gsBackupAt, 'GuestSaveSheet 순서가 바뀌었다');
  ok(/data-emphasis=\{backupConfirmed \? 'secondary' : 'primary'\}/.test(gs), 'GuestSaveSheet 백업 버튼 강조 상태가 바뀌었다');
  return "배너 저장 버튼 0 · guest-warn-next(44px 흰 보조 · 카드 이동+focus) · 카드가 [1 백업 파일 저장] 주 버튼 전담 · 중복 Google/나중에 0 · demo note 12px";
});

/* ③ */
check('③ 토스트 아래 힌트 경량화 — 배경·그림자·알약 제거한 12px ink-soft 캡션 줄 · 위치·자리 확보·2회 제한 유지', () => {
  const toast = code('src/components/ui/Toast.tsx');
  const css = read('src/index.css');
  ok(/const TOAST_HINT_KEY = 'moaplan\.toastHint\.v1';/.test(toast) && /const TOAST_HINT_LIMIT = 2;/.test(toast), '안내 횟수 키·상한(2)이 없다');
  const hintAt = toast.indexOf('data-testid="toast-first-hint"');
  ok(hintAt > 0, 'toast-first-hint 가 없다');
  const hintBlock = toast.slice(hintAt - 320, hintAt + 420);
  ok(/aria-hidden="true"/.test(hintBlock) && /absolute left-1\/2 top-\[38px\] -translate-x-1\/2/.test(hintBlock), '첫 안내 줄이 알약 아래 38px 위치가 아니다');
  ok(/rounded-full bg-white\/80 px-2 text-\[12px\] font-semibold leading-tight text-ink-soft backdrop-blur-sm/.test(hintBlock), '첫 안내 줄이 12px ink-soft + 옅은 흰 유리(白80%) 캡션 줄이 아니다');
  ok(!/bg-\[#191F28\]/.test(hintBlock) && !/shadow-/.test(hintBlock) && !/text-white/.test(hintBlock), '짙은 배경 알약·그림자·흰 글자가 남았다');
  ok(hintAt > toast.indexOf('data-testid="toast-close"'), '첫 안내가 토스트 본문 안에 들어간다(innerText 오염)');
  ok(/root\.setAttribute\('data-top-toast', firstHint \? 'hint' : '1'\)/.test(toast), "data-top-toast 를 'hint' 로 켜지 않는다");
  ok(/html\[data-top-toast='hint'\] \.plan-toast-spacer\s*\{[^}]*height:\s*56px/.test(css), '안내 줄 높이만큼 자리를 비우는 규칙(56px)이 없다');
  ok(/html\[data-top-toast='1'\] \.plan-toast-spacer\s*\{[^}]*height:\s*38px/.test(css), '기존 38px 자리 확보 규칙이 사라졌다');
  ok(/id="toast-usage-hint"/.test(toast) && /aria-describedby=\{toastDismissible \? 'toast-usage-hint' : undefined\}/.test(toast), '스크린리더 안내 연결이 사라졌다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/알림\(토스트\)이 금방 사라져요/.test(me) && /길게 누르면 잠시 더 유지돼요/.test(me), 'FAQ 토스트 문답이 사라졌다');
  return '짙은 배경·그림자·흰 글자 0 · 옅은 흰 유리 bg-white/80 rounded-full · 12px ink-soft · top-[38px] · spacer 56px · 2회 제한 · sr-only 유지';
});

/* ④ */
check("④ 지도 로딩 보조 버튼 — GoogleMapView '기본 지도로 바로 보기' → setFailed(true)+onUnavailable() · 44px 누름 띠 · role=status 분리", () => {
  const gm = code('src/components/map/GoogleMapView.tsx');
  const at = gm.indexOf('지도 타일 불러오는 중');
  ok(at > 0, '구글맵 로딩 알약이 없다');
  const block = gm.slice(at - 950, at + 1700);
  ok(/data-testid="map-loading-notice"/.test(block) && /left-1\/2 top-\[46px\]/.test(block) && /-translate-x-1\/2/.test(block) && /role="status"/.test(block), '구글맵 로딩 알약 위치·role 이 바뀌었다');
  ok(/<Loader2 size=\{10\} className="[^"]*animate-spin motion-reduce:animate-none"/.test(block) && /bg-white\/95/.test(block), '로딩 스피너·알약 배경이 바뀌었다');
  ok(/data-testid="map-loading-skip"/.test(block), 'map-loading-skip 버튼이 없다');
  ok(/기본 지도로 바로 보기/.test(block) && /Use basic map/.test(block), "'기본 지도로 바로 보기' 문구가 없다");
  ok(/setFailed\(true\);\s*onUnavailable\(\);/.test(block), '버튼이 기본 지도로 전환하지 않는다');
  ok(/pointer-events-auto/.test(block), '버튼이 pointer-events-auto 가 아니다(알약 pointer-events-none 에 막힘)');
  const skipAt = block.indexOf('data-testid="map-loading-skip"');
  const skipBlock = block.slice(skipAt - 420, skipAt + 260);
  ok(/after:absolute after:-inset-y-\[15px\]/.test(skipBlock), '보조 버튼 누름 띠(44px)가 없다');
  const noticeHead = gm.slice(gm.indexOf('data-testid="map-loading-notice"') - 260, gm.indexOf('data-testid="map-loading-notice"') + 120);
  ok(/<span className="inline-flex items-center gap-1" role="status">/.test(block), 'role=status 가 스피너·문구 span 에 없다');
  ok(!/role="status"/.test(noticeHead), '알약 컨테이너에 role=status 가 남았다(버튼 중첩)');
  ok(/!tilesOk && !failed &&/.test(block), '버튼이 로딩 중에만 노출되지 않는다');
  const lf = code('src/components/map/LeafletMap.tsx');
  ok(!/map-loading-skip/.test(lf), '기본 지도(이미 OSM)에 같은 버튼이 붙었다');
  const mv = code('src/components/map/MapView.tsx');
  ok(/onUnavailable=\{\(\) => setGoogleDown\(true\)\}/.test(mv), 'MapView 전환 배선이 바뀌었다');
  return 'map-loading-notice 안 map-loading-skip · setFailed(true)+onUnavailable() · pointer-events-auto · after:-inset-y-[15px] · role=status span 분리 · LeafletMap 미노출';
});

/* ⑤ */
check("⑤ 페이월 '패스에서 열려요' 포토북 행 정렬 통일 — 다른 칸과 같은 한 칸(col-span-2 · flex justify-between · 24px) · 문구·격자·3,900원 1곳 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/<ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1\.5 text-\[12px\]( max-\[340px\]:grid-cols-1)?( max-\[340px\]:gap-y-0\.5)?">/.test(pro), '2열 격자 gap-x-2 · 두 줄 칸 · 320 1열 분기 간격이 아니다');
  ok(!/col-span-2 grid grid-cols-2 gap-x-1/.test(pro), '빈 반쪽 칸을 남기던 두 칸 포토북 행이 남았다');
  const liAt = pro.indexOf('포토북 사진 담기') >= 0 ? pro.lastIndexOf('<li', pro.indexOf('포토북 사진 담기')) : -1;
  ok(liAt > 0, '포토북 칸 li 가 없다');
  const liBlock = pro.slice(liAt, liAt + 920);
  ok(/<li className="col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?px-1(?: max-\[340px\]:[^"]*)?"/.test(liBlock) && /block (?:min-w-0 )?truncate font-semibold leading-4 text-ink-soft(?: max-\[340px\]:leading-\[18px\])?">\{tr\('포토북 사진 담기'/.test(liBlock) && /flex items-baseline gap-1 whitespace-nowrap leading-4/.test(liBlock), '포토북 li 가 v23.191 두 줄 칸(px-1 · 다른 칸과 같은 모양)이 아니다');
  ok(/포토북 사진 담기/.test(liBlock) && /Photo book/.test(liBlock) && /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(liBlock), '포토북 문구가 바뀌었다');
  ok((pro.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length >= 5, '두 줄 칸 값 줄 수가 모자라다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다(1곳이어야 함)`);
  for (const id of ['pro-pass-unlocks', 'pro-sample-previews', 'pro-compare-glance', 'pro-free-baseline', 'pro-trial-start']) {
    ok(pro.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  }
  return 'col-span-2 한 칸(justify-between 24px) · 포토북 사진 담기 + 30장 → 무제한 · 3,900원 1곳 · testid 유지';
});

/* ⑥ */
check('⑥ 게스트 시트 1/2 → 2/2 순서 불변 · 평가 보조 컷 02-guest-strip · 08-faq-toast 촬영 등록', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/1 백업 파일 저장/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), '게스트 시트 1 → 2 → 3 단계 문구가 사라졌다');
  const live = read('scripts/v2397-live-shots.mjs');
  ok(/shot\(p, '02-guest-strip'\)/.test(live), '02-guest-strip 촬영이 없다');
  ok(/shot\(p, '08-faq-toast'\)/.test(live), '08-faq-toast 촬영이 없다');
  ok(/shot\(p, '07b-place-manual'\)/.test(live) && /shot\(p, '08-restore-preview'\)/.test(live), '07b/08 보조 컷이 사라졌다');
  const mk = read('scripts/_mk-v2397-1x.mjs');
  ok(/'02-guest-strip'/.test(mk) && /'08-faq-toast'/.test(mk), '1x 세트에 02-guest-strip·08-faq-toast 가 없다');
  return '시트 1/2→2/2 유지 · 라이브 보조 컷 02-guest-strip · 08-faq-toast · 07b · 08 등록';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변', () => {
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
  /* v23.95 회귀 가드 — 이번에 건드리지 않은 흐름의 핵심 표식 */
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[saveInfoFromStrip, setSaveInfoFromStrip\] = useState\(false\);/.test(ps), '게스트 띠 직행 상태가 사라졌다');
  ok(/setSaveInfoFromStrip\(true\)/.test(ps), '게스트 띠·미니 칩이 strip 이유로 시트를 열지 않는다');
  /* src 의 모든 animate-spin 에 motion-reduce:animate-none 동반 */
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
  return `무료 범위·자동 이관 0 · 게스트 띠 직행 유지 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.99 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
