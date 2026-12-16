/**
 * v23.51 단위 검증 — 3자 외부 평가 후속 3건(전부 무료 범위)
 *   ① 기능별 '데모·추정·미지원' 배지 — 지도 출처·이동시간 추정·장소 데이터 한계·대중교통 미지원
 *   ② 첫 실행 샘플 일정 체험 — DB를 쓰지 않는 화면 체험 + 홈 빈 상태/로딩에서의 진입점 + 회색 뼈대 제거
 *   ③ 일정 화면 상단 컨트롤 밀도 — '내 일정' 중복 배지 제거, 목적지가 남는 폭을 다 쓰고, 두 토글은 유지
 *   ④ 버전·서비스워커 일치(0.8.51 / v23.51) · ⑤ 무료 원칙 불변
 *
 *   npm run verify:v2351:unit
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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  /* v23.52 — 버전 리터럴 대신 package.json 과 대조한다(회차마다 이 줄을 고치지 않게, v2350 계약과 같게). */
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 카드 — 출처·이동시간 추정·장소 데이터·대중교통 4배지가 기능 옆에 있다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-badges"/.test(rm), '배지 줄이 없다');
  ok(/data-testid="map-badge-source"/.test(rm) && /OpenStreetMap/.test(rm), '지도 출처 배지가 없다');
  ok(/data-testid="map-badge-eta"/.test(rm) && /이동시간 · 추정/.test(rm), '이동시간 추정 배지가 없다');
  ok(/data-testid="map-badge-place"/.test(rm) && /이름·좌표/.test(rm), '장소 데이터 한계 배지가 없다');
  ok(/data-testid="map-badge-transit"/.test(rm) && /대중교통 · 지도 앱에서/.test(rm), '대중교통 미지원 배지가 없다');
  /* 배지는 '고지'이지 '광고'가 아니다 — 유료 지도 API 를 붙이라는 안내를 넣지 않는다. */
  ok(!/유료|결제하면|업그레이드하면/.test(rm), '배지가 유료 유도를 담고 있다');
  return 'source·eta·place·transit 4종(+title 에 근거)';
});

/* ③ */
check('③ 길찾기 시트 — 도보 추정과 대중교통 경로의 주체를 구분해 고지한다', () => {
  const ds = code('src/components/map/DirectionsSheet.tsx');
  ok(/data-testid="directions-transit-note"/.test(ds), '대중교통 고지 줄이 없다');
  ok(/도보 거리만 어림해요/.test(ds) && /대중교통·운전 경로는/.test(ds), '고지 문구가 계약과 다르다');
  ok(/data-testid=\{`directions-\$\{app\}`\}/.test(ds) && /'kakao', 'naver', 'google'/.test(ds), '카카오·네이버·구글 길안내가 사라졌다');
  return '도보=앱 추정 · 대중교통=지도 앱';
});

/* ④ */
check('④ 샘플 일정 시트 — DB를 쓰지 않고 화면 상태로만 계산한다', () => {
  const sp = code('src/components/SamplePlanSheet.tsx');
  ok(!/from '\.\.\/services\/db'/.test(sp), '샘플 시트가 db 를 import 한다(쓰기 위험)');
  ok(!/db\./.test(sp), '샘플 시트가 db 를 호출한다');
  ok(!/localStorage|sessionStorage/.test(sp), '샘플 시트가 저장소에 쓴다');
  ok(/data-testid="sample-badge"/.test(sp) && /저장되지 않아요/.test(sp), "'저장되지 않아요' 배지가 없다");
  ok(/data-testid="sample-timeline"/.test(sp) && /data-testid="sample-gap"/.test(sp), 'Day 타임라인·이동 추정이 없다');
  ok(/data-testid="sample-poll-option"/.test(sp) && /useState<string \| null>/.test(sp), '투표가 로컬 상태로 동작하지 않는다');
  ok(/settleExpenses\(SAMPLE_EXPENSES, SAMPLE_MEMBERS\)/.test(sp), '앱과 같은 정산 함수를 쓰지 않는다');
  ok(/추정/.test(sp), "이동시간 '추정' 표기가 없다");
  return 'db import 0 · 저장소 쓰기 0 · settleExpenses 재사용';
});

/* ⑤ */
check('⑤ 홈 — 회색 뼈대 3장을 걷어내고 빈 상태·로딩에 샘플 진입점을 둔다', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/\[0, 1, 2\]\.map\(\(i\) =>/.test(hs), '회색 뼈대 3장 루프가 남았다');
  ok(/data-testid="home-loading-sample"/.test(hs), '로딩 자리의 샘플 카드가 없다');
  ok(/data-testid="home-empty-sample"/.test(hs), '빈 상태의 샘플 진입점이 없다');
  ok(/<SamplePlanSheet/.test(hs), '샘플 시트가 홈에 붙어 있지 않다');
  /* 시작하기를 눌렀을 때만 실제 일정 생성 화면으로 넘어간다(체험 ≠ 생성). */
  ok(/onStart=\{\(\) => \{[\s\S]{0,160}onNewPlan\(\)/.test(hs), '샘플 → 새 일정 연결이 없다');
  return '로딩 카드 + 빈 상태 버튼 + 시트 연결';
});

/* ⑥ */
check('⑥ 샘플 정산 금액이 실제 계산과 맞는다 — 66,000원 · 22,000원×2', () => {
  const people = [
    { id: 'sample-a', plan_id: 'sample', name: '지민', is_me: true },
    { id: 'sample-b', plan_id: 'sample', name: '서준', is_me: false },
    { id: 'sample-c', plan_id: 'sample', name: '하늘', is_me: false },
  ] as any[];
  const all = ['sample-a', 'sample-b', 'sample-c'];
  const rows = [
    { id: '1', plan_id: 'sample', payer_id: 'sample-a', title: '저녁', amount: 45000, participant_ids: all, category: 'food', created_at: '' },
    { id: '2', plan_id: 'sample', payer_id: 'sample-a', title: '택시', amount: 12000, participant_ids: all, category: 'move', created_at: '' },
    { id: '3', plan_id: 'sample', payer_id: 'sample-a', title: '카페', amount: 9000, participant_ids: all, category: 'cafe', created_at: '' },
  ] as any[];
  const s = settleExpenses(rows, people);
  ok(s.total === 66000 && s.per_person === 22000, `총액 ${s.total} · 1인 ${s.per_person}`);
  ok(s.transfers.length === 2 && s.transfers.every((t) => t.amount === 22000 && t.to_name === '지민'), JSON.stringify(s.transfers));
  return `${s.total.toLocaleString()}원 · 1인 ${s.per_person.toLocaleString()}원 · 송금 2건`;
});

/* ⑦ */
check('⑦ 일정 상단 — 주최자에게 중복 배지를 숨기고, 목적지가 남는 폭을 쓰며, 두 토글은 유지', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/\(plan\.is_public_template \|\| !isOwner\) && \(/.test(ps), "배지 조건이 '공개·공유'로 좁혀지지 않았다");
  ok(/"plan-destination-open"/.test(ps) && /min-w-0 flex-1 items-center gap-1 rounded-lg/.test(ps), '목적지 버튼이 남는 폭을 쓰지 않는다');
  ok(/data-testid="plan-live-toggle"/.test(ps), '도착 현황 토글이 사라졌다');
  ok(/\{t\('plan\.travelMode'\)\}[\s\S]{0,120}<Switch checked=\{plan\.travel_mode\}/.test(ps), '여행 모드 스위치가 사라졌다');
  ok(/role="switch"|label=\{t\('plan\.travelMode'\)\}/.test(ps), '스위치 라벨(보조기기 이름)이 사라졌다');
  /* '내 일정' 문구는 배지에서만 사라지고 사전에는 남아 있어야 한다(다른 화면 사용 대비). */
  ok(/'plan\.myPlan':/.test(read('src/lib/i18n.ts')), 'i18n 키가 지워졌다');
  return "'내 일정' 제거 · destination flex-1 · live/travel 유지";
});

/* ⑧ */
check('⑧ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록·외부 유료 API 없음', () => {
  const files = [
    'src/components/HomeScreen.tsx',
    'src/components/SamplePlanSheet.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/map/DirectionsSheet.tsx',
  ];
  const joined = files.map(code).join('\n');
  ok(!/checkout\(|결제하기|카드\s*등록/.test(joined), '결제·카드 등록 문구가 생겼다');
  ok(!/requirePro\(|isPaidFeature|paywallForced/.test(joined), '새 유료 게이트 함수가 생겼다');
  ok(!/fetch\('https?:\/\/(?!.*supabase)/.test(joined), '새 외부 API 호출이 생겼다');
  return '새 유료 게이트·결제·카드 등록 0건';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.51 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
