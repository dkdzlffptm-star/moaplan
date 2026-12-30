/**
 * v23.150 단위 검증 — 디자인·UI 개편 18탄 (체감 큰 구조 정리 · 무료·웹 범위).
 *   ① 05 페이월 기본 모달(pro=false) 정보 과밀 다이어트 — 기본(접힘)은 헤더 → 옵션 카드 → 혜택 카드
 *      (맨 위 한 줄 상태 띠 pro-free-baseline → '패스에서 열려요' 2열 5칸 + '계속 무료' 한 줄 pro-pass-free-box)
 *      → 접이식 '무료 비교 · 베타 조건 · 견본 보기'(pro-more-details · 기본 닫힘) 안에 pro-free-note(기준 문단 '위 표') ·
 *      pro-pass-example → pro-pass-paid-box(마지막 날 정산) · pro-sample-previews(정산 리포트/오프라인 팩 버튼)
 *      → 기존 약관 아코디언(pro-terms-accordion · 12사실 그대로) → 고정 CTA. 법적 고지 문장 누락 0.
 *   ② 05h 해외 상세(랜드마크 1탭 직후) 상단 적재 높이 완화 — TravelBar 에 compact 모드(한 줄 슬림 띠 data-compact="1" ·
 *      plan-local-time·travelbar-destination·travelbar-fx 유지 · 설정 톱니/D-day/예보 칩·예보줄 없음)를 더하고
 *      PlanScreen 이 `compact={Boolean(landmarkFollowUp && dayItems.length > 0)}` 로 켠다 · 소스 순서상 기존 카드는 그대로 먼저 ·
 *      wrap pt-1 · guest-device-chip mb-0 · landmark-next-action mb-1.5 py-1.
 *   ③ 홈 게스트 백업 띠 다음 행동 — home-guest-backup-cta 가 백업 확인 상태(lastBackupConfirmed)에 따라
 *      '로그인 · 복원'(data-next="login") / '백업 파일 저장'(data-next="backup") 로 갈리고 aria-label 계약은 유지.
 *   ④ 버전·서비스 워커 표기 일치(0.8.150 / v23.150) · 검사 3종 등록(verify:v23150:unit · verify:v23150 · v23150-live-shots)
 *
 *   npm run verify:v23150:unit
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
check('① 05 페이월 기본 모달 — 상태 띠 → 혜택 2열 5칸 + 가치 비교 한 줄 + 계속 무료 한 줄 → 단일 접이식(견본·무료 비교·이용 안내: 기준 문단·마지막 날 정산·견본 버튼·약관 12사실) → CTA (v23.151 접이식 2줄→1줄)', () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  const baseAt = pro.indexOf('data-testid="pro-free-baseline"');
  const unlocksAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  const vsAt = pro.indexOf('data-testid="pro-vs-alt"');
  const freeAt = pro.indexOf('data-testid="pro-pass-free-box"');
  const termsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  const prevAt = pro.indexOf('data-testid="pro-sample-previews"');
  const noteAt = pro.indexOf('data-testid="pro-free-note"');
  const exampleAt = pro.indexOf('data-testid="pro-pass-example"');
  const paidAt = pro.indexOf('data-testid="pro-pass-paid-box"');
  const groupsAt = pro.indexOf('data-testid="pro-terms-groups"');
  for (const [k, v] of Object.entries({ glanceAt, baseAt, unlocksAt, vsAt, freeAt, termsAt, prevAt, noteAt, exampleAt, paidAt, groupsAt })) ok(v > 0, `${k} 가 없다`);
  /* v23.151 ① — 접이식 두 줄(pro-more-details + pro-terms-accordion)을 한 줄(pro-terms-accordion)로 합쳤다. */
  ok(!/data-testid="pro-more-details"/.test(pro), 'v23.150 의 두 번째 접이식(pro-more-details)이 남았다');
  ok((pro.match(/<details/g) ?? []).length === 1, `접이식이 ${(pro.match(/<details/g) ?? []).length}개 — 한 개여야 한다`);
  /* v23.170 ② 계약 갱신 — 가치 한 줄(pro-vs-alt)을 기본(접힘)에서 접이식 안(견본 버튼 바로 아래·기준 문단 위)으로 내렸다. */
  ok(glanceAt < baseAt && baseAt < unlocksAt && unlocksAt < vsAt && vsAt < freeAt && freeAt < termsAt, '혜택 카드 순서가 상태 띠 → 패스에서 열려요 → 가치 한 줄 → 계속 무료 한 줄 → 접이식 이 아니다(v23.170 ②)');
  ok(vsAt < termsAt, '가치 한 줄(pro-vs-alt)이 접이식(pro-terms-accordion) 안으로 들어갔다(v23.170 ② 기본 화면 복원)');
  ok(termsAt < prevAt && prevAt < noteAt && noteAt < exampleAt && exampleAt < paidAt && paidAt < groupsAt, '접이식(pro-terms-accordion) 안 순서가 견본 버튼 → 기준 문단 → 효용 예시 → 약관 3묶음 이 아니다');
  ok(/<details[^>]*data-testid="pro-terms-accordion"/.test(pro), 'pro-terms-accordion 이 details 가 아니다');
  const more = pro.slice(pro.lastIndexOf('<details', termsAt), pro.indexOf('</details>', termsAt));
  ok(!/\sopen\b/.test(more.slice(0, more.indexOf('>') + 1)), 'pro-terms-accordion 이 기본 펼침이다');
  ok(/견본 · 무료 비교 · 이용 안내 \(가격·결제·환불\)/.test(more), "접이식 요약 라벨이 '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)' 이 아니다");
  ok(/border-b border-\[#EEF1F5\] bg-\[#F4F7FB\] text-center text-\[12px\]" data-testid="pro-free-baseline"/.test(pro), '상태 띠(pro-free-baseline)가 혜택 카드 맨 위 띠가 아니다');
  ok(/grid-cols-2/.test(pro.slice(unlocksAt, vsAt)), '해금 격자 2열이 아니다');
  ok((pro.slice(unlocksAt, vsAt).match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '해금 격자 5칸(두 줄 칸 · v23.170)이 아니다');
  /* v23.151 ② — 5칸 중 마지막 홀수 칸(포토북)은 가운데 정렬 · v23.151 ③ — 카톡 투표·구글 시트 대신 가치 한 줄 */
  ok(/<li className="col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?px-1/.test(pro.slice(unlocksAt, vsAt)) && /tr\('미리보기 →', 'Preview →'\)/.test(pro.slice(unlocksAt, vsAt)), '포토북 칸이 두 칸 폭으로 바뀌지 않았다');
  ok(pro.includes("tr('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets')") && /' — '/.test(pro) && /한도 없이, 정산 파일까지/.test(pro), '무료 대안 대비 가치 한 줄이 없다(v23.151)');
  ok(/data-testid="pro-pass-free-box"/.test(pro) && /tr\('계속 무료', 'Always free'\)/.test(pro) && /tr\('약속 라이브·공유·기본 지도·N빵 정산'/.test(pro), '계속 무료 한 줄이 없다');
  ok(/무료 한도는 이 기기 기준 · 항목별 한도는 위 표/.test(pro) && /Free caps count on this device · per-item limits above\./.test(pro), '기준 문단 문구(위 표)가 아니다');
  ok(/tr\('마지막 날 정산', 'Last-day settlement'\)/.test(pro) && /총무 정산을 파일로 남겨요/.test(pro), '마지막 날 정산 칸이 없다');
  ok(/data-testid="pro-sample-report"/.test(pro) && /data-testid="pro-sample-offline"/.test(pro), '견본 미리보기 버튼 2개가 없다');
  ok(/tr\('결제 없이 30일 체험 켜기', 'Start the 30-day trial'\)/.test(pro) && /data-testid="pro-trial-start"/.test(pro), '단일 CTA 라벨이 바뀌었다');
  ok(/data-testid="pro-cta-beta-chip"/.test(pro) && /tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pro), '실결제 없음 칩이 없다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `접힘 밖 3,900원이 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳`);
  /* 법적 고지(약관 3묶음) 문장 누락 0 — 12사실 그대로 */
  const facts = [
    '실결제 없이 이 기기에서만 30일 체험해요.',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '안드로이드는 Google Play에서 결제와 환불을 처리해요.',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.',
    '패스 복원',
  ];
  const terms = pro.slice(termsAt);
  for (const f of facts) ok(terms.includes(f), `법적 고지 문장 누락: ${f}`);
  ok(!/아래 표/.test(pro), "'아래 표' 문구가 남았다");
  return '상태 띠 → 2열 5칸(포토북 가운데) + 계속 무료 한 줄 → 한 줄 접이식(견본→가치 한 줄→기준 문단→정산→약관 12사실) → CTA';
});

/* ② */
check('② 05h 해외 상세 상단 적재 완화 — TravelBar compact(한 줄 슬림 띠 data-compact="1") · PlanScreen landmarkFollowUp+장소 1개 이상에서만 · 소스상 기존 카드 먼저 · wrap pt-1 · guest-device-chip mb-0 · landmark-next-action mb-1.5 py-1', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/compact/.test(tb), 'TravelBar 에 compact prop 이 없다');
  ok(/data-compact="1"/.test(tb), 'compact 띠에 data-compact="1" 이 없다');
  ok(/data-testid="plan-local-time"/.test(tb) && /data-testid="travelbar-destination"/.test(tb) && /data-testid="travelbar-fx"/.test(tb) && /data-testid="travelbar-rate"/.test(tb), 'compact 띠가 공통 testid 를 잃었다');
  const firstBranch = tb.indexOf('!compact ?');
  const secondAt = tb.indexOf('data-compact="1"');
  ok(firstBranch > 0 && secondAt > firstBranch, '기존 여행 정보 카드가 compact 분기보다 먼저(소스 순서 계약)가 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/compact=\{Boolean\(landmarkFollowUp && dayItems\.length > 0\)\}/.test(ps), 'PlanScreen 이 landmarkFollowUp+장소 존재일 때만 compact 를 켜지 않는다');
  ok(/pt-1/.test(ps.slice(ps.indexOf('plan-travelbar-wrap') - 400, ps.indexOf('plan-travelbar-wrap') + 200)), 'followup 시 래퍼 pt-1 이 아니다');
  const chipAt = ps.indexOf('data-testid="guest-device-chip"');
  ok(chipAt > 0 && /\bmb-0\b/.test(ps.slice(chipAt - 900, chipAt)), 'guest-device-chip mb-0 이 아니다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  const na = tl.indexOf('data-testid="landmark-next-action"');
  ok(na > 0, 'landmark-next-action 이 없다');
  const naBlock = tl.slice(na - 400, na + 200);
  ok(/mb-1\.5/.test(naBlock) && /py-1\b/.test(naBlock), 'landmark-next-action 이 mb-1.5 py-1 이 아니다');
  return 'TravelBar compact(data-compact=1) · PlanScreen 조건 · 소스 순서 유지 · TimelineTab 여백 압축';
});

/* ③ */
check("③ 홈 게스트 백업 띠 다음 행동 — home-guest-backup-cta 가 백업 확인 상태에 따라 '로그인 · 복원'(data-next=login) / '백업 파일 저장'(data-next=backup) · aria-label 계약 유지", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-cta"');
  ok(at > 0, 'home-guest-backup-cta 가 없다');
  const block = hs.slice(at - 600, at + 600);
  ok(/data-next=\{lastBackupConfirmed \? 'login' : 'backup'\}/.test(block), "data-next 상태 분기가 없다");
  ok(/lastBackupConfirmed \? tr\('로그인 · 복원', 'Sign in · restore'\) : tr\('백업 파일 저장', 'Save backup file'\)/.test(block), 'CTA 라벨 상태 분기가 아니다');
  ok(/1 백업 파일 저장 → 2 로그인 → 3 복원/.test(hs.slice(at - 6000, at + 600)), 'aria-label 3단계 계약이 바뀌었다');
  const bm = code('src/lib/backupMemory.ts');
  ok(/export function isBackupConfirmed/.test(bm) && /moaplan\.backup\.confirmedAt/.test(bm), 'isBackupConfirmed 계약이 없다');
  return "CTA 라벨 '백업 파일 저장' ↔ '로그인 · 복원' · data-next login/backup · aria 3단계 유지";
});

/* ④ */
check('④ 버전·서비스 워커 표기 일치 · 0.8.151 (v23.151) · 검사 3종 등록 · v23150 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.170' && pkg.version === '0.8.170', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23150:unit'] === 'string', 'verify:v23150:unit 미등록');
  ok(typeof scripts['verify:v23150'] === 'string', 'verify:v23150 미등록');
  ok(typeof scripts['v23150-live-shots'] === 'string', 'v23150-live-shots 미등록');
  ok(read('scripts/v23149-unit-entry.ts').includes('v23149') && read('scripts/v23149-check.mjs').includes('v23149'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.150 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
