/**
 * v23.52 단위 검증 — v23.51 외부 평가 후속 3건(전부 무료 범위)
 *   ① 배지 근거를 화면으로 — title(툴팁)에만 있던 근거를 배지를 눌러 읽는다(폰에서 툴팁은 안 보인다)
 *   ② 게스트 저장 시트 — 카카오 로그인 진입 CTA + '새 일정부터 계정에 저장' 고지(자동 이관은 보류 항목)
 *   ③ 장소 검색 결과 — OSM/Photon 결과에 '영업시간·평점 없음' 안내 · 홈 첫 화면 3단계 가치 문장
 *   ④ 버전·서비스워커 일치(package.json 대조) · ⑤ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v2352:unit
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
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 배지 — 네 배지가 모두 눌리는 버튼이고 근거 줄을 연다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/type BadgeKey = 'source' \| 'eta' \| 'place' \| 'transit'/.test(rm), '배지 키 타입이 없다');
  for (const key of ['source', 'eta', 'place', 'transit']) {
    ok(new RegExp(`onClick=\\{\\(\\) => toggleBadge\\('${key}'\\)\\}`).test(rm), `${key} 배지가 눌리지 않는다`);
    ok(new RegExp(`aria-expanded=\\{badgeDetail === '${key}'\\}`).test(rm), `${key} 배지에 aria-expanded 가 없다`);
  }
  /* 배지는 span 이 아니라 button — 폰에서 탭 대상이 되려면 눌리는 요소여야 한다. */
  const badgeBlock = rm.slice(rm.indexOf('data-testid="map-badges"'), rm.indexOf('data-testid="map-badge-detail"'));
  /* v23.73 ① — 배지 4개는 하나의 접이식 메타 아코디언(map-meta-toggle) 안에 나란히. 안쪽 '근거 더 보기' 토글은 없다. */
  const badgeCount = (badgeBlock.match(/<button/g) ?? []).length;
  ok(badgeCount === 4 && !/map-badges-more/.test(badgeBlock) && /data-testid="map-meta-toggle"/.test(rm), `배지 버튼 ${badgeCount}개`);
  ok(!/<span[^>]*data-testid="map-badge-(source|eta|place|transit)"/.test(badgeBlock), 'span 배지가 남았다');
  ok(/data-testid="map-badge-detail"/.test(rm) && /data-badge=\{badgeDetail\}/.test(rm), '근거 줄이 없다');
  /* 근거 문구가 실제로 '근거'를 담고 있는지 — 툴팁을 그대로 옮겨 오는지 확인한다. */
  ok(/4km/.test(rm) && /직선거리/.test(rm), '이동시간 근거(직선·도보 4km/h)가 화면 문구에 없다');
  ok(/영업시간/.test(rm) && /평점/.test(rm), '장소 데이터 한계(영업시간·평점 없음) 문구가 없다');
  /* 文구를 늘리지 않는다 — 근거는 '누를 때만' 보인다(항상 보이는 줄은 기존 한 줄 그대로). */
  const always = rm.slice(rm.indexOf('data-testid="map-note"'), rm.lastIndexOf('data-testid="route-map-segments"'));
  ok(/\{badgeDetail && \(/.test(always), '근거 줄이 조건 없이 항상 그려진다');
  ok(!/(^|\n)\s*\{trText\(BADGE_DETAIL\[badgeDetail\]\.ko/.test(always.replace(/\{badgeDetail && \([\s\S]*?\)\}/, '')), '근거 문장이 항상 보이는 자리에 있다');
  ok(/배지를 누르면 근거/.test(always), "상시 줄에 '배지를 누르면 근거' 안내가 없다");
  /* 상세 문장도 '지금 그려진 지도'를 말해야 한다(구글맵을 보며 OSM 이라고 적으면 잘못 읽힌다). */
  ok(/const sourceDetail = useMemo\(\(\) => \{/.test(rm) && /activeMap === 'google'/.test(rm) && /activeMap === 'kakao'/.test(rm), '지도 출처 근거가 지금 지도와 무관하다');
  return 'button 4종 · aria-expanded · 근거 줄(누를 때만)';
});

/* ③ */
check('③ 배지 누르는 띠가 44px 급 — 18px 칩을 손가락으로 누르게 하지 않는다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const band = (rm.match(/after:-bottom-\[13px\]/g) ?? []).length;
  ok(band === 4 || band === 5, `넓힌 띠 ${band}개`);
  return '배지 모두 ±13px 띠(≈44px)';
});

/* ④ */
check('④ 게스트 저장 시트 — 카카오 로그인 CTA 와 실제 동작에 맞는 고지', () => {
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/guest-sheet-signin-kakao/.test(sheet), '카카오 로그인 버튼이 없다');
  ok(/startKakaoLogin/.test(sheet), '카카오 로그인을 시작하지 않는다');
  ok(/kakaoLoginAvailable && \(/.test(sheet), '카카오 가능 여부를 보지 않고 버튼을 노출한다');
  /* 자동 이관·카카오 승계는 보류 항목 — 시트가 그렇게 말하면 안 된다. */
  /* v23.74 ② — 하단 카카오 상자를 없애고 Google 위 통합 안내(guest-sheet-login-note)가 카카오 새 계정 고지까지 겸한다. */
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(sheet) && /카카오는 새 계정이에요/.test(sheet), '이관되지 않는다는 고지가 없다');
  /* v23.74 ② — 하단 상자 문구가 없어져, 카카오 버튼 라벨('카카오로 로그인 (새 일정부터 계정에)')이 그 사실을 말한다. */
  ok(/tr\('카카오로 로그인', 'Sign in with Kakao'\)/.test(sheet) && /카카오는 새 계정이에요/.test(sheet), "'카카오로 로그인' 라벨과 새 계정 안내(v23.173 ④ 라벨 대칭 · 안내는 login-note)가 없다");
  ok(!/자동으로 옮|이전됩니다|승계됩니다/.test(sheet), '보류 항목(자동 이관)을 약속하는 문구가 생겼다');
  /* v23.47 부터 있던 Google 연결 버튼은 그대로 — 이어 쓰기 경로를 없애지 않는다. */
  ok(/guest-sheet-link-google/.test(sheet) && /db\.linkGoogle/.test(sheet), 'Google 연결 버튼이 사라졌다');
  ok(/guest-sheet-backup/.test(sheet), '백업 파일 버튼이 사라졌다');
  return 'kakao CTA · 이관 없음 고지 · Google/백업 유지';
});

/* ⑤ */
check('⑤ 장소 검색 — 지도 검색 결과에 데이터 한계를 한 번만 말한다', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-source-note"/.test(ps), '출처 안내 줄이 없다');
  ok(/영업시간·평점은 담기지 않아요/.test(ps), '문구가 계약과 다르다');
  /* 세 출처(카카오·Photon·OSM) 모두 영업시간·평점을 담지 않는다 — 검색 중에는 붙이지 않는다. */
  ok(/!searching && Boolean\(remoteSource\)/.test(ps), '조건이 없다(검색 중·결과 없음에도 붙는다)');
  /* 행마다 같은 말을 붙이지 않는다 — 읽기 도구 이름(aria-label)에만 담는다. */
  ok(/aria-label=\{`\$\{row\.name\} · \$\{row\.address\} · \$\{tr\('영업시간·평점 없음'/.test(ps), '결과 행의 읽기 이름에 한계가 없다');
  return '목록 머리 1줄 + 행 aria-label';
});

/* ⑥ */
check('⑥ 홈 첫 화면 — 링크 공유 → 일행 투표 → N빵 정산 3단계 문장', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-first-value"/.test(hs), '가치 문장이 없다');
  ok(/링크 공유 → 일행 투표 → N빵 정산/.test(hs), '3단계 문구가 계약과 다르다');
  /* 새 블록을 더 얹지 않는다 — 첫 카드가 아래로 밀리면 밀도가 나빠진다(문장 하나로 끝). */
  ok(!/home-value-steps/.test(hs), '단계 블록이 추가됐다(문장 하나로 유지)');
  return '한 문장 · 3단계';
});

/* ⑦ */
check('⑦ 보류 항목·무료 원칙 불변 — 유료 게이트·결제·카드 등록·유료 API 0건', () => {
  const files = [
    'src/components/plan/RouteMap.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/HomeScreen.tsx',
  ];
  const joined = files.map(code).join('\n');
  ok(!/checkout\(|결제하기|카드\s*등록|유료 전환/.test(joined), '결제·카드 등록 문구가 생겼다');
  ok(!/requirePro\(|isPaidFeature|paywallForced/.test(joined), '새 유료 게이트 함수가 생겼다');
  ok(!/fetch\('https?:\/\/(?!.*supabase)/.test(joined), '새 외부 API 호출이 생겼다');
  /* 추방·투표·저장 더블탭 가드는 손대지 않았다 — 관련 표식이 그대로 있는지. */
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/plan-live-toggle/.test(plan) && /plan-travel-mode|travelMode/.test(plan), '일정 상단 토글이 사라졌다');
  const db = code('src/services/supabaseBackend.ts');
  ok(/acceptPlanInvite/.test(db), '초대 수락(공유) 경로가 사라졌다');
  return '유료 게이트·결제 0건 · 공유 경로 유지';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.52 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
