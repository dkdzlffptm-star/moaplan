/**
 * v23.26 단위 검증 — 이번 회차에 고친 것(오류 문구·투표 이름·무료 한도 표기·터치 영역·보관함 안내)의 계약을 고정한다.
 *
 *   npm run verify:v2326:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { errorMessage } from '../src/lib/format';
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
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');

function main() {
  // VER-1 — 버전 한 곳(화면·백업·SW·package.json) 일치
  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  // ERR-1 — Supabase(PostgREST) 오류는 Error 인스턴스가 아니라 {message} 객체다.
  check('ERR-1 errorMessage 가 PostgREST 오류 문구를 꺼낸다', () => {
    eq(errorMessage({ message: 'handle already taken', code: 'P0001' }), 'handle already taken', '객체 message');
    eq(errorMessage({ details: 'nickname must be 1-20 characters' }), 'nickname must be 1-20 characters', 'details');
    eq(errorMessage(new Error('boom')), 'boom', 'Error');
    eq(errorMessage(null, 'fallback'), 'fallback', 'fallback');
    eq(errorMessage({}), '', '빈 객체');
    eq(errorMessage('  spaced  '), 'spaced', '문자열 trim');
    return '객체·문자열·Error·빈 값 모두 처리';
  });

  // ERR-2 — 이름 저장 세 곳이 errorMessage 를 쓴다(안 쓰면 "[object Object]"·재시도 실패).
  check('ERR-2 닉네임 저장·공유 참여 경로가 errorMessage 를 쓴다', () => {
    for (const file of ['src/components/ProfileSetupModal.tsx', 'src/components/NicknameSheet.tsx', 'src/components/ShareScreen.tsx']) {
      const src = read(file);
      ok(src.includes('errorMessage'), `${file} 에 errorMessage 없음`);
      ok(!/err instanceof Error \? err\.message : String\(err\)/.test(src), `${file} 에 옛 오류 추출 남음`);
    }
    return 'ProfileSetupModal · NicknameSheet · ShareScreen';
  });

  // ERR-3 — 자동 아이디가 겹치면 다른 꼬리(moa####)로 재시도하는 계약 유지.
  check('ERR-3 아이디 충돌 시 moa#### 로 재시도', () => {
    for (const file of ['src/components/ProfileSetupModal.tsx', 'src/components/NicknameSheet.tsx']) {
      const src = read(file);
      ok(/\/handle\/i\.test\(raw\)/.test(src), `${file} handle 판정 없음`);
      ok(src.includes('`moa${Math.floor(1000 + Math.random() * 9000)}`'), `${file} moa#### 재시도 없음`);
    }
    return '두 저장 경로 모두 재시도';
  });

  // VOTE-1 — 이름을 정하고 나서 표를 남긴다(명단에 '게스트…' 로 남지 않게).
  check('VOTE-1 투표는 닉네임 답변 뒤 그 이름으로 저장', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes('return updated ?? user'), 'ensureNamed 가 갱신된 사용자를 돌려주지 않음');
    ok(/const named = await ensureNamed\(\);\s*\n\s*const voter = demoVoter \? pollVoter : \{ id: named\?\.id/.test(src), 'votePoll 이 named 를 쓰지 않음');
    return 'ensureNamed → voter';
  });

  // COPY-1 — 무료 한도는 기기 기준(베타)임을 현장 문구에 적는다.
  check('COPY-1 무료 한도 현장 문구가 기기 기준을 밝힌다', () => {
    // v23.29: 현장 문구는 '이 일정 3장(베타: 기기 기준)' — 기준과 베타 조건을 함께 적는다.
    ok(read('src/components/plan/ReceiptScanSheet.tsx').includes('이 일정 무료 스캔'), '영수증 한도 문구');
    ok(read('src/components/plan/ReceiptScanSheet.tsx').includes('베타: 기기 기준'), '영수증 베타 기기 표기');
    ok(read('src/components/AiPlanModal.tsx').includes('이 기기 기준'), 'AI 한도 문구');
    const pro = read('src/components/ProModal.tsx');
    ok(pro.includes('계정당 2회') && pro.includes('일정당 3장'), '비교표 무료 칸 문구');
    // v23.31: 기준 문장을 한 곳(pro-free-basis)으로 모으면서 문구가 '지금 쓰는 기기에서 세요'로 바뀌었다.
    ok(pro.includes('베타에서는 지금 쓰는 기기에서 세요'), '베타 기기 기준 안내');
    ok(pro.includes('data-testid="pro-free-basis"'), '무료 한도 기준 한 곳');
    return '영수증 · AI · 팀 패스(기기당)';
  });

  // TAP-1 — 390×844 실측에서 20~28px 이던 터치 영역을 32px 이상으로.
  check('TAP-1 작은 터치 영역 5곳을 32px 이상으로', () => {
    ok(read('src/components/HomeScreen.tsx').includes('inline-flex min-h-[32px] items-center gap-0.5 rounded-full bg-brand-50'), '홈 팀 패스 칩');
    ok(read('src/components/HomeScreen.tsx').includes('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint'), '홈 안내 닫기');
    const plan = read('src/components/plan/PlanScreen.tsx');
    ok(plan.includes('flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border'), '도착 현황 토글');
    ok(plan.includes('flex min-h-[32px] min-w-0 items-center gap-1 rounded-lg py-[3px] pr-1'), '목적지 변경');
    ok(read('src/components/plan/TravelBar.tsx').includes('flex h-8 w-8 items-center justify-center rounded-full text-ink-faint'), '환율 설정');
    return '홈 2 · 일정 2 · 환율 1';
  });

  // UI-1 — 영수증 시트 색을 앱 브랜드로(남아 있던 indigo 제거).
  check('UI-1 영수증 시트에 indigo 잔재 없음', () => {
    const src = read('src/components/plan/ReceiptScanSheet.tsx');
    ok(!src.includes('indigo'), 'indigo 클래스 남음');
    ok(src.includes('bg-brand px-4 py-2'), '사진 선택 버튼이 브랜드 색이 아님');
    return 'indigo 0 · bg-brand';
  });

  // STASH-1 — 일정에서 들어온 보관함은 '이 일정에 담기' 동선을 안내한다.
  check('STASH-1 보관함이 일정 복귀 동선을 안내', () => {
    const src = read('src/components/stash/StashScreen.tsx');
    ok(src.includes("‘이 일정에 담기’로 한 번에 넣어요"), 'addToPlanId 안내 문구 없음');
    ok(src.includes('data-testid="stash-add-to-plan"'), '담기 버튼 없음');
    return '안내 + 담기 버튼';
  });

  // DAY-1 — Day 탭에 측정용 testid(잘림 검사·자동화가 쓴다).
  check('DAY-1 Day 탭 testid', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes("dateISO === planToday ? 'day-tab-today' : 'day-tab'"), 'day-tab testid 없음');
    return 'day-tab / day-tab-today';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2326-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.26 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
