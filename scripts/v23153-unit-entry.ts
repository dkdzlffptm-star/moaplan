/**
 * v23.195 단위 검증 — 디자인·UI 개편 21탄 (무료·웹 범위).
 *   ① 05h 지도 1곳(구간 0개) 상태 분기 — 도크 문구 '구간 길찾기는 2곳부터' · 알약은 보조 톤(흰 바탕·브랜드 글자)
 *      '구글맵에서 열기'(data-single=true · 36px) · 2곳 이상일 때만 '구간 탭 시 길찾기' + 브랜드 채움 알약.
 *      해외 알약 단서 — 구간 있음(해외)은 '구글맵 길찾기', 국내는 '외부 지도 길찾기' 그대로 · aria/title 도 분기.
 *   ② 05 페이월 가치 한 줄 위치·서사 — pro-vs-alt 를 기본(접힘) 화면(격자 아래 · 계속 무료 위)으로 되살렸다.
 *      중복 베타 고지 두 줄(CTA 아래 '30일 뒤 자동으로 무료 플랜으로 돌아가요' · 푸터 아이폰 웹앱 체험 힌트)을
 *      접힘 화면에서 걷고, 두 사실은 약관 12사실(글자 그대로)에만 남긴다. 용어 '오프라인 팩' 통일(접힘 격자).
 *   ③ 06a 마이 백업·복원 카드 위계 — 게스트인 동안은 백업 파일 저장 전·후 모두 '백업 파일 저장'이 주 버튼(1단계),
 *      로그인 계정(게스트 이전 포함)에서만 '백업 파일에서 복원'이 주 버튼(3단계) — data-backup-primary=save|restore.
 *   ④ 버전·서비스 워커 표기 일치(0.8.195 / v23.195) · 검사 3종 등록(verify:v23153:unit · verify:v23153 · v23153-live-shots)
 *
 *   npm run verify:v23153:unit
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
check("① 05h 지도 1곳(구간 0개) 상태 분기 — 도크 '구간 길찾기는 2곳부터' · 알약 보조 톤 '구글맵에서 열기'(data-single) · 2곳 이상만 '구간 탭 시 길찾기' + 브랜드 알약 · 해외 '구글맵 길찾기' 단서", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const singlePlace = segments\.length === 0;/.test(rm), 'singlePlace(구간 0개) 판정이 없다');
  ok(/singlePlace \? trText\('구간 길찾기는 2곳부터', 'Leg directions from 2 places'\) : activeLeg \? trText\('강조 중 · 한 번 더 누르면 길찾기'[\s\S]{0,140}?: trText\('구간 칩 두 번 탭 시 길찾기', 'tap a leg chip twice for directions'\)/.test(rm), '도크 문구가 1곳/2곳 이상으로 분기하지 않는다(구간 강조 분기 포함)');
  ok(/singlePlace\s*\?\s*trText\('구글맵에서 이 장소 열기 — 무료 · 새 창'/.test(rm), '1곳 알약 aria 가 장소 열기로 바뀌지 않았다');
  ok(/overseas\s*\?\s*trText\(\s*`Day 전체\(첫 장소 → 마지막, 경유지 포함\) 구글맵 길찾기 열기/.test(rm), '해외 구간 있음 알약 aria 에 구글맵 단서가 없다');
  ok(/trText\(\s*`Day 전체\(첫 장소 → 마지막, 경유지 포함\) 외부 지도 앱 길찾기 열기 — 무료 · 새 창/.test(rm) && /Open the whole day \(first → last, with stops\) in a map app — free · new tab/.test(rm), '국내 알약 aria 가 바뀌었다');
  ok(/data-single=\{singlePlace \? 'true' : 'false'\}/.test(rm) && /data-overseas=\{overseas \? 'true' : 'false'\}/.test(rm), '알약 data-single/data-overseas 속성이 없다');
  ok(/singlePlace\s*\?\s*'bg-white text-brand-700 ring-1 ring-\[#D6E4FA\] shadow-\[0_1px_2px_rgba\(17,24,39,0\.05\)\] active:bg-brand-50'\s*:\s*'bg-brand-600 text-white shadow-\[0_4px_10px_rgba\(27,107,232,0\.25\)\] active:bg-brand-700'/.test(rm), '1곳 보조 톤 / 2곳 이상 브랜드 채움 분기가 다르다');
  ok(/singlePlace \? trText\('구글맵에서 열기', 'Open in Google Maps'\) : overseas \? trText\('하루 전체 구글맵', 'Whole day in Google Maps'\) : trText\('외부 지도 길찾기', 'Map app directions'\)/.test(rm), '알약 라벨(1곳·해외·국내)이 다르다');
  ok(/min-h-\[36px\]/.test(rm.slice(rm.indexOf('data-testid="map-external-directions"'), rm.indexOf('data-testid="map-external-directions"') + 5400)), '알약 36px 높이가 바뀌었다');
  ok(/장소 1곳 · 구간 길찾기는 2곳부터 · 이동시간은 직선거리 환산 어림값/.test(rm), '1곳 한계 줄 title 이 없다');
  const chk = read('scripts/v23153-check.mjs');
  ok(chk.includes('map-external-directions') && chk.includes('구간 길찾기는 2곳부터') && chk.includes('구글맵에서 열기') && chk.includes('구글맵 길찾기'), '화면 검사가 1곳 분기·해외 단서를 확인하지 않는다');
  return "1곳 '구간 길찾기는 2곳부터' + 보조 알약 '구글맵에서 열기'(data-single=true) · 2곳 이상 '구간 탭 시 길찾기' + 브랜드 알약(해외 '구글맵 길찾기' · 국내 '외부 지도 길찾기') · 36px";
});

/* ② */
check("② 05 페이월 가치 한 줄·서사 — pro-vs-alt 기본(접힘) 화면(격자 아래·계속 무료 위) 복원 · 중복 베타 고지 2줄(pro-cta-after·pro-iphone-webapp-hint) 접힘에서 제거 · 약관 12사실 그대로 · '오프라인 팩' 통일", () => {
  const pro = code('src/components/ProModal.tsx');
  const detailsAt = pro.indexOf('<details');
  const detailsEnd = pro.indexOf('</details>', detailsAt);
  const inside = pro.slice(detailsAt, detailsEnd);
  const outside = pro.slice(0, detailsAt) + pro.slice(detailsEnd);
  ok(detailsAt > 0 && detailsEnd > detailsAt, 'pro-terms-accordion details 가 없다');
  ok((pro.match(/<details/g) ?? []).length === 1, 'details 가 1개가 아니다');
  const iUnlocks = outside.indexOf('data-testid="pro-pass-unlocks"');
  const iVs = outside.indexOf('data-testid="pro-vs-alt"');
  const iFree = outside.indexOf('data-testid="pro-pass-free-box"');
  ok(iUnlocks > 0 && iVs > iUnlocks && iVs < iFree, '가치 한 줄이 기본(접힘) 화면 격자 아래 · 계속 무료 위에 없다');
  ok(!/data-testid="pro-vs-alt"/.test(inside), '가치 한 줄이 접이식 안에도 남아 있다(중복)');
  const block = outside.slice(iVs - 700, iVs + 420);
  ok(/tr\('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets'\)/.test(block), '가치 한 줄 앞 문구가 다르다');
  ok(/tr\('한도 없이, 정산 파일까지', 'no limits, settlement files'\)/.test(block), '가치 한 줄 강조 문구가 다르다');
  ok(/className="mt-0\.5 px-1 text-\[12px\] leading-4 text-ink-soft" data-testid="pro-vs-alt"/.test(outside), '가치 한 줄 12px 한 줄 클래스가 바뀌었다');
  /* 중복 베타 고지 2줄은 접힘 화면에서 걷었다(약관 12사실에는 그대로) */
  ok(!/data-testid="pro-cta-after"/.test(pro), "pro-cta-after('30일 뒤 자동으로 무료 플랜으로 돌아가요') 가 남아 있다");
  ok(!/data-testid="pro-iphone-webapp-hint"/.test(pro), 'pro-iphone-webapp-hint 가 남아 있다');
  ok(/data-testid="pro-cta-beta-chip"/.test(outside) && /data-testid="pro-beta-note"/.test(outside), 'CTA 고지 한 줄([실결제 없음] 누르면 바로 켜져요)이 사라졌다');
  ok(/data-testid="pro-footer-meta"/.test(outside) && /data-testid="pro-restore"/.test(outside), '푸터 메타 행(패스 복원)이 사라졌다');
  /* 약관 12사실 글자 그대로 */
  const terms = pro.slice(detailsAt);
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험해요',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '는 Google Play에서, ',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ]) ok(terms.includes(fact), `약관 사실 누락: ${fact}`);
  ok((terms.match(/<li>/g) ?? []).length === 12, '약관 불릿이 12개가 아니다');
  ok((outside.match(/3,900원/g) ?? []).length === 1, `접힘 밖 3,900원이 ${(outside.match(/3,900원/g) ?? []).length}곳`);
  /* 용어 통일 — 접힘 격자 라벨도 '오프라인 팩' */
  ok(!/오프라인팩/.test(pro), "ProModal 에 '오프라인팩'(붙여쓰기)이 남았다");
  ok(/tr\('오프라인 팩', 'Offline'\)/.test(outside), "격자 라벨이 '오프라인 팩' 이 아니다");
  const chk = read('scripts/v23153-check.mjs');
  ok(chk.includes('vsVisible') && chk.includes('pro-cta-after') && chk.includes('pro-iphone-webapp-hint') && chk.includes('오프라인 팩'), '화면 검사가 가치 한 줄 복원·중복 고지 제거·용어 통일을 확인하지 않는다');
  return 'pro-vs-alt 접힘(격자↓ 계속 무료↑) · pro-cta-after/pro-iphone-webapp-hint 제거 · 약관 12사실 그대로 · 3,900원 1곳 · 오프라인 팩';
});

/* ③ */
check("③ 06a 마이 백업·복원 카드 위계 — backupSavePrimary = user.is_guest(게스트 백업 파일 저장 전·후 모두 저장이 주 버튼) · 로그인 계정에서만 복원이 주 버튼 · data-backup-primary=save|restore · 44px", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/const backupSavePrimary = user\.is_guest;/.test(ss), 'backupSavePrimary 판정식이 user.is_guest 가 아니다');
  ok(!/const backupSavePrimary = user\.is_guest && !lastBackupAt;/.test(ss), 'v23.147 식(게스트 저장 뒤 복원 주 버튼)이 남았다');
  ok(ss.includes("data-backup-primary={backupSavePrimary ? 'save' : 'restore'}"), '그리드의 data-backup-primary 가 없다');
  ok(/backupSavePrimary\s*\?\s*'bg-brand text-white active:opacity-90'\s*:\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'/.test(ss), '저장 버튼 강조 분기가 다르다');
  ok(/backupSavePrimary\s*\?\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'\s*:\s*'bg-brand text-white active:opacity-90'/.test(ss), '복원 버튼 강조 분기가 다르다');
  ok(/min-h-\[44px\]/.test(ss.slice(ss.indexOf('data-testid="me-backup-card"'), ss.indexOf('data-testid="me-backup-export"') + 400)), '저장 버튼 44px 가 아니다');
  const chk = read('scripts/v23153-check.mjs');
  ok(chk.includes('data-backup-primary') && chk.includes('me-restore-file') && chk.includes('저장한 뒤'), '화면 검사가 게스트 저장 뒤 위계를 확인하지 않는다');
  return '게스트(백업 파일 저장 전·후) 저장 브랜드 채움 · 계정 복원 브랜드 채움 · data-backup-primary · 44px';
});

/* ④ */
check('④ 버전·서비스 워커 표기 일치 · 0.8.195 (v23.195) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.195' && pkg.version === '0.8.195', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23153:unit'] === 'string', 'verify:v23153:unit 미등록');
  ok(typeof scripts['verify:v23153'] === 'string', 'verify:v23153 미등록');
  ok(typeof scripts['v23153-live-shots'] === 'string', 'v23153-live-shots 미등록');
  ok(read('scripts/v23152-unit-entry.ts').includes('v23152') && read('scripts/v23152-check.mjs').includes('v23152'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.195 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
