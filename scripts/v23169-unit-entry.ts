/**
 * v23.193 단위 검증 — 디자인·UI 개편 37탄 (무료·웹 범위 · 정기 회차).
 *   ① 04d 복원 완료 카드가 실제 복원 흐름에서도 도달하도록: 복원 완료 기록(restoreComplete)만 남아 있어도
 *      계정 사용자에게 카드를 보여 주고, [확인] 으로 닫으면 기록까지 지운다(전환 힌트는 복원 성공 때 지워짐).
 *   ② 06a 펼침 배너 절차 1→2→3 중복 압축 — 본문은 경고 한 문장만 · guest-warn-login-note 제거 ·
 *      카드 첫 줄은 '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' · 1→2→3 문장은 배너 버튼(guest-warn-next) 한 곳에만.
 *   ③ 05b 정식 결제·환불 안내 — 안드로이드 Google Play 불릿 유지 + iOS App Store 앱 내 결제 · 웹 결제 경로 추가 ·
 *      FAQ 환불 답변도 같은 경로 · 약관 불릿 수 12(5/5/2) 유지.
 *   ④ 00-home 예시 카드 2장 하단 레이아웃 통일(히어로 평문 한 줄 = 목록 카드와 같은 클래스 · 예시 배지 ml-auto 0) ·
 *      04b 진행 점 aria/title 3상태 일관(모두 '진행 3단계 중 1 …' + '2 로그인 · 3 복원 남음').
 *   ⑤ 버전 0.8.193 (v23.193) · SW moaplan-v23.193 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23169:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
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
check('① 04d 복원 완료 카드가 실제 복원 흐름에서 도달한다 — restoreComplete 만 남아도 노출 · [확인] 시 기록 삭제 · 힌트 삭제와 분리', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const restoreComplete = user\.is_guest \? null : readRestoreComplete\(\);/.test(hs), 'restoreComplete 가 offerGuestImport 에 묶여 있다(복원 성공 뒤 힌트가 지워지면 카드가 사라진다)');
  ok(/const offerGuestImport = shouldOfferGuestImport\(user, guestImportHint\) \|\| Boolean\(restoreComplete\);/.test(hs), 'offerGuestImport 가 restoreComplete 를 반영하지 않는다');
  ok(/const dismissGuestImport = \(\) => \{[\s\S]{0,400}clearRestoreComplete\(\);/.test(hs), '[확인]/닫기 가 복원 완료 기록을 지우지 않는다');
  ok(hs.includes("data-testid=\"home-guest-import-restored\"") && hs.includes('restoreComplete.plans > 0'), '복원 완료 개수 칩이 사라졌다');
  /* 복원 성공 직후에는 전환 힌트를 지운다(SettingsScreen) — 그래도 홈 카드는 restoreComplete 로 남는다. */
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/markRestoreComplete\(parts\.join\(' · '\), summary\.plans, restoredTitles\)/.test(ss), '복원 성공 기록(markRestoreComplete)이 없다');
  ok(/if \(!user\.is_guest\) \{\s*clearGuestImportHint\(\);/.test(ss), '복원 성공 뒤 전환 힌트 정리가 사라졌다');
  /* 계정 소유 복원 일정은 '공유받음' 배지가 없다(owner_id === user.id) */
  ok(/isShared=\{plan\.owner_id !== user\.id\}/.test(hs), '공유받음 배지 조건이 바뀌었다');
  return 'restoreComplete 단독 노출 · [확인] clearRestoreComplete · markRestoreComplete + clearGuestImportHint 유지';
});

/* ② */
check('② 06a 펼침 배너 절차 중복 압축 — 본문 경고 한 문장 · login-note 0 · 카드 첫 줄 순서 문장 제거 · 1→2→3 문장은 guest-warn-next 한 곳뿐', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const i18n = read('src/lib/i18n.ts');
  ok(!ss.includes('data-testid="guest-warn-login-note"'), 'guest-warn-login-note 가 남았다(배너에서 절차 반복)');
  ok(!ss.includes('1 백업 파일 저장 먼저'), '로그인 전 안내 문구가 남았다');
  ok(i18n.includes("ko: \"이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.\""), '배너 본문이 경고 한 문장이 아니다');
  ok(!/ko: "이 휴대폰의 임시 게스트 계정에만 저장돼요[^"]*1 백업 파일 저장/.test(i18n), '배너 본문에 1→2→3 절차가 남았다');
  ok(ss.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')"), '카드 첫 줄이 순서 문장을 다시 쓰지 않는다는 말로 바뀌지 않았다');
  ok(!ss.includes('게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원') && !ss.includes('게스트 일정: 백업 파일 저장 → 여기서 복원'), '카드 첫 줄에 옛 1→2→3 순서 문장이 남았다');
  const nAt = ss.indexOf('data-testid="guest-warn-next"');
  ok(nAt > 0, 'guest-warn-next 가 없다');
  const nBlock = ss.slice(nAt - 900, nAt + 900);
  ok(nBlock.includes("아래 '백업·복원'에서 — 카카오는 1→2→3") && nBlock.includes('Google은 백업 없이 1탭'), 'guest-warn-next 실서버 문구가 없다');
  ok(nBlock.includes("아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원"), 'guest-warn-next 데모 문구가 없다');
  ok(/<button/.test(nBlock) && /min-h-\[44px\]/.test(nBlock) && /bg-white/.test(nBlock), 'guest-warn-next 44px 흰 보조 버튼이 아니다');
  ok(/getElementById\('me-backup-section'\)/.test(nBlock) && /scrollIntoView/.test(nBlock) && /focus\(\{ preventScroll: true \}\)/.test(nBlock), '카드로 이동·초점 이동이 사라졌다');
  /* 배너 + 카드 영역에서 '1 백업 파일 저장 → 2 로그인' 절차 문장은 데모/실서버 두 갈래(같은 버튼)뿐 */
  const region = ss.slice(ss.indexOf('data-testid="guest-save-warning"'), ss.indexOf('data-testid="me-backup-flow"') + 400);
  const seqCount = (region.match(/카카오는 1→2→3/g) ?? []).length;
  const gCount = (region.match(/Google은 백업 없이 1탭/g) ?? []).length;
  ok(seqCount === 1 && gCount === 1, `06a 영역의 1→2→3 절차 문장이 ${seqCount}/${gCount}곳이다(1곳이어야 한다)`);
  ok(ss.includes("tr('데모에서는 계정 연결이 꺼져 있어요', 'Linking is off in this demo')"), '데모 고지가 없다');
  /* 카드의 1→2→3 번호 버튼은 그대로 */
  ok(/data-testid="me-backup-export"[\s\S]{0,400}tr\('백업 파일 저장', 'Save backup file'\)/.test(ss), '카드 1단계 버튼이 없다');
  ok(/data-testid="me-restore-file"/.test(ss) && /data-step=\{dataMode === 'supabase' \? '3' : '2'\}/.test(ss), '카드 복원 버튼 단계가 바뀌었다');
  return '본문 경고 한 문장 · login-note 0 · 카드 첫 줄 순서 문장 제거 · guest-warn-next 1곳에만 1→2→3';
});

/* ③ */
check("③ 05b 정식 결제·환불 — Google Play 불릿 유지 + iOS App Store 앱 내 결제 · 웹 결제(고객센터 환불) 추가 · FAQ 동일 · 불릿 12(5/5/2) 유지", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes("tr('안드로이드', 'Android')") && pm.includes("tr('는 Google Play에서, ', ' handles payment and refunds through Google Play, ')"), '안드로이드 Google Play 불릿이 바뀌었다');
  ok(pm.includes("tr('아이폰 앱', 'the iPhone app')") && pm.includes("tr('은 App Store에서 결제와 환불을 처리해요. ', ' through the App Store. ')") && pm.includes("tr('은 웹에서 결제하고 환불은 고객센터로 요청해요.', ' pays on the web; refunds go through the help center.')"), 'iOS App Store · 웹 결제 경로 문장이 없다');
  ok(pm.includes(' handles payment and refunds through Google Play, ') && pm.includes(' through the App Store. ') && pm.includes(' pays on the web; refunds go through the help center.'), '영문 iOS·웹 경로 문장이 없다');
  /* 약관 불릿 수 계약 유지: 3 묶음 5/5/2 = 12 */
  const termsAt = pm.indexOf('data-testid="pro-terms-groups"');
  const termsBlock = pm.slice(termsAt, pm.indexOf('</details>', termsAt));
  const liCount = (termsBlock.match(/<li>/g) ?? []).length;
  ok(liCount === 12, `약관 불릿이 ${liCount}개다(12 유지)`);
  const g1 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-now"'), termsBlock.indexOf('data-testid="pro-terms-group-after"'));
  const g2 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-after"'), termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  const g3 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  ok((g1.match(/<li>/g) ?? []).length === 5 && (g2.match(/<li>/g) ?? []).length === 5 && (g3.match(/<li>/g) ?? []).length === 2, '약관 묶음이 5/5/2 가 아니다');
  ok(g2.includes('은 App Store에서 결제와 환불을 처리해요.'), '새 문장이 정식 출시 후 묶음(플랫폼 결제) 안에 없다');
  /* 무료 원칙·정식 출시 전 고지 유지 */
  ok(pm.includes("실결제 없이 이 기기에서만 30일 체험해요.") && pm.includes("웹앱이라 스토어 결제는 아직 없어요."), '베타 무료 원칙 불릿이 깨졌다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('아이폰 앱은 App Store에서 결제·환불하며, 웹은 웹에서 결제하고 환불은 고객센터로 요청해요.'), 'FAQ 환불 답변에 iOS·웹 경로가 없다');
  ok(ss.includes('the iPhone app pays and refunds through the App Store') && ss.includes('on the web you pay on the web and request refunds through the help center'), 'FAQ 영문 환불 답변이 없다');
  return `Android + iOS(App Store 앱 내 결제) + 웹(웹 결제 · 고객센터 환불) · 불릿 ${liCount}(5/5/2) · FAQ 동일`;
});

/* ④ */
check('④ 00-home 예시 카드 2장 하단 통일 · 04b 진행 점 aria/title 3상태 일관', () => {
  const hs = code('src/components/HomeScreen.tsx');
  /* 히어로 하단: 흰 상자(rounded-box bg-white/80 ring-1 ring-white) 제거 → 목록 카드와 같은 평문 한 줄 */
  ok(!/rounded-box bg-white\/80 px-3 py-2[^\n]*text-ink-soft[^\n]*ring-1 ring-white/.test(hs), '히어로 하단 흰 상자가 남았다');
  ok(hs.includes('mt-2.5 mr-[100px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1'), '히어로 하단 메타 줄이 목록 카드와 같은 규칙이 아니다');
  ok(hs.includes('mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 pr-[48px] text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1'), '목록 카드 메타 줄 규칙이 바뀌었다');
  ok(!/ml-auto \$\{EXAMPLE_BADGE_CLASS\}/.test(hs), "히어로 '예시' 배지가 아직 오른쪽 끝(ml-auto)에 있다");
  /* v23.193 ③ — 목록 카드도 히어로와 같은 파란 MapPin(11 · aria-hidden)으로 장소 수를 표시한다. */
  ok((hs.match(/<MapPin size=\{11\} className="shrink-0 text-brand" aria-hidden="true" \/>/g) ?? []).length >= 2, '히어로·목록 카드 핀 아이콘 크기(11 · aria-hidden)가 다르다');
  /* 04b 진행 점 — 3상태 모두 남은 단계까지 말한다 */
  const barAt = hs.indexOf('data-testid="home-guest-backup-bar"');
  const barBlock = hs.slice(barAt - 200, barAt + 1200);
  ok(/title=\{tr\('1 백업 파일 저장 · 2 로그인 · 3 복원', '1 save backup · 2 sign in · 3 restore'\)\}/.test(barBlock), '점 무리 title 이 없다');
  ok(barBlock.includes("tr('진행 3단계 중 1 백업 파일 저장 차례 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 — save a backup next · 2 sign in · 3 restore left')"), '차례 aria 가 남은 단계를 말하지 않는다');
  ok(barBlock.includes("tr('진행 3단계 중 1 백업 파일 저장 확인 전 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 backup file saved — unconfirmed · 2 sign in · 3 restore left')"), '확인 전 aria 가 남은 단계를 말하지 않는다');
  ok(barBlock.includes("tr('진행 3단계 중 1 백업 파일 저장됨 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 · backup file saved · 2 sign in · 3 restore left')"), '확인됨 aria 가 바뀌었다');
  return '히어로 하단 = 목록 카드 평문 한 줄(흰 상자 0 · ml-auto 0) · 점 aria 3상태 + title';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.193 (v23.193) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.193' && pkg.version === '0.8.193', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23169:unit'] === 'string', 'verify:v23169:unit 미등록');
  ok(typeof scripts['verify:v23169'] === 'string', 'verify:v23169 미등록');
  ok(typeof scripts['v23169-live-shots'] === 'string', 'v23169-live-shots 미등록');
  ok(typeof scripts['verify:v23168:unit'] === 'string' && typeof scripts['verify:v23168'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23169 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.193 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
