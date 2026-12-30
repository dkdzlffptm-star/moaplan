/**
 * v23.99 단위 검증 — 외부 평가 v23.96 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.99 / v23.99) · 검사 3종 등록
 *   ② 장소 상세(09-place-detail) 가독성·정보 정돈 — 카테고리·지역·출처 배지 12px(출처 배지 ink-soft),
 *      주소 12px ink-soft, 정보 상자 12.5px ink, 좌표 옆 '지도 크게 보기' 12px,
 *      정보 상자 안 메모 활용 안내(place-detail-memo-hint · 12px ink-soft · Info 아이콘 · 국내/해외 공통)
 *   ③ 장소 검색·직접 입력(07b) 잔여 옅은 안내 상향 — place-source-credit·place-overseas-hint·
 *      place-overseas-memo-hint·place-remote-source·place-source-note·place-link-desc·place-link-saved·
 *      place-time-hint·place-memo-overseas-hint·place-coords-missing·place-name-resolving-note 12px 이상,
 *      ink-soft/ink-mute(옅은 faint 0) · 연속 추가 설명 12px · 라벨의 (선택)·(원화 기준) ink-mute ·
 *      MapOpenRow '지도 앱에서 찾기' 라벨·해외 안내 12px ink-soft · 폼 간격 12px(첫 화면 해외 안내 유지)
 *   ④ 게스트 띠 중복 정리(02-guest-strip) — '이 기기에만 있어요' 상태 + '백업 받기' 한 줄 칩(12px brand-700) ·
 *      띠에서 '로그인 전 백업 파일을 받아 두세요' 제거(시트가 1/2→2/2 로 안내) · 접근 이름 · 접기 유지
 *   ⑤ 지도 폴백 상태 안내 — fallbackNotice 첫 줄 계약 유지 · fallbackWhy 에 '거리·도보는 어림값' 한계 추가
 *      (길이 ≤48 · 영업시간·평점 미제공 유지) · RouteMap title/aria/sr-only · MapPickerSheet 표시 줄
 *   ⑥ 페이월 문구 명료화 — 옵션 카드 '지금 무료' + '출시 후 3,900원' · 옵션 카드 힌트 두 줄 제거(기준 줄로 통합) ·
 *      기준 줄 '지금 베타 · 이 기기만' / '출시 후 1명 결제 · 최대 10명' ·
 *      칩 '실결제·자동 전환 없음' + '누르면 바로 켜져요' · 3,900원 약관 밖 1곳 유지
 *   ⑦ 06-me-version 캡처 보완 — 마이 버전 줄 me-version-row · 값 12.5px ink-soft ·
 *      라이브 스크립트가 버전 줄을 화면 안으로 스크롤한 뒤 화면 안(0 ≤ top · bottom ≤ vh)임을 확인하고 촬영
 *   ⑧ 게스트 시트 1/2 → 2/2 순서·흐름 불변 · 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v2397:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.99 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.169', BUILD_TAG);
  ok(pkg.version === '0.8.169', pkg.version);
  for (const name of ['verify:v2397:unit', 'verify:v2397', 'v2397-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check('② 장소 상세 가독성·메모 안내 — 배지 12px · 주소 12px ink-soft · 정보 상자 12.5px ink · place-detail-memo-hint', () => {
  const pd = code('src/components/place/PlaceDetailSheet.tsx');
  ok(!/text-\[9\.5px\]|text-\[10\.5px\]|text-\[11\.5px\]/.test(pd), '장소 상세에 12px 미만 글자가 남았다');
  ok(/rounded-full bg-\[#F2F4F6\] px-2 py-0\.5 text-\[12px\] font-bold text-ink-soft/.test(pd), '카테고리 배지가 12px ink-soft 가 아니다');
  ok(/rounded-full bg-brand-50 px-2 py-0\.5 text-\[12px\] font-bold text-brand/.test(pd), '지역 배지가 12px 가 아니다');
  const pillAt = pd.indexOf('data-testid={`${testIdPrefix}-source-pill`}');
  ok(pillAt > 0, '출처 배지 testid 가 없다');
  const pillBlock = pd.slice(pillAt - 200, pillAt + 60);
  ok(/text-\[12px\] font-bold text-ink-soft/.test(pillBlock) && !/text-ink-faint/.test(pillBlock), '출처 배지가 12px ink-soft 가 아니다');
  ok(/mt-1\.5 break-words text-\[12px\] leading-relaxed text-ink-soft/.test(pd), '주소 줄이 12px ink-soft 가 아니다');
  ok(/space-y-1\.5 rounded-xl bg-\[#F7F8FA\] px-3 py-2\.5 text-\[12\.5px\]/.test(pd), '정보 상자가 12.5px 이 아니다');
  ok(/text-\[12px\] font-bold text-brand active:bg-brand-50/.test(pd), "'지도 크게 보기' 버튼이 12px 이 아니다");
  ok(/data-testid=\{`\$\{testIdPrefix\}-memo-hint`\}/.test(pd), 'place-detail-memo-hint 가 없다');
  ok(/영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요\./.test(pd), '메모 활용 안내 문구가 바뀌었다');
  ok(/Opening hours and ratings are not included — add them in the note to see them in your plan\./.test(pd), '메모 활용 안내 영문이 없다');
  ok(/<Info size=\{13\}/.test(pd), '메모 안내 아이콘이 없다');
  for (const id of ['-source`}', '-full-address`}', '-coords`}', '-save`}', '-name`}', '-source-pill`}', '-map-expand`}']) {
    ok(pd.includes(id), `testid ${id} 가 사라졌다`);
  }
  return '배지 12px · 주소 12px ink-soft · 정보 상자 12.5px ink · 지도 크게 보기 12px · place-detail-memo-hint(12px ink-soft · Info)';
});

/* ③ */
check('③ 장소 검색·직접 입력 잔여 옅은 안내 상향 — 12px 이상 · ink-soft/ink-mute · MapOpenRow 해외 안내 12px', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  const must: [string, RegExp][] = [
    ['place-overseas-hint', /className="text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-overseas-hint"/],
    ['place-overseas-memo-hint', /className="text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-overseas-memo-hint"/],
    ['place-source-credit', /className="text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-source-credit"/],
    ['place-remote-source', /className="flex flex-wrap items-center gap-x-1 px-1 py-1 text-\[12px\] font-bold text-ink-mute" data-testid="place-remote-source"/],
    ['place-source-note', /className="font-semibold text-ink-mute" data-testid="place-source-note"/],
    ['place-time-hint', /className="-mt-2 text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-time-hint"/],
    ['place-memo-overseas-hint', /className="mt-1 text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-memo-overseas-hint"/],
    ['place-coords-missing', /className="text-\[12px\] font-semibold text-ink-soft" data-testid="place-coords-missing"/],
    ['place-name-resolving-note', /className="mt-1 text-\[12px\] leading-relaxed text-ink-soft" data-testid="place-name-resolving-note"/],
    ['place-link-saved', /className="-mt-2 flex items-center gap-1 truncate text-\[12px\] text-ink-soft" data-testid="place-link-saved"/],
    ['place-link-desc', /className="block text-\[12px\] leading-snug text-ink-soft" data-testid="place-link-desc"/],
  ];
  for (const [id, re] of must) ok(re.test(ps), `${id} 가 12px ink-soft/ink-mute 로 올라가지 않았다`);
  ok(/<span className="mt-0\.5 block text-\[12px\] leading-snug text-ink-mute">\s*\{tr\('저장해도 이 창이 열려 있어 다음 장소를 바로 넣어요'/.test(ps), '연속 추가 설명이 12px ink-mute 가 아니다');
  ok(!/<span className="font-normal text-ink-faint">/.test(ps), '라벨의 (선택)·(원화 기준)이 옅은 faint 그대로다');
  ok((ps.match(/<span className="font-normal text-ink-mute">/g) ?? []).length >= 4, '라벨 보조 글자 ink-mute 적용이 4곳 미만이다');
  ok(/<div className="space-y-\[12px\] pb-2">/.test(ps), '직접 입력 폼 간격이 12px 가 아니다');
  ok(/영업시간·평점은 담기지 않아요 — 장소 메모에 적어 두면 일정에서 바로 보여요\./.test(ps), '검색 화면 메모 활용 안내 문구가 사라졌다');
  ok(/장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap\(오픈스트리트맵\)/.test(ps), '출처 한 줄 문구가 바뀌었다');
  const mo = code('src/components/map/MapOpenRow.tsx');
  ok(/<p className="mb-1\.5 flex items-center gap-1 text-\[12px\] font-bold text-ink-soft">/.test(mo), "'지도 앱에서 찾기' 라벨이 12px ink-soft 가 아니다");
  ok(/<p className="mt-1 text-\[12px\] leading-snug text-ink-soft" data-testid=\{`\$\{testIdPrefix\}-abroad-note`\}>/.test(mo), '해외 지도 앱 안내가 12px ink-soft 가 아니다');
  ok(!/text-\[10px\]|text-\[11px\]/.test(mo), 'MapOpenRow 에 11px 이하 글자가 남았다');
  return '장소 검색·직접 입력 안내 11줄 12px ink-soft/ink-mute · (선택) 4곳 ink-mute · 폼 간격 12px · MapOpenRow 12px';
});

/* ④ */
check("④ 게스트 띠 중복 정리 — '이 기기에만 있어요' + '백업 받기' 칩(12px) · 긴 부연 문장 제거 · 1/2→2/2 흐름 유지", () => {
  const plan = code('src/components/plan/PlanScreen.tsx');
  const at = plan.indexOf('data-testid="guest-first-save-strip"');
  ok(at > 0, 'guest-first-save-strip 이 없다');
  const block = plan.slice(at - 320, at + 2600);
  ok(/data-testid="guest-first-save-strip-status"/.test(block) && /\{tr\('이 기기에만 있어요', 'On this device only'\)\}/.test(block), '상태 문구가 없다');
  ok(/data-testid="guest-first-save-strip-action"/.test(block) && /\{tr\('백업 받기', 'Back up'\)\}/.test(block), "'백업 받기' 칩이 없다");
  ok(/text-\[12px\] font-bold leading-tight text-ink-soft/.test(block) && /text-\[12px\] font-bold leading-tight text-brand-700/.test(block), '띠 글자가 12px 가 아니다');
  ok(!/로그인 전 백업 파일을 받아 두세요/.test(plan), "띠에 '로그인 전 백업 파일을 받아 두세요' 부연이 남았다");
  ok(/aria-label=\{tr\('이 기기에만 있어요 · 백업 받기 안내 열기'/.test(block), '띠 열기 버튼의 접근 이름이 없다');
  ok(/data-testid="guest-first-save-strip-close"/.test(block), '띠 접기 버튼이 사라졌다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/1 백업 파일 저장/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), '게스트 시트 1 → 2 → 3 단계 문구가 사라졌다');
  ok(/로그인 전, 백업 파일을 먼저 받아 두세요/.test(gs), "시트 제목(reason='strip') 문구가 사라졌다");
  return "띠 = 상태 '이 기기에만 있어요' + '백업 받기' 칩(12px brand-700) · 부연 문장 0 · 시트 1/2→2/2 유지";
});

/* ⑤ */
check('⑤ 지도 폴백 안내 — fallbackNotice 계약 유지 · fallbackWhy 에 거리·도보 어림값 한계 추가(≤48자) · 세 화면 공용', () => {
  ok(MAP_TEXT.fallbackNotice.ko === '기본 지도로 보는 중 · 핀과 동선은 그대로예요', 'fallbackNotice 첫 줄 계약이 바뀌었다');
  ok(/구글맵이 지금 안 떠서예요/.test(MAP_TEXT.fallbackWhy.ko), '왜 기본 지도인지 말하지 않는다');
  ok(/거리·도보는 어림값/.test(MAP_TEXT.fallbackWhy.ko), '직선거리·도보 추정 한계를 말하지 않는다');
  ok(/영업시간·평점은 담기지 않아요/.test(MAP_TEXT.fallbackWhy.ko), '이 지도에 없는 것(한계)을 말하지 않는다');
  ok(MAP_TEXT.fallbackWhy.ko.length <= 48, `이유 줄이 길다(${MAP_TEXT.fallbackWhy.ko.length}자)`);
  ok(Boolean(MAP_TEXT.fallbackWhy.en) && /estimates/.test(MAP_TEXT.fallbackWhy.en), '영문 이유 줄에 추정 표현이 없다');
  ok(/기본 지도로 보는 중/.test(MAP_TEXT.overseasBadgeBasic.ko), '해외 배지 첫 줄 계약이 바뀌었다');
  ok(/기본 지도로 보는 중/.test(MAP_TEXT.fallbackWhyShort.ko) === false && /구글맵이 지금 안 떠서/.test(MAP_TEXT.fallbackWhyShort.ko), 'fallbackWhyShort 가 바뀌었다');
  const rm = code('src/components/plan/RouteMap.tsx');
  const noticeAt = rm.indexOf('data-testid="map-route-fallback-notice"');
  ok(noticeAt > 0, 'map-route-fallback-notice 가 없다');
  const block = rm.slice(noticeAt - 500, noticeAt + 1400);
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(block), '이유 title 이 fallbackWhy 를 쓰지 않는다');
  ok(/data-testid="map-route-fallback-why"/.test(block) && /MAP_TEXT\.fallbackWhy\.ko/.test(block), 'sr-only 이유 줄이 없다');
  ok(/className="sr-only"/.test(block) && /MAP_TEXT\.fallbackNotice/.test(block), "고지가 sr-only 로 남아 있지 않다(v23.126 ②)");
  /* v23.169 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기' 제거, 동선 전체 길찾기는 도크 알약(map-external-directions) 하나. */
  ok(!/data-testid="map-google-route"/.test(rm) && /data-testid="map-external-directions"/.test(rm) && /trText\('외부 지도 길찾기'/.test(rm), '동선 길찾기 알약(외부 지도 길찾기)이 사라졌다');
  const picker = code('src/components/map/MapPickerSheet.tsx');
  ok(/MAP_TEXT\.fallbackNotice\.ko/.test(picker) && /MAP_TEXT\.fallbackWhy\.ko/.test(picker), '장소 고르기 지도가 공용 폴백 문구를 쓰지 않는다');
  ok(/data-testid="map-picker-fallback-why"/.test(picker), 'map-picker-fallback-why 가 없다');
  return `${MAP_TEXT.fallbackWhy.ko} (${MAP_TEXT.fallbackWhy.ko.length}자) · RouteMap title/sr-only + MapPickerSheet 표시 유지`;
});

/* ⑥ */
check("⑥ 페이월 문구 명료화 — '지금 무료'·'출시 후 3,900원' · 옵션 힌트 두 줄 제거 · 기준 줄에 기기·인원 통합 · '실결제·자동 전환 없음'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/price: \{ ko: '지금 무료', en: 'Free now' \}/.test(pro), "옵션 카드 가격이 '지금 무료' 가 아니다");
  ok(/priceSub: \{ ko: '출시 후 3,900원', en: '₩3,900 after launch' \}/.test(pro), "보조 줄이 '출시 후 3,900원' 이 아니다");
  ok(!/베타 무료|정식 3,900원|1명 결제·최대 10명/.test(pro), '반복되던 옛 문구가 남았다');
  ok(!/pro-option-hint/.test(pro), '옵션 카드 힌트 두 줄이 남았다');
  ok(!/pro-option-hint-sub/.test(pro), '옵션 카드 보조 힌트가 남았다');
  ok(/\{tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)\}/.test(pro), '기준 줄(지금)이 바뀌었다');
  ok(/\{tr\('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10'\)\}/.test(pro), '기준 줄(출시 후)이 바뀌었다');
  ok(/\{tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)\}/.test(pro), "칩이 '실결제·자동 전환 없음' 이 아니다");
  ok(/\{tr\(\s*'누르면 바로 켜져요',\s*'Turns on right away',\s*\)\}/.test(pro), 'CTA 아래 한 줄이 바뀌었다(v23.99 한 문장 고정)');
  ok(/\{tr\('결제 없이 30일 체험 켜기', 'Start the 30-day trial'\)\}/.test(pro), 'CTA 라벨이 바뀌었다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다(1곳이어야 함)`);
  /* v23.110 ① 계약 갱신 — 페이월 무료 문구 다이어트로 기준 줄이 '무료' 대신 기간(30일 체험)을 말한다(약관 밖 '30일' 4→5곳). */
  ok((outsideTerms.match(/30일/g) ?? []).length <= 5, `약관 밖 '30일' 반복이 ${(outsideTerms.match(/30일/g) ?? []).length}곳으로 많다`);
  ok(/data-testid=\{`pro-option-\$\{opt\.id\}`\}/.test(pro), 'pro-option-${opt.id} 가 사라졌다');
  for (const id of ['pro-option-price-sub', 'pro-status-now', 'pro-status-launch', 'pro-free-baseline', 'pro-pass-free-box', 'pro-pass-example', 'pro-compare-glance', 'pro-pass-unlocks', 'pro-sample-previews', 'pro-terms-accordion', 'pro-trial-start', 'pro-cta-beta-chip', 'pro-beta-note']) {
    ok(pro.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  }
  ok(/포토북 사진 담기/.test(pro) && /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(pro), '포토북 2열 칸이 사라졌다');
  ok(/일정 1건은 3,900원/.test(pro) && /VAT가 포함된 금액/.test(pro) && /Google Play에서 결제와 환불/.test(pro), '약관 사실이 사라졌다');
  return "지금 무료 / 출시 후 3,900원 · 힌트 두 줄 0 · 기준 줄 기기 1대·최대 10명 통합 · 칩 '실결제·자동 전환 없음' · 노트 '누르면 바로 켜져요' · 3,900원 1곳";
});

/* ⑦ */
check('⑦ 06-me-version 캡처 보완 — me-version-row(12.5px ink-soft) · 라이브 스크립트가 화면 안으로 스크롤·확인 후 촬영 · 1x 세트 포함', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/testId="me-version-row"/.test(me), 'me-version-row testid 가 없다');
  ok(/valueClassName="text-\[12\.5px\] font-semibold text-ink-soft"/.test(me), '버전 값 글자 스타일이 바뀌지 않았다');
  const live = read('scripts/v2397-live-shots.mjs');
  ok(/me-version-row/.test(live), '라이브 스크립트가 me-version-row 를 찾지 않는다');
  ok(/scrollIntoView/.test(live), '라이브 스크립트가 버전 줄을 화면 안으로 스크롤하지 않는다');
  ok(/inView/.test(live), '라이브 스크립트가 버전 줄 화면 안 여부를 확인하지 않는다');
  const shotAt = live.indexOf("shot(p, '06-me-version')");
  ok(shotAt > 0, '06-me-version 촬영이 없다');
  const before = live.slice(shotAt - 2600, shotAt);
  ok(/meVersion/.test(before) && /bottom <= (v|vh|window\.innerHeight)/.test(before), '촬영 전 버전 줄이 화면 안인지 확인하지 않는다');
  const mk = read('scripts/_mk-v2397-1x.mjs');
  ok(/'06-me-version'/.test(mk), '1x 세트에 06-me-version 이 없다');
  return 'me-version-row(12.5px ink-soft) · 라이브 scrollIntoView + 화면 안 확인 뒤 촬영 · 1x 포함';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · 게스트 띠 직행 유지', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/place/PlaceDetailSheet.tsx'),
    code('src/components/map/GoogleMapView.tsx'),
    code('src/components/map/LeafletMap.tsx'),
    code('src/components/map/MapOpenRow.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  /* 이번에 건드리지 않은 흐름의 핵심 표식 */
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[saveInfoFromStrip, setSaveInfoFromStrip\] = useState\(false\);/.test(ps), '게스트 띠 직행 상태가 사라졌다');
  ok(/setSaveInfoFromStrip\(true\)/.test(ps), '게스트 띠·미니 칩이 strip 이유로 시트를 열지 않는다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-backup"/.test(gs) && /data-testid="guest-sheet-link-google"/.test(gs), '게스트 시트 저장·로그인 버튼이 사라졌다');
  /* src 의 모든 animate-spin 에 motion-reduce:animate-none 동반 */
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
  return `무료 범위·자동 이관 0 · 게스트 띠 직행 유지 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.99 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
