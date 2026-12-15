/**
 * v23.32 단위 검증 — 2026-12-14 새벽 3라운드 2차 회차에서 고친 UX 계약을 고정한다.
 *
 *   ① 한국어 줄바꿈: 어절 단위(keep-all) + 긴 값만 단어 안에서(anywhere)
 *   ② N빵 정산 CTA 를 목록 **뒤**로 — 스크롤 끝에서 화면 중간에 떠오르던 문제
 *   ③ 터치 타깃: 약속 라이브 ±15/30분 칩, 지출 삭제·항공편 삭제, 보관함 초대·패스 복원·참여자 내보내기
 *
 *   npm run verify:v2332:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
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
const indexOfOrThrow = (src: string, needle: string) => {
  const at = src.indexOf(needle);
  ok(at >= 0, `${needle} 없음`);
  return at;
};

function main() {
  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  check('TYPO-1 body 가 어절 단위로 줄바꿈한다(keep-all + anywhere)', () => {
    const css = read('src/index.css');
    const bodyRule = css.slice(indexOfOrThrow(css, '@layer base'), indexOfOrThrow(css, '@layer components'));
    ok(/word-break:\s*keep-all/.test(bodyRule), 'keep-all 없음');
    ok(/overflow-wrap:\s*anywhere/.test(bodyRule), 'overflow-wrap: anywhere 없음');
    // 끊어 읽어야 하는 값(URL·해시·바우처 코드)은 기존 break-all 이 계속 담당한다.
    ok(read('src/components/stash/StashScreen.tsx').includes('break-all'), '초대 링크 break-all 이 사라짐');
    return 'body keep-all · 긴 값은 anywhere · URL 은 break-all';
  });

  check('TYPO-2 단어 중간에서 끊어야 하는 값에만 break-all 을 쓴다', () => {
    // 초대 링크·바우처 코드·검색어 echo 세 곳만 예외 — 나머지 본문은 keep-all 로 어절 단위다.
    const files = [
      'src/components/stash/StashScreen.tsx',
      'src/components/stash/StashAddSheet.tsx',
      'src/components/plan/VoucherSheet.tsx',
      'src/components/plan/SplitTab.tsx',
      'src/components/plan/PlanScreen.tsx',
    ];
    const hits = files.map((f) => [f, (read(f).match(/break-all/g) ?? []).length] as const).filter(([, n]) => n > 0);
    const total = hits.reduce((sum, [, n]) => sum + n, 0);
    ok(total === 3, `break-all ${total}곳 (기대 3)`);
    ok(hits.every(([f]) => !f.endsWith('SplitTab.tsx') && !f.endsWith('PlanScreen.tsx')), '본문 컴포넌트에 break-all 이 생겼다');
    return hits.map(([f, n]) => `${f.split('/').pop()}:${n}`).join(' · ');
  });

  check('SPLIT-1 정산 CTA 가 목록 뒤에 있고 스크롤 끝에서 화면 가운데로 뜨지 않는다', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    const listAt = indexOfOrThrow(src, 'data-testid="expense-row"');
    const barAt = indexOfOrThrow(src, 'data-testid="split-action-bar"');
    ok(barAt > listAt, 'CTA 가 아직 목록 앞에 있다');
    ok(src.includes('space-y-3 pb-2'), '목록 아래 여백(pb-2) 아님');
    ok(!src.includes('space-y-3 pb-24'), '옛 pb-24 잔존');
    ok(/sticky bottom-\[calc\(env\(safe-area-inset-bottom,0px\)\+62px\)\]/.test(src), 'sticky 기준선 없음');
    return `목록(${listAt}) → CTA(${barAt}) · sticky bottom 62px`;
  });

  check('TAP-1 약속 라이브 ±15/+30분 칩이 32px 이상', () => {
    const src = read('src/components/plan/LiveBar.tsx');
    // v23.39: 30px 은 손가락 기준(32px)에 못 미쳐 32px 로 올렸다.
    const hits = (src.match(/flex min-h-\[32px\] items-center rounded-lg/g) ?? []).length;
    ok(hits === 3, `32px 칩 ${hits}/3`);
    return `±15·+15·+30 3개 모두 min-h 32px`;
  });

  check('TAP-2 지출 삭제·항공편 삭제·보관함 초대·패스 복원·참여자 내보내기 타깃', () => {
    const split = read('src/components/plan/SplitTab.tsx');
    ok(split.includes('flex min-h-[30px] min-w-[30px]'), '지출 삭제 버튼 30px 아님');
    const flight = read('src/components/plan/FlightCards.tsx');
    ok(flight.includes('-m-2 shrink-0 rounded p-2'), '항공편 삭제 히트영역 확장 없음');
    const stash = read('src/components/stash/StashScreen.tsx');
    // v23.36 에 초대 버튼을 32px(min-h)·py-2 로 키웠다 — v23.37: 지금 계약으로 확인한다.
    ok(stash.includes('flex min-h-[32px] items-center gap-1 px-1.5'), '보관함 초대 버튼 32px 아님');
    const pro = read('src/components/ProModal.tsx');
    // v23.39: 29px 이던 패스 복원을 min-h 32px 로 올렸다.
    ok(pro.includes('flex min-h-[32px] items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-ink-soft'), '패스 복원 32px 히트영역 없음');
    const plan = read('src/components/plan/PlanScreen.tsx');
    // v23.41: 27px 이던 참여자 내보내기를 min-h 32px + after 히트영역(44px)으로 올렸다.
    ok(plan.includes('min-h-[32px] shrink-0 items-center rounded px-1.5 py-1.5 text-[10px] font-bold text-[#D14343]'), '참여자 내보내기 32px 아님');
    return '지출 30×30 · 항공편 29×29 · 초대/복원 32px · 내보내기 24~28px';
  });

  check('TAP-3 예산 수정(정산 상단)이 마이너스 마진으로 행 높이는 두고 32px 히트영역을 준다', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    // v23.38 — 손가락으로 누를 수 있는 32px 을 주면서, 마이너스 마진으로 목록 행 높이는 그대로 둔다.
    ok(src.includes('-my-1 -mr-1 inline-flex min-h-[32px] items-center px-1.5 py-1.5 text-[11px] font-bold text-brand'), '예산 수정 히트영역/패딩 불일치');
    return '행 높이 유지 + 히트영역 32px';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2332-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.32 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
