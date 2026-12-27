/**
 * v23.48 단위 검증 — 3자 평가 후속 '추정값 신뢰' ① + 접근성 ②
 *   ① 버전·서비스워커 표기 일치(0.8.48 / v23.48 · 세 곳) — package.json 기준 대조
 *   ② 거리 문구는 그대로(v23.30 계약) — '직선 약 450m · 도심 도보 약 7~8분', 공항 구간은 이동 수단
 *   ③ 구간 칩이 곧 길찾기 링크 — 칩·'추정' 태그·화살표가 한 링크 안(누르는 곳이 칩 전체)
 *   ④ 구간 링크의 설명·툴팁이 '추정값·실제 길찾기'를 말한다
 *   ⑤ 구간 링크의 누르는 띠 44px(보이는 32px + 위아래 6px) — 손가락 목표에 근접
 *   ⑥ 지도 카드 구간 목록도 외부 지도 길찾기 링크(추정 태그 포함)
 *   ⑦ 홈 저장 칩 — 보이는 24px 그대로, 누르는 띠 44px(after), aria-haspopup/aria-expanded
 *   ⑧ 접힘/펼침을 보조기기에 전달 — 보관함 '지역·카테고리·메모' 토글, 오프라인 팩 Day 토글
 *   ⑨ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음
 *
 *   npm run verify:v2348:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { distanceLabel, routeGapLabel } from '../src/lib/geo';
import { directionsUrl } from '../src/lib/mapLinks';
import { setLang } from '../src/lib/i18n';

/* v23.62 — Node 22 는 전역 `navigator`(en-US)를 제공해 문구 검사가 영어로 뒤집혔다.
   단위 검사는 한국어 표기를 계약으로 보므로 시작할 때 언어를 못 박는다. */
setLang('ko');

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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스워커 표기 일치(0.8.48 / v23.48 · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  const [major, minor, patch] = String(pkg.version).split('.');
  ok(major === '0' && minor === '8', `package.json ${pkg.version}`);
  // 표기 규칙: 0.8.48 ↔ v23.48 (메이저·마이너 고정, 패치 번호가 빌드 태그 뒤자리)
  ok(BUILD_TAG === `v23.${patch}`, BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 거리 문구는 v23.30 계약 그대로 — 직선·도심 도보 범위, 공항은 이동 수단', () => {
  ok(distanceLabel(0.453) === '직선 약 450m · 도심 도보 약 7~8분', distanceLabel(0.453));
  ok(distanceLabel(0.08) === '직선 약 80m · 걸어서 바로', distanceLabel(0.08));
  ok(/직선 약 .* 차로 약 \d+분/.test(distanceLabel(3.2)), distanceLabel(3.2));
  const air = routeGapLabel(34.9, '간사이 국제공항 도착', '난바 호텔 체크인');
  ok(/^직선 약 34\.9km · 공항 ↔ 시내 이동$/.test(air), air);
  ok(/항공편 이동/.test(routeGapLabel(800, '인천공항', '간사이공항')), '공항↔공항 문구');
  return '계약 문구 유지(직선·도심 도보·공항 이동 수단)';
});

/* ③ */
check('③ 구간 칩이 곧 길찾기 링크 — 칩·추정 태그·화살표가 한 링크 안', () => {
  /* 교차검증 반영: aria-label 이 자식 텍스트를 덮어쓰므로 라벨 안에 '추정 거리'를 넣는다. */
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="route-go"');
  ok(at > 0, 'route-go 없음');
  const anchorStart = tl.lastIndexOf('<a', at);
  const anchor = tl.slice(anchorStart, tl.indexOf('</a>', at) + 4);
  ok(/href=\{gapHref\}/.test(anchor), '링크가 directionsUrl 결과를 쓰지 않는다');
  ok(/data-testid="route-gap-km"/.test(anchor), '거리 칩이 링크 안에 없다 — 칩을 눌러도 반응하지 않는다');
  ok(/data-testid="route-gap-estimate"/.test(anchor), "'추정' 태그가 링크 안에 없다");
  ok(/\{tr\('4km\/h 추정', 'est\. 4 km\/h'\)\}/.test(anchor), "'4km/h 추정/est. 4 km/h' 문구가 없다(v23.101 계약 갱신)");
  ok(/CornerUpRight/.test(anchor), '화살표 아이콘이 링크 밖으로 나갔다');
  ok(/gapEstimate/.test(tl) && /추정 \$\{routeGapLabel/.test(tl), 'aria-label 에 추정 거리가 없다(자식 텍스트가 덮인다)');
  const before = tl.slice(0, anchorStart);
  ok(!/data-testid="route-gap-km"/.test(before), '예전 칩(링크 밖 span)이 남아 있다');
  return '칩 + 추정 태그 + 화살표 = 단일 길찾기 링크 · 라벨에 추정 거리 포함';
});

/* ④ */
check('④ 구간 링크 설명·툴팁이 추정값임을 밝힌다', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/직선거리로 계산한 추정값이에요/.test(tl), '툴팁에 추정 근거가 없다');
  ok(/눌러서 실제 길찾기 열기/.test(tl), '툴팁이 누를 곳을 알려 주지 않는다');
  ok(/Estimated from straight-line distance/.test(tl), '영문 툴팁이 없다');
  const href = directionsUrl(
    { title: '도톤보리', address: '', lat: 34.6687, lng: 135.5013 },
    { title: '구로몬 시장', address: '', lat: 34.6652, lng: 135.5056 },
    { km: 0.45 },
  );
  ok(/google\.com\/maps/.test(href), `해외는 구글맵이어야 한다: ${href}`);
  return 'title·aria 에 추정 근거 + 누를 곳, 해외는 구글맵';
});

/* ⑤ */
check('⑤ 구간 링크 누르는 띠 44px — 보이는 32px + 위아래 6px', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="route-go"');
  const cls = tl.slice(tl.lastIndexOf('className="', at), at);
  ok(/min-h-\[32px\]/.test(cls), '보이는 높이 32px(v23.28 계약)가 깨졌다');
  ok(/relative/.test(cls), '기준 위치(relative)가 없다');
  ok(/after:absolute/.test(cls), '가짜 요소가 없다');
  ok(/after:-top-\[6px\]/.test(cls) && /after:-bottom-\[6px\]/.test(cls), '44px 띠(±6px)가 아니다');
  ok(/after:content-\[''\]/.test(cls), '가짜 요소 content 가 없다');
  return '32px 보임 + ±6px → 44px 누르는 띠';
});

/* ⑥ */
check('⑥ 지도 카드 구간 목록도 외부 지도 길찾기 링크', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  /* v23.143 ① — 구간 칩이 가로 스크롤 한 줄이 되어 여러 줄 사이 띠 겹침 자체가 사라졌다(줄 간격 대신 한 줄 + 위아래 6px 여백). */
  ok(/gap-1\.5 overflow-x-auto/.test(map) && /px-3 py-1\.5/.test(map) && /shrink-0 snap-start/.test(map), '구간 칩 가로 스크롤 한 줄(overflow-x-auto · gap-1.5 · py-1.5 · shrink-0)이 아니다');
  ok(/min-h-\[32px\][^"]*after:-bottom-\[6px\]/.test(map), '구간 칩 32px + ±6px(44px) 구성이 아니다');
  const at = map.indexOf('data-testid="route-map-seg"');
  ok(at > 0, 'route-map-seg 없음');
  const anchorStart = map.lastIndexOf('<a', at);
  const anchor = map.slice(anchorStart, map.indexOf('</a>', at) + 4);
  ok(/href=\{directionsUrl\(/.test(anchor), '구간 칩이 directionsUrl 링크가 아니다');
  ok(/fromItem/.test(anchor) && /toItem/.test(anchor), '앞뒤 장소 좌표를 넘기지 않는다');
  /* v23.148 ① — 구간 칩의 점선 '4km/h 추정' 배지는 접이식 '지도 안내'로 통합. 링크의 aria·title 에 추정 근거가 남는다. */
  ok(/추정/.test(anchor) && /도보 시속 4km 기준/.test(anchor), "'추정' 근거(aria·title)가 링크 안에 없다");
  ok(/CornerUpRight/.test(anchor), '길찾기 표시(↗)가 없다');
  ok(/fromItem: a\.item/.test(map) && /toItem: b\.item/.test(map), 'segments 에 장소가 담기지 않는다');
  return '지도 카드 구간 1→2 … 칩이 길찾기 링크(추정 태그 포함)';
});

/* ⑦ */
check('⑦ 홈 저장 칩 — 보이는 24px, 누르는 띠 44px, aria 상태', () => {
  const home = code('src/components/HomeScreen.tsx');
  const at = home.indexOf('data-testid="home-store-chip"');
  ok(at > 0, 'home-store-chip 없음');
  const btn = home.slice(home.lastIndexOf('<button', at), home.indexOf('</button>', at) + 9);
  ok(/\bh-6\b/.test(btn), '보이는 높이가 24px(h-6)가 아니다');
  ok(/after:h-11/.test(btn), '누르는 띠 44px(after:h-11)가 없다');
  ok(/after:top-1\/2/.test(btn) && /after:-translate-y-1\/2/.test(btn), '띠가 칩 가운데에 오지 않는다');
  ok(/aria-haspopup="dialog"/.test(btn), 'aria-haspopup 없음');
  ok(/aria-expanded=\{saveSheetOpen\}/.test(btn), 'aria-expanded 가 시트 상태와 연결되지 않았다');
  return '24px 보임 + 44px 띠 + aria-haspopup/aria-expanded';
});

/* ⑧ */
check('⑧ 접힘/펼침을 보조기기에 전달 — 보관함 선택입력·오프라인 팩 Day', () => {
  const stash = code('src/components/stash/StashAddSheet.tsx');
  const openAt = stash.indexOf('data-testid="stash-add-details-toggle"');
  ok(openAt > 0, 'stash-add-details-toggle 없음');
  const openBtn = stash.slice(stash.lastIndexOf('<button', openAt), stash.indexOf('>', openAt));
  ok(/aria-expanded=\{false\}/.test(openBtn), '닫힌 토글에 aria-expanded=false 가 없다');
  /* 교차검증 반영: 접힌 동안 본문이 언마운트되므로 aria-controls 는 본문이 있는 '접기' 버튼에만 둔다. */
  ok(!/aria-controls/.test(openBtn), '접힌 토글이 없는 id 를 가리킨다');
  ok(/id="stash-add-details"/.test(stash), '본문 id 가 없다');
  const closeAt = stash.indexOf('aria-expanded={true}');
  ok(closeAt > 0 && /aria-controls="stash-add-details"/.test(stash.slice(closeAt - 200, closeAt + 200)), '펼친 상태(접기)에 aria-controls 가 없다');
  const off = code('src/components/plan/OfflinePackView.tsx');
  ok(/aria-expanded=\{!isCollapsed\}/.test(off), '오프라인 팩 Day 토글에 aria-expanded 가 없다');
  ok(/aria-controls=\{`offline-pack-day-\$\{day\.day\}-body`\}/.test(off), '오프라인 팩 aria-controls 가 없다');
  ok(/id=\{`offline-pack-day-\$\{day\.day\}-body`\}/.test(off), '오프라인 팩 본문 id 가 없다');
  ok(/hidden=\{isCollapsed\}/.test(off), '접힌 본문을 언마운트해 aria-controls 대상이 사라진다');
  return '보관함(접힘: expanded만 / 펼침: controls) · 오프라인 팩 Day(hidden 으로 id 유지)';
});

/* ⑨ */
check('⑨ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  for (const file of ['src/components/plan/TimelineTab.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/stash/StashAddSheet.tsx']) {
    const src = code(file);
    ok(!/card_number|cardNumber|CVC|requestPayment|imp_uid/.test(src), `${file} 에 결제 코드`);
    ok(!/requirePro|paywall/i.test(src), `${file} 에 유료 게이트`);
  }
  const map = code('src/components/plan/RouteMap.tsx');
  ok(!/api\.map\.kakao|dapi\.kakao|maps\.googleapis/.test(map), '유료 지도 키를 부른다');
  return '길찾기는 외부 지도 딥링크만(키·결제 없음)';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2348 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
