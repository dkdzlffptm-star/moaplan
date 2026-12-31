/**
 * v23.50 단위 검증 — 3자 외부 평가 후속 4건(전부 무료 범위)
 *   ① 마이페이지 상단 스티키 헤더 — 불투명 배경·테두리·그림자로 본문이 비치지 않게
 *   ② 이동 시간 안내 — 화면에 보이는 줄과 구간 칩 툴팁에 '실제와 다를 수 있음'
 *   ③ 게스트 저장·백업 안내 재진입 — 공유 시트·마이에서 같은 시트를 다시 연다
 *   ④ 정산 빈 화면 '예시로 채워보기' — 로컬 상태로 같은 settleExpenses() 를 돌린다(시드 없음)
 *   ⑤ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음
 *
 *   npm run verify:v2350:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { settleExpenses } from '../src/lib/settlement';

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
check('① 버전·서비스워커 표기 일치(package.json · 세 곳)', () => {
  /* v23.51 — 리터럴 대신 package.json 대조(회차마다 이 줄을 고치지 않게). */
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(BUILD_TAG === `v23.${pkg.version.split('.')[2]}`, BUILD_TAG);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 마이 헤더는 불투명 — bg-surface + 테두리 + 그림자, 95% 알파·블러 없음', () => {
  const src = code('src/components/SettingsScreen.tsx');
  const header = src.match(/<header className="([^"]+)"/)?.[1] ?? '';
  ok(header !== '', '마이 헤더를 찾지 못했다');
  ok(/(^| )bg-surface( |$)/.test(header), `불투명 배경이 아니다: ${header}`);
  ok(!/bg-surface\/95|backdrop-blur/.test(header), `반투명·블러가 남았다: ${header}`);
  ok(/border-b border-\[#E4E8EE\]/.test(header), '테두리 색이 계약과 다르다');
  ok(/shadow-\[0_1px_2px_rgba\(17,24,39,0\.04\)\]/.test(header), '경계 그림자가 없다');
  /* sticky 자체는 유지 — 본문이 헤더 아래로 지나가는 구조는 그대로다. */
  ok(/sticky top-0/.test(header), 'sticky 가 사라졌다');
  return 'bg-surface(불투명) · border #E4E8EE · 1px 그림자';
});

/* ③ */
check('③ 이동 시간 — 보이는 줄과 칩 툴팁이 "실제와 다를 수 있음"을 말한다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  /* v23.148 ① — 하단 '도보 4km/h 추정' 줄은 접이식 '지도 안내'의 map-note-estimate 한 줄로 모았이(시속 4km 기준 어림값). */
  ok(/도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요/.test(rm) && /data-testid="map-note-estimate"/.test(rm), '지도 안내에 한계 고지(map-note-estimate)가 없다');
  ok(/번호 핀을 누르면 장소 정보/.test(rm), '지도 안내 앞머리가 사라졌다(v23.49 계약)');
  ok(/직선거리 추정\(도보 시속 4km 기준\) · 차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있음 · 한 번 누르면 지도에 이 구간 강조 · 한 번 더 누르면 이 구간 실제 길찾기 열기/.test(rm), '구간 칩 툴팁에 한계 고지가 없다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/직선거리로 계산한 추정값이에요\(도보 시속 4km 기준\) · 차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있어요/.test(tl), '구간 칩 툴팁에 한계 고지가 없다');
  ok(/눌러서 실제 길찾기 열기/.test(tl), '길찾기 안내가 사라졌다(v23.48 계약)');
  return '지도 하단 줄(폰에서 보이는 자리) + 칩 툴팁 두 곳';
});

/* ④ */
check('④ 게스트 재진입 — 공유 시트·마이가 같은 저장·백업 시트를 다시 연다', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[saveInfoManual, setSaveInfoManual\] = useState\(false\)/.test(ps), '재진입 상태가 없다');
  ok(/data-testid="share-store-reopen"/.test(ps), '공유 시트 재진입 버튼이 없다');
  ok(/setSaveInfoManual\(true\)/.test(ps), '공유 시트에서 시트를 열지 않는다');
  ok(/open=\{saveNudge !== null \|\| saveInfoManual\}/.test(ps), '시트 열림 조건에 재진입이 빠졌다');
  ok(/data-testid="share-store-note"/.test(ps), '기존 저장 안내 한 줄(v23.42 계약)이 사라졌다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-guest-save-info"/.test(ss), '마이 재진입 링크가 없다');
  ok(/<GuestSaveSheet open=\{saveInfoOpen\}/.test(ss), '마이에서 시트를 렌더하지 않는다');
  /* 자동 1회 유도는 그대로 — 재진입은 '사용자가 누를 때만'이다. */
  const nudge = code('src/components/GuestSaveSheet.tsx');
  ok(/if \(open\) markGuestNudgeSeen\(\)/.test(nudge), '봤음 기록이 사라졌다');
  return 'share-store-reopen · me-guest-save-info → 같은 GuestSaveSheet';
});

/* ⑤ */
check('⑤ 정산 예시 체험 — 로컬 예시 3명·3건을 같은 정산 함수로 계산한다', () => {
  const st = code('src/components/plan/SplitTab.tsx');
  ok(/data-testid="split-demo-start"/.test(st), '예시로 채워보기 버튼이 없다');
  ok(/data-testid="split-demo-mode-treasurer"/.test(st) && /data-testid="split-demo-mode-each"/.test(st), '결제 방식 전환이 없다');
  ok(/data-testid="split-demo-reset"/.test(st), '되돌리기(예시 지우기)가 없다');
  ok(/data-testid="split-demo-badge"[\s\S]{0,200}저장 안 됨/.test(st), "'저장 안 됨' 표시가 없다");
  ok(/settleExpenses\(rows, people\)/.test(st), '앱과 같은 정산 함수를 쓰지 않는다');
  /* 예시는 화면 안 계산만 — 빈 상태 주변에서 지출을 만들어 넣지 않는다. */
  const around = st.slice(Math.max(0, st.indexOf('split-demo-start') - 3000), st.indexOf('split-demo-start') + 6000);
  ok(!/db\.(addExpense|createExpense|seed)/.test(around), '예시가 DB 에 지출을 넣고 있다');
  ok(!/setExpenses\(/.test(around), '예시가 실제 지출 state 를 바꾸고 있다');
  return 'split-demo-start/mode/reset · settleExpenses · DB 쓰기 0건';
});

/* ⑥ */
check('⑥ 예시 계산이 실제 숫자와 맞는다 — 66,000원 · 1인당 22,000원', () => {
  const people = [
    { id: 'demo-a', plan_id: 'p', name: '지민', is_me: true },
    { id: 'demo-b', plan_id: 'p', name: '서준', is_me: false },
    { id: 'demo-c', plan_id: 'p', name: '하늘', is_me: false },
  ] as any[];
  const all = ['demo-a', 'demo-b', 'demo-c'];
  const rows = (treasurer: boolean) =>
    [
      { id: '1', plan_id: 'p', payer_id: 'demo-a', title: '저녁', amount: 45000, participant_ids: all, category: 'food', created_at: '' },
      { id: '2', plan_id: 'p', payer_id: treasurer ? 'demo-a' : 'demo-b', title: '택시', amount: 12000, participant_ids: all, category: 'move', created_at: '' },
      { id: '3', plan_id: 'p', payer_id: treasurer ? 'demo-a' : 'demo-c', title: '카페', amount: 9000, participant_ids: all, category: 'cafe', created_at: '' },
    ] as any[];
  const t = settleExpenses(rows(true), people);
  const e = settleExpenses(rows(false), people);
  ok(t.total === 66000 && t.per_person === 22000, `총무 결제 ${t.total}/${t.per_person}`);
  ok(t.transfers.length === 2 && t.transfers.every((x) => x.amount === 22000 && x.to_name === '지민'), JSON.stringify(t.transfers));
  ok(e.total === 66000 && e.per_person === 22000, `각자 결제 ${e.total}/${e.per_person}`);
  const amounts = e.transfers.map((x) => x.amount).sort((a, b) => a - b);
  ok(JSON.stringify(amounts) === JSON.stringify([10000, 13000]), JSON.stringify(e.transfers));
  return `한 명 결제 → 22,000×2 / 각자 결제 → 13,000·10,000`;
});

/* ⑦ */
check('⑦ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const files = [
    'src/components/SettingsScreen.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
  ];
  const joined = files.map(code).join('\n');
  ok(!/checkout\(|결제하기|카드\s*등록/.test(joined), '결제·카드 등록 문구가 생겼다');
  ok(!/requirePro\(|isPaidFeature|paywallForced/.test(joined), '새 유료 게이트 함수가 생겼다');
  ok(!/fetch\('https?:\/\/(?!.*supabase)/.test(joined), '새 외부 유료 API 호출이 생겼다');
  return '새 유료 게이트·결제·카드 등록 0건';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.50 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
