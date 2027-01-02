/**
 * v23.126 단위 검증 — v23.119 3자 외부 평가(평균 8.2 · Gemini 8.5 / GPT 8.3 / Haiku 7.9) 후보 6건을 무료·웹 범위에서 해소.
 *   ① 페이월 2열 예시 카드 문구 축약 — 360px 3줄 → 2줄(무료 목록 공백 걷기 · 유료 제목 '마지막 날 정산')
 *   ② 05h '위치 공유' 토글 아래 '상태만' 상태 라벨(두 줄 · 폭 증가 0 · title 로 자동 전송 아님 안내)
 *   ③ 04b 홈 게스트 배너 위계 — '게스트' 배지 알약 + '백업 파일 저장' 브랜드 알약 버튼 · 다음 단계(2/2)는 흐린 색
 *   ④ 게스트 이관 완료 확인 보강 — 복원 완료 배너에 복원된 일정 제목(최대 3개) · 홈 확인 버튼 · 확인 안내
 *   ⑤ 결제 상태 문구 통일 — '베타 · 실결제 없음 · 30일 체험' 문구 통일 + 체험 종료 후 동작 한 줄
 *   ⑥ 폴백·추정 정보 상태 + 다음 행동 병기 — 이동시간(직선·도보 4km/h) 근거에 지도 앱 길찾기 안내
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23120:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
check("① 페이월 2열 예시 축약 — 무료 목록 '라이브·공유·투표·준비물·지도·N빵 정산' · 유료 제목 '마지막 날 정산' · 뜻·개수·testid 그대로", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("tr('계속 무료', 'Always free')"), '무료 칸 제목이 바뀌었다');
  ok(pro.includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), '무료 목록 축약 문구가 없다');
  ok(!pro.includes('약속 라이브 · 일정 공유'), '가운뎃점 앞뒤 공백이 남아 360px 3줄 위험이 있다');
  ok(pro.includes("tr('마지막 날 정산', 'Last-day settlement')"), '유료 칸 제목이 한 줄용으로 줄지 않았다');
  ok(pro.includes("tr('총무 정산을 파일로 남겨요'"), '유료 칸 본문이 바뀌었다');
  for (const id of ['pro-pass-example', 'pro-pass-free-box', 'pro-pass-paid-box']) ok(pro.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  ok(/leading-\[15px\] text-ink-soft/.test(pro), '예시 본문 행간 15px 규칙이 바뀌었다');
  const chk = read('scripts/v23120-check.mjs');
  ok(chk.includes('마지막 날 정산') && chk.includes('라이브·공유·투표·준비물·지도·N빵 정산'), '화면 검사가 축약 문구를 확인하지 않는다');
  return "무료 '라이브·공유·투표·준비물·지도·N빵 정산' · 유료 '마지막 날 정산' · testid·행간 15px 유지";
});

/* ② */
check("② 05h '위치 공유' 토글 아래 '상태만' 상태 라벨 — 두 줄 스택(폭 증가 0) · title 로 자동 전송 아님 안내 · aria-label 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-live-toggle"');
  ok(at > 0, 'plan-live-toggle 이 없다');
  const block = ps.slice(at - 700, at + 1300);
  ok(block.includes('data-testid="plan-live-toggle-state"'), 'plan-live-toggle-state 가 없다');
  ok(block.includes("tr('상태만', 'status')"), "'상태만' 문구가 없다");
  ok(/flex flex-col items-start leading-\[13px\]/.test(block), '두 줄 스택(flex-col)이 아니다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), 'aria-label 계약이 바뀌었다');
  ok(/title=\{tr\(\s*'위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요'/.test(block), '자동 전송 아님 title 안내가 없다');
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block), '상태 라벨 스타일이 다르다(v23.126 ① 12px)');
  ok(!/실시간 위치|GPS 위치를 보내/.test(block), '과장 문구가 생겼다');
  for (const f of ['scripts/v2354-check.mjs', 'scripts/v2355-check.mjs', 'scripts/v2356-check.mjs']) {
    ok(read(f).includes('상태만'), `${f} 구계약이 갱신되지 않았다`);
  }
  return "두 줄 스택 '위치 공유 / 상태만' · 10px · title '위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요' · aria-label 유지";
});

/* ③ */
check("③ 04b 홈 게스트 배너 위계 — [☁ 게스트] 배지 알약 + '백업 파일 저장' 브랜드 알약 버튼(home-guest-backup-cta) · 보이는 다음 단계(2/2) 제거(aria가 맡음) · 토큰·testid 유지", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  ok(at > 0, 'home-guest-backup-nudge 가 없다');
  const block = hs.slice(at - 500, at + 4200);
  ok(/rounded-full bg-\[#EEF1F5\] px-1\.5 py-\[1px\] text-\[12px\] font-semibold leading-4 text-ink-soft/.test(block), "'게스트' 배지 알약이 아니다");
  ok(/<CloudDownload size=\{12\} className="shrink-0" \/>/.test(block), '배지 안 아이콘이 없다');
  ok(block.includes('data-testid="home-guest-backup-cta"'), '백업 저장 CTA 알약(testid)이 없다');
  ok(/rounded-full bg-brand px-2 py-\[3px\] text-\[12px\] font-bold leading-4 text-white/.test(block), "'백업 파일 저장' 버튼이 브랜드 알약이 아니다");
  ok(block.includes("tr('백업 파일 저장', 'Save backup file')"), '백업 저장 CTA 문구가 없다');
  ok(!block.includes('aria-hidden="true" className="text-ink-faint"> → '), '보이는 2단계 흐름(→ 2/2 로그인 → 복원)이 남아 한 줄이 빽빽하다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1 백업 파일 저장 → 2 로그인 → 3 복원`/.test(block), '다음 단계(2 로그인) 안내가 접근성 이름에 없다');
  for (const word of ['백업 파일 저장됨', '백업 파일 저장 확인 전', '백업 파일 저장 전']) ok(block.includes(word), `상태 토큰 '${word}' 가 없다`);
  ok(/<span className="sr-only" data-testid="home-guest-backup-state">\{guestBackupStateText\}<\/span>/.test(block), 'sr-only 상태 문구가 없다');
  ok(!/자동으로 옮|자동 이관/.test(block), '자동 이관을 약속하는 문구가 생겼다');
  return "[☁ 게스트] 배지 알약 · '백업 파일 저장' bg-brand 알약 · 보이는 2/2 단계 제거(aria 유지) · 상태 토큰 3·aria·sr-only 유지";
});

/* ④ */
check('④ 게스트 이관 완료 확인 보강 — RestoreCompleteNotice.titles(최대 3개) · 복원 완료 배너에 제목·확인 안내·홈에서 확인하기 버튼', () => {
  const bm = code('src/lib/backupMemory.ts');
  ok(/titles\?: string\[\]/.test(bm), 'RestoreCompleteNotice.titles 가 없다');
  ok(/export function markRestoreComplete\(summary: string, plans = 0, titles: string\[\] = \[\], at: Date = new Date\(\)\)/.test(bm), 'markRestoreComplete 시그니처가 다르다');
  ok(/cleanTitles = titles\.map\(\(t\) => t\.trim\(\)\)\.filter\(Boolean\)\.slice\(0, 3\)/.test(bm), '제목 3개 제한이 없다');
  ok(/parsed\.titles/.test(bm), 'readRestoreComplete 가 titles 를 읽지 않는다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("const restoredTitles = (data.plans ?? []).map((b) => b.plan?.title ?? '').filter((t) => t.trim().length > 0);"), '복원된 일정 제목을 모으지 않는다');
  ok(ss.includes('markRestoreComplete(parts.join(\' · \'), summary.plans, restoredTitles);'), 'markRestoreComplete 에 제목을 넘기지 않는다');
  ok(ss.includes('data-testid="restore-complete-titles"'), 'restore-complete-titles 가 없다');
  ok(ss.includes('data-testid="restore-complete-check"') && ss.includes('홈에 새 일정이 보이면 완료예요'), '복원 완료 확인 안내가 없다');
  ok(ss.includes('data-testid="restore-complete-home"') && ss.includes("tr('홈에서 확인하기', 'Check on Home')"), '홈에서 확인하기 버튼이 없다');
  const homeAt = ss.indexOf('data-testid="restore-complete-home"');
  ok(ss.slice(homeAt - 400, homeAt + 400).includes('onBack();'), '홈 버튼이 홈으로 보내지 않는다');
  ok(ss.includes('data-testid="restore-complete-count"'), '복원된 일정 개수 알약이 사라졌다');
  ok(!/자동으로 옮|자동 이관/.test(ss.replace(/자동 이관은 보류|자동 이관 아님|자동 이관 시작 0|자동으로 넘어오지 않습니다/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  return 'titles ≤3 · restore-complete-titles/check/home · onBack 홈 이동 · 기존 개수 알약 유지';
});

/* ⑤ */
check("⑤ 결제 상태 문구 통일 — '실결제 없음 · 30일 체험' 계열 문구 통일 + 체험 종료 후 동작 한 줄(ProModal 활성 카드·약관)", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes('data-testid="pro-active-end-note"'), 'pro-active-end-note 가 없다');
  ok(pro.includes("'기간이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"), '활성 카드 종료 후 동작 문구가 없다');
  ok(pro.includes("'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"), '약관 지금(베타) 종료 후 동작 문구가 없다');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 문구가 바뀌었다');
  ok(pro.includes("tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')"), "칩 '실결제·자동 전환 없음' 이 바뀌었다");
  ok(pro.includes("tr('실결제 없이 이 기기에서만 30일 체험해요.'"), '약관 실결제 없음 문구가 바뀌었다');
  const pb = code('src/components/plan/PhotobookTab.tsx');
  ok(pb.includes("tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')") && !pb.includes('베타 체험 · 결제 없음'), '포토북 결제 상태 문구가 통일되지 않았다(v23.126 ⑤ 베타 포함)');
  const op = code('src/components/plan/OfflinePackSheet.tsx');
  ok(op.includes("trText('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), '오프라인 팩 결제 상태 문구가 통일되지 않았다');
  const sr = code('src/components/plan/SettlementReportSheet.tsx');
  ok(sr.includes('베타 · 실결제 없음 · 30일 체험'), '정산 리포트 결제 상태 문구가 통일되지 않았다');
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(rc.includes("tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')"), '영수증 한도 도달 문구(기준 문구)가 바뀌었다');
  return "'베타 · 실결제 없음 · 30일 체험' 통일(영수증·포토북·오프라인·정산) · 종료 후 동작 2곳(활성 카드·약관)";
});

/* ⑥ */
check("⑥ 폴백·추정 정보 상태 + 다음 행동 — 이동시간 근거(직선거리·도보 4km/h)에 '지도 앱 길찾기로 확인해요' 병기 · 기존 문장 앞부분 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes("ko: '직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요. 실제 경로·시간은 지도 앱 길찾기로 확인해요.'"), '이동시간 근거 다음 행동 문구가 없다');
  ok(rm.includes("en: 'Straight-line distance at 4 km/h walking — real routes may differ. Check the real route and time in a map app.'"), '이동시간 근거 en 문구가 없다');
  ok(rm.includes("trText('직선거리와 도보 시속 4km로 어림한 값이에요', 'Straight-line distance at 4 km/h walking')"), '핵심 제약 strong 문구가 유지되지 않았다');
  ok(rm.includes("trText('대중교통 경로는 계산하지 않아요', 'Transit routes are not computed')"), '대중교통 다음 행동 문구가 유지되지 않았다');
  ok(rm.includes("'장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요'"), '1곳 힌트(상태+다음 행동)가 유지되지 않았다');
  ok(rm.includes('data-testid="map-external-directions"'), '외부 지도 길찾기 알약이 사라졌다');
  return 'eta 근거 = 어림값 상태 + 지도 앱 길찾기 다음 행동 · strong·알약 유지';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.204' && BUILD_TAG === 'v23.204', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.204', pkg.version);
  for (const name of ['verify:v23120:unit', 'verify:v23120', 'v23120-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0|자동으로 넘어오지 않습니다/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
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
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
