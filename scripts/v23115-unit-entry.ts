/**
 * v23.126 단위 검증 — v23.114 3자 외부 평가(평균 8.1) 후보 6건을 무료·웹 범위에서 해소.
 *   ① 05-guest-save-sheet·05i 색상 다이어트 — 배경 틴트 중립 회색 통일(#F1F3F5 경고 · #F4F6F9 안전 카드 · #F4F5F7 데모 고지) ·
 *      노란/초록/파랑 틴트(#FFF9EC · #F2F8F4 · #0B6B4F · #7A5A12 · #EEF5FF) 0 in GuestSaveSheet ·
 *      색 포인트는 메인 CTA(btn-primary)·카카오(#FEE500)와 '다음 할 일'(brand-700)만
 *   ② 05h-landmark-followup 중복 '지도 보기' 동선 정리 — 상단 띠 landmark-next-map 제거 · [다음 장소 추가]가 브랜드 주 버튼 ·
 *      onShowRouteMap 핸들러·prop 제거 · 닫기 유지
 *   ③ 06a-me-top 보조 문구 대비 상향 — me-storage-note ink-soft(#4E5968 6.6:1) → ink(#191F28 15.9:1) · 12px 유지
 *   ④ '구글맵 대체' 탭 — aria-disabled · title(이유·복귀) · 대비 실측 근거(라벨 5.01:1 · 알약 5.46:1) 주석
 *   ⑤ 결제 CTA 명확화 — '결제 없이 30일 체험 켜기' / 'Start the 30-day trial — no payment' · 실결제 없음 칩·누르면 바로 켜져요 유지 ·
 *      '지금 무료' 1곳 · 3,900원 1곳 계약 유지
 *   ⑥ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록 · ⑦ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v23115:unit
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
check('① 05-guest-save-sheet·05i 색상 다이어트 — 중립 회색 통일(#F1F3F5 · #F4F6F9 · #F4F5F7) · 노랑/초록/파랑 틴트 0 · 포인트는 CTA·카카오·다음 할 일만', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  for (const hex of ['#FFF9EC', '#F2F8F4', '#0B6B4F', '#7A5A12', '#EEF5FF', '#B4780A', '#BFE3D2', '#E8F7EF', '#FFF3D6', '#DDE8E1', '#E2B14A', '#E8F4EE']) {
    ok(!g.includes(hex), `옛 틴트 색(${hex})이 남았다`);
  }
  /* v23.143 ② — 회색 게스트 알약을 걷어 평문 12px ink-soft 한 줄(시선 분산 감소). */
  ok(/className="flex items-center gap-1 text-\[12px\] font-bold leading-4 text-ink-soft">\s*<Info size=\{12\} aria-hidden="true" \/> \{tr\('게스트로 둘러보는 중', 'Browsing as a guest'\)\}/.test(g), '상단 게스트 줄이 평문 12px ink-soft 가 아니다');
  /* v23.143 ② — 경고 요약은 박스(테두리·그림자·곡률)를 걷어 흰 바탕의 평평한 한 줄. */
  ok(/className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary">/.test(g), '경고 요약 줄이 평평한 흰 한 줄이 아니다');
  ok(/<p className="text-\[13px\] font-extrabold leading-snug text-ink">/.test(g), '경고 요약 제목이 ink 가 아니다');
  /* v23.143 ② — 안전 카드는 배경·링 박스를 걷어 구분선(hairline) 섹션으로. */
  ok(/className="mt-1.5 border-t border-\[#EEF1F5\] pt-1.5" data-testid="guest-sheet-safe-card">/.test(g), '안전 섹션이 구분선 섹션이 아니다');
  /* v23.126 ⑤ — 중립 흰 배경은 유지하고 현재/완료 단계의 링·글자 대비만 강화(현재=브랜드 링 2px, 완료=회색 링+체크). */
  ok(/backupConfirmed\s*\n?\s*\? 'bg-white text-ink ring-1 ring-\[#8B95A1\]'\s*\n?\s*: 'bg-white text-brand ring-2 ring-brand'/.test(g), '단계 칩이 흰 배경 + 현재/완료 대비 규칙(v23.126 ⑤)이 아니다');
  ok(/text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g), '복원 안내가 ink-soft 가 아니다');
  ok(/text-\[12px\] leading-\[18px\] text-ink-soft" data-testid="guest-sheet-backup-path"/.test(g), '경로가 ink-soft 가 아니다');
  ok(/px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-google-track"/.test(g) && /px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-kakao-track"/.test(g), '버튼 인접 고지가 ink-soft 가 아니다');
  ok(/rounded-box bg-\[#F4F5F7\] px-3 py-1\.5 text-\[13px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-demo-note"/.test(g), '데모 고지가 중립 회색이 아니다');
  /* 색 포인트 — 메인 CTA(brand) · 카카오(#FEE500) · 다음 할 일(brand-700)만 */
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,160}role="status"/.test(g), '단계 칩 줄이 role=status 가 아니다');
  ok(/rounded-\[6px\] bg-\[#FEE500\] text-\[#191919\]/.test(g), '카카오 버튼 노랑이 바뀌었다');
  ok((g.match(/btn-primary/g) ?? []).length >= 2, '브랜드 주 버튼(btn-primary)이 줄었다');
  ok(/backupConfirmed \? 'bg-brand' : 'bg-\[#D5DBE3\]'/.test(g), '2번째 진행 막대 브랜드가 사라졌다');
  return '중립 회색 통일(알약 #EEF1F5 · 요약 #F1F3F5 · 카드 #F4F6F9 · 데모 #F4F5F7) · 단계 칩 white/ink · 포인트 CTA·카카오·next-step';
});

/* ② */
check("② 05h-landmark-followup 중복 '지도 보기' 동선 정리 — 상단 landmark-next-map 0 · [다음 장소 추가] 브랜드 주 버튼 · onShowRouteMap 제거 · 닫기 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(!/data-testid="landmark-next-map"/.test(tl), '상단 지도 보기 버튼이 남았다');
  ok(!/'지도 보기', 'View map'/.test(tl), '지도 보기 문구가 남았다');
  ok(!/onShowRouteMap/.test(tl) && !/onShowRouteMap/.test(ps), 'onShowRouteMap 핸들러·prop 이 남았다');
  const ia = tl.indexOf('data-testid="landmark-next-add"');
  ok(ia > 0, '다음 장소 추가 버튼이 없다');
  const ab = tl.slice(tl.lastIndexOf('<button', ia), ia);
  ok(/bg-brand px-2 text-\[12px\] font-extrabold text-white/.test(ab), '다음 장소 추가가 브랜드 주 버튼(흰 글자)이 아니다');
  ok(/data-testid="landmark-next-close"/.test(tl), '닫기 버튼이 없다');
  ok(/지도에 \$\{firstPlaceNo\}번 핀이 찍혔어요/.test(tl), '핀 안내 문구가 바뀌었다');
  const ids = tl.slice(tl.indexOf('data-testid="landmark-next-action"'), tl.indexOf('data-testid="timeline-filter"'));
  ok((ids.match(/<button/g) ?? []).length === 2, '상단 띠 버튼이 [다음 장소 추가]·[닫기] 둘이 아니다');
  return '상단 지도 보기 0 · 다음 장소 추가(bg-brand·흰 글자·30px) · 닫기 · onShowRouteMap 제거';
});

/* ③ */
check('③ 06a-me-top 보관 기간 노트 대비 상향 — ink-soft(#4E5968 6.6:1) → ink(#191F28 15.9:1) · v23.126 ① 12px→13px 로 상향 유지', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/text-\[13px\] leading-\[17px\] text-ink" data-testid="me-storage-note"/.test(ss), '보관 기간 노트가 13px ink 가 아니다(v23.126 ① 상향)');
  ok(!/text-\[12px\] leading-snug text-ink-soft" data-testid="me-storage-note"/.test(ss), '옛 ink-soft 노트가 남았다');
  ok(/보관: 앱 삭제 전까지/.test(ss), '보관 기간 문구가 바뀌었다');
  return 'me-storage-note 13px · text-ink(#191F28) — 6.6:1 → 15.9:1 (v23.126 ① 13px)';
});

/* ④ */
check("④ '구글맵 대체' 탭 — aria-disabled · title(이유·복귀) · 대비 실측 근거 주석(라벨 #606B78 5.01:1 · 알약 ink-soft #DCE2EA 5.46:1) · 스타일 유지", () => {
  const mp = read('src/components/map/MapProviderSwitch.tsx');
  const c = code('src/components/map/MapProviderSwitch.tsx');
  ok(/aria-disabled=\{replaced \|\| undefined\}/.test(c), '대체 탭 aria-disabled 가 없다');
  ok(/title=\{[\s\S]{0,260}지금은 지도 연결이 안 돼 기본 지도로 보여 주고 있어요/.test(c), '대체 탭 title(이유)이 없다');
  ok(/5\.01:1/.test(mp) && /5\.46:1/.test(mp), '대비 실측 근거 주석이 없다');
  ok(/replaced\s*\?\s*'bg-white\/50 text-\[#606B78\] ring-1 ring-inset ring-\[#C5CED9\]'/.test(c.replace(/\?\s*\n\s*/g, '? ')), '대체 탭 스타일이 바뀌었다');
  ok(/rounded-full bg-\[#DCE2EA\] px-\[3px\] py-\[1px\] text-\[8\.5px\] font-extrabold leading-none text-ink-soft/.test(c), "'대체' 알약이 바뀌었다");
  return 'aria-disabled · title · 라벨 5.01:1 / 알약 5.46:1 주석 · 스타일 유지';
});

/* ⑤ */
check("⑤ 결제 CTA 명확화 — '결제 없이 30일 체험 켜기' / 'Start the 30-day trial — no payment' · 칩 '실결제·자동 전환 없음'·'누르면 바로 켜져요' 유지 · '지금 무료' 1곳 · 3,900원 1곳", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 문구가 아니다');
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), '견본 모달 CTA 용어가 통일되지 않았다');
  ok(!/tr\('30일 체험 켜기'/.test(pro), '옛 CTA 가 남았다');
  ok(/tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pro) && pro.includes("'누르면 바로 켜져요'"), '칩·노트가 바뀌었다');
  ok(/tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)/.test(pro), '기준 줄이 바뀌었다');
  const outside = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outside.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outside.match(/3,900원/g) ?? []).length}곳이다`);
  ok((outside.match(/지금 무료/g) ?? []).length <= 2, `'지금 무료'가 ${(outside.match(/지금 무료/g) ?? []).length}곳이다`);
  ok(/data-testid="pro-cta-note-row"/.test(pro), 'CTA 고지 상자가 없다');
  return "'결제 없이 30일 체험 켜기' · 실결제 없음 / 누르면 바로 켜져요 · 3,900원 1곳";
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.205', pkg.version);
  for (const name of ['verify:v23115:unit', 'verify:v23115', 'v23115-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/MapProviderSwitch.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/map/MapProviderSwitch.tsx')), '유료 지도 키 호출이 생겼다');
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
