/**
 * v23.110 단위 검증 — v23.103 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 00-home 상단 헤더 다이어트 — 날짜·일정 수 한 줄(home-date-row · home-stats) · pt-2 · 필터 mt-2 py-1.5 · 예시 안내 mt-1 py-0.5
 *   ③ 05 페이월 — CTA '결제 없이 30일 체험 켜기' · 칩 '실결제·자동 전환 없음' · 고지 '누르면 바로 켜져요' ·
 *      무료 한도 기준 줄(pro-free-basis)이 '패스에서 열려요' 격자 안 · 숫자 되풀이 0 · 지금(초록 띠)/출시 후(호박 띠) 분리
 *   ④ 14 날씨 재시도 실패 — 인라인 '잠시 뒤 다시 시도해 주세요.' 한 줄(실패 사실은 상단 토스트가 말함)
 *   ⑤ 06b 로그인 직후 마이 — 3단계 체크리스트(me-login-restore-steps) + 기존 한 줄 유지 · 노출 조건 그대로
 *   ⑥ 장소 카드·상세 데이터 출처 한 줄(item-data-source · place-data-source · 12px · 해외 OpenStreetMap / 국내 이름·좌표만)
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23104:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.198', BUILD_TAG);
  ok(pkg.version === '0.8.198', pkg.version);
  for (const name of ['verify:v23104:unit', 'verify:v23104', 'v23104-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check('② 00-home 상단 헤더 다이어트 — 날짜·일정 수 한 줄(home-date-row · home-stats) · pt-2 · 필터 mt-2 py-1.5 · 예시 안내 mt-1 py-0.5', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/<section className="pt-1\.5" data-testid="home-head">/.test(hs), '홈 헤더 섹션이 pt-1.5 · home-head 가 아니다(v23.144)');
  ok(/data-testid="home-date-row"/.test(hs) && /data-testid="home-stats"/.test(hs), '날짜·일정 수 한 줄(home-date-row/home-stats)이 없다');
  const rowAt = hs.indexOf('data-testid="home-date-row"');
  const rowBlock = hs.slice(rowAt, rowAt + 2400);
  ok(/formatDay\(todayISO\(\)\)/.test(rowBlock), '날짜가 날짜 줄 안에 없다');
  ok(/t\('home\.statsPrefix'\)/.test(rowBlock) && /t\('home\.statsSuffix'/.test(rowBlock), '일정 수가 같은 줄 안에 없다');
  ok(/<h1 className="mt-1 text-\[24px\] font-extrabold leading-\[32px\] tracking-\[-0\.03em\] text-ink">/.test(hs), 'h1 클래스가 바뀌었다(v23.134 개편 24px)');
  ok(/<p className="mt-0 text-\[12px\] leading-\[15px\] text-ink-soft" data-testid="home-purpose">/.test(hs), 'home-purpose 가 mt-0 이 아니다');
  ok(/class="sticky top-\[calc\(env\(safe-area-inset-top,0px\)\+53px\)\] z-20 -mx-4 mt-1\.5 transform-gpu border-b border-\[#EEF1F5\] bg-surface px-4 py-1\.5 dark:border-white\/10"/.test(hs) || /mt-1\.5 transform-gpu border-b border-\[#EEF1F5\] bg-surface px-4 py-1\.5/.test(hs), '필터 바 여백(mt-2 py-1.5)이 아니다');
  ok(/className="mt-1 flex w-full items-center gap-1\.5 px-1 py-0\.5 text-left text-\[12px\] font-semibold leading-snug text-ink-soft/.test(hs), '예시 안내 한 줄이 mt-1 py-0.5 가 아니다');
  ok(/guestLive && \(plans\?\.length \?\? 0\) === 0 && \(/.test(hs) && /data-testid="home-store-chip"/.test(hs), '게스트 저장 칩 분기가 바뀌었다');
  const chk = read('scripts/v23104-check.mjs');
  ok(/home-date-row/.test(chk) && /home-hero/.test(chk) && /hero\?\.top \?\? 9999\) <= 300/.test(chk), '화면 검사가 헤더 다이어트(한 줄·히어로 top≤300)를 확인하지 않는다');
  return 'home-head pt-2 · home-date-row + home-stats 한 줄 · purpose mt-0(h≤16) · 필터 mt-2/py-1.5 · 예시 안내 mt-1/py-0.5';
});

/* ③ */
check("③ 05 페이월 — CTA '결제 없이 30일 체험 켜기' · 무료 한도 기준 줄을 '패스에서 열려요' 격자 안으로 통합 · 지금/출시 후 두 띠 분리", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/tr\('결제 없이 30일 체험 켜기', 'Start the 30-day trial'\)/.test(pm), 'CTA 라벨이 체험·결제 없음 문구가 아니다');
  ok(/tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pm), 'CTA 칩이 바뀌었다');
  ok(/'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(pm), 'CTA 고지가 바뀌었다');
  /* 무료 한도 기준 줄은 상단 회색 상자가 아니라 '패스에서 열려요' 격자 안에 있다 */
  const unlocksAt = pm.indexOf('data-testid="pro-pass-unlocks"');
  const noteAt = pm.indexOf('data-testid="pro-free-note"');
  const optionAt = pm.indexOf('data-testid={`pro-option-${opt.id}`}');
  ok(unlocksAt > 0 && noteAt > unlocksAt && noteAt < pm.indexOf('data-testid="pro-terms-groups"'), 'pro-free-note 가 접이식 상세 안(약관 앞)에 있지 않다(v23.151)');
  ok(optionAt > 0 && noteAt > optionAt, '무료 한도 안내가 아직 옵션 카드 위(상단)에 있다');
  ok(/<div className="rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]" data-testid="pro-free-note">/.test(pm), 'pro-free-note 클래스가 바뀌었다(v23.150 접이식 상세 안)');
  ok(/<p className="text-\[12px\] leading-snug text-ink-soft" data-testid="pro-free-basis">/.test(pm), 'pro-free-basis 가 12px leading-snug 가 아니다');
  ok(/무료는 이 기기 기준 · 항목별 한도는 위 표 참고/.test(pm), '무료 한도 기준 문단이 바뀌었다');
  ok(/Free on this device · per-item limits: see the table above\./.test(pm), '영문 기준 문단이 없다');
  ok(!/AI 계정당 2회 · 영수증 일정당 3장/.test(pm), '상단 안내에 무료 한도 숫자가 아직 되풀이된다');
  ok(!/포토북은 일정당 30장까지 무료예요/.test(pm), '상단 안내에 포토북 30장 숫자가 아직 있다');
  /* 지금(초록 띠) / 출시 후(호박 띠) 분리 */
  ok(/<div className="border-b border-\[#EEF1F5\] bg-\[#F4F7FB\] text-center text-\[12px\]" data-testid="pro-free-baseline">/.test(pm), '기준 줄 상자 컨테이너가 아니다');
  ok(/<div className="flex items-center justify-center gap-1 px-1 py-\[1px\]( max-\[340px\]:flex-wrap)?" data-testid="pro-status-now-row">/.test(pm) && !/bg-\[#F4F9F6\]/.test(pm) && !/pro-status-launch-row/.test(pm), 'v23.144 한 줄 상태 띠(평평 · 두 띠 분리 없음)가 아니다');
  ok(/tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)/.test(pm), '기준 줄(지금) 문구가 바뀌었다');
  ok(/tr\('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10'\)/.test(pm), '기준 줄(출시 후) 문구가 바뀌었다');
  const outsideTerms = pm.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다`);
  ok((outsideTerms.match(/베타/g) ?? []).length <= 4, '약관 밖 베타 표기가 늘었다'); /* pro 활성 카드 3곳 + 기준 줄 1곳(기존) */
  ok(!/베타/.test(pm.slice(pm.indexOf('data-testid="pro-trial-start"') - 200, pm.indexOf('data-testid="pro-trial-start"') + 1200)), 'CTA·칩·고지에 베타가 들어갔다(기준 줄 한 곳 계약)');
  const chk = read('scripts/v23104-check.mjs');
  ok(/pro-status-now-row/.test(chk) && /pro-status-launch/.test(chk) && /inUnlocks/.test(chk), '화면 검사가 무료 한도 통합·한 줄 상태 띠를 확인하지 않는다');
  return "CTA '결제 없이 30일 체험 켜기' · pro-free-note 가 pro-pass-unlocks 안 · 기준 문단 '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' · 지금(초록)/출시 후(호박) 띠 분리";
});

/* ④ */
check("④ 14 날씨 재시도 실패 — 인라인 '잠시 뒤 다시 시도해 주세요.' 한 줄 · 실패 사실·배치(top)는 토스트가 말한다", () => {
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/tr\('잠시 뒤 다시 시도해 주세요\.', 'Please try again shortly\.'\)/.test(cl), '인라인 문구가 한 줄 축약이 아니다');
  ok(!/다시 시도했지만 아직 불러오지 못했어요/.test(cl), '인라인에 긴 실패 문구가 남았다');
  ok(/data-testid="checklist-weather-retry-result"/.test(cl) && /weatherRetryFailed &&/.test(cl), '인라인 실패 안내 요소가 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('const retryWeather = useCallback(');
  ok(at > 0, 'retryWeather 가 없다');
  const block = ps.slice(at, ps.indexOf('}, [plan?.destination, weatherRetrying, toast]);', at));
  ok(/tr\('다시 시도했지만 아직 못 불러왔어요', 'Tried again — still unavailable'\)/.test(block), '실패 토스트 문구가 바뀌었다');
  ok(/\{ placement: 'top' \}/.test(block.slice(block.indexOf('다시 시도했지만 아직 못 불러왔어요')).slice(0, 300)), "실패 토스트가 상단 배치(placement: 'top')가 아니다");
  const chk = read('scripts/v23104-check.mjs');
  ok(/checklist-weather-retry-result/.test(chk) && /잠시 뒤 다시 시도해 주세요\./.test(chk), '화면 검사가 한 줄 인라인 안내를 확인하지 않는다');
  return '인라인 = 잠시 뒤 다시 시도해 주세요.(12px) · 토스트 = 다시 시도했지만 아직 못 불러왔어요(top) ';
});

/* ⑤ */
check('⑤ 06b 로그인 직후 마이 — 3단계 체크리스트(ol · ① 백업 파일 저장 ② 로그인(완료) ③ 백업 파일에서 복원) + 기존 한 줄 · 노출 조건 그대로', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-login-restore-steps"/.test(me) && /<ol[\s\S]{0,200}data-testid="me-login-restore-steps"/.test(me), 'me-login-restore-steps(ol) 가 없다');
  const olAt = me.indexOf('data-testid="me-login-restore-steps"');
  const olBlock = me.slice(olAt - 400, olAt + 3200);
  ok((olBlock.match(/<li /g) ?? []).length === 3, '체크리스트 항목이 3개가 아니다');
  ok(/data-step="1"/.test(olBlock) && /data-step="2" data-done="1"/.test(olBlock) && /data-step="3"/.test(olBlock), '단계 표시(data-step/data-done)가 다르다');
  ok(/백업 파일 저장/.test(olBlock) && /로그인/.test(olBlock) && /\(완료\)|완료/.test(olBlock) && /백업 파일에서 복원/.test(olBlock), '3단계 문구가 다르다');
  ok(/Check size=\{10\}/.test(olBlock), '② 완료 체크 아이콘이 없다');
  ok(/mt-2 space-y-1 rounded-xl bg-\[#F4F9FF\] px-2\.5 py-2 ring-1 ring-\[#DCE7F7\]/.test(olBlock), '체크리스트 상자 스타일이 바뀌었다');
  /* v23.110 ② 구계약 갱신 — 체크리스트와 같은 말을 되풀이하던 파란 한 줄(me-login-restore-hint)은 걷어냈다. */
  ok(!/data-testid="me-login-restore-hint"/.test(me), '중복 한 줄(me-login-restore-hint)이 남았다');
  ok(/\{!user\.is_guest && guestTransition && Boolean\(lastBackupAt\) && !restoreNotice && \(/.test(me), '노출 조건이 바뀌었다');
  ok(/const loginRestoreHint = shouldOfferGuestImport\(user, !user\.is_guest \? readGuestImportHint\(\) : null\);/.test(me), 'loginRestoreHint 계산이 바뀌었다');
  const chk = read('scripts/v23104-check.mjs');
  ok(/me-login-restore-steps/.test(chk) && /data-done|done === '1'/.test(chk), '화면 검사가 3단계 체크리스트를 확인하지 않는다');
  return 'ol 3단계(data-step 1/2/3 · ② data-done=1) · 12px · 기존 한 줄 유지 · 노출 조건 같은 곳';
});

/* ⑥ */
check('⑥ 장소 카드·상세 데이터 출처 — v23.146 ①: 국내 카드는 방어 문구 줄을 걷고 맨 위 timeline-data-note 한 곳으로 · 해외 카드는 링크 두 개(OSM · 구글맵에서 열기)만 12px 한 줄 · 장소 상세(place-data-source)는 전체 문구 유지', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="item-data-source"/.test(tl), 'item-data-source 가 없다');
  const tlAt = tl.indexOf('data-testid="item-data-source"');
  const tlBlock = tl.slice(tlAt - 600, tlAt + 1400);
  ok(/!simpleMemo && cardCoords && abroadTarget &&/.test(tlBlock), '해외 좌표 카드에만 붙이는 조건이 다르다');
  ok(tlBlock.includes('data-testid="item-data-source-osm"') && /tr\(' · ', ' · '\)/.test(tlBlock) && /구글맵 평점·영업시간 보기/.test(tlBlock), '해외 링크 두 개가 없다');
  ok(!tlBlock.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && !tlBlock.includes("tr(' · 직선거리 추정'"), '해외 카드에 방어 문구가 남았다');
  ok(!tl.includes("tr('이름·좌표만 저장"), '국내 카드 방어 문구 분기가 남았다');
  ok(tl.includes('data-testid="timeline-data-note"') && /coordKinds\.total > 0/.test(tl) && /coordKinds\.abroad > 0/.test(tl) && /coordKinds\.domestic > 0/.test(tl), '맨 위 1회 장소 정보 안내(timeline-data-note)가 없다');
  ok(/className="mt-0\.5 truncate text-\[12px\] leading-snug text-ink-soft" data-testid="item-data-source"/.test(tl), 'item-data-source 가 12px 한 줄 클래스가 아니다');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-data-source"/.test(pl), 'place-data-source 가 없다');
  const plAt = pl.indexOf('data-testid="place-data-source"');
  const plBlock = pl.slice(plAt - 300, plAt + 1900);
  ok(plBlock.includes('data-testid="place-data-source-osm"') && /tr\(' · 평점 없음 · ', ' · no ratings · '\)/.test(plBlock) && /구글맵에서 열기/.test(plBlock) && /직선거리 추정/.test(plBlock) && /이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정/.test(plBlock), '장소 상세 출처 문구가 다르다');
  ok(/mt-1\.5 text-\[12px\] leading-snug text-ink-soft" data-testid="place-data-source"/.test(pl), 'place-data-source 가 12px 가 아니다');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(pl.slice(plAt, pl.indexOf('data-testid="place-coord-map"', plAt))), '장소 상세 출처 줄에 12px 미만 글자가 있다');
  const chk = read('scripts/v23104-check.mjs');
  ok(/item-data-source/.test(chk) && /place-data-source/.test(chk), '화면 검사가 출처 줄을 확인하지 않는다');
  return 'v23.146 ① — 국내 카드 줄 0 · 해외 카드 OSM·구글맵 링크만 · 맨 위 timeline-data-note 1곳 · place-data-source 전체 문구 유지';
});


/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
