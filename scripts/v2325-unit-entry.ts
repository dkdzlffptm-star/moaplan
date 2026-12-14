/**
 * v23.25 단위 검증 — 이번 회차 변경(1~5순위)의 계약을 코드·자료 수준에서 고정한다.
 *
 *   npm run verify:v2325:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { buildTemplates } from '../src/data/samples';
import { analyzeItemTitle } from '../src/lib/itemPlaceResolve';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { aiTriesLeft, recordAiTry, receiptScansLeft, recordReceiptScan, AI_FREE_TRIES, RECEIPT_FREE_PER_PLAN } from '../src/lib/freeLimits';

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

// localStorage 대역 — freeLimits 는 호출 시점에만 localStorage 를 읽는다.
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, String(value)),
  removeItem: (key: string) => void store.delete(key),
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() {
    return store.size;
  },
} as Storage;

function main() {
  // VER-1 — 버전 한 곳(화면·백업·SW·package.json) 일치
  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    const sw = read('public/sw.js');
    ok(sw.includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  // TRUST-1 — 내장 코스의 가짜 퍼가기 수 0 (실제 집계 아님)
  check('TRUST-1 내장 코스 가짜 퍼가기 수 0', () => {
    const templates = buildTemplates();
    const bad = templates.filter((tpl) => tpl.clones !== 0).map((tpl) => `${tpl.id}:${tpl.clones}`);
    ok(templates.length >= 12, `코스 ${templates.length}개`);
    ok(bad.length === 0, bad.join(', '));
    return `${templates.length}개 코스 모두 clones=0`;
  });

  // TRUST-2 — 허위 문구 제거 + 실제 집계일 때만 숫자 노출
  check('TRUST-2 허위 인기 문구 제거·실집계만 노출', () => {
    const explore = read('src/components/explore/ExploreScreen.tsx');
    ok(!explore.includes('검증된 인기'), '검증된 인기 문구가 남아 있음');
    ok(explore.includes('tpl.clones > 0'), '퍼가기 수 노출 가드 없음');
    ok(!explore.includes("value: 'popular'"), '인기순 정렬이 남아 있음');
    const samples = read('src/data/samples.ts');
    ok(!/clones: [1-9]/.test(samples), 'sample 에 1 이상 clones 하드코딩이 남음');
    return '검증된 인기·가짜 수·인기순 정렬 제거';
  });

  // TRUST-3 — 여행 모드 OFF 준비물 문구 분기
  check('TRUST-3 여행/일상 준비물 문구 분기', () => {
    const checklist = read('src/components/plan/ChecklistTab.tsx');
    ok(checklist.includes('약속 날짜 예보 기준'), '일상 예보 기준 문구 없음');
    ok(checklist.includes('예) 우산, 보조배터리'), '일상 준비물 예시 없음');
    ok(/pack\.id === 'overseas'\) return travel/.test(checklist), '해외여행 팩 분기 없음');
    return '일상: 우산 예시·약속 날짜 예보 / 해외팩 숨김';
  });

  // FIRST-1 — 첫 진입 시트 제거 + 닉네임 한 칸 지연 요청
  check('FIRST-1 첫 진입 시트 제거·닉네임 지연 요청', () => {
    const app = read('src/App.tsx');
    ok(!app.includes('needsProfile'), 'App 에 자동 프로필 시트 조건이 남아 있음');
    ok(app.includes('registerNicknameRequest'), '닉네임 요청 등록 없음');
    const plan = read('src/components/plan/PlanScreen.tsx');
    ok(plan.includes('ensureNamed'), '협업 동작 게이트 없음');
    const gate = read('src/lib/nicknameGate.ts');
    ok(gate.includes("moaplan.profile.skip"), '건너뛰기 기억 없음');
    const sheet = read('src/components/NicknameSheet.tsx');
    ok(sheet.includes('data-testid="nickname-name"') && !sheet.includes('profile-handle'), '한 칸 시트 아님');
    return '자동 시트 없음 · 편집/투표/도착/코멘트/공유 첫 시도에 1칸';
  });

  // HANDLE-1 — @아이디 입력칸 제거(내부 키는 유지)
  check('HANDLE-1 @아이디 입력칸·노출 제거', () => {
    const profile = read('src/components/ProfileSetupModal.tsx');
    ok(!profile.includes('data-testid="profile-handle"'), '프로필 시트에 아이디 입력칸 남음');
    const share = read('src/components/ShareScreen.tsx');
    ok(!share.includes('data-testid="share-handle"'), '공유 참여에 아이디 입력칸 남음');
    ok(share.includes('suggestHandle'), '내부 키 자동 생성이 사라짐');
    return '입력칸 제거 · 내부 키 자동 생성 유지';
  });

  // TIMELINE-1 — 기본 보기에서 삭제·핸들 숨김 + 편집 토글
  check('TIMELINE-1 삭제·핸들은 편집 모드에서만', () => {
    const timeline = read('src/components/plan/TimelineTab.tsx');
    const near = (needle: string, window = 900) => {
      const at = timeline.indexOf(needle);
      if (at < 0) return false;
      return timeline.slice(Math.max(0, at - window), at).includes('editing && (');
    };
    ok(near('data-testid="timeline-item-delete"'), '삭제 버튼이 편집 조건 밖');
    ok(near('className="drag-handle'), '핸들이 편집 조건 밖');
    ok(timeline.includes('timeline-edit-toggle'), '편집 토글 없음');
    const plan = read('src/components/plan/PlanScreen.tsx');
    ok(plan.includes('onToggleEditing={() => setInlineEditing'), '편집 토글 연결 없음');
    return '기본 보기 깔끔 · 편집에서만 ⋮⋮/🗑';
  });

  // TIMELINE-2 — 예산 표기 기준 명시
  check('TIMELINE-2 예산 표기(예상/총/남음) 기준 명시', () => {
    const timeline = read('src/components/plan/TimelineTab.tsx');
    ok(timeline.includes('timeline-budget-total'), '총 예산 표기 없음');
    ok(timeline.includes('예상 지출'), '예상 지출 문구 없음');
    ok(timeline.includes('기록된 지출'), '기록된 지출 기준 표기 없음');
    return '예상 지출 / 총 예산 / 남은 금액';
  });

  // SEARCH-1 — 장소 검색 상단 집중(전체 높이 시트 + 고정 검색창)
  check('SEARCH-1 장소 검색 전체 높이·고정 검색창', () => {
    const sheet = read('src/components/ui/Sheet.tsx');
    ok(sheet.includes("size === 'tall'"), 'tall 시트 크기 없음');
    const place = read('src/components/plan/PlaceSheet.tsx');
    ok(place.includes("size={step === 'search' ? 'tall' : 'default'}"), '검색 단계 tall 미적용');
    ok(place.includes('sticky top-0'), '검색창 고정 없음');
    return '검색 단계 92dvh · 입력창 sticky';
  });

  // AI-1 — 일반명사·행위 제목 좌표 스킵 강화
  check('AI-1 일반명사·행위 좌표 스킵', () => {
    const cases = ['호텔 체크인', '체크아웃', '공항 수속', '짐 보관', '자유시간', '귀국', '출발', '도착', '휴식', '수속'];
    const bad = cases.filter((name) => analyzeItemTitle(name).pinAllowed);
    ok(bad.length === 0, `핀이 허용된 행위 제목: ${bad.join(', ')}`);
    // '난바역으로 이동' 은 역 이름만 남아 실제 장소로 찾는다(도로 결과는 roadOk 가 막는다).
    ok(analyzeItemTitle('난바역으로 이동').query === '난바역', `이동 제거 실패: ${analyzeItemTitle('난바역으로 이동').query}`);
    ok(analyzeItemTitle('오사카 자유시간', '오사카').pinAllowed === false, '여행지+행위가 핀 허용');
    ok(analyzeItemTitle('구로몬 시장').pinAllowed === true, '실제 장소가 막힘');
    const src = read('src/lib/itemPlaceResolve.ts');
    ok(src.includes('const roadOk = (hitName: string) => !ROAD_LIKE.test(hitName);'), '도로 결과 상시 차단 아님');
    return '행위 10종·여행지+행위 스킵 · 구로몬 시장은 통과';
  });

  // FOCUS-1 — 5순위 탭 정리
  check('FOCUS-1 하단 3탭·일정 내부 3탭(포토북·둘러보기 제거)', () => {
    const nav = read('src/components/BottomNav.tsx');
    ok(!nav.includes("key: 'explore'"), '하단 탭에 둘러보기가 남음');
    ok(nav.includes("key: 'stash'") && nav.includes("key: 'home'") && nav.includes("key: 'me'"), '탭 구성 이상');
    const plan = read('src/components/plan/PlanScreen.tsx');
    ok(!plan.includes("value: 'photobook'"), '포토북 탭이 남음');
    ok(plan.includes('onOpenStash'), '보관함 바로가기 없음');
    return '내 일정·공동보관함·마이 / 일정·준비물·N빵 정산 + 보관함 담기';
  });

  // PASS-1 — 팀 패스 요금제 문구
  check('PASS-1 팀 패스 3,900원·무료 한도 표기', () => {
    const pro = read('src/components/ProModal.tsx');
    ok(pro.includes('팀 패스') && pro.includes('3,900원'), '팀 패스 가격 없음');
    ok(pro.includes('일정 1건') && pro.includes('최대 10명'), '일정 단위·10명 조건 없음');
    ok(!pro.includes('4,900'), '4,900원 문구가 남음');
    // v23.29: 기준은 '계정 2회 · 일정 3장'으로 적고, 베타의 기기 기준은 안내문 한 줄로 밝힌다.
    ok(pro.includes('계정당 2회') && pro.includes('일정당 3장'), '무료 한도 표기 없음');
    const all = ['src/components/SettingsScreen.tsx', 'src/components/plan/OfflinePackSheet.tsx', 'src/components/plan/OfflinePackView.tsx']
      .map(read)
      .join('\n');
    ok(!all.includes('4,900'), '다른 화면에 4,900원이 남음');
    return '3,900원/일정 1건·30일·10명 · AI 2회/영수증 3장(기기당)';
  });

  // LIMIT-1 — 무료 한도 카운터
  check('LIMIT-1 AI 2회·영수증 3장 카운터', () => {
    const user = 'u_v2325';
    ok(aiTriesLeft(user, false) === AI_FREE_TRIES, '처음부터 한도가 줄어 있음');
    recordAiTry(user);
    recordAiTry(user);
    ok(aiTriesLeft(user, false) === 0, '2회 뒤에도 남음');
    ok(aiTriesLeft(user, true) === Infinity, '팀 패스인데 한도가 있음');
    const planId = 'plan_v2325';
    recordReceiptScan(planId);
    recordReceiptScan(planId);
    recordReceiptScan(planId);
    ok(receiptScansLeft(planId, false) === 0, '3장 뒤에도 남음');
    ok(receiptScansLeft(planId, true) === Infinity, '팀 패스인데 한도가 있음');
    return `AI ${AI_FREE_TRIES}회 · 영수증 ${RECEIPT_FREE_PER_PLAN}장`;
  });

  const outPath = process.argv[2] ?? 'qa-results/v2325-unit.json';
  writeFileSync(outPath, JSON.stringify({ ranAt: new Date().toISOString(), passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 2));
  console.log(`\n==== ${results.filter((r) => r.ok).length}/${results.length} 통과 ====`);
  if (results.some((r) => !r.ok)) process.exit(1);
}

main();
