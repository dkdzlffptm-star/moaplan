/**
 * v23.73 단위 검증 — v23.72 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.73 / v23.73)
 *   ② 지도 카드 하단 메타 아코디언 — 기본 접힘(토글 한 줄 + 11px 한계 줄) · 펼치면 배지 4개 한 줄 + 기본 줄,
 *      '자세히'(map-note-more → map-note-detail) 계약 유지 · 접을 때 배지 근거 닫기
 *   ③ 샘플 견본 모달 CTA — '닫기' 옆 '무료로 써 보기'(v23.74 ① 축약) · 3개 진입점(정산·오프라인 팩→페이월, 페이월→체험 시작) · 실결제 0
 *   ④ 게스트 로그인 버튼 위 '로그인만으로는 넘어가지 않아요' 한 줄 + 복원 완료 시 일정 개수(마이 배너·홈 카드)
 *   ⑤ 홈 일정 카드 정보 계층 — 히어로 '다가오는 일정 >' 제거 · '예시' 배지는 아래 메타 줄로(2곳 유지)
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.73 검사 3종 등록
 *
 *   npm run verify:v2373:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.203', BUILD_TAG);
  ok(pkg.version === '0.8.203', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 카드 하단 메타 아코디언 — 기본 접힘(토글 + 11px 한계 줄) · 펼치면 배지 4개 + 기본 줄 · 자세히 계약 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(rm), '메타 아코디언 상태(기본 접힘)가 없다');
  const headAt = rm.indexOf('data-testid="map-meta-head"');
  ok(headAt > 0, 'map-meta-head 가 없다');
  const head = rm.slice(headAt - 200, headAt + 2300); /* v23.126 ③ 구계약 갱신 — 폴백 한계 칩(map-fallback-estimate)이 헤더 가운데 들어감 */
  ok(/지도 안내/.test(head) && /안내 접기/.test(head) && /map-source-badge/.test(head), "토글 라벨('지도 안내' ↔ '안내 접기')·출처 배지가 없다");
  ok(/aria-expanded=\{metaOpen\}/.test(head) && /aria-controls="map-meta-body"/.test(head), '토글 aria-expanded/controls 가 없다');
  ok(!/data-testid="map-note-more"/.test(head), "v23.80 ② '자세히' 별도 토글이 헤더에 남았다");
  ok(/flex items-center gap-1 \$\{fallbackNoticeActive \? 'shrink-0' : 'justify-between'\}/.test(rm.slice(headAt - 160, headAt)), '헤더가 한 행(flex)이 아니다(v23.110 ③)');
  /* 펼침 본문: 배지 4개 한 줄 + 기본 줄 — 안쪽 '근거 더 보기' 없음 */
  const bodyAt = rm.indexOf('{metaOpen && (');
  const body = rm.slice(bodyAt, rm.indexOf('data-testid="map-transit-limit"', bodyAt));
  ok(bodyAt > 0 && bodyAt < headAt === false && bodyAt > headAt, '메타 본문이 헤더 아래에 없다');
  for (const id of ['map-badge-source', 'map-badge-eta', 'map-badge-place', 'map-badge-transit']) {
    ok(body.includes(`data-testid="${id}"`), `${id} 가 메타 본문에 없다`);
  }
  ok(!/map-badges-more/.test(body), "안쪽 '근거 더 보기' 토글이 남았다");
  ok(/mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0/.test(body), '배지 4개가 한 줄 flex-wrap 이 아니다(v23.99 mb-0.5)');
  ok(/data-testid="map-note-default-line"/.test(body) && /번호 핀을 누르면 장소 정보 · 배지를 누르면 근거/.test(body), '기본 안내 줄이 메타 본문에 없다');
  ok(/\{!badgeDetail && \(/.test(body), '배지 근거가 열린 동안 기본 줄을 거두는 계약이 깨졌다');
  ok(/if \(!next\) setBadgeDetail\(null\)/.test(rm), '접을 때 열린 배지 근거를 닫지 않는다');
  /* 늘 보이는 자리: 11px 한계 줄 · '자세히' 내용 map-note-detail */
  const limitAt = rm.indexOf('data-testid="map-transit-limit"');
  ok(limitAt > headAt && /text-\[12px\]/.test(rm.slice(limitAt - 200, limitAt)), '한계 줄이 헤더 아래 12px 각주 줄이 아니다(v23.94 ① 한 줄 통합)');
  ok(/한 번 더 누르면 외부 지도 길찾기/.test(rm.slice(limitAt, limitAt + 400)), '한계 줄 문구가 바뀌었다');
  /* v23.80 ② — 상세 안내(map-note-detail)는 메타 펼침 본문 안에 함께 있다(별도 '자세히' 단계 없음). */
  ok(body.includes('data-testid="map-note-detail"') && !/noteDetail/.test(rm), "'자세히' 내용(map-note-detail)이 펼침 본문에 없다");
  ok(!/\{!badgeDetail && \(\s*<p className="mt-0\.5 text-\[12px\]/.test(rm), '한계 줄이 배지 근거 상태에 종속돼 있다');
  ok(/data-testid="map-note-estimate"/.test(rm) && /도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요/.test(rm), "'자세히' 안 4km 기준 문구(map-note-estimate)가 사라졌다(v23.148 통합)");
  return "기본 접힘 토글 '지도 안내 · 출처(OSM)' + 한계 줄 11px · 펼치면 배지 4개 + 기본 줄 · '자세히' 유지";
});

/* ③ */
check("③ 샘플 견본 모달 CTA — '닫기' 옆 '결제 없이 30일 체험 켜기'(v23.110 ① 페이월 용어 통일) · 3개 진입점 연결 · 실결제 0", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/onTryPass\?: \(\) => void;/.test(sp), 'onTryPass prop 이 없다');
  const tryAt = sp.indexOf('data-testid="sample-preview-try-pass"');
  const doneAt = sp.indexOf('data-testid="sample-preview-done"');
  ok(tryAt > 0 && doneAt > 0, '닫기/팀 패스 CTA 버튼이 없다');
  ok(/tr\('결제 없이 30일 체험 켜기'/.test(sp.slice(tryAt - 800, tryAt + 500)) && !/무료로 써 보기/.test(sp.replace(/\/\*[\s\S]*?\*\//g, '')), "CTA 문구가 '결제 없이 30일 체험 켜기'(v23.110 ①)로 통일되지 않았다");
  ok(/<div className="mt-2 flex gap-1\.5">/.test(sp.slice(doneAt - 900, doneAt)), "닫기와 CTA 가 나란히(flex) 있지 않다");
  ok(/onClose\(\);\s*onTryPass\(\);/.test(sp), 'CTA 가 모달을 닫고 onTryPass 를 부르지 않는다');
  ok(/flex min-h-\[40px\] flex-1/.test(sp.slice(doneAt - 400, doneAt)) && /min-h-\[40px\] flex-\[1\.7\]/.test(sp.slice(tryAt - 400, tryAt)), '두 버튼이 40px 높이로 나란히 있지 않다(v23.115 견본 flex 1.5→1.7 · v23.126 구계약 갱신)');
  ok(!/purchase\(|결제하기|카드 등록/.test(sp), '실결제·카드 흐름이 생겼다');
  /* 3개 진입점 */
  const split = code('src/components/plan/SplitTab.tsx');
  ok(/<SamplePreviewSheet[\s\S]{0,400}onTryPass=\{\(\) => onOpenPaywall\?\.\(/.test(split), '정산 탭 샘플이 페이월로 이어지지 않는다');
  const offline = code('src/components/plan/OfflinePackSheet.tsx');
  ok(/<SamplePreviewSheet[\s\S]{0,300}onTryPass=\{\(\) => onUpgrade\(\)\}/.test(offline), '오프라인 팩 샘플이 페이월로 이어지지 않는다');
  const pro = code('src/components/ProModal.tsx');
  ok(/const startTrial = \(\) => \{/.test(pro) && /onClick=\{startTrial\}/.test(pro), '페이월 체험 시작 동작이 분리되지 않았다');
  ok(/<SamplePreviewSheet[\s\S]{0,300}onTryPass=\{startTrial\}/.test(pro), '페이월의 샘플 CTA 가 체험 시작으로 이어지지 않는다');
  return "'닫기' + '결제 없이 30일 체험 켜기' 나란히 · 정산/오프라인→페이월 · 페이월→체험 시작 · 실결제 0";
});

/* ④ */
check('④ 게스트 로그인 버튼 위 한 줄(로그인만으로는 안 넘어가요) + 복원 완료 일정 개수(마이·홈)', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const noteAt = g.indexOf('data-testid="guest-sheet-google-track"');
  const googleAt = g.indexOf('data-testid="guest-sheet-link-google"');
  ok(noteAt > 0, 'guest-sheet-google-track 가 없다');
  ok(googleAt > noteAt && googleAt - noteAt < 1600, '로그인 안내가 Google 로그인 버튼 바로 위가 아니다');
  ok(/Google은 백업 없이 1탭으로 이어져요/.test(g.slice(noteAt - 400, noteAt + 800)), '안내 문구가 없다');
  /* v23.83 ② — 복원 필요 문장은 초록 카드(steps-note) 한 곳이 맡는다. */
  ok(/복원하면 계정에 남아요/.test(g), '복원이 필요하다는 사실이 없다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  /* 복원 완료 개수 */
  const mem = code('src/lib/backupMemory.ts');
  ok(/plans: number;/.test(mem) && /export function markRestoreComplete\(summary: string, plans = 0/.test(mem), 'restoreComplete 에 일정 개수(plans)가 없다');
  ok(/plans: typeof parsed\.plans === 'number' \? parsed\.plans : fromSummary/.test(mem), '예전 기억값의 일정 개수 해석이 없다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/markRestoreComplete\(parts\.join\(' · '\), summary\.plans, restoredTitles\)/.test(me), '복원 성공 때 일정 개수를 남기지 않는다');
  ok(/data-testid="restore-complete-count"/.test(me) && /복원된 일정 \$\{restoreNotice\.plans\}개/.test(me), '마이 배너에 복원된 일정 개수가 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-guest-import-restored"/.test(hs) && /일정 \$\{restoreComplete\.plans\}개를 이 계정에 불러왔어요/.test(hs), '홈 가져오기 카드에 복원된 일정 개수가 없다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '로그인 버튼 위 안내 · 마이 배너 복원된 일정 N개 · 홈 카드 일정 N개 · 자동 이관 0';
});

/* ⑤ */
check("⑤ 홈 일정 카드 정보 계층 — 히어로 '다가오는 일정 >' 제거 · '예시' 배지는 아래 메타 줄(2곳 유지)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/t\('home\.upcoming'\)/.test(hs), "히어로의 '다가오는 일정' 텍스트 링크가 남았다");
  ok((hs.match(/data-testid="plan-example-badge"/g) ?? []).length === 2, '예시 배지가 히어로·카드 두 곳이 아니다');
  const heroAt = hs.indexOf('data-testid="home-hero"');
  const hero = hs.slice(heroAt, hs.indexOf('</button>', heroAt));
  /* 히어로 상단 배지 줄: D-day 배지 + 종류 칩 + (공유받음) 까지 — 예시 배지는 아래(장소 수 줄)로 */
  const topRowEnd = hero.search(/<div className="mt-2\.5 flex items-center gap-2\.5|<div className="mt-2\.5 flex items-center gap-3">/);
  const topRow = hero.slice(0, topRowEnd);
  ok(topRowEnd > 0 && !/plan-example-badge/.test(topRow), '예시 배지가 히어로 상단 배지 줄에 남았다');
  ok(/<DdayBadge plan=\{hero\} \/>/.test(topRow), '히어로 D-day 배지가 사라졌다');
  const bottom = hero.slice(topRowEnd);
  ok(/data-testid="plan-example-badge"/.test(bottom) && /EXAMPLE_BADGE_CLASS/.test(bottom) && /gap-x-2/.test(bottom), '예시 배지가 아래 메타 줄에 같은 알약으로 붙지 않았다(v23.203 하단 통일 — 장소 수 바로 뒤)');
  /* 카드(목록)도 상단 배지 줄은 D-day·종류만, 예시 배지는 아래 메타 줄 끝 */
  const cardAt = hs.indexOf('data-testid={ended ? \'plan-card-ended\' : \'plan-card\'}');
  /* v23.77 ④ — 카드 상단 줄의 0 상태 힌트 블록만큼 길어져 슬라이스를 넓힌다. */
  const card = hs.slice(cardAt, cardAt + 6200);
  const cardTop = card.slice(0, card.indexOf('<h3'));
  ok(!/plan-example-badge/.test(cardTop), '목록 카드 상단 배지 줄에 예시 배지가 남았다');
  ok(/plan-example-badge/.test(card.slice(card.indexOf('<h3'))), '목록 카드 아래 메타 줄에 예시 배지가 없다');
  return "히어로 '다가오는 일정 >' 0 · 상단 배지 줄 D-day+종류 · '예시'는 아래 메타 줄(히어로·카드 2곳)";
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.73 검사 3종 등록', () => {
  const files = [
    'src/components/ProModal.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/plan/SamplePreviewSheet.tsx',
    'src/components/SettingsScreen.tsx',
    'src/lib/backupMemory.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2373:unit', 'verify:v2373', 'v2373-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.73 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
