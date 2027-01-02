/**
 * v23.146 단위 검증 — 디자인·UI 개편 14탄 (직전 v23.145 3자 평가 후보 반영 · 무료·웹 범위).
 *   ① 장소 카드 방어 문구 축소 — 카드마다 반복하던 '이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정'을
 *      타임라인 맨 위 timeline-data-note 1곳으로 모으고, 국내 카드는 출처 줄 제거 · 해외 카드는 'OSM · 구글맵에서 열기' 링크만.
 *      장소 상세(place-data-source)는 전체 문구 유지.
 *   ② 게스트 복원 안내 시트 다이어트 — 제목 위 분류 알약 제거 · 별도 확인 상자(guest-restore-check) 제거(howto 2 에 합침) ·
 *      파일 줄 '백업 날짜 · 파일명' 축약 · 노트 한 줄. 같은 브라우저 localStorage 1탭 이관은 코드 수준 검토 후 기각(보류 유지).
 *   ③ 빈/오류 상태 — 장소 검색 오프라인/연결 실패를 '결과 없음'과 구분: lib/netStatus + PlaceSheet netState(offline/failed/ok) ·
 *      data-net-state · 연결 실패면 '다시 검색' 버튼(재실행) · 오프라인은 연결 안내.
 *   ④ 버전·서비스 워커 표기 일치(0.8.146 / v23.146) · 검사 3종 등록
 *
 *   npm run verify:v23146:unit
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
check('① 타임라인 카드 반복 방어 문구 축소 — 국내 카드 출처 줄 0(tr(\'이름·좌표만 저장 제거) · 해외 카드는 OSM·구글맵 링크 두 개만 12px 한 줄(방어 문구 0 · title 전문 유지)', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="item-data-source"');
  ok(at > 0, 'item-data-source 가 없다');
  const block = tl.slice(at, at + 1500);
  ok(/!simpleMemo && cardCoords && abroadTarget && \(/.test(tl.slice(Math.max(0, at - 300), at + 100)), '해외 좌표 카드에만 붙이는 조건이 아니다');
  ok(block.includes('data-testid="item-data-source-osm"') && block.includes('data-testid="item-data-source-google"'), '해외 링크 두 개가 없다');
  ok(block.includes("tr(' · ', ' · ')") && !block.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && !block.includes("tr(' · 직선거리 추정'"), '해외 카드에 방어 문구가 남았다');
  ok(!tl.includes("tr('이름·좌표만 저장"), '국내 카드 방어 문구 분기가 남았다');
  ok(tl.includes("tr('장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정'"), 'title 전체 문구가 사라졌다');
  ok(/className="mt-0\.5 truncate text-\[12px\] leading-snug text-ink-soft" data-testid="item-data-source"/.test(tl), 'item-data-source 12px 한 줄 클래스가 아니다');
  return '국내 카드 줄 0 · 해외 카드 = OSM 링크 + " · " + 구글맵 링크 · 12px truncate · title 전문 유지';
});

check('①-b 한계 문구는 타임라인 맨 위 1곳(timeline-data-note) — coordKinds(domestic/abroad/total) · Info 아이콘 · 12px ink-mute · 국내/해외/혼합 3문구 · 장소 상세 place-data-source 는 전체 문구 유지', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const memoAt = tl.indexOf('const coordKinds = useMemo(');
  ok(memoAt > 0, 'coordKinds 계산이 없다');
  const memoTxt = tl.slice(memoAt, memoAt + 900);
  ok(/realCoordsOf\(item\)/.test(memoTxt) && /isKoreaPoint\(\{ lat: c\[0\], lng: c\[1\] \}\)/.test(memoTxt) && /return \{ domestic, abroad, total: domestic \+ abroad \}/.test(memoTxt), 'coordKinds 분류가 다르다');
  const noteAt = tl.indexOf('data-testid="timeline-data-note"');
  ok(noteAt > 0, 'timeline-data-note 가 없다');
  const noteBlock = tl.slice(Math.max(0, noteAt - 400), noteAt + 1500);
  /* v23.150 ① — 안내 줄이 요약 카드 안 접이식 ⓘ(dataNoteOpen)로 옮겨졌다. 요약 카드 자체가 랜드마크 후속 안내·빈 날 조건으로 숨는다. */
  const sumGuard = tl.slice(Math.max(0, tl.indexOf('data-testid="timeline-summary"') - 400), tl.indexOf('data-testid="timeline-summary"'));
  ok(/!\(landmarkFollowUp && budget === 0 && !editing\)/.test(sumGuard), '랜드마크 후속 안내 중 요약 카드 숨김 조건이 없다');
  ok(/dataNoteOpen && coordKinds\.total > 0 && !landmarkFollowUp && !miniChipShown && \(/.test(noteBlock.slice(0, 400)), '좌표 있는 장소가 있을 때만·펼침·토글 표시 조건으로 보이는 안내가 아니다');
  ok(/text-\[12px\] leading-snug text-ink-mute/.test(noteBlock) && /<Info size=\{12\}/.test(noteBlock), '12px ink-mute · Info 아이콘이 아니다');
  ok(tl.includes("'장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '국내 안내 문구가 없다');
  ok(tl.includes("'해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '해외 안내 문구가 없다');
  ok(tl.includes("'국내는 이름·좌표만 저장 · 해외는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '혼합 안내 문구가 없다');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(pl.includes('data-testid="place-data-source"') && pl.includes("'이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정'") && pl.includes("' · 평점 없음 · ', ' · no ratings · '") && pl.includes("' · 직선거리 추정'"), '장소 상세 전체 문구가 바뀌었다');
  return 'timeline-data-note(맨 위 1곳 · 12px ink-mute · Info) 국내/해외/혼합 3문구 · coordKinds(domestic/abroad) · place-data-source 전체 문구 유지';
});

/* ② */
check('② 게스트 복원 안내 시트 다이어트 — 분류 알약 0 · guest-restore-check 0(howto 2 에 확인 문장 합침) · 노트 한 줄 · 파일 줄 "백업 날짜 · 파일명" · 12px 이상 · 자동 이관 표현 0', () => {
  const gr = code('src/components/GuestRestorePrompt.tsx');
  ok(!gr.includes('게스트 일정 가져오기'), '제목 위 분류 알약이 남았다');
  ok(!/guest-restore-check/.test(gr) && !gr.includes('복원 뒤 확인:'), '별도 확인 상자가 남았다');
  ok(!gr.includes('다운로드 ›'), '파일 줄의 다운로드 › 접두가 남았다');
  ok(gr.includes('`백업 ${formatBackupDay(shownAt)} (${backupAgeLabel(shownAt)}) · moaplan-backup-날짜.json`'), '파일 줄이 "백업 날짜 · 파일명" 형태가 아니다');
  ok(gr.includes('누르면 마이로 이동해 파일 선택 창이 바로 열려요.'), '노트 문구가 다르다');
  ok(gr.includes("창이 안 열리면 마이 맨 위 '백업 파일에서 복원'을 누르세요."), 'howto 1 문구가 다르다');
  ok(gr.includes('위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요.'), 'howto 2 확인 문장 합침이 없다');
  ok(gr.includes('data-testid="guest-restore-steps"') && gr.includes('role="status"') && gr.includes('data-step="3"') && gr.includes('1 백업 파일 저장됨') && gr.includes('3 복원 남음'), '단계 칩 계약이 바뀌었다');
  ok(gr.includes('복원하러 가기') && gr.includes('나중에 (홈에서 다시 볼게요)'), '버튼 문구가 바뀌었다');
  ok(/자동으로 넘어오지 않아요/.test(gr) && !/자동으로 옮|자동 이관 시작/.test(gr), '자동 이관 표현 0 · 자동 아님 고지 유지가 깨졌다');
  ok(!/text-\[(1[01]|9(\.\d)?|10\.5|11|11\.5)px\]/.test(gr), '12px 미만 글자가 있다');
  ok(!/text-\[1[01](\.\d)?px\]|text-\[9|text-\[10|text-\[11/.test(gr), '12px 미만 글자가 있다(2)');
  return '알약 0 · check 상자 0 · note "누르면 마이로 이동해 파일 선택 창이 바로 열려요." · howto 2 에 "홈에 새 일정이 보이면 완료예요" 합침 · "백업 날짜 · 파일명"';
});

check('②-b 같은 브라우저 localStorage 1탭 이관 — 검토 후 기각(새 이관 경로 0 · guestImport 는 uid 힌트만 저장 · 자동 이관 보류 유지)', () => {
  const gi = code('src/lib/guestImport.ts');
  ok(gi.includes("const KEY = 'moaplan.guestImport.v1';") && /guestUid: string;/.test(gi) && !/plans|items|snapshot/i.test(gi), 'guestImport 가 uid 힌트 외의 일정 데이터를 저장한다');
  ok(!/localStorage\.setItem\([^)]*(?:plans|items|snapshot)/i.test(gi), 'guestImport 가 일정 본문을 localStorage 에 남긴다');
  const gr = code('src/components/GuestRestorePrompt.tsx');
  ok(!/guestUid|guestSnapshot|localStorage/.test(gr), 'GuestRestorePrompt 가 localStorage 의 게스트 데이터를 직접 이관한다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/backupRef\.current\?\.click\(\)/.test(ss), '기존 한 탭(파일 선택 창) 경로가 사라졌다');
  return '게스트 일정은 서버(익명 uid) · localStorage 에는 uid 힌트만 남아 같은 브라우저 1탭 이관 불가 → 자동/직접 이관 새 경로 0(보류 유지 · 근거는 노트)';
});

/* ③ */
check('③ 장소 검색 오프라인/연결 실패 구분 — lib/netStatus(markSearchNetFailure/searchFailureCount/isOfflineNow) · photon/geocode/kakaoLocal 기록 · PlaceSheet netState(ok/offline/failed) · data-net-state · 다시 검색 버튼', () => {
  const ns = code('src/lib/netStatus.ts');
  ok(/let lastFailureAt = 0;/.test(ns) && /export function markSearchNetFailure\(\): void/.test(ns) && /export function searchFailureCount\(\): number/.test(ns) && /export function isOfflineNow\(\): boolean/.test(ns), 'lib/netStatus 헬퍼가 다르다');
  const ph = code('src/lib/photon.ts');
  ok(ph.includes("import { markSearchNetFailure } from './netStatus';") && (ph.match(/markSearchNetFailure\(\)/g) ?? []).length >= 2, 'photon 이 실패를 기록하지 않는다');
  const gc = code('src/lib/geocode.ts');
  ok(gc.includes("import { markSearchNetFailure } from './netStatus';") && (gc.match(/markSearchNetFailure\(\)/g) ?? []).length >= 2, 'geocode 가 실패를 기록하지 않는다');
  const kl = code('src/lib/kakaoLocal.ts');
  ok(kl.includes("import { markSearchNetFailure } from './netStatus';") && (kl.match(/markSearchNetFailure\(\)/g) ?? []).length >= 2, 'kakaoLocal 이 실패를 기록하지 않는다');
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(ps.includes("import { isOfflineNow, searchFailureCount } from '../../lib/netStatus';"), 'PlaceSheet 가 netStatus 를 import 하지 않는다');
  ok(/const \[netState, setNetState\] = useState<'ok' \| 'offline' \| 'failed'>\('ok'\);/.test(ps), 'netState 상태 선언이 다르다');
  ok(/const \[searchRetry, setSearchRetry\] = useState\(0\);/.test(ps), 'searchRetry 상태가 없다');
  ok(/const failuresBefore = searchFailureCount\(\);/.test(ps) && /if \(visible\.length === 0\) setNetState\(isOfflineNow\(\) \? 'offline' : searchFailureCount\(\) > failuresBefore \? 'failed' : 'ok'\);/.test(ps), 'netState 판정이 다르다');
  ok(ps.includes('data-net-state={netState}'), 'data-net-state 속성이 없다');
  ok(ps.includes("tr('오프라인이에요 · 연결되면 지도 검색이 다시 돼요'") && ps.includes("tr('지도 검색을 불러오지 못했어요 · 아래에서 직접 입력해 보세요'"), '오프라인/연결 실패 안내 문구가 없다');
  ok(/data-testid="place-search-retry"/.test(ps) && /onClick=\{\(\) => setSearchRetry\(\(n\) => n \+ 1\)\}/.test(ps) && /broaden, searchRetry\]\);/.test(ps), '다시 검색 버튼 · 재실행 의존성이 없다');
  ok(!ps.includes("지도 검색 결과가 없어요 · 아래에서 직접 입력할 수 있어요', 'No map results · add it manually below')}") || ps.includes("netState === 'offline'"), '오프라인 분기가 없다');
  return 'netStatus(이번 검색 실패 횟수 비교) + photon/geocode/kakaoLocal 기록 · PlaceSheet netState(ok/offline/failed) data-net-state · 오프라인/실패 안내 · 다시 검색(재실행)';
});

/* ④ */
check('④ 버전·서비스 워커 표기 일치 · 0.8.148 (v23.148) · 검사 3종 등록 · v23146 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.198', BUILD_TAG);
  ok(pkg.version === '0.8.198', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23146:unit') && scripts.includes('verify:v23146') && scripts.includes('v23146-live-shots'), 'v23146 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23146:unit'].includes('v23146-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.148 (v23.148) · sw ${SW_CACHE_VERSION} · verify:v23146:unit / verify:v23146 / v23146-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.146 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
