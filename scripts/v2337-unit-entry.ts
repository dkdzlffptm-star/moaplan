/**
 * v23.37 단위 검증 — 환율 기준 이름 통일 · 검색 썸네일 플레이스홀더 · 지도 폴백 문구 · 페이월 압축
 *
 *   ① 버전·서비스워커 일치 (0.8.37 / v23.37)
 *   ② 환율 칩·환율 시트·정산 지출 줄·비회원 공유가 **같은 기준 이름(참고 환율)** 과
 *      **같은 100단위 표기**를 쓴다 — '실시간' vs '작성 시점'으로 기준이 둘로 보이던 문제.
 *   ③ 장소 검색 썸네일: 미니맵 타일이 오기 전에는 카테고리 아이콘이 보인다(빈 회색 상자 없음).
 *      타일이 실패하면 지금처럼 카테고리 비주얼로 내려간다.
 *   ④ 지도 폴백 문구는 한 화면에 한 번 — 하단 안내에서 '기본 지도' 폴백 어구를 뺐다.
 *   ⑤ 페이월: 비교표가 CTA 위(옵션 카드 앞)에 있고, 카드 혜택 4줄(표와 중복)은 없다.
 *   ⑥ 터치 타깃: 환율 칩 32px · 비회원 Day 탭 32px · 여행 모드 스위치 히트영역 확장.
 *   ⑦ 여행 모드 스위치를 켜고 끌 때 무엇이 바뀌는지 한 줄로 알려 준다.
 *   ⑧ 검사가 만든 브라우저 게스트를 지우는 정리 함수가 두 검사에 연결돼 있다.
 *
 *   npm run verify:v2337:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { ratePairLabel } from '../src/lib/exchangeRates';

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

// ① 버전
check('① 버전·서비스워커 표기 일치(버전을 올려도 표기 모양·세 곳 일치만 본다)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^\d+\.\d+\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(APP_VERSION === pkg.version, `version.ts ${APP_VERSION} ≠ package ${pkg.version}`);
  ok(/^v\d+\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION_LABEL === `${APP_VERSION} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

// ② 환율 기준 이름·단위 통일
check('② 환율 기준이 화면마다 같다(참고 환율 · 100단위)', () => {
  const bar = read('src/components/plan/TravelBar.tsx');
  const split = read('src/components/plan/SplitTab.tsx');
  const share = read('src/components/ShareScreen.tsx');
  ok(!/tr\('실시간'/.test(bar), '환율 칩 배지에 실시간 잔존');
  ok(bar.includes("tr('참고', 'Ref.')"), '환율 칩 배지가 참고가 아님');
  ok(bar.includes('현재 참고 환율이에요'), '환율 시트 안내가 현재 참고 환율이 아님');
  ok(bar.includes('참고 환율로 되돌리기'), '되돌리기 문구 미정리');
  ok(!bar.includes('실시간 환율이에요'), '옛 실시간 문구 잔존');
  ok(split.includes('현재 참고 ${ratePairLabel'), '정산 지출 줄이 현재 참고가 아님');
  ok(share.includes('ratePairLabel(currencyCode, fx.rate)'), '비회원 공유가 100단위 표기를 쓰지 않음');
  ok(!share.includes('1 ${currencyCode} = ${formatRate'), '비회원 공유에 1단위 옛 표기 잔존');
  const jpy = ratePairLabel('JPY', 8.2188);
  ok(jpy.includes('100') && jpy.includes('821'), `JPY 100단위 표기: ${jpy}`);
  const usd = ratePairLabel('USD', 1380.41);
  ok(usd.includes('1 ='), `USD 1단위 표기: ${usd}`);
  return `칩·시트·정산·공유 = 참고 환율 · ${jpy} / ${usd}`;
});

// ③ 검색 썸네일 플레이스홀더
check('③ 썸네일: 타일 전에는 카테고리 아이콘, 실패하면 카테고리 비주얼', () => {
  const thumb = read('src/components/place/PlaceThumb.tsx');
  ok(thumb.includes('mapLoaded'), '타일 로드 상태가 없다');
  ok(/!mapLoaded && <span[^>]*>\{meta\.emoji\}<\/span>/.test(thumb), '로딩 중 카테고리 아이콘 없음');
  /* v23.40: 프리로드를 화면 밖 `new Image()` 로 바꿨다 — display:none + loading=lazy 인 <img> 는
     캐시가 따뜻할 때 load 가 오지 않아(data-map-loaded 0/9, 10초까지) 썸네일이 이모지로 남았다. */
  ok(/im\.onload = \(\) => \{ if \(alive\) setMapLoaded\(true\); \}/.test(thumb) || thumb.includes('onLoad={() => setMapLoaded(true)}'), '타일 load 배선 없음');
  ok(/badge && mapLoaded && \(/.test(thumb), '아이콘 상태에서도 지도 위치 라벨이 뜬다');
  ok(thumb.includes('im.onerror = () => { if (alive) setMapFailed(true); }') || thumb.includes('onError={() => setMapFailed(true)}'), '타일 실패 폴백 없음');
  ok(thumb.includes("data-thumb=\"category\""), '카테고리 폴백 없음');
  // v23.39: 썸네일 미니맵에 줌(THUMB_ZOOM=14)을 함께 넘긴다 — 48px 상자에 z16 은 글자 조각만 보였다.
  ok(thumb.includes('miniMapStyle(point.lat, point.lng, size, mapLoaded, THUMB_ZOOM)'), '타일을 로드 전에 깔거나 줌을 안 넘긴다');
  const photo = read('src/lib/placePhoto.ts');
  ok(photo.includes('drawTiles = true'), 'drawTiles 인자 없음');
  ok(photo.includes("backgroundColor: 'transparent'"), '로드 전 배경이 투명하지 않음');
  return 'loading → 아이콘 · loaded → 타일 · error → 카테고리';
});

// ④ 지도 폴백 문구 한 번만
check('④ 지도 폴백 어구는 배지 한 곳 — 하단 안내에서 뺐다', () => {
  const copy = read('src/lib/mapCopy.ts');
  const route = read('src/components/plan/RouteMap.tsx');
  ok(!copy.includes('overseasNoteBasic') && !copy.includes('overseasNoteGoogle'), '해외 하단 폴백 문구 키가 남아 있다');
  ok(!route.includes('MAP_TEXT.overseasNote'), '해외 하단이 아직 폴백 문구를 그린다');
  ok(route.includes('번호 핀을 누르면'), '하단 핀 읽기 안내가 사라졌다');
  ok(route.includes('OpenStreetMap(오픈스트리트맵)'), '국내 하단이 출처를 말하지 않는다(v23.81 — 전체 이름은 배지 근거 상자)');
  ok(/data-testid="map-switch-fallback-hint"[\s\S]{0,120}role="status"/.test(route), '국내 폴백 안내가 상태로 읽히지 않는다(v23.126 ② — 힌트가 role=status, sr-only 고지는 이중 낭독 방지로 제거)');
  ok(route.includes('MAP_TEXT.fallbackNotice.ko'), '폴백 배지가 사라졌다');
  ok(read('src/components/map/MapAutoNotice.tsx').includes('overseasBadgeBasic'), '해외 배지 없음');
  return '배지 1 + 하단 출처 1';
});

// ⑤ 페이월 압축
check('⑤ 페이월: 비교표가 옵션 카드 앞에 있고 카드 혜택 중복이 없다', () => {
  const pro = read('src/components/ProModal.tsx');
  const tableAt = pro.indexOf('data-testid="pro-free-note"');
  const optionAt = pro.indexOf('data-testid={`pro-option-${opt.id}`}');
  const ctaAt = pro.indexOf('data-testid="pro-trial-start"');
  /* v23.110 ② — 상단 안내를 '패스에서 열려요' 격자 카드 안으로 합쳤다(카드 아래 · CTA 앞). */
  ok(tableAt > 0 && optionAt > 0 && tableAt > optionAt && ctaAt > tableAt, '무료 한도 줄이 옵션 카드·경계 격자보다 앞에 있다');
  ok(ctaAt > optionAt, 'CTA 순서가 이상하다');
  ok(!pro.includes('PASS_FEATURES'), '카드 혜택 목록(표와 중복)이 남아 있다');
  ok(!pro.includes('<ul className="mt-2.5 space-y-1 pl-7">'), '혜택 ul 이 남아 있다');
  ok(pro.includes('data-testid="pro-beta-note"'), '베타 고지가 사라졌다');
  const noteAt = pro.indexOf('data-testid="pro-beta-note"');
  /* v23.62 ② 계약 갱신 — 고지(칩 + '지금 결제 없음 …')는 자동 결제 오해를 없애려고 CTA **아래**로 내려갔다.
     같은 고정 띠 안에서 버튼 바로 뒤에 붙어 있는지만 본다. */
  /* v23.126 ② — CTA 바로 아래 '실제 결제 없음 — 30일 뒤 …' 한 줄(pro-cta-nopay)이 들어가 여유를 2400→3600 으로 넓힌다. */
  ok(noteAt > 0 && noteAt - ctaAt > 0 && noteAt - ctaAt < 3600, '베타 고지가 CTA 바로 아래가 아니다');
  ok(pro.includes('sticky -bottom-5'), 'CTA 고정 컨테이너 없음');
  return '표 → 카드 → 베타 한 줄 → CTA';
});

// ⑥ 터치 타깃
check('⑥ 터치 타깃: 환율 칩 32px · 비회원 Day 탭 32px · 스위치 히트영역', () => {
  const bar = read('src/components/plan/TravelBar.tsx');
  const rateBlock = bar.slice(Math.max(0, bar.indexOf('data-testid="travelbar-rate"') - 400), bar.indexOf('data-testid="travelbar-rate"') + 200);
  ok(rateBlock.includes('min-h-[32px]'), '환율 칩이 32px 미만');
  const share = read('src/components/ShareScreen.tsx');
  ok(/min-h-\[32px\][^`]*rounded-xl px-3\.5 py-1\.5/.test(share), '비회원 Day 탭이 32px 미만');
  const controls = read('src/components/ui/Controls.tsx');
  ok(controls.includes("after:-inset-y-[6px]"), '스위치 히트영역 확장 없음');
  ok(controls.includes('h-[26px] w-11'), '스위치 보이는 크기가 바뀌었다');
  return '칩 32 · Day 탭 32 · 스위치 44×26(+6px)';
});

// ⑦ 여행 모드 안내
check('⑦ 여행 모드 스위치가 무엇을 바꾸는지 알려 준다', () => {
  const plan = read('src/components/plan/PlanScreen.tsx');
  ok(plan.includes('여행 모드 켬 — 현지 시각·환율·날씨·항공편'), '켤 때 안내 없음');
  ok(plan.includes('여행 모드 끔 — 현지 시각만 남겨요'), '끌 때 안내 없음');
  ok(plan.includes('title={tr('), '스위치 설명(title) 없음');
  return '토스트 2 + title';
});

// ⑧ 게스트 정리 연결
check('⑧ 검사가 만든 브라우저 게스트를 지운다(verify:invite · v2334)', () => {
  const helper = read('scripts/lib/browser-guest-cleanup.mjs');
  ok(helper.includes('delete_my_account'), '정리 RPC 없음');
  ok(helper.includes('access_token'), '세션 토큰을 읽지 않는다');
  const invite = read('scripts/verify-nickname-invite.mjs');
  ok(invite.includes('deleteBrowserGuests(openPages'), 'verify:invite 정리 미연결');
  const k = read('scripts/v2334-check.mjs');
  ok(k.includes('deleteBrowserGuests([page]'), 'v2334 정리 미연결');
  return 'helper + 2 검사';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.37 단위 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
