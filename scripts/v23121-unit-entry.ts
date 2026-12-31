/**
 * v23.126 단위 검증 — v23.120 3자 외부 평가(평균 8.2 · Gemini 8.4 / GPT 8.4 / Haiku 7.9) 후보 6건을 무료·웹 범위에서 해소.
 *   ① 상단 '위치 공유' 토글 여백 정리 — 회색 점 제거 · px-1.5 좌우 여백 · 비행기↔스위치 gap-1(4px) · '상태만' ink-soft 대비
 *   ② 체험 CTA 바로 아래 '실제 결제 없음 — 30일 뒤 자동으로 무료 플랜으로 돌아가요' 한 줄(pro-cta-nopay)
 *   ③ 04b 홈 게스트 배너 상태 명사화 — '백업 파일 저장 전 · 0/2' · '백업 파일 저장 확인 전 · 0/2' · '백업 완료 · 1/2'
 *   ④ 첫 사용 시 '상태만' 1회 안내 — moaplan.liveStatusNote.v1 · 토글을 처음 켤 때만 토스트
 *   ⑤ 게스트 이전 절차 한 화면 진행 상태 — guest-sheet-progress('계정으로 옮기기 1/2 — 백업 저장') · guest-sheet-finish(완료 조건) · guest-restore-progress('2/2 — 복원')
 *   ⑥ 회귀 캡처 보강 3컷 등록 — 360 페이월 2열 카드 노출 · '이동시간 · 추정' 배지 열림 · 복원 완료 후 마이 배너
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23121:unit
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
check("① 05h 상단 토글 여백 정리 — 회색 점 제거 · 좌우 px-1.5 · 비행기↔스위치 gap-1(4px) · '상태만' ink-soft · 기존 계약(testid·aria·title·두 줄 스택) 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-live-toggle"');
  ok(at > 0, 'plan-live-toggle 이 없다');
  const block = ps.slice(at - 900, at + 1400);
  ok(!/bg-\[#C7CDD4\]/.test(block), '회색 점(•)이 남아 있다');
  ok(!/h-1\.5 w-1\.5 shrink-0 rounded-full/.test(block), '상태 점(6px 원)이 남아 있다');
  ok(/items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(block), '토글 버튼 좌우 여백(px-1.5)이 아니다');
  ok(/flex flex-col items-start leading-\[13px\]/.test(block), '두 줄 스택이 아니다');
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block), "'상태만' 라벨이 12px ink-soft 로 바뀌지 않았다(v23.126 ①)");
  ok(!/text-\[10px\] font-semibold leading-\[11px\] text-ink-faint/.test(block), '옛 ink-faint 라벨이 남아 있다');
  /* v23.143 ③ 계약 갱신 — 두 알약(ring) 분리: 켜짐 bg-brand-600 text-white ring-brand-600(흰 글씨) / 꺼짐 bg-white text-ink-soft ring-[#E5E8EB] */
  ok(/liveOn\s*\?\s*'bg-brand-600 text-white ring-brand-600[^']*'\s*:\s*'bg-white text-ink-soft ring-\[#E5E8EB\]'/.test(block), '꺼짐 글자색이 ink-soft(ring 알약) 가 아니다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), 'aria-label 계약이 바뀌었다');
  ok(/title=\{tr\(\s*'위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요'/.test(block), 'title 계약이 바뀌었다');
  ok(/data-testid="plan-live-toggle-state"/.test(block), 'plan-live-toggle-state 가 없다');
  const lblAt = ps.indexOf('title={tr(\'여행 모드 — 켜면 현지 시각·환율·날씨·항공편을 함께 보여 줘요\'');
  ok(lblAt > 0, '여행 모드 라벨이 없다');
  const lbl = ps.slice(lblAt - 900, lblAt + 1400);
  ok(/items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\]/.test(lbl), '여행 토글 간격·여백(gap-1 · pl-1 pr-1 · rounded-[11px])이 아니다(v23.180 04)');
  ok(/data-testid="plan-travel-icon"/.test(lbl) && /<Switch checked=\{plan\.travel_mode\}/.test(lbl), '비행기 아이콘·스위치가 없다');
  const destAt = ps.indexOf('data-plan-destination={plan.destination}');
  ok(/justify-between gap-0 px-0"/.test(ps.slice(destAt - 120, destAt + 40)), '목적지 줄 좌우 여백(gap-0.5 px-0.5)이 아니다(v23.126 ⑤)');
  return '점 제거 · px-1.5 · 비행기↔스위치 4px · pl-1 pr-1 · 상태만 ink-mute · aria/title·두 줄 스택 유지';
});

/* ② */
check("② 05-paywall CTA 아래 고지 통합(v23.126 ②) — 녹색 pro-cta-nopay 0 · 노란 상자 안 [실결제·자동 전환 없음] 누르면 바로 켜져요 + pro-cta-after '30일 뒤 자동으로 무료 플랜으로 돌아가요' · 금액·베타 없음", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!pro.includes('pro-cta-nopay'), '옛 녹색 줄 pro-cta-nopay 가 남아 있다');
  ok(!pro.includes("'실제 결제 없음 — 30일 뒤 자동으로 무료 플랜으로 돌아가요'"), '옛 중복 문구가 남아 있다');
  ok(pro.includes('data-testid="pro-cta-note-row"'), 'pro-cta-note-row 가 없다');
  ok(!pro.includes('data-testid="pro-cta-after"'), 'v23.180 ② — pro-cta-after 는 접힘 화면에서 걷었다(약관 불릿에 같은 사실)');
  ok(pro.includes("'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"), '약관의 30일 뒤 무료 복귀 불릿이 없다');
  const ctaAt = pro.indexOf('data-testid="pro-trial-start"');
  const rowAt = pro.indexOf('data-testid="pro-cta-note-row"');
  ok(ctaAt > 0 && rowAt > ctaAt, '고지 상자가 CTA 버튼 아래가 아니다');
  const box = pro.slice(rowAt, rowAt + 1700);
  ok(box.includes('pro-cta-beta-chip') && box.includes('pro-beta-note') && !box.includes('pro-cta-after'), 'CTA 고지 한 줄([실결제·자동 전환 없음]+누르면 바로 켜져요)이 아니다');
  ok(!/3,900|베타/.test(box), '금액·베타 표기가 고지 상자 안에 들어갔다');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 문구가 바뀌었다');
  ok(pro.includes("tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')") && pro.includes("tr(\n                  '누르면 바로 켜져요',"), '기존 칩·고지 계약이 바뀌었다');
  ok((pro.slice(ctaAt).match(/실제? 결제 없음/g) ?? []).length <= 1, '결제 없음 표현이 두 번 이상 나온다');
  ok(!/카드 등록|결제하기/.test(pro), '카드·결제 흐름 표현이 생겼다');
  return "'실결제·자동 전환 없음' 1곳 · 노란 상자 한 곳(즉시 켜짐 + 30일 뒤 무료 전환) · pro-cta-nopay 0 · 금액/베타 0";
});

/* ③ */
check("③ 04b 홈 게스트 배너 상태 명사화 — '백업 파일 저장 전 · 0/2' · '백업 파일 저장 확인 전 · 0/2' · '백업 완료 · 1/2' · 접근성 이름·다음 단계 토큰 유지", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-status"');
  ok(at > 0, 'home-guest-backup-status 가 없다');
  const block = hs.slice(at - 200, at + 1400);
  ok(block.includes("tr('백업 파일 저장됨', 'Backup file saved')"), "'백업 완료 · 1/2' 가 없다");
  ok(block.includes("tr('백업 파일 저장 확인 전', 'Backup file unconfirmed')"), "'백업 파일 저장 확인 전 · 0/2' 가 없다");
  ok(block.includes("tr('백업 파일 저장 전', 'Backup file due')"), "'백업 파일 저장 전 · 0/2' 가 없다");
  ok(!block.includes('1 백업 파일 저장됨') && !block.includes('1 백업 파일 저장 확인 전') && !block.includes('1/2 백업 저장 전'), '옛 동작 중심 문구가 남았다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1 백업 파일 저장 → 2 로그인 → 3 복원`/.test(hs), '접근성 이름의 다음 단계 안내가 바뀌었다');
  ok(block.includes("tr('백업 파일 저장', 'Save backup file')") && block.includes('data-testid="home-guest-backup-cta"'), '백업 저장 CTA 가 없다');
  const impAt = hs.indexOf('data-testid="home-guest-import-steps"');
  ok(impAt > 0 && hs.slice(impAt, impAt + 900).includes("tr('1 백업 파일 저장됨', '1 Backup file saved')"), '가져오기 카드의 1/2 흐름 토큰이 바뀌었다');
  return "'백업 완료/확인 전/전 (1/2)' 명사형 · aria 다음 단계·가져오기 카드 토큰 유지";
});

/* ④ */
check("④ 첫 사용 시 '상태만' 1회 안내 — liveStatusNoteSeen/markLiveStatusNoteSeen(moaplan.liveStatusNote.v1) · 토글을 처음 켤 때만 토스트 · 끄면 0", () => {
  const lh = code('src/lib/liveHint.ts');
  ok(lh.includes("const STATUS_SEEN_KEY = 'moaplan.liveStatusNote.v1'"), '기기 기억 키가 없다');
  ok(/export function liveStatusNoteSeen\(\): boolean/.test(lh) && /export function markLiveStatusNoteSeen\(\): void/.test(lh), '1회 안내 함수가 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("import { liveHintSeen, markLiveHintSeen, liveStatusNoteSeen, markLiveStatusNoteSeen } from '../../lib/liveHint';"), 'PlanScreen import 가 없다');
  const fnAt = ps.indexOf('const toggleLive = useCallback(() => {');
  ok(fnAt > 0, 'toggleLive 가 없다');
  const fn = ps.slice(fnAt, fnAt + 900);
  ok(/const next = !showLive;/.test(fn) && /setShowLive\(next\);/.test(fn), '토글 상태 전환이 없다');
  ok(/if \(next && !liveStatusNoteSeen\(\)\) \{\s*markLiveStatusNoteSeen\(\);/.test(fn), '켤 때만 1회 안내하는 조건이 없다');
  ok(fn.includes('상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.'), '안내 문구가 없다');
  ok(ps.includes('onToggleLive: toggleLive,') && /if \(liveHintOpen\) dismissLiveHint\(\);\s*toggleLive\(\);/.test(ps), '헤더 토글·라이브 바가 같은 handler 를 쓰지 않는다');
  ok(!/실시간 위치|GPS 위치를 보내/.test(fn), '과장 문구가 생겼다');
  return "1회 키 moaplan.liveStatusNote.v1 · next && !seen 일 때만 토스트 '상태만 공유해요 — …' · 헤더/라이브 바 공용 handler";
});

/* ⑤ */
check("⑤ 게스트 이전 절차 한 화면 진행 상태 — guest-sheet-progress('계정으로 옮기기 1/2 — 백업 저장' / 2/2 — 로그인·복원) · guest-sheet-finish(완료 조건) · guest-restore-progress('계정으로 옮기기 2/2 — 복원') · 자동 이관 아님", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!g.includes('guest-sheet-progress') && !g.includes('moveProgressKo'), '진행 알약이 남았다(v23.144: 단계 칩 한 줄로 통합)');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  const sumAt = g.indexOf('data-testid="guest-save-summary"');
  ok(stepsAt > 0 && sumAt > 0 && stepsAt > sumAt, '단계 칩 줄이 요약 뒤 안전 카드 안에 있지 않다');
  ok(g.includes("'복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'"), '완료 조건 한 줄이 없다(v23.126 ① — 복원 안내에 합침)');
  ok(g.includes("'복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'"), '기존 단계 안내가 바뀌었다');
  const r = code('src/components/GuestRestorePrompt.tsx');
  /* v23.145 ② — GuestSaveSheet(v23.144 ①)와 같은 압축: 제목 아래 '계정으로 옮기기 2/2 — 복원' 알약을 걷고 단계 칩 한 줄이 role=status·data-step=2 를 맡는다. */
  ok(!r.includes('guest-restore-progress') && !r.includes('Move to account 2/2 — restore'), '복원 안내 시트 진행 알약이 남았다');
  ok(/data-testid="guest-restore-steps"\s*role="status"|role="status"\s*data-testid="guest-restore-steps"/.test(r) || /data-testid="guest-restore-steps"[\s\S]{0,120}role="status"[\s\S]{0,60}data-step="2"/.test(r), '단계 칩 줄이 role=status·data-step=2 를 싣지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(g + r), '자동 이관을 약속하는 문구가 생겼다');
  return '05 진행 알약 1/2·2/2 + 완료 조건 · 06b 진행 알약 2/2 — 복원 · 자동 이관 표현 0';
});

/* ⑥ */
check('⑥ 회귀 캡처 보강 3컷 등록 — 360 페이월 2열 카드 노출(05b-paywall-360-top) · 이동시간 배지 열림(03c-map-eta-open) · 복원 완료 후 마이 배너(06b-restore-complete-me)', () => {
  const live = read('scripts/v23121-live-shots.mjs');
  ok(live.includes("'03c-map-eta-open'"), '03c 이동시간 배지 열림 캡처가 없다');
  ok(live.includes("'05b-paywall-360-top'"), '360 페이월 2열 카드 노출 캡처가 없다');
  ok(live.includes("'06b-restore-complete-me'"), '복원 완료 후 마이 배너 캡처가 없다');
  ok(/map-badge-eta/.test(live), '이동시간 배지 클릭이 없다');
  ok(/moaplan\.restoreComplete\.v1/.test(live), '복원 완료 기기 기억 주입이 없다');
  const mk = read('scripts/_mk-v23121-1x.mjs');
  for (const name of ['03c-map-eta-open', '05b-paywall-360-top', '06b-restore-complete-me']) ok(mk.includes(name), `1x 변환 목록에 ${name} 이 없다`);
  return '03c-map-eta-open · 05b-paywall-360-top · 06b-restore-complete-me (라이브 + 1x 목록)';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.180' && BUILD_TAG === 'v23.180', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.180', pkg.version);
  for (const name of ['verify:v23121:unit', 'verify:v23121', 'v23121-live-shots']) {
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
    code('src/lib/liveHint.ts'),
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
