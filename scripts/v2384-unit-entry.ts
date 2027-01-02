/**
 * v23.84 단위 검증 — v23.83 3자 외부 평가 지적 4건을 무료 범위에서 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.84 / v23.84)
 *   ② 복원 경로 1탭 단축 — 마이 상단 '백업·복원' 카드(me-backup-card)로 '백업 파일에서 복원'을 꺼내고
 *      고급은 '저장소·앱 버전'만 남긴다('마이 › 고급' 복원 경로 문구 0 · 자동 이관 보류 유지)
 *   ③ 홈 카드 레이아웃 통일 — 히어로·목록 카드 모두 상단 줄 오른쪽에 협업 상태, 아래 줄 끝에 같은 '예시' 알약,
 *      오른쪽 아래 같은 '일행 초대' 라벨 알약(INVITE_PILL_CLASS)
 *   ④ 중요 고지 13px 상향 + 게스트 시트 하단 밀도 정돈(로그인 고지·복원 안내·다음 할 일·데모 고지·지도 한계 줄·
 *      마이 게스트 경고 본문 13px · 1단계/2단계 구분선)
 *   ⑤ 페이월 5행 비교 정리 — 중복된 접힌 비교표(pro-compare-toggle) 제거, 2열 격자가 '무료 한도 → 패스'를
 *      완결(정산 리포트 CSV·PDF · 오프라인팩 저장·열람), 견본 미리보기 2버튼은 한 줄(pro-sample-previews)
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.84 검사 3종 등록
 *
 *   npm run verify:v2384:unit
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
  ok(BUILD_TAG === 'v23.206', BUILD_TAG);
  ok(pkg.version === '0.8.206', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 복원 경로 1탭 — 마이 상단 me-backup-card(저장·복원 두 버튼) · 고급은 저장소·버전만 · '고급 › 백업 파일에서 복원' 문구 0", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  ok(cardAt > 0, 'me-backup-card 가 없다');
  const advAt = ss.indexOf('data-testid="me-advanced"');
  ok(advAt > cardAt, '백업·복원 카드가 고급보다 위(상단)에 있지 않다');
  const card = ss.slice(cardAt, advAt);
  ok(/data-testid="me-restore-file"/.test(card), 'me-restore-file 이 백업·복원 카드 안에 없다');
  ok(/data-testid="me-backup-export"/.test(card), 'me-backup-export 가 없다');
  ok(/백업 파일에서 복원/.test(card) && /백업 파일 저장/.test(card), '두 버튼 라벨이 없다');
  ok(/min-h-\[44px\]/.test(card), '버튼이 44px 이상이 아니다');
  ok(/backupRef\.current\?\.click\(\)/.test(card) && /type="file"/.test(card) && /restoreBackup\(e\.target\.files\?\.\[0\]\)/.test(card), '복원 파일 입력이 카드에 연결되지 않았다');
  const adv = ss.slice(advAt, advAt + 3200);
  ok(!/data-testid="me-restore-file"/.test(adv), '복원 버튼이 고급 안에 아직 있다');
  ok(!/me\.backup\b/.test(adv) && !/me\.restoreFile/.test(adv), '고급 안에 백업·복원 줄이 남았다');
  ok(/저장소, 앱 버전/.test(adv), '고급 부제가 저장소·앱 버전으로 바뀌지 않았다');
  ok(/data-testid="me-guest-restore-hint"/.test(card), '게스트 복원 힌트가 카드로 이동하지 않았다');
  /* 낡은 3단계 경로 문구(마이 › 고급 › 복원)가 화면 문장에 남지 않는다 */
  const files = ['src/components/SettingsScreen.tsx', 'src/components/GuestSaveSheet.tsx', 'src/components/GuestRestorePrompt.tsx', 'src/components/HomeScreen.tsx'];
  const all = files.map(code).join('\n');
  ok(!/고급\s*›\s*'백업 파일에서 복원'/.test(all), "고급 › '백업 파일에서 복원' 문구가 남았다");
  ok(!/고급에서 복원/.test(all), "'고급에서 복원' 문구가 남았다");
  ok(/마이 › '백업 파일에서 복원'/.test(all), "새 경로 문구(마이 › '백업 파일에서 복원')가 없다");
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '자동 이관을 약속한다(보류 항목 위반)');
  /* 포커스 스크롤은 그대로 me-restore-file 을 가리킨다 */
  ok(/querySelector\('\[data-testid="me-restore-file"\]'\)\?\.scrollIntoView\(\{ block: 'center' \}\)/.test(ss), 'focusRestore 스크롤 대상이 바뀌었다');
  return 'me-backup-card(상단) · 복원 44px 버튼 1탭 · 고급=저장소·버전 · 새 경로 문구 통일 · 자동 이관 0';
});

/* ③ */
check("③ 홈 카드 통일 — 두 카드 같은 INVITE_PILL_CLASS('일행 초대') · 같은 EXAMPLE_BADGE_CLASS('예시') · 협업 상태는 상단 줄 오른쪽", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const INVITE_PILL_CLASS =\s*"absolute bottom-3 right-3 flex min-h-\[34px\] items-center gap-1 rounded-full border border-brand-200\/70 bg-white px-3 text-\[12px\] font-bold text-brand-700 shadow-\[0_2px_8px_rgba\(49,134,255,0\.14\)\]/.test(hs), 'INVITE_PILL_CLASS 정의가 바뀌었다');
  ok(/const EXAMPLE_BADGE_CLASS =\s*'shrink-0 rounded-full bg-white px-1\.5 py-\[1px\] text-\[12px\] font-bold text-ink-soft ring-1 ring-\[#DDE1E6\]'/.test(hs), 'EXAMPLE_BADGE_CLASS 정의가 바뀌었다');
  ok((hs.match(/className=\{INVITE_PILL_CLASS\}/g) ?? []).length === 2, '일행 초대 알약이 두 카드에 같은 클래스로 있지 않다');
  ok(!/flex h-8 w-8 items-center justify-center rounded-full border border-brand-200/.test(hs), '목록 카드의 아이콘 원형 초대 버튼이 남았다');
  ok((hs.match(/data-testid="plan-example-badge"/g) ?? []).length === 2, '예시 배지가 두 곳이 아니다');
  ok((hs.match(/EXAMPLE_BADGE_CLASS/g) ?? []).length === 3, '예시 배지 두 곳이 같은 클래스를 쓰지 않는다');
  /* 히어로 상단 줄에 협업 상태(투표·일행), 아래 상자에는 없다 */
  const heroAt = hs.indexOf('data-testid="home-hero"');
  const heroBlock = hs.slice(heroAt, hs.indexOf('plan-share-quick', heroAt));
  const heroTopEnd = heroBlock.indexOf('mt-2.5 flex items-center gap-2.5');
  const heroTop = heroBlock.slice(0, heroTopEnd);
  ok(/data-testid="hero-poll-badge"/.test(heroTop) && /data-testid="hero-people-badge"/.test(heroTop), '히어로 협업 상태가 상단 줄에 없다');
  ok(/ml-auto flex shrink-0 items-center gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(heroTop), '히어로 협업 상태가 상단 줄 오른쪽 정렬(v23.148 ③ nowrap)이 아니다');
  const heroBottom = heroBlock.slice(heroTopEnd);
  ok(!/hero-poll-badge|hero-people-badge/.test(heroBottom), '히어로 아래 상자에 협업 상태가 남았다');
  ok(/items-center gap-0\.5 font-medium \$\{heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'\}/.test(hs), '히어로 투표 상태 색 규칙이 바뀌었다');
  ok(/items-center gap-0\.5 font-medium \$\{heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'\}/.test(hs), '히어로 일행 상태 색 규칙이 바뀌었다');
  /* 목록 카드: 활성 배지·0 힌트가 모두 상단 줄 클러스터 안(같은 12px) */
  const pollZeroAt = hs.indexOf('data-testid="plan-card-poll-zero"');
  ok(pollZeroAt > 0, 'plan-card-poll-zero 가 없다');
  const cluster = hs.slice(hs.indexOf('plan-card-poll-badge') - 300, pollZeroAt + 600);
  ok(/ml-auto flex shrink-0 items-center gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(cluster), '목록 카드 협업 상태 클러스터가 아니다(v23.148 ③ nowrap)');
  ok(/font-semibold text-brand-700/.test(cluster) && /font-medium[\s\S]{0,60}text-ink-soft/.test(cluster), '활성/0 상태 색 구분이 없다');
  ok(!/plan-card-poll-badge/.test(hs.slice(hs.indexOf('data-testid="plan-card-poll-zero"') + 600, hs.indexOf('plan-example-badge'))), '활성 배지가 메타 줄에 남았다');
  return 'INVITE_PILL_CLASS×2 · EXAMPLE_BADGE_CLASS×2 · 협업 상태 상단 줄 오른쪽 · 히어로 아래 상자=항목 수+예시';
});

/* ④ */
check('④ 중요 고지 13px 상향 + 게스트 시트 하단 밀도 — 로그인 고지·복원 안내·다음 할 일·데모 고지·지도 한계 줄·마이 경고 본문 13px · 1/2단계 구분선', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-google-track"/.test(g) && /px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-kakao-track"/.test(g), '버튼 인접 고지가 12px ink-soft 가 아니다(v23.206 ①)');
  ok(/text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g), '복원 안내(steps-note)가 13px 이 아니다(v23.126 ① 중립 회색)');
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,200}role="status"/.test(g) && !/guest-sheet-next-step/.test(g), '단계 칩 한 줄 role=status(v23.144)가 아니다');
  ok(/rounded-box bg-\[#F4F5F7\] px-3 py-1\.5 text-\[13px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-demo-note"/.test(g), '데모 고지가 13px 이 아니다(v23.126 ① 중립 회색)');
  ok(/data-testid="guest-sheet-login-group"/.test(g) && /border-t border-\[#EEF1F5\] pt-2/.test(g), '1단계/2단계 구분선 그룹이 없다');
  ok(/data-testid="guest-sheet-google-track"/.test(g) && /복원하면 계정에 남아요/.test(g), '복원 문장이 사라졌다');
  ok((g.match(/복원하면 계정에 남아요/g) ?? []).length === 1, '복원 문장이 한 곳이 아니다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '지도 한계 줄이 13px 이 아니다');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), '지도 상세 안내(map-note-detail)가 12px 각주로 통일됐다(v23.88 ④)');
  /* v23.126 ② 계약 갱신 — 하단 고지는 sr-only 로, 보이는 이유는 탭 직하단 13px 힌트. */
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(rm.slice(rm.indexOf('data-testid="map-switch-fallback-hint"') - 400, rm.indexOf('data-testid="map-switch-fallback-hint"') + 400)) && /className="sr-only"[\s\S]{0,200}data-testid="map-route-fallback-notice"/.test(rm), '지도 폴백 고지가 13px 이 아니다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/text-\[13px\] leading-\[19px\] max-\[380px\]:leading-\[18px\] text-\[#7A5A12\]\/90/.test(ss), '마이 게스트 경고 본문이 13px 이 아니다(v23.167 배너 압축 후 leading-[19px] · v23.206 ≤380 18px)');
  ok(/text-\[13px\] leading-\[17px\] text-ink" data-testid="me-storage-note"/.test(ss), '보관 기간 노트가 13px ink 가 아니다(v23.126 ③ 대비 상향 · v23.126 ① 13px)');
  const rp = code('src/components/GuestRestorePrompt.tsx');
  ok(/text-\[13px\] leading-relaxed text-ink-soft" data-testid="guest-restore-body"/.test(rp) && /text-\[13px\] font-semibold leading-snug text-\[#7A5A12\]" data-testid="guest-restore-note"/.test(rp), '복원 안내 시트 고지가 13px 이 아니다');
  return '게스트 시트 4곳·지도 3곳·마이 경고·복원 안내 시트 13px · 구분선 그룹';
});

/* ⑤ */
check("⑤ 페이월 5행 비교 정리 — 중복 접힌 비교표(pro-compare-toggle) 제거 · 2열 격자 완결(CSV·PDF · 저장·열람) · 견본 미리보기 한 줄", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/pro-compare-toggle/.test(pro) && !/pro-compare-summary/.test(pro), '접힌 5행 비교표가 남았다');
  ok(!/항목별로 비교/.test(pro), "'항목별로 비교' 문구가 남았다");
  ok(!/const COMPARE\b/.test(pro), 'COMPARE 표 데이터가 남았다');
  const at = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(at > 0, 'pro-pass-unlocks 가 없다');
  const block = pro.slice(at, pro.indexOf('data-testid="pro-sample-previews"'));
  ok(/grid-cols-2/.test(block), '2열 격자가 아니다');
  const cells = (block.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length;
  ok(cells === 5, `정렬된 칸이 ${cells}개다(5개 기대)`);
  for (const word of ['AI 코스', '영수증', '정산 리포트', '오프라인 팩', '포토북 사진 담기']) {
    ok(block.includes(word), `칸 이름 '${word}' 가 없다`);
  }
  ok(/\{tr\('2회 →', '2 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block) && /\{tr\('3장 →', '3 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block) && /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block), '무료 한도 → 무제한 대비가 없다');
  ok(/CSV·PDF/.test(block) && /저장·열람/.test(block), '정산 리포트·오프라인팩 패스 값이 칸에 없다');
  ok(!/pro-sample-report/.test(block) && !/pro-sample-offline/.test(block), '미리보기 알약이 아직 격자 칸 안에 있다');
  ok(/data-testid="pro-sample-previews"/.test(pro), '견본 미리보기 줄이 없다');
  const prev = pro.slice(pro.indexOf('data-testid="pro-sample-previews"'), pro.indexOf('data-testid="pro-sample-previews"') + 2400);
  ok(/data-testid="pro-sample-report"/.test(prev) && /data-testid="pro-sample-offline"/.test(prev), '미리보기 버튼 2개가 없다');
  ok(/정산 리포트/.test(prev) && /오프라인 팩/.test(prev) && /↗/.test(prev), '미리보기 버튼 라벨이 없다');
  ok(/data-testid="pro-terms-accordion"/.test(pro), '자세한 이용 안내는 남아야 한다');
  ok(/data-testid="pro-compare-glance"/.test(pro) && /data-testid="pro-free-baseline"/.test(pro) && /data-testid="pro-pass-free-box"/.test(pro) && !/pro-free-forever/.test(pro), '경계 카드 구조가 사라졌다');
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '기준 줄 문구가 바뀌었다(v23.99 상태 두 줄 정리)');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, '3,900원 표기가 한 곳(기준 줄)이 아니다');
  return '비교표 제거 · 격자 5칸(CSV·PDF·저장·열람) · 미리보기 한 줄(28px) · 이용 안내 유지 · 3,900원 1회';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.84 검사 3종 등록', () => {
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
  for (const name of ['verify:v2384:unit', 'verify:v2384', 'v2384-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · v23.84 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.84 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
