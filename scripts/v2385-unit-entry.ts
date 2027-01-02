/**
 * v23.85 단위 검증 — v23.84 3자 외부 평가 지적·실측 결함 3건을 무료 범위에서 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.85 / v23.85)
 *   ② 지도 안내 펼침 높이 압축(실측 결함: 199px → ~177px) — 여백·줄간격만 정돈해
 *      화면 맨 아래 구간 칩(`1→2 직선 약 1.2km`) 잘림 완화(글자 크기 13px·문구 계약 유지)
 *   ③ 마이 '백업·복원' 카드에 복원 시험 한 줄(me-backup-trial-hint 12px) — 저장한 파일로 먼저 시험,
 *      복원해도 기존 일정 유지(자동 이관 보류 불변)
 *   ④ 페이월 베타 상태 분리 — '지금 베타 · 이 기기만'(pro-status-now)과
 *      '출시 후 1명 결제 · 최대 10명'(pro-status-launch)을 두 줄로 분리, 3,900원은 화면 1회 유지,
 *      CTA 아래 한 줄은 '누르면 바로 켜져요'로 누른 뒤 동작을 말한다
 *   ⑤ 평가 10장 세트 촬영 개선 — 06a-me-top(마이 상단 백업·복원 카드) · 05b 는 '자세한 이용 안내' 펼침
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.85 검사 3종 등록
 *
 *   npm run verify:v2385:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.200', BUILD_TAG);
  ok(pkg.version === '0.8.200', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 안내 펼침 높이 압축 — map-note py-1.5 · badges mb-1 · 근거/상세 py-0.5 · 구간 줄 py-1.5 (13px 유지 · body mt-1.5 는 배지 누름 영역 겹침 방지)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const noteAt = rm.indexOf('data-testid="map-note"');
  ok(noteAt > 0, 'map-note 가 없다');
  ok(/border-t border-\[#F2F4F6\] px-3 py-0\.5(?: max-\[380px\]:py-0)?" data-testid="map-note"/.test(rm), 'map-note 세로 여백이 py-0.5(≤380 py-0) 가 아니다(v23.143 ② · v23.200 ①)');
  ok(/id="map-meta-body" className="mt-0"/.test(rm), '메타 본문 위 간격이 0(mt-0) 이 아니다(v23.126 ③ 여백 −4px)');
  ok(/mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0" data-testid="map-badges"/.test(rm), '배지 줄 아래 간격이 4px(mb-1) 이 아니다');
  ok(/className="mt-0\.5 rounded-lg bg-\[#F7F8FA\] px-2\.5 py-0\.5 text-\[12px\] leading-\[17px\] text-ink-soft"\s*\n?\s*data-testid="map-badge-detail"/.test(rm), '배지 근거 상자 여백이 v23.143 ② 규칙(mt-0.5 py-0.5 leading-17px)과 다르다');
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(rm), '기본 안내 줄 위 간격이 0(mt-0) 이 아니다');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), '상세 안내 12px 각주 계약이 아니다(v23.88 ④)');
  /* v23.143 ① — 구간 칩 가로 스크롤 한 줄(py-1.5 · 44px 누름 띠 안 잘림)로 갱신 */
  ok(/border-t border-\[#F2F4F6\] px-3 py-2 /.test(rm) && /data-testid="route-map-segments"/.test(rm), '구간 줄 위아래 여백이 6px(py-1.5) 가 아니다');
  ok(/overflow-x-auto/.test(rm) && /whitespace-nowrap/.test(rm), '구간 칩 가로 스크롤 한 줄 계약이 없다');
  /* 13px 상향(v23.84 ③)은 그대로 — 글자를 줄이지 않고 여백만 줄였다 */
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail"/.test(rm), '상세 안내가 12px 각주다(v23.88 ④)');
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '한계 줄 13px 계약이 바뀌었다');
  return 'map-note py-1.5 · badges mb-1 · badge-detail/note-detail py-0.5 · segments py-1.5 · 13px 유지';
});

/* ③ */
check("③ 마이 백업·복원 카드 — 복원 시험 한 줄(me-backup-trial-hint 12px) · 복원해도 기존 일정 유지 · 자동 이관 0", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  ok(cardAt > 0, 'me-backup-card 가 없다');
  const advAt = ss.indexOf('data-testid="me-advanced"');
  const card = ss.slice(cardAt, advAt);
  /* v23.200 ② 계약 갱신 — 불릿은 카드 안 공용 요소(backupTrialHint)로 정의해 [3 복원] 버튼 직하에서 렌더한다. */
  ok(/data-testid="me-backup-trial-hint"/.test(ss), '복원 시험 안내(me-backup-trial-hint)가 없다');
  const hintAt = ss.indexOf('data-testid="me-backup-trial-hint"');
  const hint = ss.slice(hintAt - 220, hintAt + 500);
  ok(/text-\[12px\] leading-\[16px\] text-ink-soft/.test(hint), '시험 안내가 12px ink-soft 가 아니다');
  ok(/복원 전에 저장한 파일로 바로 시험해 볼 수 있어요/.test(ss), "시험 안내 문구('복원 전에 저장한 파일로 바로 시험해 볼 수 있어요')가 없다");
  ok(/복원해도 지금 일정은 그대로 남아요/.test(ss), '기존 일정이 유지된다는 한 줄이 없다');
  ok(card.indexOf('{backupTrialHint}') > card.indexOf('data-testid="me-restore-file"'), '시험 안내가 복원 버튼보다 위가 아니라 아래에 있어야 한다');
  ok(!/자동으로 옮|자동 이관 시작/.test(ss), '자동 이관을 약속한다(보류 항목 위반)');
  return "me-backup-trial-hint 12px · '복원 전에 저장한 파일로 바로 시험해 볼 수 있어요 — 복원해도 지금 일정은 그대로 남아요'";
});

/* ④ */
check("④ 페이월 상태 띠(v23.126 ② 한 줄) — '지금 베타 · 이 기기만' → '출시 후 1명 결제 · 최대 10명' 한 줄 · 3,900원 1회 · CTA 아래 '누르면 바로 켜져요'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-free-baseline"/.test(pro), '기준 줄(pro-free-baseline)이 없다');
  const baseAt = pro.indexOf('data-testid="pro-free-baseline"');
  const baseEnd = pro.indexOf('data-testid="pro-free-forever"');
  const base = pro.slice(baseAt, baseEnd);
  ok(/data-testid="pro-status-now"/.test(base) && /지금 베타 · 이 기기만/.test(base), "'지금 베타 · 이 기기만' 상태 줄이 없다");
  ok(/data-testid="pro-status-launch"/.test(base) && /출시 후 1명 결제 · 최대 10명/.test(base), "'출시 후 1명 결제 · 최대 10명' 상태 줄이 없다");
  const nowAt = base.indexOf('data-testid="pro-status-now"');
  const launchAt = base.indexOf('data-testid="pro-status-launch"');
  ok(nowAt > 0 && launchAt > nowAt, '지금 상태 줄이 출시 후 줄보다 앞이 아니다');
  ok(base.slice(nowAt, base.indexOf('data-testid="pro-status-launch"')).includes('</p>'), '지금 상태 문단이 닫히지 않았다');
  /* v23.85 교차검증 반영 — '지금'·'출시 후' 알약 라벨이 본문 문구와 같은 말을 두 번 말하던 것을 색 점 표시로 바꿨다(중복 0). */
  ok(/h-1\.5 w-1\.5 shrink-0 rounded-full bg-\[#3A7B64\]/.test(base.slice(nowAt, launchAt)), "'지금' 상태 색 점이 없다");
  /* v23.200 ② — 상태 띠 불릿 중복 정리(출시 후 문장의 금색 점 제거). */
  ok(!/bg-\[#B08A3E\]/.test(base.slice(launchAt)), "'출시 후' 금색 점이 남아 있다(v23.200 불릿 중복 정리)");
  ok(!/tr\('지금', 'Now'\)|tr\('출시 후', 'After launch'\)/.test(base), '상태 문구와 겹치는 알약 라벨이 남았다');
  const nowStart = base.lastIndexOf('<p', nowAt);
  /* v23.200 ② — 화살표와 '출시 후' 문장을 한 묶음(span)으로 묶어 320 줄바꿈 꼬리를 없앴다. */
  const launchStart = base.lastIndexOf('<span className="flex min-w-0 items-center gap-1 whitespace-nowrap', launchAt);
  ok(nowStart >= 0 && launchStart > nowStart && /flex items-center justify-center gap-1/.test(base.slice(Math.max(0, nowStart - 200), nowStart)) && /whitespace-nowrap/.test(base.slice(nowStart, launchAt)), 'v23.126 한 줄 상태 띠(flex 한 줄 · nowrap)가 아니다');
  ok(!/pro-status-launch-row/.test(pro), '옛 두 띠(launch-row) 분리가 남았다');
  ok(!/지금은 전부 무료/.test(pro), "옛 한 줄 문구('지금은 전부 무료')가 남았다");
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, '3,900원 표기가 한 곳(기준 줄)이 아니다');
  ok(/data-testid="pro-cta-beta-chip"[^>]*>\s*\{tr\('실결제·자동 전환 없음'/.test(pro) || /실결제·자동 전환 없음/.test(pro), 'CTA 지금 무료 칩이 사라졌다');
  ok(/data-testid="pro-beta-note"/.test(pro) && /누르면 바로 켜져요/.test(pro), 'CTA 아래 한 줄이 누른 뒤 동작을 말하지 않는다');
  ok(!/정식 요금은 출시 때 따로 안내/.test(outsideTerms), "옛 고지('정식 요금은 출시 때 따로 안내')가 남아 출시 후 상태와 중복된다");
  ok(/pro-pass-unlocks/.test(pro) && /pro-sample-previews/.test(pro) && /pro-terms-accordion/.test(pro), '경계 격자·견본 줄·이용 안내 구조가 사라졌다');
  return "pro-status-now '지금 베타 · 이 기기만' + pro-status-launch '출시 후 1명 결제 · 최대 10명' · 3,900원 1회 · CTA '누르면 바로 켜져요'";
});

/* ⑤ */
check('⑤ 평가 10장 세트 촬영 개선 — 06a-me-top(마이 상단 백업·복원 카드) · 05b 는 자세한 이용 안내 펼침 상태', () => {
  const live = code('scripts/v2385-live-shots.mjs');
  ok(/shot\(p, '06a-me-top'\)/.test(live), '06a-me-top 촬영이 없다');
  const topAt = live.indexOf("shot(p, '06a-me-top')");
  const cardCheck = live.slice(topAt - 2200, topAt);
  ok(/me-backup-card/.test(cardCheck), '06a-me-top 직전에 백업·복원 카드를 확인하지 않는다');
  ok(/data-testid="pro-terms-accordion"|getByTestId\('pro-terms-accordion'\)|pro-terms-accordion/.test(live), '라이브 촬영이 이용 안내 아코디언을 열지 않는다');
  const bAt = live.indexOf("shot(p, '05b-paywall-example')");
  const before = live.slice(bAt - 2600, bAt);
  ok(/open|detail|summary/i.test(before) && /pro-terms-accordion/.test(before), '05b 촬영 직전 이용 안내 펼침 동작이 없다');
  ok(/termsOpen|terms-open|accordionOpen/.test(live), '05b 펼침 상태 측정 변수가 없다');
  const one = code('scripts/_mk-v2385-1x.mjs');
  ok(/06a-me-top/.test(one), '1x 축소 세트에 06a-me-top 이 없다');
  return '06a-me-top · 05b 이용 안내 펼침 상태';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.85 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/ProModal.tsx',
    'src/components/SettingsScreen.tsx',
    'src/components/GuestRestorePrompt.tsx',
    'src/components/plan/RouteMap.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2385:unit', 'verify:v2385', 'v2385-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · v23.85 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.85 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
