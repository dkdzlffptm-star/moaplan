/**
 * v23.132 단위 검증 — v23.128 3자 외부 평가(가중 8.5 · Gemini 8.9 / GPT 8.7 / Haiku 8.1 · 목표 9.5) 후보 5건을 무료·웹 범위에서 반영.
 *   ① 상단 토스트가 떠 있는 동안 '위치 공유' 말풍선(live-hint)은 잠시 숨김(display:none · 닫지 않음 — 토스트가 사라지면 다시 보임)
 *   ② 해외 장소 출처 줄(text-ink-mute→text-ink-soft) + '구글맵에서 열기' 실제 구글맵 검색 딥링크(타임라인 카드·장소 상세)
 *   ③ 05-guest-save-sheet 문구 압축 — 13px 안내 한 줄(복원하면 계정에 남아요…) + 번호 목록에서 단계 이름 중복 제거
 *   ④ index.html 공유 링크 Open Graph · Twitter 메타 태그(정적 · 외부 API 불요)
 *   ⑤ 지도 저작권 표기 대비 상향(배경 0.94 · 글자 #2f3947) · 06a-me-top 보관 기간 두 줄은 계약 유지(기각 사유 기록)
 *   ⑥ 라이브·1x 등록(v23129-live 경로) · 검사 3종 등록 · ⑦ 버전·SW 일치(0.8.132 / v23.132) · ⑧ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v23129:unit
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
check("① 상단 토스트 동안 '위치 공유' 말풍선(live-hint) 잠시 숨김 — html[data-top-toast] display:none · 옛 margin-top 12px 제거 · spacer 38/56 불변 · 토스트가 사라지면 그대로 복귀", () => {
  const css = read('src/index.css');
  const rule = css.split("html[data-top-toast] [data-testid='live-hint'] {")[1]?.split('}')[0] ?? '';
  ok(/display:\s*none/.test(rule), 'live-hint 숨김 규칙(display:none)이 없다');
  ok(!/margin-top:\s*12px/.test(rule), '옛 margin-top 12px 규칙이 남았다');
  ok(css.includes("html[data-top-toast='1'] .plan-toast-spacer") && css.includes("html[data-top-toast='hint'] .plan-toast-spacer"), '헤더 자리 확보(spacer 38/56) 규칙이 바뀌었다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('data-testid="live-hint"') && ps.includes('liveHintOpen &&'), 'live-hint 상태 기반 렌더가 바뀌었다');
  ok(!/data-top-toast.*liveHintOpen/.test(ps), 'liveHintOpen 상태를 지워 버리면 토스트 뒤 복귀가 안 된다');
  return 'data-top-toast → live-hint display:none · margin-top 12px 제거 · spacer 38/56 유지 · 상태(liveHintOpen) 불변';
});

/* ② */
check("② 해외 장소 출처 줄 — text-ink-soft(#4E5968) + '구글맵에서 열기' 구글맵 검색 딥링크(카드 item-data-source 는 버튼 밖 · 상세 place-data-source) · 문구·12px·truncate 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes("import { directionsUrl, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';"), 'TimelineTab mapAppUrl·osmSourceUrl import 가 없다');
  ok(/className="mt-0\.5 truncate text-\[12px\] leading-snug text-ink-soft" data-testid="item-data-source"/.test(tl), 'item-data-source 클래스(ink-soft)가 다르다');
  ok(!/text-ink-mute" data-testid="item-data-source"/.test(tl), '옛 ink-mute 가 남았다');
  /* v23.146 ① — 카드 해외 줄은 링크 두 개만('OSM · 구글맵에서 열기'). 한계 문구는 맨 위 timeline-data-note 1곳. */
  ok(tl.includes('data-testid="item-data-source-osm"') && tl.includes("tr(' · ', ' · ')") && tl.includes("'구글맵 평점·영업시간 보기'") && !tl.includes("tr(' · 평점 없음 · ', ' · no ratings · ')"), '해외 문구 조각이 다르다');
  ok(tl.includes('data-testid="timeline-data-note"') && tl.includes('평점·영업시간 없음 · 거리는 직선거리 추정'), '맨 위 1회 한계 안내가 없다');
  ok(tl.includes("data-testid=\"item-data-source-google\"") && /href=\{mapAppUrl\('google', \{ title: item\.title, address: item\.address, lat: cardCoords\[0\], lng: cardCoords\[1\] \}\)\}/.test(tl), '카드 구글맵 딥링크가 다르다');
  ok(/target="_blank"/.test(tl) && /rel="noreferrer"/.test(tl), '새 탭·noreferrer 가 없다');
  ok(!tl.includes("tr('이름·좌표만 저장"), '국내 카드 방어 문구 분기가 남았다');
  /* 카드 출처 줄은 버튼 밖(버튼 안에 <a> 금지) */
  const idx = tl.indexOf('data-testid="item-data-source"');
  const before = tl.slice(Math.max(0, idx - 2500), idx);
  const lastOpen = before.lastIndexOf('<button');
  const lastClose = before.lastIndexOf('</button>');
  ok(lastClose > lastOpen, 'item-data-source 가 아직 <button> 안에 있다(링크 중첩)');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(pl.includes("import { isShortMapLink, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';"), 'PlaceSheet mapAppUrl·osmSourceUrl import 가 없다');
  ok(/mt-1\.5 text-\[12px\] leading-snug text-ink-soft" data-testid="place-data-source"/.test(pl), 'place-data-source 클래스(ink-soft)가 다르다');
  ok(pl.includes('data-testid="place-data-source-osm"') && pl.includes("' · 평점 없음 · ', ' · no ratings · '") && pl.includes("'구글맵에서 열기'") && pl.includes("' · 직선거리 추정'"), '장소 상세 해외 문구 조각이 다르다');
  ok(pl.includes('data-testid="place-data-source-google"') && /mapAppUrl\('google', \{/.test(pl), '장소 상세 구글맵 딥링크가 없다');
  ok(pl.includes("'이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정'"), '장소 상세 국내 문구가 바뀌었다');
  return '카드(버튼 밖)·상세 ink-soft · 구글맵 검색 딥링크(item-data-source-google · place-data-source-google) · v23.146 ① 카드 해외 줄은 링크 두 개만 · 국내 줄 0 · 맨 위 timeline-data-note 1곳';
});

/* ③ */
check("③ 05-guest-save-sheet 문구 압축 — 13px 안내 '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'(중복 '로그인 → 복원' 제거) · 번호 목록은 '다운로드 › moaplan-backup-날짜.json' / \"마이 › '백업 파일에서 복원'\"(단계 이름은 칩이 맡음) · 진행 박스 유지", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("'복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'"), '새 13px 안내 문구가 없다');
  ok(!g.includes('로그인 → 복원까지 해야 이 계정에 남아요'), '옛 두 줄 안내 문구가 남았다');
  ok(/mt-1 text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g), '안내 13px 클래스가 바뀌었다');
  ok(g.includes("tr('다운로드 › moaplan-backup-날짜.json', 'Downloads › moaplan-backup-date.json')"), '백업 경로 1행 문구가 다르다');
  ok(g.includes("tr(\"마이 › '백업 파일에서 복원'\", \"My › 'Restore from backup file'\")"), '복원 경로 2행 문구가 다르다');
  ok(!g.includes('백업 파일 저장 → 다운로드') && !/(?<!Google로 )로그인 → 마이 › '백업 파일에서 복원'/.test(g), '단계 이름 중복이 남았다');
  ok(g.includes('data-testid="guest-sheet-steps-wrap"') && g.includes('data-testid="guest-sheet-steps"') && g.includes('data-testid="guest-sheet-steps-bar"'), '진행 박스(막대·칩)가 사라졌다');
  ok(!g.includes('계정으로 옮기기') && /data-testid="guest-sheet-steps"[\s\S]{0,200}role="status"/.test(g), 'v23.144 진행 알약 제거·단계 칩 role=status 가 아니다');
  return '13px 안내 1문장(290px ≤ 310) · 경로 2행 단계 이름 제거 · 진행 박스/알약 유지';
});

/* ④ */
check("④ index.html 공유 링크 Open Graph · Twitter 메타 — og:type/site_name/locale/title/description/url/image(절대 URL)/width/height/alt · twitter:card/title/description/image", () => {
  const html = read('index.html');
  for (const [prop, val] of [
    ['og:type', 'website'],
    ['og:site_name', '모아플랜'],
    ['og:locale', 'ko_KR'],
    ['og:title', '모아플랜 - 링크로 함께 짜는 모임·여행 일정'],
    ['og:description', '장소 투표 · 지도 · N빵 정산을 일정 한곳에. 링크 하나로 일행과 함께 짜요.'],
    ['og:url', 'https://moaplan-app.vercel.app/'],
    ['og:image', 'https://moaplan-app.vercel.app/icon-512.png'],
    ['og:image:width', '512'],
    ['og:image:height', '512'],
    ['og:image:alt', '모아플랜 앱 아이콘'],
  ]) {
    ok(html.includes(`<meta property="${prop}" content="${val}" />`), `${prop} 메타가 없다`);
  }
  for (const [name, val] of [
    ['twitter:card', 'summary'],
    ['twitter:title', '모아플랜 - 링크로 함께 짜는 모임·여행 일정'],
    ['twitter:description', '장소 투표 · 지도 · N빵 정산을 일정 한곳에. 링크 하나로 일행과 함께 짜요.'],
    ['twitter:image', 'https://moaplan-app.vercel.app/icon-512.png'],
  ]) {
    ok(html.includes(`<meta name="${name}" content="${val}" />`), `${name} 메타가 없다`);
  }
  ok(/<title>모아플랜/.test(html) && /name="description"/.test(html), '기존 title·description 이 사라졌다');
  ok(read('public/manifest.webmanifest').includes('icon-512') || read('public/manifest.webmanifest').includes('512'), 'og:image 가 가리키는 아이콘(512)이 public 에 없다');
  const exists = statSync('public/icon-512.png');
  ok(exists.size > 0, 'public/icon-512.png 가 없다');
  return 'og 10종 + twitter 4종 · 절대 URL(vercel) · 기존 title/description 유지 · icon-512.png 존재';
});

/* ⑤ */
check("⑤ 지도 저작권 표기 대비 상향 — 배경 rgba(255,255,255,0.94) · 글자 #2f3947 · a font-weight 600 · 9px/12px 줄 · +/− 아래 여백 24px(18→24 확대) 유지 / 06a-me-top 보관 기간 두 줄은 계약(v23115·v23116) 유지로 기각", () => {
  const css = read('src/index.css');
  const attr = css.split('.mp-leaflet .leaflet-control-attribution {')[1]?.split('}')[0] ?? '';
  ok(/background:\s*rgba\(255, 255, 255, 0\.94\)/.test(attr), '저작권 표기 배경 불투명도가 0.94 가 아니다');
  ok(/color:\s*#2f3947/.test(attr), '저작권 표기 글자색이 #2f3947 이 아니다');
  ok(/font-size:\s*9px/.test(attr) && /line-height:\s*12px/.test(attr), '9px/12px 규칙이 바뀌었다');
  ok(/box-shadow:/.test(attr), '옅은 그림자가 없다');
  const aRule = css.split('.mp-leaflet .leaflet-control-attribution a {')[1]?.split('}')[0] ?? '';
  ok(/font-weight:\s*600/.test(aRule) && /color:\s*#2f3947/.test(aRule), '링크 글자 규칙이 다르다');
  const bar = css.split('.mp-leaflet .leaflet-bar {')[1]?.split('}')[0] ?? '';
  ok(/margin-bottom:\s*24px/.test(bar), '+/− 아래 여백 24px(v23.132 ① 18→24 확대 · ≥18 계약 유지)이 아니다');
  /* 기각(기록) — 06a-me-top 보관 기간 한 줄 압축은 360 폭에서 2줄로 넘어가고 v23115/v23116 계약(h 30~40)을 깨서 생략 */
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/text-\[13px\] leading-\[17px\] text-ink" data-testid="me-storage-note"/.test(ss), '보관 기간 노트 13px 계약이 바뀌었다');
  ok(/보관: 앱 삭제 전까지/.test(ss) && /지우기: 브라우저 설정/.test(ss), '보관 기간 문구가 바뀌었다');
  return 'attribution bg 0.94 · #2f3947 · link 600 · 9/12px · bar 24px(v23.132 ① 18→24) / 보관 기간 노트는 계약 유지(기각 근거 notes)';
});

/* ⑥ */
check('⑥ v23.132 라이브·1x 등록 — v23129-live 경로 · _mk-v23129-1x · 검사 3종 등록 · 라이브에 새 실측(토스트↔안내줄·출처 링크·게스트 시트·OG)', () => {
  const live = read('scripts/v23129-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23129-live'") && live.includes("'qa-results', 'v23129-live-1x'"), '라이브 출력 경로가 v23129-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23128-live'"), '옛 v23128-live 출력 경로가 남았다');
  ok(live.includes('live-hint') && live.includes("hintDisplay === 'none'"), '상단 토스트 동안 live-hint 숨김 실측이 없다');
  ok(live.includes('item-data-source-google') && live.includes("link?.tag === 'A'"), '출처 줄 구글맵 링크 실측이 없다');
  ok(live.includes('guest-sheet-steps-note') && live.includes('복원하면 계정에 남아요'), '게스트 시트 문구 압축 실측이 없다');
  ok(live.includes('og:title'), 'OG 메타 실측이 없다');
  const mk = read('scripts/_mk-v23129-1x.mjs');
  ok(mk.includes('v23129-live/raw') && mk.includes('v23129-live-1x'), '_mk-v23129-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23129:unit', 'verify:v23129', 'v23129-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23129-live 경로 · 4후보 실측 · 검사 3종 등록';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · 0.8.132 (v23.132)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.205', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION}`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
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
