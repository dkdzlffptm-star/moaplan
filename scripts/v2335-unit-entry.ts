/**
 * v23.35 단위 검증 — 해외 지도 문구·UX 마감(옵션 A, 비용 0)
 *
 *   ① 버전·서비스워커 일치 (0.8.35 / v23.35)
 *   ② 폴백 문구는 `lib/mapCopy` 한 곳 — 세 지도 화면이 같은 문장을 쓴다(장애 톤 회귀 금지)
 *   ③ 해외 자동 전환 배지·동선 하단 문구가 "보는 중 + 그대로" 톤이고, 스크린리더 문구도 있다
 *   ④ ⋯ 버튼 이름이 실제 메뉴 항목만 나열한다(이동·공항 카드에 '대안' 없음)
 *   ⑤ 해외 '길 찾기'는 구글맵으로 열린다는 사실과, 좌표가 없으면 검색으로 열린다는 차이를 알린다
 *   ⑥ 해외 장소 검색의 출처 배지가 Photon/Wikidata/OSM 약어가 아니라 '현지 지도'
 *   ⑦ 거리 표기는 직선거리·도심 도보 어림임을 숨기지 않는다(v23.28·v23.30 회귀)
 *
 *   npm run verify:v2335:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT, placeSourceLabel } from '../src/lib/mapCopy';
import { distanceLabel } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';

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
const HANGUL = /[가-힣]/;
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function main() {
  check('VER-1 버전 표기 일치(package.json·version.ts·sw.js)', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, `${SW_CACHE_VERSION} ≠ moaplan-${BUILD_TAG}`);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  check('MAP-1 폴백 문구는 lib/mapCopy 한 곳에서 온다', () => {
    const copy = read('src/lib/mapCopy.ts');
    ok(copy.includes('기본 지도로 보는 중 · 핀과 동선은 그대로예요'), 'mapCopy 에 폴백 문구 없음');
    // v23.35 교차검증: '동선'은 실제 도로 경로가 아니라 핀을 이은 선 — EN 'exact'는 직선거리 안내와 모순된다.
    ok(copy.includes('Showing the basic map · pins and routes stay as they are'), 'mapCopy 에 EN 폴백 문구 없음');
    ok(!copy.includes('pins and routes are exact'), 'EN 에 exact(정확) 과장이 남아 있다');
    for (const file of ['src/components/plan/RouteMap.tsx', 'src/components/map/MapPickerSheet.tsx']) {
      const src = stripComments(read(file));
      ok(src.includes('MAP_TEXT.fallbackNotice'), `${file}: 공용 문구를 쓰지 않는다`);
      ok(!src.includes('기본 지도로 보는 중 · 핀과 동선은 그대로예요'), `${file}: 문장이 따로 하드코딩돼 있다`);
    }
    return 'RouteMap · MapPickerSheet → MAP_TEXT.fallbackNotice';
  });

  check('MAP-2 장애 톤 폴백 문구가 남아 있지 않다', () => {
    for (const file of ['src/components/map/MapPickerSheet.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/map/LeafletMap.tsx', 'src/components/map/MapAutoNotice.tsx']) {
      const src = stripComments(read(file));
      ok(!src.includes('불러오지 못해 기본 지도'), `${file}: 옛 문구 남음`);
      ok(!src.includes('못 불러와 기본 지도'), `${file}: 옛 문구 남음`);
    }
    return '4개 지도 컴포넌트 모두 장애 톤 없음';
  });

  check('MAP-3 해외 기본 지도 배지는 "보는 중" 톤 + 스크린리더 안내', () => {
    ok(MAP_TEXT.overseasBadgeBasic.ko.includes('기본 지도로 보는 중'), MAP_TEXT.overseasBadgeBasic.ko);
    ok(/핀과 동선/.test(MAP_TEXT.overseasBadgeBasicAria.ko), 'aria 에 핀과 동선 없음');
    ok(/그대로/.test(MAP_TEXT.overseasBadgeBasicAria.ko), 'aria 에 그대로 없음');
    // 해외 길찾기는 인앱이 아니라 구글맵으로 열린다 — 그 사실을 aria 가 말해야 한다.
    ok(/구글맵으로 열 수 있어요/.test(MAP_TEXT.overseasBadgeBasicAria.ko), 'aria 에 구글맵 안내 없음');
    const notice = stripComments(read('src/components/map/MapAutoNotice.tsx'));
    ok(notice.includes('MAP_TEXT.overseasBadgeBasic'), 'MapAutoNotice 가 공용 배지 문구를 쓰지 않는다');
    ok(notice.includes('aria-label={aria}'), 'aria-label 이 없다');
    ok(notice.includes("role=\"status\""), 'role=status 가 없다');
    // 글자 크기를 키운 기기·360px 에서도 지도 조작 버튼과 겹치지 않게 폭을 묶는다.
    ok(notice.includes('max-w-[calc(100%-120px)]'), '배지 최대 폭 가드가 없다');
    return `${MAP_TEXT.overseasBadgeBasic.ko} / ${MAP_TEXT.overseasBadgeBasicAria.ko}`;
  });

  /* v23.37: 해외 지도 위 배지가 '지금 어떤 지도인지 + 핀·동선은 그대로'를 이미 말한다.
     하단에서 같은 말을 되풀이하면 한 화면에 폴백 문구가 세 번 보인다(외부 평가 지적) —
     이제 하단은 핀 읽는 법만 남기고, 폴백 어구는 배지 한 곳에서만 말한다. */
  check('MAP-4 해외 동선 하단은 폴백 문구를 되풀이하지 않는다', () => {
    const keys = Object.keys(MAP_TEXT) as string[];
    ok(!keys.includes('overseasNoteBasic') && !keys.includes('overseasNoteGoogle'), '해외 하단 문구 키가 남아 있다');
    const route = stripComments(read('src/components/plan/RouteMap.tsx'));
    ok(!route.includes('MAP_TEXT.overseasNote'), 'RouteMap 이 해외 하단 문구를 그린다');
    ok(route.includes('MAP_TEXT.fallbackNotice.ko') || route.includes('MapAutoNotice'), '지도 위 배지가 사라졌다');
    ok(route.includes('번호 핀을 누르면'), '하단 핀 안내가 사라졌다');
    return '배지 1곳에서만 폴백 안내';
  });

  check('CARD-1 ⋯ 이름은 짧고, 메뉴 항목은 툴팁·role 로 알린다', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    ok(src.includes('const moreKo ='), 'moreKo 동적 목록 없음');
    ok(src.includes('const moreEn ='), 'moreEn 동적 목록 없음');
    ok(/noBackup \? \[\] : \['대안'\]/.test(src), '대안을 카드 종류로 거르지 않는다');
    ok(/totalDays > 1 \? \['다른 날'\] : \[\]/.test(src), '다른 날을 일수로 거르지 않는다');
    ok(!src.includes('더보기 (코멘트·바우처·대안·다른 날)'), '고정 aria-label 이 남아 있다');
    // v23.35 교차검증: 이름에 하위 메뉴를 통째로 넣는 것은 WAI-ARIA 안티패턴(카드마다 30~45자 낭독).
    ok(src.includes('aria-label={tr(`${item.title} 더보기`'), 'aria-label 이 짧은 이름이 아니다');
    ok(src.includes('aria-haspopup="menu"'), 'aria-haspopup 없음');
    ok(src.includes('role="menu"'), '메뉴 role 없음');
    ok((src.match(/role="menuitem"/g) ?? []).length >= 3, '메뉴 항목 role 이 3개 미만');
    ok(src.includes('${moreKo.join('), '툴팁이 실제 항목 목록을 쓰지 않는다');
    return '이름=더보기 / 툴팁=대안·코멘트·바우처·다른 날 / role=menu·menuitem';
  });

  check('CARD-2 해외 길찾기는 구글맵으로 열린다고 먼저 말한다', () => {
    ok(MAP_TEXT.directionsCardAria.ko.includes('구글맵'), '카드 aria 에 구글맵 없음');
    ok(MAP_TEXT.directionsLegAria.ko.includes('구글맵'), '구간 aria 에 구글맵 없음');
    ok(MAP_TEXT.directionsOpened.ko.includes('구글맵'), '토스트에 구글맵 없음');
    ok(MAP_TEXT.directionsSearchOnly.ko.includes('검색했어요'), '이름 검색 안내 없음');
    ok(!MAP_TEXT.directionsSearchOnly.ko.includes('좌표가 없어'), '실패감 있는 \"좌표가 없어\"가 남아 있다');
    const tab = read('src/components/plan/TimelineTab.tsx');
    ok(tab.includes('abroadTarget') && tab.includes('MAP_TEXT.directionsCardAria'), '카드가 해외 여부를 반영하지 않는다');
    ok(tab.includes('abroadLeg') && tab.includes('MAP_TEXT.directionsLegAria'), '구간 링크가 해외 여부를 반영하지 않는다');
    const screen = read('src/components/plan/PlanScreen.tsx');
    ok(screen.includes('hasCoords'), '좌표 유무로 토스트를 나누지 않는다');
    ok(screen.includes('MAP_TEXT.directionsSearchOnly'), '이름 검색 토스트가 없다');
    ok(!screen.includes('구글맵 길 안내를 열었어요'), '옛 토스트 문구가 남아 있다');
    // 좌표가 없을 때 여행 도시를 검색어에 붙여야 동명 매장(한국)으로 열리지 않는다.
    ok(screen.includes('addressWithCity') && screen.includes('plan.destination'), '검색어에 여행 도시를 붙이지 않는다');
    return '카드·구간·토스트 모두 실제 열리는 화면을 말함';
  });

  check('SRCH-1 해외 검색 출처 배지는 약어가 아니라 뜻이다', () => {
    const tr = (ko: string) => ko;
    ok(placeSourceLabel(tr, 'local') === '추천', 'local');
    ok(placeSourceLabel(tr, 'kakao') === '카카오', 'kakao');
    // v23.35 교차검증: '현지 지도'는 그 나라 공식 지도로, '위키'는 백과 문서로 오해될 수 있다.
    ok(placeSourceLabel(tr, 'wikidata') === '명소', 'wikidata');
    ok(placeSourceLabel(tr, 'photon') === '오픈지도', 'photon');
    ok(placeSourceLabel(tr, 'osm') === '오픈지도', 'osm');
    const picker = stripComments(read('src/components/map/MapPickerSheet.tsx'));
    ok(picker.includes('placeSourceLabel(tr, row.source)'), '결과 행이 공용 라벨을 쓰지 않는다');
    ok(picker.includes('placeSourceLabel(tr, detailSuggestion.source)'), '상세 시트가 공용 라벨을 쓰지 않는다');
    ok(!/'\s*Photon\s*'/.test(picker) && !/'Wikidata'/.test(picker), 'Photon/Wikidata 문자열이 남아 있다');
    return '추천 · 카카오 · 명소 · 오픈지도';
  });

  check('GEO-1 거리 표기는 직선거리·도심 도보 어림을 숨기지 않는다', () => {
    setLang('ko');
    const near = distanceLabel(0.45);
    const mid = distanceLabel(34.9);
    const far = distanceLabel(820);
    ok(near.includes('직선 약 450m'), `근거리: ${near}`);
    ok(/도심 도보 약 \d+~\d+분/.test(near), `근거리 도보 범위 없음: ${near}`);
    ok(mid.includes('직선 약') && mid.includes('차로 환산 약'), `중거리: ${mid}`);
    ok(far.includes('장거리 이동'), `장거리: ${far}`);
    setLang('en');
    const nearEn = distanceLabel(0.45);
    ok(nearEn.includes('Straight ~450m') && /min walk in the city/.test(nearEn), `EN 근거리: ${nearEn}`);
    setLang('ko');
    return `${near} / ${mid} / ${far}`;
  });

  check('A11Y-1 카드 바우처 버튼에도 이름이 있다', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    const block = src.slice(src.indexOf('data-testid="item-voucher"') - 600, src.indexOf('data-testid="item-voucher"'));
    ok(block.includes('aria-label='), '바우처 버튼 aria-label 없음');
    return '⋯ › 바우처 aria-label';
  });

  check('I18N-1 새 문구는 KO/EN 모두 있고 EN 에 한글이 없다', () => {
    const entries = Object.entries(MAP_TEXT) as [string, { ko: string; en: string }][];
    ok(entries.length >= 10, `문구 ${entries.length}개`);
    for (const [key, value] of entries) {
      ok(HANGUL.test(value.ko), `${key}: KO 없음`);
      ok(value.en.trim().length > 0, `${key}: EN 없음`);
      ok(!HANGUL.test(value.en), `${key}: EN 에 한글 "${value.en}"`);
    }
    return `${entries.length}개 문구 KO/EN`;
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(
    'qa-results/v2335-unit.json',
    JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1),
  );
  console.log(`\n==== v23.35 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
