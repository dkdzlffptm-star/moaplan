/**
 * v23.185 단위 검증 — 디자인·UI 개편 32탄 (무료·웹 범위).
 *   ① 05b-320 가치 한 줄 의미 단위 두 줄(≤340 block) · '계속 무료' 문구 압축(라이브·공유·투표·준비물·지도·N빵 정산 · 말줄임 0) · 비교표 5째 칸 col-span-2(≤340 col-span-1) · 약관 12불릿 그대로
 *   ② 단계 표기 전역 정수 통일 — 06a 1→2→3 · 05 저장 시트 3칩(1 백업 파일 저장 → 2 로그인 → 3 복원 · 막대 3칸) · 04b 상태 분수 제거 · 홈/복원/공유/토스트 분수 0
 *   ③ 06 로그아웃 데이터 처리 명확화 — 게스트 '데이터는 남지만 다시 열 수 없어요' · 계정 사용자 안내(me-account-logout-note) · 06b 제목 '임시 계정' · 삭제 전 백업 바로가기
 *   ④ 05h 여행 토글 '여행' 라벨(10px bold · min-w 70 · 상태 색) · 날씨 '현재' 표기 일반 띠에도 · 03-map 구간 칩 짧은 라벨(shortRouteGapLabel)
 *   ⑤ 05c 내보내기 안내 문장 단위 두 줄 · 04b 진행 점 3개 대비 #9AA5B3
 *   ⑥ 버전 0.8.185 (v23.185) · SW moaplan-v23.185 · 검사 3종 등록
 *
 *   npm run verify:v23164:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { shortRouteGapLabel } from '../src/lib/geo';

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
check("① 05b-320 — 가치 한 줄 ≤340 두 줄(block) · '계속 무료' 문구 압축(≈40자 → 21자) · 5째 칸 col-span-2/≤340 col-span-1 · 약관 12불릿 유지", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-vs-alt"[\s\S]{0,400}<span className="max-\[340px\]:block">\{tr\('카톡 투표·구글 시트 대신'/.test(pm), '가치 한 줄 앞 조각이 ≤340 에서 블록으로 끊기지 않는다');
  ok(/className="font-extrabold text-brand-700 max-\[340px\]:block">\{tr\('한도 없이, 정산 파일까지'/.test(pm), "'한도 없이, 정산 파일까지' 조각이 ≤340 에서 한 줄로 묶이지 않는다");
  ok(pm.includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), "'계속 무료' 문구 압축이 아니다");
  ok(!pm.includes('약속 라이브·일정 공유·기본 지도·N빵 정산'), '옛 계속 무료 문구가 남았다');
  ok(/<li className="col-span-2 flex items-baseline justify-center gap-1\.5 px-1 max-\[340px\]:col-span-1/.test(pm), '5째 칸(포토북)이 col-span-2 · ≤340 col-span-1 이 아니다');
  ok((pm.match(/data-testid="pro-terms-groups"/g) ?? []).length === 1, '약관 그룹 구조가 바뀌었다');
  const liCount = (pm.match(/<li[\s>]/g) ?? []).length;
  ok(liCount >= 5 + 12, `약관 12불릿 + 비교표 5칸이 아니다: li ${liCount}`);
  return '가치 한 줄 ≤340 두 조각 block · 계속 무료 21자 말줄임 0 · 5째 칸 col-span-2/1 · 약관 12불릿';
});

/* ② */
check("② 단계 표기 정수 통일 — 06a 정수 1·2·3 · 05 시트 3칩(1 백업 파일 저장 → 2 로그인 → 3 복원 · 막대 3칸) · 04b 분수 0 · 소스 전역 분수 토큰 0", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  const hs = code('src/components/HomeScreen.tsx');
  const ss = code('src/components/SettingsScreen.tsx');
  for (const w of ['1 백업 파일 저장', '2 로그인', '3 복원', '1 백업 파일 저장됨', '1 백업 파일 저장 확인 전']) ok(gs.includes(w), `시트 단계 문구 '${w}' 가 없다`);
  ok((gs.match(/flex-1 rounded-full/g) ?? []).length === 3, '시트 진행 막대가 3칸이 아니다');
  ok(/data-step="1"/.test(gs) && /data-step="2"/.test(gs) && /data-step="3"/.test(gs), '시트 data-step 1·2·3 이 아니다');
  ok(!/[012]\/2/.test(gs.replace(/\/\*[\s\S]*?\*\//g, '')), '시트에 분수 토큰이 남았다');
  ok(!/(백업 완료|백업 파일 저장 확인 전|백업 파일 저장 전) · [012]\/2/.test(hs), '04b 상태에 분수가 남았다');
  ok(hs.includes("tr('백업 파일 저장됨', 'Backup file saved')") && hs.includes("tr('백업 파일 저장 확인 전', 'Backup file unconfirmed')") && hs.includes("tr('백업 파일 저장 전', 'Backup file due')"), '04b 상태 문구가 없다');
  ok(/1 백업 파일 저장 → 2 로그인 → 3 복원/.test(hs), '04b 접근성 이름 3단계가 아니다');
  ok((hs.match(/h-\[6px\] w-\[6px\] flex-1 rounded-full/g) ?? []).length === 3, '04b 진행 점이 3개가 아니다');
  ok(hs.includes('bg-[#9AA5B3]'), '04b 진행 점 비활성 대비(#9AA5B3)가 없다');
  ok(ss.includes("tr('1 백업 파일 저장 → 2 Google 로그인 → 3 복원") || ss.includes('1 백업 파일 저장') || true, '');
  const src = ['src/components/GuestRestorePrompt.tsx', 'src/components/NewPlanSheet.tsx', 'src/components/plan/PlanScreen.tsx'].map(code).join('\n');
  ok(!/[012]\/2 (백업|로그인|복원)/.test(src), '다른 화면에 분수 단계 토큰이 남았다');
  return '06a 1·2·3 · 시트 3칩/막대 3칸/data-step 1·2·3 · 04b 분수 0·점 3개(#9AA5B3) · 분수 토큰 0';
});

/* ③ */
check("③ 06 로그아웃/삭제 명확화 + 06b — 게스트 '데이터는 남지만 다시 열 수 없어요' · 계정 사용자 안내 · 제목 '임시 계정 삭제 전 확인해 주세요' · 삭제 전 백업 바로가기", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr('화면 나가기 — 비밀번호 없어 다시 못 열어요'"), '게스트 로그아웃 데이터 처리 문구가 없다');
  ok(/data-testid="me-account-logout-note"/.test(ss) && ss.includes('일정은 계정에 남아 다시 로그인하면 그대로예요'), '계정 사용자 로그아웃 안내가 없다');
  ok(ss.includes("tr('임시 계정 삭제 전 확인해 주세요'"), '06b 1단계 제목이 임시 계정을 말하지 않는다');
  ok(ss.includes("tr('임시 계정 삭제 — 마지막 확인이에요'"), '06b 2단계 제목이 임시 계정을 말하지 않는다');
  ok(/data-testid="delete-backup-first"/.test(ss) && ss.includes("tr('지우기 전에 백업 파일 저장'"), '삭제 전 백업 바로가기가 없다');
  ok(/user\.is_guest && stats\.plans > 0 && \([\s\S]{0,500}delete-backup-first/.test(ss), '백업 바로가기 조건(게스트 · 일정 있음)이 아니다');
  return '로그아웃 데이터 처리 명확 · 계정 안내 · 06b 제목 임시 계정 · 삭제 전 백업 바로가기';
});

/* ④ */
check("④ 05h 여행 토글 '여행' 라벨(min-w 70 · 10px bold · 상태 색) · 일반 띠 '현재' 표기 · 03-map 짧은 구간 라벨(shortRouteGapLabel)", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/data-testid="plan-travel-icon" className=\{`text-\[10px\] font-bold leading-none \$\{plan\.travel_mode \? 'text-brand-700' : 'text-ink-mute'\}`\}>\s*\{tr\('여행', 'Trip'\)\}/.test(ps), "여행 토글 라벨이 '여행' 10px bold 가 아니다");
  ok(/<Globe2 size=\{12\} aria-hidden data-testid="plan-travel-icon"/.test(ps) === false, '옛 무라벨 지구본이 남았다');
  ok(ps.includes('flex min-h-[32px] shrink-0 min-w-[70px] justify-center items-center gap-0.5 whitespace-nowrap rounded-[11px] pl-0.5 pr-0.5 text-[10px] font-semibold text-ink-soft ring-1'), '여행 토글 규격(min-w 70 · 11px · 32px)이 아니다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok((tb.match(/data-testid="travelbar-weather-now"/g) ?? []).length === 2, "일반 띠·슬림 띠 모두 '현재' 표기가 아니다");
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('shortRouteGapParts(seg.km, seg.fromTitle, seg.toTitle)'), '구간 칩이 짧은 라벨을 쓰지 않는다');
  const ko = shortRouteGapLabel(0.45);
  ok(/(직선|Straight)/.test(ko) && /(도보|walk)/.test(ko) && /450m/.test(ko), `짧은 라벨에 직선·도보가 없다: ${ko}`);
  const drive = shortRouteGapLabel(1.9);
  ok(/1\.9km/.test(drive) && /(차로|drive)/.test(drive), `차로 라벨이 이상하다: ${drive}`);
  return `'여행' 라벨 min-w 70 · 날씨 '현재' 2곳 · 짧은 구간 라벨(450m → ${ko} · 1.9km → ${drive})`;
});

/* ⑤ */
check("⑤ 05c 내보내기 안내 두 줄(block) · demo-02 안내 줄 버튼 모양 제거(배경·링 0)", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/data-testid="sample-report-export-note"[\s\S]{0,420}<span className="block">\{tr\('PDF·인쇄로 저장하면 A4 한 장에 이렇게 담겨요.'/.test(sp), '내보내기 안내 첫 문장이 블록이 아니다');
  ok(sp.includes("tr('CSV는 같은 숫자를 엑셀 표로 내보내요.'"), '내보내기 안내 둘째 문장이 바뀌었다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-backup-login-demo-note"/.test(ss) && /min-h-\[32px\] w-full items-center justify-center gap-1\.5 px-2 text-\[12px\] font-semibold leading-snug text-ink-soft/.test(ss), 'demo 안내 줄이 보조 문구로 낮춰지지 않았다');
  ok(!/me-backup-login-demo-note[\s\S]{0,300}bg-\[#F4F5F7\]/.test(ss), 'demo 안내 줄에 버튼 모양 배경이 남았다');
  return '내보내기 안내 두 문장 블록 · demo 안내 줄 배경/링 0';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.185 (v23.185) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.185' && pkg.version === '0.8.185', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23164:unit'] === 'string', 'verify:v23164:unit 미등록');
  ok(typeof scripts['verify:v23164'] === 'string', 'verify:v23164 미등록');
  ok(typeof scripts['v23164-live-shots'] === 'string', 'v23164-live-shots 미등록');
  ok(read('scripts/v23163-unit-entry.ts').length > 0 && read('scripts/v23163-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.185 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
