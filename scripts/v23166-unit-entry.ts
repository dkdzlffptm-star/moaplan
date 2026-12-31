/**
 * v23.183 단위 검증 — 디자인·UI 개편 34탄 (무료·웹 범위 · 정기 회차).
 *   ① 06b 삭제 모달 카운트 실측 — '내 일정' 줄은 ownPlans/ownItems 만(예시 제외) · 예시 일정은 별도 줄 · 0곳 생략
 *      · 2단계 '삭제 를' 공백 제거 · [게스트 데이터 영구 삭제] 한 줄(whitespace-nowrap · '이전' shrink-0 px-4)
 *   ② 05b-320 부제목 대시 첫머리 정리(whitespace-nowrap '…함께 —') · 5째 칸 가운데 정렬(justify-center gap-1.5)
 *   ③ 06a 펼침 배너 — 버튼 '백업 파일 저장' 통일 · 중복 Google/나중에 버튼 제거 · '2 로그인(Google 유지 · 카카오 새 계정) → 3 복원' 카드 이동 한 줄 · 본문 1→2→3
 *   ④ 04b 진행 점 무라벨 보완 — role=img + aria-label 3상태 · 백업 띠 ::after ±6px 누름 영역
 *   ⑤ 버전 0.8.183 (v23.183) · SW moaplan-v23.183 · 검사 3종 등록 · 직전 회차 스크립트 유지
 *
 *   npm run verify:v23166:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { shortRouteGapParts } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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
check('① 06b — 카운트는 ownPlans/ownItems 만(예시 별도 줄) · 0곳 생략 · 2단계 \'삭제 를\' 공백 0 · 빨간 버튼 한 줄(whitespace-nowrap) · 이전 shrink-0 px-4', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('data-testid="delete-count-line"') && ss.includes('data-testid="delete-sample-line"'), '삭제 모달 카운트·예시 줄 testid 가 없다');
  const cAt = ss.indexOf('data-testid="delete-count-line"');
  const cBlock = ss.slice(cAt, cAt + 900);
  ok(/stats\.ownPlans > 0 && \(/.test(ss.slice(cAt - 200, cAt)), '내 일정 줄이 ownPlans > 0 조건이 아니다');
  ok(/내 일정 \$\{stats\.ownPlans\}개와 장소 \$\{stats\.ownItems\}곳이 모두 삭제돼요\./.test(cBlock), '내 일정 줄이 ownPlans/ownItems 를 쓰지 않는다');
  ok(/stats\.ownItems > 0/.test(cBlock) && /내 일정 \$\{stats\.ownPlans\}개가 모두 삭제돼요\./.test(cBlock), '장소 0곳일 때 문구 분기가 없다');
  ok(!/내 일정 \$\{stats\.plans\}개와 장소 \$\{stats\.items\}곳/.test(ss), '예시 포함 전체(plans/items)를 내 일정으로 세는 옛 문구가 남았다');
  const sAt = ss.indexOf('data-testid="delete-sample-line"');
  const sBlock = ss.slice(sAt, sAt + 700);
  ok(/stats\.samplePlans > 0 &&/.test(ss.slice(sAt - 200, sAt)), '예시 줄이 samplePlans > 0 조건이 아니다');
  ok(/예시 일정 \$\{stats\.samplePlans\}개\(장소 \$\{stats\.sampleItems\}곳\)도 함께 지워져요\./.test(sBlock), '예시 일정 별도 줄 문구가 없다');
  ok(sBlock.includes('Sample plans (${stats.samplePlans} · ${stats.sampleItems} places) are deleted too.'), '예시 줄 영문 문구가 없다');
  /* 2단계 조사 앞 공백 */
  ok(/<\/strong>\s*\{tr\('를 입력해 주세요\.', ' below\.'\)\}/.test(ss), "'삭제 를' 공백 제거(tr('를 입력해 주세요.', ' below.'))가 아니다");
  ok(!/<\/strong>\{' '\}\s*\{tr\('를 입력해 주세요\.'/.test(ss), "'삭제 를' 앞 공백이 남았다");
  /* 2단계 버튼 한 줄 */
  const bAt = ss.indexOf('data-testid="delete-confirm-btn"');
  ok(bAt > 0, 'delete-confirm-btn testid 가 없다');
  const bBlock = ss.slice(bAt - 500, bAt + 400);
  ok(/whitespace-nowrap/.test(bBlock) && /min-w-0 flex-1/.test(bBlock), '빨간 버튼이 한 줄(whitespace-nowrap · min-w-0 flex-1)이 아니다');
  ok(/btn-ghost shrink-0 px-4/.test(bBlock), "'이전' 버튼이 shrink-0 px-4 가 아니다");
  ok(!/btn-ghost flex-1[^\n]*\n[^\n]*\{tr\('이전', 'Back'\)\}/.test(ss), "옛 '이전' 버튼 flex-1 이 남았다");
  return "ownPlans/ownItems 만 · 0곳 '내 일정 N개가' · 예시 별도 줄 · '삭제를 입력해 주세요.' · 버튼 한 줄 · 이전 60px";
});

/* ② */
check("② 05b — 부제목 대시가 앞 절과 한 덩어리(whitespace-nowrap '…함께 —') · 5째 칸 가운데 정렬(justify-center gap-1.5 · col-span-2 유지)", () => {
  const pm = code('src/components/ProModal.tsx');
  const posAt = pm.indexOf('data-testid="pro-positioning"');
  const pos = pm.slice(posAt, posAt + 700);
  ok(/<span className="whitespace-nowrap">\{tr\('링크 하나로 일행과 함께', 'One link for your crew'\)\} —<\/span>\{' '\}/.test(pos), '부제목 앞 절 + 대시가 whitespace-nowrap 한 덩어리가 아니다');
  ok(/\{tr\('팀 패스는 한도 없이', 'Team Pass has no limits'\)\}/.test(pos), '부제목 뒷 절이 없다');
  ok(!/tr\(\s*'링크 하나로 일행과 함께 — 팀 패스는 한도 없이'/.test(pm), '옛 한 문자열 부제목이 남았다(대시 첫머리 줄바꿈 원인)');
  ok(/<li className="col-span-2 flex items-baseline justify-center gap-1\.5 px-1 max-\[340px\]:col-span-1 max-\[340px\]:justify-between max-\[340px\]:gap-1 min-\[341px\]:border-t min-\[341px\]:border-\[#EEF1F5\] min-\[341px\]:pt-1\.5"/.test(pm), '5째 칸이 ≥341 가운데 정렬 + ≤340 좌우 분할(v23.183 ①)이 아니다');
  const li5At = pm.indexOf('col-span-2 flex items-baseline');
  ok(/max-\[340px\]:justify-between/.test(pm.slice(li5At, li5At + 260)) && /max-\[340px\]:gap-1(?!\d)/.test(pm.slice(li5At, li5At + 260)), '5째 칸 ≤340 이 위 4행과 같은 justify-between gap-1 이 아니다');
  /* 칩 한정어 — 화면은 '직선 약'·'도보 약', aria 에 '추정' (Haiku 지적 정합 확인) */
  const p = shortRouteGapParts(0.45);
  ok(p.main === '직선 약 450m' && /^도보 약 \d+~\d+분$/.test(p.sub), `짧은 구간 칩 문구가 바뀌었다: ${JSON.stringify(p)}`);
  const rm = read('src/components/plan/RouteMap.tsx');
  ok(/추정 \$\{routeGapLabel\(seg\.km, seg\.fromTitle, seg\.toTitle\)\}/.test(rm), '구간 칩 aria 의 추정 한정어가 없다');
  ok(/실제 이동시간 아님 · 직선거리 추정\(도보 시속 4km 기준\)/.test(rm), '구간 칩 title 의 추정 설명이 없다');
  return "부제목 '…함께 —' nowrap · 5째 칸 justify-center gap-1.5 · 칩 '직선 약 450m'/'도보 약 7~8분' · aria '추정' 유지";
});

/* ③ */
check("③ 06a 펼침 배너 — 버튼 '백업 파일 저장' 통일 · 중복 Google/나중에 0 · '2 로그인(Google 유지 · 카카오 새 계정) → 3 복원' 카드 이동 한 줄 · 본문 1→2→3", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const i18n = read('src/lib/i18n.ts');
  ok(!ss.includes('data-testid="guest-warn-backup"'), '배너 중복 저장 버튼(guest-warn-backup)이 남았다(v23.183 ②)');
  ok(ss.includes("tr('백업 파일 저장', 'Save backup file')"), "카드 버튼 라벨이 '백업 파일 저장' 이 아니다");
  ok(!/tr\('백업 저장'/.test(ss), "옛 '백업 저장' 라벨이 남았다");
  ok(!ss.includes('data-testid="guest-link-google"'), '배너 중복 Google 버튼이 남았다');
  ok(!ss.includes('data-testid="guest-warn-later"'), "배너 '나중에' 버튼이 남았다");
  const nAt = ss.indexOf('data-testid="guest-warn-next"');
  ok(nAt > 0, 'guest-warn-next 안내가 없다');
  const nBlock = ss.slice(nAt - 1300, nAt + 600);
  ok(/아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인\(Google 유지 · 카카오 새 계정\) → 3 복원/.test(nBlock) && !/이어서 해요/.test(nBlock), '카드 안내 버튼 문구가 없다');
  ok(/getElementById\('me-backup-section'\)/.test(nBlock) && /\.scrollIntoView\(\{ behavior: 'smooth', block: 'center' \}\)/.test(nBlock) && /querySelector<HTMLButtonElement>\('button'\)\?\.focus\(\{ preventScroll: true \}\)/.test(nBlock), '카드로 이동하는 동작·초점 이동이 없다');
  ok(/<section id="me-backup-section" className="card p-3\.5" data-testid="me-backup-card">/.test(ss), '백업·복원 카드 id 가 없다');
  /* v23.183 ② — 절차 중복 압축: 본문은 경고 한 문장, 1→2→3 문장은 guest-warn-next 버튼 한 곳에만. */
  ok(!ss.includes('data-testid="guest-warn-login-note"') && !ss.includes('1 백업 파일 저장 먼저'), '로그인 전 안내(중복)가 남았다');
  ok(i18n.includes('ko: "이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요."'), '본문 첫 문장(시트 요약 일치)이 깨졌다');
  ok(nBlock.includes("1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원") && !i18n.includes('1 백업 파일 저장 → 2 로그인'), '1→2→3 흐름이 배너 버튼 한 곳에만 있지 않다');
  return "배너 1 백업 파일 저장 · 중복 Google/나중에 0 · 카드 이동 한 줄(카카오 포함) · 본문 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원";
});

/* ④ */
check("④ 04b 진행 점 무라벨 보완 — role=img · aria-label 3상태(차례/확인 전/확인됨) · aria-hidden 제거 · 백업 띠 ::after ±6px 누름 영역", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const barAt = hs.indexOf('data-testid="home-guest-backup-bar"');
  ok(barAt > 0, 'home-guest-backup-bar 가 없다');
  const barBlock = hs.slice(barAt - 700, barAt + 950);
  ok(/role="img"/.test(barBlock), '점 무리에 role=img 가 없다');
  ok(!/aria-hidden="true"/.test(barBlock), '점 무리에 aria-hidden 이 남았다');
  /* v23.183 ④ — 세 상태 모두 남은 단계(2 로그인 · 3 복원 남음)까지 일관되게 말한다 + title. */
  ok(/tr\('진행 3단계 중 1 백업 파일 저장 차례 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 — save a backup next · 2 sign in · 3 restore left'\)/.test(barBlock), '점 aria-label(차례) 이 없다');
  ok(/tr\('진행 3단계 중 1 백업 파일 저장 확인 전 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 backup file saved — unconfirmed · 2 sign in · 3 restore left'\)/.test(barBlock), '점 aria-label(확인 전) 이 없다');
  ok(/title=\{tr\('1 백업 파일 저장 · 2 로그인 · 3 복원', '1 save backup · 2 sign in · 3 restore'\)\}/.test(barBlock), '점 title 이 없다');
  ok(/tr\('진행 3단계 중 1 백업 파일 저장됨 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 · backup file saved · 2 sign in · 3 restore left'\)/.test(barBlock), '점 aria-label(확인됨) 이 없다');
  const nAt = hs.indexOf('data-testid="home-guest-backup-nudge"');
  const nBlock = hs.slice(nAt - 500, nAt + 100);
  ok(/after:absolute after:-inset-y-\[6px\] after:inset-x-0 after:content-\[''\]/.test(nBlock), '백업 띠 ::after 누름 영역이 없다');
  ok(/className="mt-2 flex w-full items-center gap-1 rounded-xl border border-\[#EEF1F4\] bg-\[#FBFCFD\] px-2\.5 py-1 /.test(nBlock), '백업 띠 기본 클래스(1줄 슬림)가 바뀌었다');
  return "점 무리 role=img + aria-label 3상태 · ::after ±6px 누름 띠 · 1줄 띠 클래스 유지";
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.183 (v23.183) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.183' && pkg.version === '0.8.183', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23166:unit'] === 'string', 'verify:v23166:unit 미등록');
  ok(typeof scripts['verify:v23166'] === 'string', 'verify:v23166 미등록');
  ok(typeof scripts['v23166-live-shots'] === 'string', 'v23166-live-shots 미등록');
  ok(typeof scripts['verify:v23165:unit'] === 'string' && typeof scripts['verify:v23165'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23166 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.183 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
