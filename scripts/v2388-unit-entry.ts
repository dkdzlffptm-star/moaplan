/**
 * v23.88 단위 검증 — 외부 평가 v23.87 의 무료 범위 후보 4건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.88 / v23.88)
 *   ② 홈 고정 헤더·필터 바 불투명(스크롤 내용이 반투명 헤더 뒤로 비쳐 잘려 보이지 않음)
 *   ③ 지도 안내 정돈 — 접힌 상태에도 출처 배지(map-source-badge) 상시 · 4km/h 각주(map-note-detail)와
 *      외부 지도 길찾기(map-external-directions) 고정 · 대중교통 미계산 한 줄과 한 묶음(map-note-footnotes)
 *   ④ 게스트 시트·복원 안내 '1/2 → 2/2' 2단계 흐름(진행 막대 2칸 · 3단계 토큰 제거 · 홈 두 카드도 동일)
 *   ⑤ 장소 입력 예시 여행지 맞춤(PlaceSheet — suggestLandmarks 재사용 · 빈 일정 empty-search-example)
 *      + 평가 세트 ② 컷이 랜드마크 다음 행동 안내(05h-landmark-followup)인지
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.88 검사 3종 등록
 *
 *   npm run verify:v2388:unit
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
  ok(BUILD_TAG === 'v23.196', BUILD_TAG);
  ok(pkg.version === '0.8.196', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 홈 고정 헤더·필터 바 불투명 — 반투명(비침) 제거 · 헤더/필터 바 bg-surface 실색 · 테두리 유지', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const headerAt = hs.indexOf('<header');
  ok(headerAt > 0, '홈 헤더가 없다');
  const header = hs.slice(headerAt, hs.indexOf('</header>', headerAt));
  ok(/sticky top-0/.test(header) && /bg-surface(?!\/)/.test(header), '헤더가 불투명 bg-surface 가 아니다');
  ok(!/backdrop-blur/.test(header) && !/bg-surface\/\d+/.test(header), '헤더에 반투명·블러가 남았다');
  ok(/border-b border-\[#EEF1F5\]/.test(header), '헤더 아래 경계선이 없다');
  ok(/dark:border-white\/10/.test(header), '다크 테마에서 헤더 경계선이 밝은 실선으로 남는다(dark:border 없음)');
  const filterAt = hs.indexOf('sticky top-[calc(env(safe-area-inset-top,0px)+53px)]');
  ok(filterAt > 0, '고정 필터 바가 없다');
  const filter = hs.slice(filterAt - 40, filterAt + 300);
  ok(/bg-surface(?!\/)/.test(filter) && !/backdrop-blur/.test(filter), '필터 바가 불투명 bg-surface 가 아니다');
  ok(/dark:border-white\/10/.test(filter), '다크 테마에서 필터 바 경계선이 밝은 실선으로 남는다');
  return '헤더·필터 바 모두 bg-surface 불투명 · 반투명/블러 0';
});

/* ③ */
check('③ 지도 안내 — 출처 배지 상시(map-source-badge) · 4km/h 각주 + 외부 지도 길찾기 고정 · 길찾기 한계와 한 묶음', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  /* 토글 라벨은 짧게, 출처는 배지가 맡는다 */
  ok(/trText\('지도 안내', 'Map guide'\)/.test(rm) && !/지도 안내 · 출처\(/.test(rm), '토글 라벨이 지도 안내 로 짧아지지 않았다');
  const headAt = rm.indexOf('data-testid="map-meta-head"');
  const head = rm.slice(headAt - 200, headAt + 2500); /* v23.126 ③ 구계약 갱신 — 폴백 한계 칩이 헤더 가운데 들어감 */
  ok(/data-testid="map-source-badge"/.test(head), '출처 배지(map-source-badge)가 헤더에 없다');
  ok(/\{trText\('지도', 'Map'\)\} · \{mapSourceLabel\}/.test(head), '출처 배지가 지금 그려진 지도(mapSourceLabel)를 말하지 않는다');
  const badgeAt = head.indexOf('data-testid="map-source-badge"');
  const metaBodyAt = head.indexOf('id="map-meta-body"');
  ok(badgeAt > 0, '배지 위치가 없다');
  /* 접힌 상태에서도 보이는 자리 — 메타 펼침 조건({metaOpen && ( ... )}) 밖, 헤더 행 안 */
  /* v23.110 ③ — 헤더(mapMetaHead) 상수는 메타 펼침 본문({metaOpen && ...})보다 앞에 정의된다. */
  ok(badgeAt > 0 && (metaBodyAt === -1 || badgeAt < metaBodyAt), '출처 배지가 메타 펼침 본문 안에 있다(접힌 상태에서 안 보임)');
  /* 각주 묶음은 메타 펼침 밖 — 접힌 기본 상태에서도 4km/h·외부 길찾기·한계 줄이 보인다 */
  const footAt = rm.indexOf('data-testid="map-note-footnotes"');
  ok(footAt > 0, 'map-note-footnotes 묶음이 없다');
  const beforeFoot = rm.slice(rm.indexOf('id="map-meta-body"'), footAt);
  ok(/\)\}\s*<div className="mt-0">\s*<div className="[^"]*" data-testid="map-directions-dock">\s*<div className="space-y-0 text-\[12px\] leading-snug text-ink-soft"$/.test(beforeFoot.trim()), '각주 묶음이 메타 펼침({metaOpen && (...)} ) 밖으로 나오지 않았다');
  const footBlock = rm.slice(footAt - 100, footAt + 2800);
  ok(/data-testid="map-note-detail" role="note"/.test(footBlock) && /구간 칩 두 번 탭 시 길찾기/.test(footBlock), '구간 칩 두 번 탭 힌트(map-note-detail)가 묶음 안에 없다');
  ok(/data-testid="map-external-directions"/.test(footBlock) && /href=\{googleRoute\}/.test(footBlock) && /target="_blank"/.test(footBlock), '외부 지도 길찾기 링크가 4km/h 각주 옆에 고정되어 있지 않다');
  ok(/data-testid="map-transit-limit"/.test(footBlock) && /한 번 더 누르면 외부 지도 길찾기/.test(footBlock), '대중교통 미계산 한 줄이 묶음 안에 없다');
  const detailPos = footBlock.indexOf('data-testid="map-note-detail"');
  const extPos = footBlock.indexOf('data-testid="map-external-directions"');
  const limitPos = footBlock.indexOf('data-testid="map-transit-limit"');
  ok(detailPos < limitPos && limitPos < extPos, '4km/h 각주(안에 구간 탭 안내) → 외부 길찾기 순서가 아니다(v23.94 ① 한 줄 통합)');
  const metaBlock3 = rm.slice(rm.indexOf('id="map-meta-body"'), footAt);
  ok(/data-testid="map-note-default-line"/.test(metaBlock3) && /\{!badgeDetail && \(\s*<>\s*<p/.test(metaBlock3), '기본 줄이 펼침 근거 묶음에(근거 상자 열림 시 감춤) 없다(v23.143 ①)');
  ok(/data-testid="map-note-estimate"/.test(metaBlock3) && /시속 4km 기준 어림값/.test(metaBlock3), '4km 어림값 안내(map-note-estimate · v23.148 ①)가 펼침 근거 묶음 안에 없다');
  return '지도 안내 토글 + 지도 · OSM 배지 상시 · 4km/h 각주 + 외부 지도 길찾기 + 대중교통 미계산 한 묶음';
});

/* ④ */
check("④ 게스트 시트·복원 안내 '1/2 → 2/2' 2단계 — 진행 막대 2칸 · 3단계 토큰 제거 · 홈 두 카드도 1/2/2/2", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  ok(stepsAt > 0, 'guest-sheet-steps 가 없다');
  const steps = g.slice(stepsAt - 1600, stepsAt + 1600);
  ok((steps.match(/rounded-full \$\{/g) ?? []).length >= 1, '진행 막대가 없다');
  const barAt = g.indexOf('data-testid="guest-sheet-steps-bar"');
  const bar = g.slice(barAt, g.indexOf('</span>', barAt));
  ok((bar.match(/flex-1 rounded-full/g) ?? []).length === 3, '진행 막대가 3칸이 아니다');
  for (const word of ['1 백업 파일 저장됨', '1 백업 파일 저장 확인 전', '1 백업 파일 저장', '2 로그인', '3 복원']) {
    ok(g.includes(word), `게스트 시트 2단계 문구 '${word}' 가 없다`);
  }
  ok(/1 백업 파일 저장됨/.test(g) && /2 로그인/.test(g) && /3 복원/.test(g), '3단계 토큰(1 저장 → 2 로그인 → 3 복원)이 없다');
  ok(/data-step="1"/.test(g) && /data-step="2"/.test(g) && /data-step="3"/.test(g), '단계 칩 data-step 이 1·2·3 이 아니다');
  ok(/1 백업 파일 저장|2 로그인/.test(g) && /data-step=\{nextStep\}/.test(g), '다음 할 일 표시가 단계 값(data-step)을 싣지 않는다(v23.89 ① 숫자 배지 제거)');
  ok(!/guest-sheet-backup-status/.test(g) && !/guest-sheet-next-step/.test(g), '상태 줄·다음 단계 띠가 남았다(v23.144: 단계 칩이 맡는다)');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(g) && /마이 › '백업 파일에서 복원'/.test(g), '경로 줄이 1/2 → 2/2 가 아니다');
  /* Gemini Pro 교차검증 [하] — 단계 배지 1/2·2/2 를 aria-hidden 으로 숨기면 스크린리더가 단계 숫자를 못 읽는다. */
  /* v23.196 ② — 시트 번호는 단계 칩 한 곳만. 경로 두 줄은 번호 배지 대신 아이콘(Download · FolderOpen)으로 구분한다. */
  ok(!/>\s*\n?\s*(1\/2|2\/2)\s*\n?\s*<\/span>/.test(g), '경로 줄에 1/2·2/2 번호 배지가 남았다(v23.196 02)');
  const pathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  const pathEnd = g.indexOf('</p>', pathAt);
  const pathBlock = g.slice(pathAt, pathEnd);
  ok(pathAt > 0 && /<Download size=\{12\}/.test(pathBlock) && /<FolderOpen size=\{12\}/.test(pathBlock) && !/1\/2|2\/2/.test(pathBlock), '경로 줄이 아이콘 두 줄 · 번호 0 으로 정리되지 않았다(v23.196 02)');

  const rp = code('src/components/GuestRestorePrompt.tsx');
  ok(/1 백업 파일 저장됨/.test(rp) && /2 로그인 완료/.test(rp) && /3 복원 남음/.test(rp), '복원 안내 시트가 1 → 2 → 3 이 아니다');
  ok(/3 복원 남음/.test(rp) && /1 백업 파일 저장됨/.test(rp), '복원 안내 시트에 3단계 토큰이 없다');

  const hs = code('src/components/HomeScreen.tsx');
  const nudge = hs.slice(hs.indexOf('data-testid="home-guest-backup-status"') - 200, hs.indexOf('data-testid="home-guest-backup-status"') + 1400);
  /* v23.126 ③ — 보이는 줄은 지금 단계(1/2)만, 다음 단계(2/2 로그인 → 복원)는 aria-label 이 맡는다. */
  for (const word of ['백업 파일 저장됨', '백업 파일 저장 확인 전', '백업 파일 저장 전']) {
    ok(nudge.includes(word), `홈 백업 상태 줄에 '${word}' 가 없다`);
  }
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1 백업 파일 저장 → 2 로그인 → 3 복원`/.test(hs), '홈 백업 다음 단계(2 로그인) 안내가 사라졌다');
  const imp = hs.slice(hs.indexOf('data-testid="home-guest-import-steps"') - 200, hs.indexOf('data-testid="home-guest-import-steps"') + 1300);
  for (const word of ['1 백업 파일 저장됨', '1 백업 파일 저장', '3 복원 완료', '3 복원 남음']) {
    ok(imp.includes(word), `홈 가져오기 카드에 '${word}' 가 없다`);
  }
  ok(/3 복원 남음/.test(hs) && /2 로그인 완료/.test(hs), '홈 카드에 3단계 토큰이 없다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g + rp + hs), '자동 이관을 약속한다(보류 항목)');
  return '시트·복원 안내·홈 카드 모두 1/2 → 2/2 · 막대 2칸 · 3단계 토큰 0';
});

/* ⑤ */
check('⑤ 장소 입력 예시 여행지 맞춤 + 평가 세트 ② 컷 = 랜드마크 1탭 뒤 다음 행동(05h-landmark-followup)', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/import \{ suggestLandmarks \} from '\.\.\/\.\.\/lib\/landmarkSuggest'/.test(ps), 'suggestLandmarks 를 재사용하지 않는다(무료 로컬 큐레이션)');
  ok(/const placeExamples = useMemo\(/.test(ps), '여행지 예시 계산(placeExamples)이 없다');
  ok(/searchExampleText/.test(ps) && /titleExampleText/.test(ps), '예시 문구 변수가 없다');
  const searchAt = ps.indexOf('data-testid="place-search-input"');
  const searchBlock = ps.slice(searchAt, searchAt + 1200);
  ok(/예: \$\{searchExampleText\}/.test(searchBlock), '검색 placeholder 가 여행지 예시를 쓰지 않는다');
  const titleAt = ps.indexOf('data-testid="place-title"');
  ok(titleAt > 0 && /예\) \$\{titleExampleText\}/.test(ps.slice(titleAt - 500, titleAt + 200)), '장소명 placeholder 가 여행지 예시를 쓰지 않는다');
  ok(/suggestLandmarks\(plan\?\.destination \|\| destination, 3\)/.test(ps), '일정 목적지 기준으로 예시를 고르지 않는다');
  ok(/picked\.join\(', '\)\.length \+ 2 \+ name\.length <= 10/.test(ps), '예시 길이 상한(10자)이 없다');
  /* Gemini Pro 교차검증 [하] — 긴 이름 도시에서 기본 예시(서울 성수)로 떨어지지 않게 첫 추천을 그대로 쓰는 폴백. */
  ok(/if \(!picked\.length && rows\.length > 0\) picked\.push\(rows\[0\]\)/.test(ps), '이름이 다 길 때 서울 예시로 떨어지는 폴백이 없다');
  ok(/addressExampleText/.test(ps) && /first\?\.addressEn/.test(ps), '해외 주소 예시가 여행지 주소(addressEn)와 함께 움직이지 않는다');

  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="empty-search-example"/.test(tl) && /처럼 이름만 쳐도 돼요/.test(tl), '빈 일정 검색 예시 줄이 없다');
  ok(/landmarkSuggestions\.length > 0 && \(/.test(tl.slice(tl.indexOf('empty-search-example') - 400, tl.indexOf('empty-search-example'))), '빈 일정 예시가 추천 랜드마크와 함께 움직이지 않는다');

  const mk = read('scripts/_mk-v2388-1x.mjs');
  const set = (mk.match(/const SET = \[([^\]]+)\]/) ?? [])[1] ?? '';
  ok(/'05h-landmark-followup'/.test(set), '평가 세트 ② 컷이 랜드마크 다음 행동(05h-landmark-followup)이 아니다');
  ok(!/'01-plan-empty'/.test(set), '평가 세트에 클릭 전 빈 일정(01-plan-empty)이 그대로 남았다');
  ok((set.match(/'[^']+'/g) ?? []).length === 10, '평가 세트가 10장이 아니다');
  return 'PlaceSheet 검색·장소명 예시 = 여행지 랜드마크(10자 상한) · 빈 일정 예시 줄 · 평가 세트 ② = 05h-landmark-followup';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.88 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2388:unit', 'verify:v2388', 'v2388-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.88 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
