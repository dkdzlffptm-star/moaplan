/**
 * v23.33 단위 검증 — 2026-12-14 04:00 정기 테스트(3라운드 3차)에서 다듬은 UX 계약을 고정한다.
 *
 *   ① 지도 폴백 문구 톤: 장애('못 불러와') → "지금 이 지도로도 충분하다"(핀·동선은 그대로)
 *   ② 장소 카드 액션 4→3: '대안'을 ⋯ 메뉴로 옮기고 기본 줄은 지도·길찾기·⋯ 세 개
 *   ③ 첫 화면·페이월 한 문장 포지셔닝: "링크 하나로 일행과 함께 쓰는 여행·모임 보드"
 *
 *   npm run verify:v2333:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { t, setLang } from '../src/lib/i18n';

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

function main() {
  check('VER-1 버전·서비스워커 일치(v23.33 이후)', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // 이 검사는 v23.33 이후의 UX 계약을 지키는 회귀용이라, 배포마다 올라가는 버전을 고정하지 않는다
    // (v23.35: 고정값이면 다음 릴리스에서 이유 없이 실패한다).
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  check('POS-1 첫 화면 문장이 "링크 하나로 일행과 함께" 포지셔닝이다(양 언어)', () => {
    setLang('ko');
    const ko = t('login.tagline');
    setLang('en');
    const en = t('login.tagline');
    setLang('ko');
    ok(ko.includes('링크 하나로') && ko.includes('일행과 함께'), `KO: ${ko}`);
    ok(en.toLowerCase().includes('one link') && /crew|together/i.test(en), `EN: ${en}`);
    ok(!HANGUL.test(en), `EN 에 한글: ${en}`);
    return `${ko} / ${en}`;
  });

  check('POS-2 페이월 머리말이 같은 포지셔닝 문장을 쓴다', () => {
    const pro = read('src/components/ProModal.tsx');
    ok(pro.includes('data-testid="pro-positioning"'), 'pro-positioning 없음');
    ok(pro.includes('링크 하나로 일행과 함께') && pro.includes('팀 패스는 한도 없이') && pro.includes("whitespace-nowrap"), '페이월 포지셔닝 문장 없음(v23.126 1줄 · v23.167 대시 묶음)');
    ok(pro.includes('One link for your crew — Team Pass has no limits'), 'EN 포지셔닝 문장 없음');
    return 'pro-positioning · KO/EN 동일 문장';
  });

  check('MAP-1 장애 톤 폴백 문구("못 불러와 기본 지도")가 남아 있지 않다', () => {
    const files = [
      'src/components/map/MapPickerSheet.tsx',
      'src/components/plan/RouteMap.tsx',
      'src/components/map/LeafletMap.tsx',
    ];
    for (const file of files) {
      const src = read(file);
      ok(!src.includes('불러오지 못해 기본 지도'), `${file}: 옛 문구 남음`);
      ok(!src.includes('못 불러와 기본 지도'), `${file}: 옛 문구 남음`);
    }
    return '3개 지도 컴포넌트 모두 장애 톤 제거';
  });

  check('MAP-2 폴백 안내는 "기본 지도로 보는 중 · 핀과 동선은 그대로" 톤이다', () => {
    /* v23.35: 문장이 `lib/mapCopy` 한 곳으로 모였다(세 지도 화면이 같은 말을 쓰게).
       화면이 공용 문구를 가리키는지와, 그 문장이 그 톤인지 함께 본다. */
    const copy = read('src/lib/mapCopy.ts');
    ok(copy.includes('기본 지도로 보는 중 · 핀과 동선은 그대로예요'), 'mapCopy: 폴백 문구 없음');
    ok(copy.includes('pins and routes stay as they are'), 'mapCopy: EN 폴백 문구 없음');
    for (const file of ['src/components/map/MapPickerSheet.tsx', 'src/components/plan/RouteMap.tsx']) {
      ok(read(file).includes('MAP_TEXT.fallbackNotice'), `${file}: 공용 폴백 문구를 쓰지 않는다`);
    }
    return 'mapCopy · MapPickerSheet · RouteMap';
  });

  check('MAP-3 타일 실패 안내도 긍정 톤이고 오프라인 안내는 그대로다', () => {
    const leaflet = read('src/components/map/LeafletMap.tsx');
    ok(!leaflet.includes('지도 타일을 불러오지 못해'), '옛 타일 실패 문구 남음');
    ok(leaflet.includes('핀·동선은 그대로예요 · 지도 배경은 연결되면 채워져요'), '새 타일 안내 없음');
    ok(leaflet.includes('오프라인 상태예요'), '오프라인 안내가 사라짐');
    return '타일 실패 = 핀·동선 안내 / 오프라인 유지';
  });

  check('CARD-1 카드 기본 액션 줄에 "대안"이 없다(⋯ 메뉴 안으로 이동)', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    const rowStart = src.indexOf('data-testid="item-map-open"');
    const moreStart = src.indexOf('data-testid="item-more-actions"');
    const planB = src.indexOf('data-testid="item-plan-b"');
    ok(rowStart >= 0 && moreStart >= 0 && planB >= 0, 'testid 없음');
    ok(planB > moreStart, 'item-plan-b 가 ⋯ 메뉴 블록보다 앞에 있다');
    const rowBlock = src.slice(src.lastIndexOf('{!simpleMemo && (', rowStart), moreStart);
    ok(!rowBlock.includes('item-plan-b'), '기본 액션 줄에 대안 버튼이 남아 있다');
    ok((rowBlock.match(/data-testid="item-(map-open|directions|more)"/g) ?? []).length === 3, '기본 액션이 3개가 아니다');
    return '기본 줄 = 지도·길찾기·⋯ / 대안은 ⋯ 안';
  });

  check('CARD-2 ⋯ 메뉴는 대안·코멘트·바우처를 누르면 닫힌다', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    const blocks = src.slice(src.indexOf('data-testid="item-more-actions"'));
    const closes = (blocks.match(/setMore\(false\)/g) ?? []).length;
    ok(closes >= 3, `setMore(false) ${closes}곳`);
    return `setMore(false) ${closes}곳(대안·코멘트·바우처)`;
  });

  check('CARD-3 항공편·이동 카드는 ⋯ 메뉴에서도 대안을 감춘다', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    ok(/const noBackup = Boolean\(item\.flight_id\) \|\| item\.category === 'move'/.test(src), 'noBackup 규칙 없음');
    const moreBlock = src.slice(src.indexOf('data-testid="item-more-actions"'), src.indexOf('data-testid="item-move-days"'));
    ok(/!noBackup[\s\S]{0,600}data-testid="item-plan-b"/.test(moreBlock), 'noBackup 조건이 대안 버튼을 감싸지 않는다');
    return 'flight_id 또는 category=move 는 대안 숨김';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2333-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.33 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
