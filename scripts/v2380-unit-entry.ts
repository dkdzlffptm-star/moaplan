/**
 * v23.80 단위 검증 — v23.79 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.80 / v23.80)
 *   ② 빈 일정 '추천 랜드마크 1탭 추가' 경량 온보딩 — 목적지 도시 로컬 큐레이션 3곳 · 탭 1회로만 담김(자동 시드 0) · 외부 호출 0
 *   ③ 지도 아코디언 깊이 단순화 — 별도 '자세히' 단계 제거, '지도 안내 · 출처(OSM)' 1탭에 배지·기본 줄·상세 안내 · 배지 10.5px
 *   ④ 남은 12px 미만 캡션·확대 글자 대응 — 빈 일정 보조 칩 12px · 해외 빠른 입력 12px · viewport 확대 허용 · text-size-adjust 100%
 *   ⑤ 해외 메모 템플릿 칩 확장 — 예약번호·예산 추가(문자열 메모 유지 · 스키마 무변경)
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록
 *
 *   npm run verify:v2380:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { suggestLandmarks, landmarkCityOf } from '../src/lib/landmarkSuggest';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.196', BUILD_TAG);
  ok(pkg.version === '0.8.196', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 빈 일정 '추천 랜드마크 1탭 추가' — 목적지 3곳 로컬 큐레이션 · 탭 1회로만 담김(자동 시드 0) · 외부 호출 0", () => {
  const lib = code('src/lib/landmarkSuggest.ts');
  ok(/export function suggestLandmarks/.test(lib), 'suggestLandmarks 가 없다');
  ok(/findDestination/.test(lib) && /destinationOverseas/.test(lib), '목적지 판별이 기존 사전을 쓰지 않는다');
  ok(!/fetch\(|XMLHttpRequest|google\.com|maps\.googleapis/.test(lib), '외부 호출·유료 지도 참조가 있다');
  ok(/countryLevel \? null : dest\.id/.test(lib), '나라 단위(도시 없음) 목적지를 걸러 내지 않는다');
  /* 실제 동작 */
  const osaka = suggestLandmarks('오사카');
  ok(osaka.length === 3 && osaka[0].title === '도톤보리', `오사카 추천 이상: ${osaka.map((x) => x.title).join(',')}`);
  const all = [...suggestLandmarks('제주'), ...suggestLandmarks('일본 도쿄'), ...suggestLandmarks('부산'), ...suggestLandmarks('파리')];
  ok(all.every((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.title && x.address && x.titleEn), '좌표·이름·주소 빠진 추천이 있다');
  ok(suggestLandmarks('제주').some((x) => x.title === '성산일출봉'), '제주 추천에 성산일출봉이 없다');
  ok(suggestLandmarks('도쿄').some((x) => x.title === '아사쿠사 센소지'), '도쿄 추천이 이상하다');
  ok(suggestLandmarks('').length === 3 && landmarkCityOf('성수동') === 'seoul', '빈 목적지·동네 이름이 서울 추천으로 이어지지 않는다');
  ok(suggestLandmarks('일본').length === 0, '나라 이름만 있을 때 도시를 넘겨짚는다');
  ok(suggestLandmarks('프랑스 리옹').length === 0, '모르는 해외 도시에 억지 추천이 나온다');
  /* 화면 배선 — 탭 1회로만 추가(자동 시드 아님) */
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="empty-landmark-suggest"/.test(tl) && /data-testid=\{`empty-landmark-chip-\$\{lm\.id\}`\}/.test(tl), '추천 랜드마크 칩이 없다');
  ok(/onClick=\{\(\) => onAddLandmark\(lm\)\}/.test(tl), '칩 누름이 onAddLandmark 로 이어지지 않는다');
  ok(/landmarkSuggestions\.length > 0/.test(tl), '추천 목록 게이팅이 없다');
  ok(/text-\[12px\] font-semibold text-ink-mute/.test(tl.slice(tl.indexOf('empty-landmark-suggest') - 200, tl.indexOf('empty-landmark-suggest') + 900)), '추천 안내 캡션이 12px 가 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const quickAddLandmark = async/.test(ps) && /db\.addItem\(plan\.id, \{/.test(ps), 'quickAddLandmark 가 항목을 담지 않는다');
  ok(/suggestLandmarks\(plan\.destination\)/.test(ps), '목적지로 추천을 계산하지 않는다');
  ok(/onAddLandmark=\{quickAddLandmark\}/.test(ps), 'TimelineTab 에 핸들러가 연결되지 않았다');
  /* 자동 시드 금지: useEffect 로 추천을 자동 추가하지 않는다 */
  ok(!/useEffect\([^)]*quickAddLandmark/s.test(ps), '추천을 자동으로 시드한다(보류 항목 위반)');
  return `오사카 [${osaka.map((x) => x.title).join('·')}] · 제주/도쿄/부산/파리 ${all.length}곳 좌표 유효 · 빈/동네→서울 · 나라·미지 도시 [] · 탭 1회 addItem`;
});

/* ③ */
check("③ 지도 아코디언 깊이 단순화 — '자세히' 별도 단계 제거 · 토글 1탭에 배지·기본 줄·상세 안내 · 배지 10.5px", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/data-testid="map-note-more"/.test(rm), "별도 '자세히' 토글이 남았다");
  ok(!/noteDetail/.test(rm), '자세히 상태(noteDetail)가 남았다');
  const toggleAt = rm.indexOf('data-testid="map-meta-toggle"');
  ok(toggleAt > 0, '메타 토글이 없다');
  const head = rm.slice(toggleAt - 400, toggleAt + 1400);
  ok(!/map-note-more/.test(head), "헤더에 '자세히' 버튼이 남았다");
  ok(/trText\('지도 안내', 'Map guide'\)/.test(head) && /data-testid="map-source-badge"/.test(head), '토글 라벨·출처 배지가 바뀌었다');
  const bodyStart = rm.indexOf('id="map-meta-body"');
  const bodyEnd = rm.indexOf('data-testid="map-transit-limit"');
  const body = rm.slice(bodyStart, bodyEnd);
  ok(bodyStart > 0 && bodyEnd > bodyStart, '메타 본문 경계를 찾지 못했다');
  const badgesAt = body.indexOf('data-testid="map-badges"');
  const lineAt = body.indexOf('data-testid="map-note-default-line"');
  const detailAt = body.indexOf('data-testid="map-note-detail"');
  ok(badgesAt > 0 && lineAt > badgesAt && detailAt > lineAt, '펼침 본문에 배지 → 기본 줄 → 상세 안내 순서가 아니다');
  ok(/id="map-note-detail"/.test(body) && /data-testid="map-note-estimate"/.test(body) && /시속 4km 기준 어림값/.test(body), '상세 안내 문구(map-note-estimate)가 본문에 없다(v23.148 ①)');
  ok(/OpenStreetMap\(오픈스트리트맵\)/.test(rm) && /MAP_TEXT\.fallbackWhy/.test(rm), '출처 전체 이름·폴백 이유가 사라졌다(v23.81 — 배지 근거·폴백 title)');
  /* 배지·칩 크기 상향 */
  ok((rm.match(/px-1\.5 py-0 text-\[12px\] font-bold tracking-tight/g) ?? []).length === 4, '배지 4개가 12px 가 아니다(v23.126 ③ px-1.5)');
  ok((rm.match(/px-2 py-0\.5 text-\[12px\] font-bold/g) ?? []).length >= 3, '겹침·누락·범위밖 칩이 12px 가 아니다(v23.81 ③)');
  ok(/px-2 py-1 text-\[12px\] font-semibold text-brand-700/.test(rm), '구간 칩이 12px 가 아니다(v23.82 ③)');
  ok(!/border-dashed border-brand-300 bg-white/.test(rm) && /도보 시속 4km 기준/.test(rm), "구간 칩 점선 '4km/h 추정' 배지 정리(v23.148 ①) — title 추정 근거 유지")
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '한계 줄 13px 계약이 깨졌다(v23.84 ③)');
  return "토글 1탭 → 배지 4개(10.5px)·기본 줄·상세 안내(4km·OSM·폴백 이유) · '자세히' 제거 · 칩 11 / 구간 11.5";
});

/* ④ */
check('④ 남은 12px 미만 캡션·확대 글자 대응 — 빈 일정 보조 칩 12px · 해외 빠른 입력 12px · viewport 확대 허용 · text-size-adjust 100%', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok((tl.match(/rounded-full border border-\[#8A95A3\] bg-white px-1\.5 text-\[12px\] font-semibold text-ink-soft after:absolute/g) ?? []).length === 3, '빈 일정 보조 칩 3개가 12px 가 아니다');
  ok((tl.match(/rounded-full bg-brand-50 px-2 text-\[12px\] font-bold text-brand-700 ring-1 ring-inset ring-brand-200 after:absolute/g) ?? []).length === 2, '빈 일정 협업 칩 2개가 12px 가 아니다(v23.126 ① 틴트 알약)');
  ok(!/rounded-full px-1 text-\[11\.5px\]/.test(tl), '빈 일정 보조 칩에 11.5px 가 남았다');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(/text-\[12px\] font-semibold text-ink-soft">\{tr\('빠른 입력'/.test(pl), "'빠른 입력' 라벨이 12px 가 아니다");
  ok(/min-h-\[28px\] rounded-full bg-brand-50 px-2 text-\[12px\] font-bold text-brand-700/.test(pl), '템플릿 칩이 12px 가 아니다');
  const html = read('index.html');
  ok(!/user-scalable=no/.test(html) && !/maximum-scale=1/.test(html), 'viewport 가 핀치 줌·글자 확대를 막고 있다');
  ok(/width=device-width, initial-scale=1\.0, viewport-fit=cover/.test(html), 'viewport 기본 설정이 바뀌었다');
  const css = read('src/index.css');
  ok(/-webkit-text-size-adjust:\s*100%/.test(css) && /text-size-adjust:\s*100%/.test(css), 'text-size-adjust 100% 가 없다');
  return '빈 일정 칩 5개 12px · 빠른 입력 라벨/칩 12px · viewport 확대 허용 · text-size-adjust 100%';
});

/* ⑤ */
check('⑤ 해외 메모 템플릿 칩 확장 — 예약번호·예산 추가(문자열 메모 유지 · 스키마 무변경)', () => {
  const pl = code('src/components/plan/PlaceSheet.tsx');
  const at = pl.indexOf('place-memo-overseas-templates');
  const block = pl.slice(at - 300, at + 1800);
  ok(at > 0, '해외 메모 템플릿 칩 묶음이 없다');
  ok(/id: 'hours'/.test(block) && /id: 'rating'/.test(block) && /id: 'booking'/.test(block) && /id: 'budget'/.test(block), '템플릿 칩 4종이 아니다');
  ok(/tr\('예약번호 0000', 'Booking no\. 0000'\)/.test(block) && /tr\('예산 00,000원', 'Budget 00,000'\)/.test(block), '예약번호·예산 스니펫이 없다');
  ok(/key: tr\('예약번호', 'Booking'\)/.test(block) && /key: tr\('예산', 'Budget'\)/.test(block), '중복 방지 키가 없다');
  ok(/place-memo-tpl-\$\{tpl\.id\}/.test(block), 'testid 규칙이 바뀌었다');
  ok(/setMemo\(\(prev\)/.test(block) && /slice\(0, 160\)/.test(block), '메모 문자열 추가·160자 제한이 아니다');
  ok(/value=\{memo\}[\s\S]{0,120}maxLength=\{160\}/.test(pl), '메모 입력이 문자열 textarea 가 아니다');
  /* 구조화 필드(스키마 변경) 없음 */
  ok(!/memo_booking|booking_no|memo_budget/.test(pl), '스키마 필드를 새로 만들었다(보류 항목 위반)');
  return '예약번호 0000 · 예산 00,000원 칩 추가 · 영업시간·평점 유지 · 문자열 메모 160자 · 새 필드 0';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록', () => {
  const files = [
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/lib/landmarkSuggest.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2380:unit', 'verify:v2380', 'v2380-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · 자동 시드 0 · v23.80 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.80 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
