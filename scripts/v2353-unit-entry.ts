/**
 * v23.53 단위 검증 — 라이브 장소 검색 복구(1순위) + 상단 컨트롤 2차 정리 + 배지 근거 열림 시 하단 안내 접기
 *   ① 버전·서비스워커 일치(package.json 대조)
 *   ② 카카오 REST 직접 검색 — 도메인 등록 없이 브라우저에서 부를 수 있는 무료 경로(키·헤더·타임아웃·캐시·한도 방어)
 *   ③ searchKakao — JS SDK 로딩(최대 9초)을 기다리지 않고 REST 와 병렬, 0건이면 REST 로 폴백
 *   ④ searchKakaoContextual — 주변/전국 동시 조회 + 카카오 결과는 id 로만 중복 제거(밀집 지역 4줄 문제)
 *   ⑤ resolvePlaceQuery — 한 번만 호출·기본 9초(직렬 재시도 제거)
 *   ⑥ searchOverseasPlaces — 이름 변환 1.5초 선행 + 소스 결과 뒤 재사용(직렬 재시도 없음)
 *   ⑦ PlaceSheet — 0건의 '지역 필터 끄고 전체 검색' 1탭 + 필터 해제 경로
 *   ⑧ RouteMap — 근거 열림 동안 하단 기본 안내 접기/복귀
 *   ⑨ PlanScreen — 상단 컨트롤 한 띠로 묶기(계약: plan-live-toggle·여행 모드 스위치 유지)
 *   ⑩ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v2353:unit
 */
import { readFileSync } from 'node:fs';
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  /* v23.56 계약 갱신 — 버전 리터럴 */
  /* v23.58 · v23.59 계약 갱신 — 버전 리터럴 */
  ok(/^v23\.181$/.test(BUILD_TAG), BUILD_TAG);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 카카오 REST 직접 검색 — 무료·도메인 등록 불필요 경로', () => {
  const kl = code('src/lib/kakaoLocal.ts');
  ok(/https:\/\/dapi\.kakao\.com\/v2\/local\/search\/keyword\.json/.test(kl), '키워드 검색 엔드포인트가 없다');
  ok(/KakaoAK \$\{KAKAO_REST_API_KEY\}/.test(kl), 'REST 키 헤더(KakaoAK)가 없다');
  ok(/import \{ KAKAO_REST_API_KEY \} from '\.\/kakaoLogin'/.test(kl), '공개 식별자(로그인 client_id)를 재사용하지 않는다');
  /* 새 비밀을 만들지 않는다 — 이미 번들에 있는 공개 키만 쓴다. */
  ok(!/VITE_KAKAO_LOCAL|NEW_SECRET|service_role/i.test(kl), '새 비밀키를 들여왔다');
  ok(/AbortController/.test(kl) && /3500/.test(kl), '타임아웃(3.5초)이 없다');
  ok(/CACHE_TTL_MS = 10 \* 60 \* 1000/.test(kl), '10분 캐시가 없다');
  /* v23.146 ③ — !res.ok 에서 실패 기록(lib/netStatus)을 남기고 빈 결과를 돌려준다. */
  ok(/if \(!res\.ok\) \{\s*markSearchNetFailure\(\);\s*return \[\];\s*\}/.test(kl), '한도(429)·권한(403) 방어가 없다');
  ok(/Math\.min\(20000/.test(kl), '카카오 반경 상한(20km)을 지키지 않는다');
  ok(!/lat\s*:\s*3[0-9]\.\d+\s*,\s*lng\s*:\s*1[0-9]{2}/.test(kl), '좌표를 상수로 만들었다');
  return 'keyword.json · KakaoAK · 3.5s · 10분 캐시 · 20km 상한';
});

/* ③ */
check('③ searchKakao — SDK 로딩을 기다리지 않고 REST 직접, SDK 가 있으면 SDK 우선', () => {
  const g = code('src/lib/geocode.ts');
  ok(/import \{ searchKakaoRest \} from '\.\/kakaoLocal'/.test(g), 'REST 검색을 쓰지 않는다');
  ok(/import \{[^}]*kakaoMapsReady[^}]*\} from '\.\/kakaoMaps'/.test(g), 'SDK 준비 상태를 보지 않는다');
  const fn = g.slice(g.indexOf('export async function searchKakao('), g.indexOf('function kakaoLocalToResult'));
  ok(/if \(kakaoMapsReady\(\)\) \{[\s\S]{0,160}?if \(sdkRows\.length > 0\) return sdkRows;/.test(fn), 'SDK 우선 경로가 없다');
  ok(/const rows = await searchKakaoRest\(/.test(fn), 'REST 호출이 없다');
  ok(/return rows\.map\(kakaoLocalToResult\)/.test(fn), 'REST 결과 변환이 없다');
  /* 교차검증 반영 — SDK 가 떠 있을 때도 REST 를 같이 띄워 호출이 2배가 되면 안 된다. */
  ok(!/const rest = searchKakaoRest\(/.test(fn), 'SDK 와 REST 를 동시에 띄워 중복 호출한다');
  ok(!/await loadKakaoMaps\(\)/.test(fn), '검색이 SDK 로딩(9초)을 직접 기다린다');
  return 'SDK 우선 · 없거나 0건이면 REST · 중복 호출 0';
});

/* ④ */
check('④ searchKakaoContextual — 주변/전국 동시 조회 · id 기준 중복 제거', () => {
  const g = code('src/lib/geocode.ts');
  const fn = g.slice(g.indexOf('export async function searchKakaoContextual('), g.indexOf('export async function searchOsm('));
  ok(/const biasedPromise: Promise<KakaoResult\[\]> = center \? searchKakao\(q, center, \{ size \}\) : Promise\.resolve\(\[\]\)/.test(fn), '주변 검색이 병렬이 아니다');
  ok(/let nationwidePromise: Promise<KakaoResult\[\]> \| null = wantNationwide \? searchKakao\(q, undefined, \{ size \}\) : null/.test(fn), '전국 검색이 병렬이 아니다');
  ok(/wantNationwide = !center \|\| regions\.length > 0/.test(fn), '전국 검색이 필요한 경우를 미리 알지 못한다');
  ok(/merged\.some\(\(other\) => other\.id === row\.id\)/.test(fn), '카카오 결과를 id 로 중복 제거하지 않는다');
  ok(!/merged\.some\(\(other\) => isSamePlace\(other, row\)\)/.test(fn), '150m 기준 중복 제거가 남아 밀집 지역 결과를 지운다');
  ok(/koreanPlaceQueryVariants\(q\)\.filter/.test(fn), '지역명·꼬리말을 뗀 재시도가 사라졌다');
  return 'biased+nationwide 병렬 · id 중복 제거 · 재시도 유지';
});

/* ⑤ */
check('⑤ resolvePlaceQuery — 한 번 호출·기본 18초(직렬 재시도 제거)', () => {
  const pr = code('src/lib/placeResolve.ts');
  ok(/timeoutMs = 18000/.test(pr), '기본 타임아웃이 18초가 아니다');
  ok(!/timeoutMs = 4500/.test(pr), '4.5초 예산이 남았다');
  ok(/Promise\.race\(\[/.test(pr), '타임아웃 경주가 없다');
  const os = code('src/lib/overseasSearch.ts');
  ok(!/resolvePlaceQuery\(q, destination, 6000\)/.test(os), '6초 직렬 재시도가 남았다');
  return '기본 18000ms · 단일 호출';
});

/* ⑥ */
check('⑥ searchOverseasPlaces — 이름 변환은 필요한 순간 한 번(직렬 재대기 0)', () => {
  const os = code('src/lib/overseasSearch.ts');
  ok(/const translation: \{ begin: \(\(\) => void\) \| null; decided: boolean \}/.test(os), '지연 시작 핸들이 없다');
  ok(/setTimeout\(\(\) => \{\n\s*if \(!translation\.decided\) translation\.begin\?\.\(\);\n\s*\}, 1500\)/.test(os), '1.5초 선행이 없다');
  ok(/translation\.decided = true;/.test(os), '소스 완료 뒤 결정 표시가 없다');
  ok(/if \(!nameHit && korean && !signal\?\.aborted\) \{[\s\S]{0,240}?translation\.begin\?\.\(\);/.test(os), '이름 일치가 없을 때 즉시 시작하지 않는다');
  ok(!/pre\?\.started/.test(os), '예전 started 플래그가 남아 직렬로 다시 기다린다');
  ok(!/probe\.sourcesSettled/.test(os), '예전 sourcesSettled 가 남았다');
  ok(/onPartial\(limitToDestination\(merged\.filter\(sameCountry\)/.test(os), '중간 결과 콜백이 없다');
  return '1500ms 선행 + 이름 일치 없을 때 즉시 · 직렬 재대기 0 · onPartial 유지';
});

/* ⑦ */
check("⑦ PlaceSheet — 0건 '지역 필터 끄고 전체 검색' 1탭", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/const \[broaden, setBroaden\] = useState\(false\)/.test(ps), '필터 해제 상태가 없다');
  ok(/data-testid="place-search-broaden"/.test(ps), '1탭 버튼이 없다');
  ok(/지역 필터 끄고 전체 검색/.test(ps), '버튼 문구가 없다');
  ok(/onClick=\{\(\) => setBroaden\(true\)\}/.test(ps), '버튼이 필터를 끄지 않는다');
  ok(/center: broaden \? undefined : contextCenter/.test(ps), '해외 검색이 필터를 끄지 않는다');
  ok(/countryCode: broaden \? '' : searchContext\.countryCode/.test(ps), '나라 코드 필터가 남는다');
  ok(/center: broaden \? undefined : searchContext\.center/.test(ps), '국내 검색이 필터를 끄지 않는다');
  ok(/overseasSearch && !broaden \? rows\.filter/.test(ps), '필터를 꺼도 한국 결과를 걷어낸다');
  ok(/if \(broaden\) setBroaden\(false\)/.test(ps), '다른 말을 치면 필터가 그대로다');
  ok(/if \(open\) return;\n\s*setBroaden\(false\);/.test(ps), '시트를 닫을 때 필터가 풀리지 않는다(교차검증)');
  ok(/\[query, open, step, overseasSearch, destination, contextCenter, searchContext\.center, searchContext\.countryCode, broaden, searchRetry\]/.test(ps), '효과 의존성에 broaden 이 없다');
  return 'broaden 상태 · 1탭 · 국내/해외/한국필터 3곳 해제';
});

/* ⑧ */
check('⑧ RouteMap — 근거 열림 동안 하단 기본 안내 접기', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/\{!badgeDetail && \(/.test(rm) && /data-testid="map-note-default-line"/.test(rm) && /data-testid="map-meta-body"/.test(rm), '기본 안내를 접지 않는다');
  /* 접힘 자리에 또 다른 줄을 넣으면 '중복 정리'가 아니다 — 근거 줄 하나만 남는다. */
  ok(!/map-note-collapsed/.test(rm), '접힌 자리에 대체 줄을 또 넣었다');
  ok(/data-testid="map-badge-detail"/.test(rm) && /role="status"/.test(rm), '근거 줄 계약이 깨졌다');
  /* 닫힌 상태에서 '배지를 누르면 근거'가 사라지면 v2352 계약이 깨진다. */
  ok(/배지를 누르면 근거/.test(rm), "닫힌 상태의 '배지를 누르면 근거' 문구가 없다");
  ok(/data-testid="map-badges"/.test(rm), '배지 묶음 testid 가 없다');
  return 'map-note-default 접기 · 대체 줄 없음 · 닫힌 문구 유지';
});

/* ⑨ */
check('⑨ PlanScreen — 상단 컨트롤 한 띠(계약 testid 유지)', () => {
  const p = code('src/components/plan/PlanScreen.tsx');
  ok(/data-testid="plan-top-controls"/.test(p), '묶음 컨테이너가 없다');
  ok(/data-testid="plan-live-toggle"/.test(p), '도착 현황 testid 가 사라졌다');
  ok(/aria-pressed=\{liveOn\}/.test(p), '도착 현황 aria-pressed 가 사라졌다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(p), '여행 모드 스위치 계약이 바뀌었다');
  ok(/<span className="sr-only">\{t\('plan\.travelMode'\)\}<\/span>/.test(p), '읽기 도구용 라벨이 없다');
  ok(/<span aria-hidden data-testid="plan-travel-icon"/.test(p), '여행 모드 아이콘이 없다');
  /* 두 컨트롤이 각자 테두리를 가지면 다시 두 알약으로 갈라진다. */
  const anchor = p.indexOf('data-testid="plan-top-controls"');
  const block = p.slice(Math.max(0, anchor - 300), anchor + 3200);
  /* v23.132 ② 계약 갱신 — Gemini의 '비행기 아이콘=위치 공유' 오해를 풀려고 두 컨트롤을 각자 ring 테두리 알약으로 나눔 */
  ok((block.match(/ring-1/g) ?? []).length >= 2, '두 컨트롤이 각자 ring 테두리를 가지지 않았다(v23.132 ②)');
  ok(!/h-3 w-px shrink-0 bg-\[#EDF0F3\]/.test(block), '옛 1px 구분선이 남았다(v23.132 ②)');
  ok(/gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(block), '컨트롤 간격(gap-1)이 없다(v23.181 ④)');
  ok(/data-testid="plan-controls-divider"/.test(block) && /h-4 w-px shrink-0 bg-\[#D5DBE3\]/.test(block), '두 컨트롤 사이 세로 구분선이 없다(v23.181 ④)');
  /* v23.56 ② 계약 갱신 — 보이는 글자·읽기 이름이 '위치 공유' 로 바뀌었다 */
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\}/.test(p), '위치 공유 aria-label 이 바뀌었다');
  return 'plan-top-controls 두 알약(각자 ring) · gap-1 · 세로 구분선 · live/switch 계약 유지(v23.181 ④)';
});

/* ⑩ */
check('⑩ 무료 원칙·보류 항목 불변', () => {
  const touched = ['src/lib/kakaoLocal.ts', 'src/lib/geocode.ts', 'src/lib/placeResolve.ts', 'src/lib/overseasSearch.ts', 'src/components/plan/PlaceSheet.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/plan/PlanScreen.tsx'];
  for (const file of touched) {
    const text = read(file);
    ok(!/https:\/\/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land|amadeus/i.test(text), `${file}: 유료 API 호출이 생겼다`);
    ok(!/service_role|SERVICE_ROLE/.test(text), `${file}: service_role 이 들어왔다`);
  }
  const ps = read('src/components/plan/PlaceSheet.tsx');
  ok(!/guestMigrat|transferGuestPlan|카카오 승계/.test(ps), '게스트 자동 이관이 들어왔다');
  ok(!/card|결제/.test(code('src/lib/kakaoLocal.ts')), '결제 관련 코드가 섞였다');
  return '무료 API 만 · service_role 0 · 자동 이관 0';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
if (failed.length > 0) process.exit(1);
