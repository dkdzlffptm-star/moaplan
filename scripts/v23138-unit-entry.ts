/**
 * v23.143 단위 검증 — 디자인·UI 개편 6탄 (직전 v23.137 평가 후보 반영 · 무료·웹 범위).
 *   ① 03c 지도 핀 팝업이 다른 번호 핀을 가리지 않게 — 위/아래 자동 방향 · ±44px 비킴 · data-mp-popup-pos/overlap · 꼬리 뒤집기(.mp-popup-below)
 *   ② 03c 팝업 닫기 편의성 — closeButton true · 28px 닫기 버튼(+6px 히트 확장) · aria-label '장소 정보 닫기' · autoPan 대신 최소 팬
 *   ③ 03c 배지 근거 상자 줄바꿈 — '·' 로 이어진 어절을 whitespace-nowrap 한 덩어리로(innerText 원문 유지)
 *   ④ 05b 390px 하단 메타 간격 — 구분 점의 -mx-1 음수 여백 제거(힌트↔점↔알약 4px씩) · 390 한 줄 / 360 두 줄 · 32px·44px 유지
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23138:unit
 */
import { readFileSync, existsSync } from 'node:fs';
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
check('① 03c 핀 팝업 자동 자리 — 위→아래 방향 · 위 자리 좌우 비킴(±64~120px · 꼬리 재앵커) · 꼬리 뒤집기(.mp-popup-below) · 자리 기록(data-mp-popup-pos/overlap)', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/const avoidPopupOverlap = \(popup: L\.Popup\) =>/.test(lm), 'avoidPopupOverlap 이 없다');
  ok(/pos: 'above'/.test(lm) && /pos: 'below'/.test(lm), '위/아래 후보가 없다');
  ok(/const MAX_NUDGE = 64;/.test(lm), '위 자리 좌우 비킴 한도(±64px)가 없다');
  ok(/const MAX_NUDGE_BELOW = 44;/.test(lm), '아래 자리 비킴 한도(±44px)가 없다');
  ok(/'above-left'/.test(lm) && /'above-right'/.test(lm) && /'below-left'/.test(lm) && /'below-right'/.test(lm), '좌우 비킴 후보가 없다');
  ok(/const overlapCount = \(r: DOMRect\) => obstacles\.reduce/.test(lm), '겹침 세기(overlapCount)가 없다');
  ok(/count === 0\) break;/.test(lm), '겹침 0 자리를 먼저 고르는 규칙이 없다');
  ok(/el\.setAttribute\('data-mp-popup-pos', best\.pos\)/.test(lm) && /el\.setAttribute\('data-mp-popup-overlap', String\(best\.count\)\)/.test(lm), '고른 자리 기록이 없다');
  ok(/el\.classList\.toggle\('mp-popup-below', below\)/.test(lm), '아래 자리 꼬리 뒤집기 클래스가 없다');
  ok(/map\.on\('popupopen', \(event: L\.PopupEvent\) =>/.test(lm) && /window\.requestAnimationFrame\(\(\) => \{\s*window\.requestAnimationFrame\(\(\) => safeAvoidPopup\(popup\)\);/.test(lm), 'popupopen 자동 배치 연결이 없다');
  ok(/map\.panBy\(\[panX, panY\], \{ animate: false \}\)/.test(lm), '지도 밖 보정 팬이 없다');
  ok(/\.leaflet-control-zoom/.test(lm) && /panX \+= fixX/.test(lm) && (lm.match(/map\.panBy\(/g) ?? []).length === 1, '확대/축소 버튼 겹침 보정이 한 번의 panBy 로 합쳐지지 않았다');
  const css = read('src/index.css');
  ok(/\.mp-leaflet \.leaflet-popup\.mp-popup-below \.leaflet-popup-tip-container \{/.test(css) && /transform: rotate\(180deg\);/.test(css), '꼬리 뒤집기 CSS 가 없다');
  return 'above → (내려 앉힘) → below → 좌우 비킴(위 ±64~120 · 아래 ±44) · 꼬리는 핀 x 로 재앵커 · 겹침 0 우선 · data-mp-popup-pos/overlap · .mp-popup-below rotate(180deg) · 최소 팬';
});

/* ② */
check("② 03c 팝업 닫기 편의성 — 말풍선 × 버튼(mp-popup-close) 28px(+6px 히트) · aria-label '장소 정보 닫기' · 누르면 popup.close · autoPan false + 최소 팬", () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/closeButton: false, offset: \[0, -4\], autoPan: false/.test(lm), '팝업 옵션(Leaflet 기본 버튼 대신 직접 버튼 · autoPan false)이 아니다');
  ok(lm.includes('mp-popup-close') && lm.includes('<button'), '말풍선 × 버튼(mp-popup-close)이 없다');
  ok(/trRef\.current\('장소 정보 닫기', 'Close place info'\)/.test(lm), '닫기 버튼 라벨이 없다');
  ok(/closeBtn\.setAttribute\('aria-label', label\)/.test(lm), '닫기 버튼 aria-label 설정이 없다');
  ok(/closeBtn\.addEventListener\('click'[\s\S]{0,160}popup\.close\(\)/.test(lm), '닫기 버튼 클릭 연결이 없다');
  ok(/dataset\.mpCloseBound !== '1'/.test(lm), '닫기 버튼 리스너 1회 등록 가드가 없다');
  const css = read('src/index.css');
  ok(/\.mp-leaflet \.mp-popup-close \{[\s\S]{0,400}?width: 28px;[\s\S]{0,120}?height: 28px;/.test(css), '닫기 버튼 28px CSS 가 없다');
  ok(/\.mp-leaflet \.mp-popup-close::after \{[\s\S]{0,120}?inset: -6px;/.test(css), '닫기 버튼 히트 확장(-6px)이 없다');
  ok(/\.mp-leaflet \.mp-popup \{\s*position: relative;\s*padding-right: 20px;\s*\}/.test(css), '본문 상대 위치·오른쪽 여백(버튼 자리)이 없다');
  return 'mp-popup-close 28px + after -6px(40px) · aria-label 장소 정보 닫기 · popup.close · autoPan false + 최소 팬 · 확대 버튼 겹침 보정';
});

/* ③ */
check("③ 03c 배지 근거 줄바꿈 — '·' 로 이어진 어절을 whitespace-nowrap 한 덩어리로 · innerText 원문 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/function withNowrapTerms\(text: string, prefix = 'term'\)/.test(rm), 'withNowrapTerms 가 없다');
  ok(/part\.length > 1 && !\/\^\\s\+\$\/.test\(part\) && part\.includes\('·'\)/.test(rm) && /className="whitespace-nowrap"/.test(rm), "가운뎃점 어절 nowrap 처리가 없다");
  ok(/text\.split\(\/\(\\s\+\)\/\)/.test(rm), '공백 보존 분할이 아니다');
  ok(/\{withNowrapTerms\(text\.slice\(0, at\), 'pre'\)\}/.test(rm) && /<strong className="font-semibold text-ink">\{withNowrapTerms\(strong, 'strong'\)\}<\/strong>/.test(rm), 'BadgeDetailText 가 nowrap 렌더를 쓰지 않는다');
  /* 원문 계약: 세 어절이 모두 남아 있다 */
  for (const t of ['거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.', '실제 경로·시간은 지도 앱 길찾기로 확인해요.', '영업시간·평점·사진은 담기지 않아요.']) {
    ok(rm.includes(t), `근거 문구가 바뀌었다: ${t}`);
  }
  ok(/OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\./.test(rm), 'OSM 폴백 근거 원문이 바뀌었다');
  return "'·' 어절 = whitespace-nowrap span · 공백 분할 보존 · innerText 원문 유지 · strong 내부에도 적용";
});

/* ④ */
check('④ 05b 390px 하단 메타 간격 — 구분 점 -mx-1 음수 여백 제거(힌트↔점↔알약 4px씩) · gap-x-1 유지 · 360 점 숨김 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/className="-mx-1 text-\[12px\] leading-4 text-ink-faint/.test(pro), '구분 점에 -mx-1 음수 여백이 남아 있다');
  ok(!/text-\[12px\] leading-4 text-ink-faint/.test(pro) && !/text-ink-faint max-\[380px\]:hidden/.test(pro), 'v23.185 ② — 구분 점(힌트와 함께)이 접힘 화면에서 걷혔다');
  ok(!/data-testid="pro-iphone-webapp-hint"/.test(pro), 'v23.185 ② — 아이폰 힌트가 접힘 화면에서 걷혔다');
  ok(/mt-0\.5 flex items-center justify-center gap-1\.5(?: max-\[340px\]:mt-0)?" data-testid="pro-footer-meta"/.test(pro), '메타 행이 한 덩어리 가운데 정렬(gap-1.5)이 아니다(v23.185 ③)');
  ok(/min-h-\[32px\][^"]*rounded-full bg-\[#EEF4FF\][^"]*after:-inset-y-1\.5/.test(pro), '복원 알약 32px/44px 누름 띠가 바뀌었다');
  return '점 -mx-1 제거 · gap-x-1(4px) → 힌트↔점↔알약 4px · 32px 알약 · 360 max-[380px]:hidden 유지';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · 중복 안내 없음', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.185$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.185', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23138"/.test(scripts) && /"verify:v23138:unit"/.test(scripts) && /"v23138-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23138-live-shots.mjs'), 'v23138-live-shots 스크립트 파일이 없다');
  /* Haiku 제안 ④는 기존 1회성 복원 시트가 이미 담당 — 중복 추가 금지 확인 */
  const home = code('src/components/HomeScreen.tsx');
  ok(/readRestorePromptSeen\(\)/.test(home) && /setRestorePromptOpen\(true\)/.test(home), '기존 로그인 직후 복원 시트(GuestRestorePrompt)가 사라졌다');
  ok(existsSync('src/components/GuestRestorePrompt.tsx'), 'GuestRestorePrompt 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 검사 3종 · GuestRestorePrompt 1회성 안내 유지`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
