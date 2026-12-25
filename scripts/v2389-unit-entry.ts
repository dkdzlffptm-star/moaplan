/**
 * v23.89 단위 검증 — 외부 평가 v23.88 의 무료 범위 후보 4건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.89 / v23.89)
 *   ② 마이↔홈↔게스트 시트 로그인 안내 문구 일원화 — '1/2 백업 저장 → 2/2 Google 로그인 → 복원' 한 흐름
 *   ③ 게스트 시트 단계 토큰 압축 — 1/2·2/2 는 진행 막대·칩 + 버튼 배지만(다음 할 일·경로·상태·접기·자세히 토큰 0)
 *   ④ 상단 띠 중첩 완화 — 랜드마크 후속 안내 중 위치 공유 말풍선·게스트 띠 숨김 + 지도 타일 로딩 안내를 아래 알약으로
 *   ⑤ 지도 각주 한 줄·중복 해소 + 외부 지도 길찾기 터치 44px(30px + after ±7px)
 *   ⑥ 장소 입력 예시 보조 컷 — 10장 고정 세트는 그대로 + 보조 확인 컷(검색·직접 입력)
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.89 검사 3종 등록
 *
 *   npm run verify:v2389:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.127', BUILD_TAG); /* v23.90 회차 — 버전 리터럴 갱신 */
  ok(pkg.version === '0.8.127', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 마이↔홈↔시트 문구 일원화 — '1/2 백업 저장 → 2/2 Google 로그인 → 복원' (자동 이관 표현 0)", () => {
  const i18n = read('src/lib/i18n.ts');
  const bodyAt = i18n.indexOf("'me.guestWarnBody'");
  const body = i18n.slice(bodyAt, bodyAt + 620);
  /* v23.90 ② — 배너 4줄→3줄 슬림화: 흐름은 '1/2 백업 저장 → 2/2 Google 로그인 → 복원' 으로 유지, 상세 경로는 시트가 맡는다. */
  ok(/1\/2 백업 저장 → 2\/2 Google 로그인 → 복원/.test(body), '마이 배너 본문이 백업→로그인→복원 흐름과 어긋난다');
  ok(/카카오 로그인은 새 계정으로 시작돼요/.test(body), '마이 배너의 카카오 새 계정 안내가 없다');
  ok(!/지금 일정 그대로 이어지고/.test(i18n), '자동 이관처럼 읽히는 옛 문구가 남았다');
  /* v23.89 교차검증 반영 — 버튼 라벨도('Google로 연결' → 'Google로 로그인') 시트·본문과 같은 말로. */
  ok(/'me\.guestWarnCta': \{ ko: 'Google로 로그인', en: 'Sign in with Google' \}/.test(i18n), '마이 배너 버튼 라벨이 로그인 흐름과 어긋난다');
  ok(/1\/2 Save a backup → 2\/2 sign in with Google → restore/.test(body), '영문 배너 본문이 흐름과 어긋난다');

  const hs = code('src/components/HomeScreen.tsx');
  ok(/이 브라우저에 저장돼요 · 기기를 바꾸려면 마이에서 백업·로그인/.test(hs), '홈 첫 진입 토스트가 백업·로그인 흐름을 말하지 않는다');
  ok(!/기기를 바꾸면 마이에서 Google 연결/.test(hs), '홈 토스트에 옛 Google 연결 표현이 남았다');

  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/일정은 자동 저장돼요 · 기기를 바꾸려면 마이페이지에서 백업을 저장하고, 로그인 뒤 복원해요\./.test(ps), '공유 시트 저장 안내가 백업→로그인→복원 흐름과 어긋난다');
  ok(!/로그인하면 기기를 바꿔도 이어지고/.test(ps), '공유 시트에 옛 로그인 표현이 남았다');

  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/로그인 → 복원까지 해야 이 계정에 남아요 — 복원 뒤 홈에 새 일정이 보이면 완료예요\./.test(g), '시트 복원 안내가 없다');
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(g) && /카카오는 새 계정이에요/.test(g), '시트 로그인 고지가 없다');
  ok(/로그인 → 마이 › '백업 파일에서 복원'/.test(g), '시트 경로 안내가 로그인→복원 흐름이 아니다');
  ok(/백업 저장 → 다운로드 › moaplan-backup-날짜\.json/.test(g), '시트 백업 경로 안내가 없다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g + hs + ps), '자동 이관을 약속한다(보류 항목)');
  return "마이·홈·공유 시트·게스트 시트 모두 1/2 백업 저장 → 2/2 Google 로그인 → 복원 · 자동 이관 표현 0";
});

/* ③ */
check('③ 게스트 시트 단계 토큰 압축 — 1/2·2/2 는 진행 막대·칩 + 버튼 배지만 · 다음 할 일·경로·상태·접기·자세히 토큰 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  /* 칩(2단계)은 그대로 — 상단 진행 막대·칩이 단계 번호의 기준이다. */
  for (const word of ['1/2 백업 저장 완료', '1/2 백업 저장 확인 전', '1/2 백업 저장', '2/2 로그인 → 복원']) {
    ok(g.includes(word), `게스트 시트 단계 칩 문구 '${word}' 가 없다`);
  }
  ok(/data-step="1"/.test(g) && /data-step="2"/.test(g) && !/data-step="3"/.test(g), '단계 칩 data-step 이 1·2 만이 아니다');
  /* 버튼 배지: 1/2 백업 버튼(실서버·데모 2곳) · 2/2 로그인 버튼(열림·접힘 본문 2곳)만 남긴다. */
  ok((g.match(/\n\s*1\/2\s*\n\s*<\/span>/g) ?? []).length === 2, '1/2 버튼 배지가 백업 버튼(실서버·데모) 두 곳만이 아니다');
  /* v23.126 ④ — 카카오 버튼에도 같은 2/2 배지(열림·접힘)를 달아 4곳(Google 열림·접힘 + 카카오 열림·접힘)이다. */
  ok((g.match(/\n\s*2\/2\s*\n\s*<\/span>/g) ?? []).length === 4, '2/2 버튼 배지가 로그인 버튼 네 곳(Google·카카오 열림/접힘)만이 아니다');
  for (const banned of ['{nextStep}/2', "'1/2 지금 할 일", '1/2 백업 저장 → 다운로드', '2/2 로그인 → 마이', '"1/2 백업 저장 → 다운로드', "1/2 Save backup → Downloads", '2/2 Sign in → My', '1/2 백업 파일을 한 번', '2/2 로그인 뒤 마이', '이제 2/2 로그인·복원', "'저장했어요'를 누르면 1/2 완료", "2/2로 넘어가요", '2/2 Sign in — restore']) {
    ok(!g.includes(banned), `게스트 시트에 압축 전 토큰이 남았다: ${banned}`);
  }
  /* 다음 할 일 줄 — 숫자 배지 대신 아이콘, data-step 은 유지(단계 사실은 칩·버튼이 말한다). */
  const nextAt = g.indexOf('data-testid="guest-sheet-next-step"');
  ok(nextAt > 0, 'guest-sheet-next-step 이 없다');
  const next = g.slice(nextAt - 420, nextAt + 420);
  ok(/data-step=\{nextStep\}/.test(next), 'next-step 이 단계 값을 싣지 않는다');
  ok(/<Info size=\{13\}/.test(next) && !/\{nextStep\}\/2/.test(next), 'next-step 숫자 배지가 걷히지 않았다');
  /* 접기 요약 — 2/2 알약 대신 로그인 아이콘. */
  const foldAt = g.indexOf('data-testid="guest-sheet-login-fold-summary"');
  const fold = g.slice(foldAt - 120, foldAt + 1100);
  ok(/<LogIn size=\{10\}/.test(fold) && !/2\/2/.test(fold), '로그인 접기 요약에 2/2 토큰이 남았다');
  ok(/로그인 — 백업 파일을 저장한 뒤에 눌러요/.test(fold), '로그인 접기 요약 문구가 없다');
  /* 상태·다음 할 일 — v23.91 ② 숫자 토큰 없이 '1단계 / 2단계' 한 줄이 맡는다(버튼 아래 상태 줄 제거). */
  ok(/2단계 — Google로 로그인 → 마이 › '백업 파일에서 복원'/.test(g), '완료 후 2단계 문구가 새 흐름과 어긋난다');
  ok(/1단계 — 파일을 확인하고 '저장했어요'를 눌러 주세요/.test(g), '확인 전 1단계 문구가 새 흐름과 어긋난다');
  ok(/1단계 — 백업 파일을 먼저 저장해 두세요/.test(g), '저장 전 1단계 문구가 사라졌다');
  ok(!/guest-sheet-backup-status/.test(g), '버튼 아래 상태 줄이 남았다');
  /* 자세히 보기 안내문 — 토큰 없이 사실 유지. */
  ok(/백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로 불러오면 다른 기기에서도 이어져요\./.test(g), '자세히 보기 안전 조치 문구가 없다');
  /* 1/2·2/2 토큰이 화면에 보이는 곳은 칩 + 버튼 배지뿐 — 남은 1/2·2/2 문자열은 전부 그 둘 안이어야 한다. */
  const tokenHits = (g.match(/[12]\/2/g) ?? []).length;
  /* v23.126 ⑥ — 진행 알약 문구('계정으로 옮기기 1/2 — 백업 저장' / '2/2 — 로그인·복원', ko·en)가 +4. 상한 14→18. */
  ok(tokenHits >= 8 && tokenHits <= 18, `1/2·2/2 토큰이 너무 많거나 적다: ${tokenHits}`);
  ok(!/aria-hidden="true"\s*>\s*\n\s*(1\/2|2\/2)\s*\n\s*<\/span>/.test(g), '버튼 배지(1/2·2/2)를 aria-hidden 으로 숨기면 스크린리더가 숫자를 못 읽는다');
  return '진행 막대·칩 + 백업/로그인 버튼 배지에만 1/2·2/2 · 다음 할 일·경로·상태·접기·자세히 토큰 0';
});

/* ④ */
check('④ 상단 띠 중첩 완화 + 타일 로딩 안내 이동 — 랜드마크 후속 안내 중 위치 공유 말풍선·게스트 띠 숨김 · 로딩 알약은 지도 위 배지 아래 가운데(v23.93 갱신)', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/liveHintOpen && !compactTop && !\(landmarkFollowUp && dayItems\.length > 0\)/.test(ps), '랜드마크 후속 안내 중 위치 공유 말풍선이 그대로 남는다');
  ok(/guestStripShown && subTab === 'timeline' && !\(landmarkFollowUp && dayItems\.length > 0\)/.test(ps), "랜드마크 후속 안내 중 '이 기기에만 있어요' 띠가 그대로 남는다");
  ok(/const \[landmarkFollowUp, setLandmarkFollowUp\] = useState/.test(ps) && /setLandmarkFollowUp\(null\)/.test(ps), '랜드마크 후속 안내 상태가 사라졌다');
  ok(/onDismissLandmarkFollowUp: \(\) => \{[\s\S]{0,160}setLandmarkFollowUp\(null\);[\s\S]{0,80}\}/.test(ps), '후속 안내 닫기가 상태를 지우지 않는다');
  const lf = code('src/components/map/LeafletMap.tsx');
  const lfAt = lf.indexOf('지도 타일 불러오는 중');
  /* v23.95 ⑦ 계약 갱신 — motion-reduce:animate-none 이 붙어 창을 '<div' 시작으로 좁힌다(오프라인 배너 오탐 방지) */
  const lfBlock = lf.slice(lf.lastIndexOf('<div', lfAt), lfAt + 400);
  ok(/data-testid="map-loading-notice"/.test(lfBlock), '기본 지도 로딩 안내에 testid 가 없다');
  ok(/left-1\/2 top-\[46px\]/.test(lfBlock) && /-translate-x-1\/2/.test(lfBlock) && !/inset-x-2 top-2/.test(lfBlock), '기본 지도 로딩 안내가 지도 위 배지 아래 가운데가 아니다');
  ok(/tiles === 'loading' \? 'whitespace-nowrap rounded-full px-2\.5 py-0\.5' : 'rounded-xl px-2 py-1'/.test(lfBlock), '기본 지도 실패 문구가 360px 에서 줄바꿈되지 않는다(nowrap 조건부 아님)');
  const gm = code('src/components/map/GoogleMapView.tsx');
  const gmAt = gm.indexOf('지도 타일 불러오는 중');
  const gmBlock = gm.slice(gm.lastIndexOf('<div', gmAt), gmAt + 400);
  ok(/data-testid="map-loading-notice"/.test(gmBlock) && /left-1\/2 top-\[46px\]/.test(gmBlock) && /-translate-x-1\/2/.test(gmBlock), '구글 지도 로딩 안내가 배지 아래 가운데 알약이 아니다');
  return '후속 안내 중 live-hint·guest-first-save-strip 숨김 · 타일 로딩 안내 top-38 가운데 알약(해외 배지 바로 아래 · 토스트와 분리)';
});

/* ⑤ */
check("⑤ 지도 각주 한 줄·중복 해소 + 외부 지도 길찾기 터치 44px — '도보 4km/h 추정' · '…대중교통·운전은 미계산'", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/도보 4km\/h 추정/.test(rm), '4km/h 각주가 한 줄 문구로 바뀌지 않았다');
  ok(!/실제와 다를 수 있어요/.test(rm), "4km/h 각주에 '실제와 다를 수 있어요' 가 남아 아래 한계 줄과 겹친다");
  ok(/구간 탭 시 외부 지도 길찾기/.test(rm), '대중교통·운전 미계산 한계 줄이 간결한 문구로 바뀌지 않았다');
  ok(!/대중교통·운전 시간은 계산하지 않아요/.test(rm), '옛 한계 줄 문구가 남았다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  ok(extAt > 0, '외부 지도 길찾기 링크가 없다');
  const ext = rm.slice(extAt - 120, extAt + 1200);
  /* v23.90 ④ — 보이는 높이 30→36px, after ±4px(36+8=44px). */
  ok(/min-h-\[36px\]/.test(ext), '외부 지도 길찾기 보이는 높이가 36px 가 아니다');
  ok(/after:-bottom-\[4px\] after:-top-\[4px\]/.test(ext), '외부 지도 길찾기 누르는 띠가 ±4px(36+8=44px)가 아니다');
  ok(/px-2\.5/.test(ext), '외부 지도 길찾기 좌우 여백이 보강되지 않았다');
  const detailAt = rm.indexOf('data-testid="map-note-detail"');
  const detailBlock = rm.slice(detailAt - 200, detailAt + 300);
  ok(/mt-0\.5 text-\[12px\] leading-snug text-ink-soft/.test(detailBlock), '각주 12px·ink-mute 톤이 바뀌었다');
  return '각주 1줄(도보 4km/h 추정) · 한계 1줄(미계산) · 외부 길찾기 30px 보임 + after ±7px = 44px';
});

/* ⑥ */
check('⑥ 장소 입력 예시 보조 컷 — 10장 고정 세트 유지 + 보조 확인 컷(장소 검색·직접 입력 예시) 추가', () => {
  const mk = read('scripts/_mk-v2389-1x.mjs');
  const set = (mk.match(/const SET = \[([^\]]+)\]/) ?? [])[1] ?? '';
  ok((set.match(/'[^']+'/g) ?? []).length === 10, '평가 세트가 10장이 아니다');
  for (const name of ['00-home', '05h-landmark-followup', '03-map-basic', '03c-map-badges-open', '04b-home-density', '05-paywall-boundary', '05b-paywall-example', '06a-me-top', '05-guest-save-sheet', '05c-sample-report']) {
    ok(set.includes(`'${name}'`), `10장 고정 세트에서 '${name}' 가 빠졌다`);
  }
  const extra = (mk.match(/const EXTRA = \[([^\]]+)\]/) ?? [])[1] ?? '';
  ok(/'07-place-search'/.test(extra) && /'07b-place-manual'/.test(extra), '보조 확인 컷(장소 검색·직접 입력)이 EXTRA 에 없다');
  const live = read('scripts/v2389-live-shots.mjs');
  ok(/shot\(p, '07-place-search'\)/.test(live) && /shot\(p, '07b-place-manual'\)/.test(live), '라이브 촬영에 장소 예시 보조 컷이 없다');
  ok(/place-search-input/.test(live) && /현지 장소·주소 검색 \(예: 도톤보리, 오사카성\)/.test(live), '장소 검색 예시 실측이 없다');
  ok(/data-testid="place-title"|place-title/.test(live) && /예\) 도톤보리/.test(live), '직접 입력 예시 실측이 없다');
  return '10장 고정 세트 유지 · 보조 컷 07-place-search / 07b-place-manual 촬영·실측';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.89 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/LeafletMap.tsx'),
    code('src/components/map/GoogleMapView.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2389:unit', 'verify:v2389', 'v2389-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.89 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
