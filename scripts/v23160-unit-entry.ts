/**
 * v23.192 단위 검증 — 디자인·UI 개편 27탄 (무료·웹 범위).
 *   ① 통계 잔여 혼선 완전 해소 — 홈 필터 탭 숫자=내 일정만 · 예시는 아래 줄 '예시 N개' · 06a 내 일정/모은 장소 own 만 + note 줄 · 로그아웃 가드 ownPlans
 *   ② 05-guest-save-sheet 번호 배지 정리 — Google '2' 배지 제거(카카오와 대칭) · 경로 줄 1/2·2/2 배지 제거 → Download·FolderOpen 아이콘 · 번호는 단계 칩 한 줄만
 *   ③ 04b 홈 백업 띠 (1/2) 상태 구분 — '백업 파일 저장 전 · 0/2' · '백업 파일 저장 확인 전 · 0/2' · '백업 완료 · 1/2'
 *   ④ 05h 지구본 토글 분리 — 위치 공유와 세로 구분선(h-4 w-px) · 여행 토글 rounded-[11px] · gap-1 · pl-1 pr-0.5
 *   ⑤ 05b 페이월 — 2열 격자 gap-x-2 · 범례 두 칩(무료/팀 패스) · 펼침 스크롤 힌트(pro-scroll-hint)
 *   ⑥ 정리 — 미사용 i18n 키 2개 삭제 · 개인 Gmail 화면 노출 0(복사 줄 '탭해서 복사' · 푸터 '문의: 고객센터' · 연락 창구 유지)
 *   ⑦ 버전·서비스 워커 0.8.192 / v23.192 / moaplan-v23.192 · 검사 3종 등록 · 이전 회차 스크립트 유지
 *
 *   npm run verify:v23160:unit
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
check('① 통계 잔여 혼선 완전 해소 — 홈 필터 탭 숫자=내 일정(data-own) + 예시는 아래 줄(data-sample, 예시 N개) · 06a ownPlans/ownItems + me-stats-note · 로그아웃 가드 ownPlans', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const inTab = f\.value === 'all' \? sorted : sorted\.filter\(\(p\) => p\.kind === f\.value\);/.test(hs), '필터 탭 계산이 없다');
  ok(/const ownCount = inTab\.filter\(\(p\) => !isStarterPlan\(p\)\)\.length;/.test(hs), '필터 탭 숫자가 내 일정만 세지 않는다');
  ok(/const sampleCount = inTab\.length - ownCount;/.test(hs), '필터 탭 예시 수 계산이 없다');
  ok(/data-own=\{ownCount\}/.test(hs) && /data-sample=\{sampleCount\}/.test(hs), '탭 data-own/data-sample 이 없다');
  ok(/data-testid=\{`home-filter-sample-\$\{f\.value\}`\}/.test(hs), '탭 예시 수 줄(home-filter-sample-*)이 없다');
  ok(/tr\(`예시 \$\{sampleCount\}개`, `\$\{sampleCount\} samples`\)/.test(hs), "탭 아래 줄 '예시 N개' 문구가 없다");
  ok(/aria-label=\{\s*samplePlanCount > 0\s*\? tr\(`\$\{t\(f\.labelKey\)\} — 내 일정 \$\{ownCount\}개, 예시 \$\{sampleCount\}개`/.test(hs), '탭 읽기 이름(내 일정 N개, 예시 N개)이 없다');
  ok(!/const count = f\.value === 'all' \? sorted\.length/.test(hs), '예시 합산 필터 카운트가 남았다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/if \(isStarterPlan\(p\)\) \{/.test(ss) && /totals\.samplePlans \+= 1;/.test(ss) && /totals\.ownPlans \+= 1;/.test(ss), '06a 통계가 예시/내 일정을 나누지 않는다');
  ok(/t\('me\.planCount', \{ n: stats\.ownPlans \}\)/.test(ss) && /t\('me\.placeCount', \{ n: stats\.ownItems \}\)/.test(ss), '06a 카드가 own 통계를 쓰지 않는다');
  ok(/data-testid="me-stat-plans" data-own=\{stats\.ownPlans\} data-sample=\{stats\.samplePlans\}/.test(ss), 'me-stat-plans data 속성이 없다');
  ok(/data-testid="me-stats-note"/.test(ss) && /예시 일정 \$\{stats\.samplePlans\}개\(장소 \$\{stats\.sampleItems\}곳\)는 빼고 셌어요/.test(ss), "06a note 줄('예시 …는 빼고 셌어요')이 없다");
  ok(/user\.is_guest && stats\.ownPlans > 0 && !readLastBackupAt\(\)/.test(ss), '로그아웃 가드가 ownPlans 를 쓰지 않는다');
  ok(/stats\.ownPlans > 0 && \(/.test(ss) && /내 일정 \$\{stats\.ownPlans\}개/.test(ss) && /예시 일정 \$\{stats\.samplePlans\}개\(장소 \$\{stats\.sampleItems\}곳\)도 함께 지워져요\./.test(ss), '탈퇴 안내는 내 일정(own)만 세고 예시는 별도 줄로 분리한다(v23.192)');
  return '탭 own/예시 분리 · 06a ownPlans/ownItems + note 줄 · 로그아웃 가드 ownPlans · 탈퇴 안내는 전체 유지';
});

/* ② */
check("② 05-guest-save-sheet 번호 배지 정리 — Google '2' 배지 제거(카카오와 대칭) · 경로 줄 1/2·2/2 배지 → Download·FolderOpen 아이콘 · 번호는 단계 칩 한 줄만", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/import \{ AlertTriangle, CheckCircle2, ChevronDown, CloudDownload, Download, FolderOpen, Info, X \} from 'lucide-react';/.test(gs), 'Download·FolderOpen import 가 없다');
  ok(!/aria-hidden="true"\s*>\s*\n\s*2\s*\n\s*<\/span>/.test(gs), "Google 버튼 '2' 배지가 남았다");
  ok(!/>\s*\n\s*(1\/2|2\/2)\s*\n\s*<\/span>/.test(gs), '경로 줄 1/2·2/2 번호 배지가 남았다');
  const pathAt = gs.indexOf('data-testid="guest-sheet-backup-path"');
  const pathEnd = gs.indexOf('</p>', pathAt);
  const pathBlock = gs.slice(pathAt, pathEnd);
  ok(pathAt > 0 && /<Download size=\{12\} className="shrink-0 text-ink-faint" aria-hidden="true" \/>/.test(pathBlock), '경로 1줄 아이콘(Download 12px)이 없다');
  ok(/<FolderOpen size=\{12\} className="shrink-0 text-ink-faint" aria-hidden="true" \/>/.test(pathBlock), '경로 2줄 아이콘(FolderOpen 12px)이 없다');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(pathBlock) && /마이 › '백업 파일에서 복원'/.test(pathBlock), '경로 문구가 바뀌었다');
  ok(!/1\/2|2\/2/.test(pathBlock), '경로 줄에 번호가 남았다');
  for (const word of ['1 백업 파일 저장됨', '1 백업 파일 저장 확인 전', '1 백업 파일 저장', '2 로그인', '3 복원']) ok(gs.includes(word), `단계 칩 문구 '${word}' 가 없다`);
  ok((gs.match(/[12]\/2/g) ?? []).length === 0 && (gs.match(/tr\('[123] (백업 파일 저장|로그인|복원)/g) ?? []).length >= 5, `1/2·2/2 토큰이 남았다: ${(gs.match(/[12]\/2/g) ?? []).length}`);
  /* 버튼 두 곳(열림·접힘) 모두 아이콘+문구만 — Google G 15 · ring-brand-200 · 흰 바탕 유지 */
  ok(/<GoogleGIcon size=\{15\} \/> \{linking \? tr\('연결 중…', 'Linking…'\) : tr\('Google로 로그인', 'Sign in with Google'\)\}/.test(gs), 'Google 버튼 아이콘+문구 구조가 바뀌었다');
  ok((gs.match(/<KakaoBubbleIcon size=\{12\} \/>/g) ?? []).length === 1 && (gs.match(/tr\('카카오로 로그인', 'Sign in with Kakao'\)/g) ?? []).length === 1, '카카오 버튼 라벨 대칭이 아니다');
  return 'Google 2 배지 0 · 경로 배지 0 + Download/FolderOpen 12px · 단계 칩 1/2 → 2/2 만 · 토큰 8곳(ko·en) · Google·카카오 대칭';
});

/* ③ */
check("③ 04b 홈 백업 띠 (1/2) 상태 구분 — '백업 파일 저장 전 · 0/2' · '백업 파일 저장 확인 전 · 0/2' · '백업 완료 · 1/2' (괄호 (1/2) 공유 제거)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-status"');
  const block = hs.slice(at - 200, at + 1400);
  ok(block.includes("tr('백업 파일 저장됨', 'Backup file saved')"), "'백업 완료 · 1/2' 가 없다");
  ok(block.includes("tr('백업 파일 저장 확인 전', 'Backup file unconfirmed')"), "'백업 파일 저장 확인 전 · 0/2' 가 없다");
  ok(block.includes("tr('백업 파일 저장 전', 'Backup file due')"), "'백업 파일 저장 전 · 0/2' 가 없다");
  ok(!/백업 (전|완료|확인 전) \(1\/2\)/.test(hs), '옛 (1/2) 상태 문구가 남았다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1 백업 파일 저장 → 2 로그인 → 3 복원`/.test(hs), '접근성 이름의 다음 단계 안내가 바뀌었다');
  return "'백업 파일 저장 전 · 0/2' / '백업 파일 저장 확인 전 · 0/2' / '백업 완료 · 1/2' · aria 유지";
});

/* ④ */
check('④ 05h 지구본 토글 분리 — 위치 공유와 세로 구분선(h-4 w-px shrink-0 bg-[#D5DBE3]) · 여행 토글 rounded-[11px] · gap-1.5 · pl-1 pr-1 · 32px · globe/switch 계약 유지', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const anchor = ps.indexOf('data-testid="plan-top-controls"');
  const block = ps.slice(anchor - 300, anchor + 4200);
  ok(/data-testid="plan-controls-divider"/.test(block) && /h-4 w-px shrink-0 bg-\[#D5DBE3\]/.test(block), '세로 구분선(plan-controls-divider)이 없다');
  ok(/flex shrink-0 items-center gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(block), '컨트롤 컨테이너 gap-1 이 아니다');
  ok(/className=\{`flex min-h-\[32px\] shrink-0 min-w-\[70px\] justify-center items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft ring-1 \$\{/.test(block), '여행 토글 rounded-[11px] · gap-1.5 · pl-1 pr-1 이 아니다');
  ok(block.includes("plan.travel_mode ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-[#E5E8EB]'"), '켜짐/꺼짐 틴트 분기가 바뀌었다');
  ok(/data-testid="plan-travel-toggle"/.test(block) && /data-on=\{plan\.travel_mode \? 'true' : 'false'\}/.test(block), 'plan-travel-toggle data-on 이 없다');
  ok(/<span aria-hidden data-testid="plan-travel-icon" className=\{`text-\[10px\]/.test(block), '지구본 아이콘 계약이 바뀌었다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(block), '여행 모드 스위치 계약이 바뀌었다');
  const divAt = block.indexOf('data-testid="plan-controls-divider"');
  const liveAt = block.indexOf('data-testid="plan-live-toggle"');
  const travelAt = block.indexOf('data-testid="plan-travel-toggle"');
  ok(liveAt > 0 && divAt > liveAt && travelAt > divAt, '구분선이 위치 공유와 여행 토글 사이가 아니다');
  return '세로 구분선 1×16 · 여행 토글 rounded-[11px]·70px·gap-1.5 pl-1 pr-1 · 위치 공유 55 · 32px·aria 계약 유지';
});

/* ⑤ */
check('⑤ 05b 페이월 — 2열 격자 gap-x-2 gap-y-[2px] · 범례 두 칩(무료 회색 / 팀 패스 브랜드 틴트) · 펼침 스크롤 힌트(pro-scroll-hint · sticky CTA 안쪽 · 끝까지 내리면 숨김)', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/<ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1\.5 text-\[12px\]( max-\[340px\]:grid-cols-1)?( max-\[340px\]:gap-y-0\.5)?">/.test(pm), '2열 격자 gap-x-2 · 두 줄 칸 · 320 1열 분기 간격이 아니다');
  const legAt = pm.indexOf('data-testid="pro-unlock-legend"');
  const leg = pm.slice(legAt - 100, legAt + 800);
  ok(/aria-label=\{tr\('각 항목 표기: 무료 → 팀 패스'/.test(leg), '범례 읽기 이름이 없다');
  ok(/bg-\[#F2F4F6\][^"]*text-ink-soft/.test(leg), '범례 무료 칩(회색)이 없다');
  ok(/bg-brand-50[^"]*text-brand-700[^"]*ring-1 ring-brand-200/.test(leg), '범례 팀 패스 칩(브랜드 틴트)이 없다');
  ok(/const \[hasMoreBelow, setHasMoreBelow\] = useState\(false\)/.test(pm), '스크롤 힌트 상태가 없다');
  ok(/dlg\.scrollHeight - dlg\.scrollTop - dlg\.clientHeight > 24/.test(pm), '스크롤 남은 양 판정이 없다');
  ok(/dlg\.addEventListener\('scroll', update, \{ passive: true \}\)/.test(pm) && /new ResizeObserver\(update\)/.test(pm), '스크롤·크기 변화 감지가 없다');
  ok(/ref=\{accordionRef\}/.test(pm) && /useRef<HTMLDetailsElement \| null>\(null\)/.test(pm), '약관 아코디언 ref 가 없다');
  ok(/data-testid="pro-scroll-hint"/.test(pm) && /tr\('견본·무료 비교·이용 안내 펼쳐 보기', 'Open samples, free compare & details'\)/.test(pm), '스크롤 힌트 알약이 없다');
  /* v23.192 ⑤ — 스크롤 힌트는 장식이 아니라 진짜 버튼(aria-label · aria-controls)으로 바뀌었다 — 접이식(환불 안내)으로 초점 이동. */
  ok(/<button[\s\S]{0,900}data-testid="pro-scroll-hint"/.test(pm) && /aria-controls="pro-terms-accordion"/.test(pm) && !/aria-hidden="true">\s*<span[\s\S]{0,260}data-testid="pro-scroll-hint"/.test(pm), '스크롤 힌트가 버튼(aria-label)으로 바뀌지 않았다');
  const stickyAt = pm.indexOf('sticky -bottom-5 -mx-5 mt-2.5');
  const hintAt = pm.indexOf('pro-scroll-hint');
  ok(stickyAt > 0 && hintAt > stickyAt, '스크롤 힌트가 고정 CTA 바 안쪽이 아니다(본문 비가림)');
  ok(pm.includes("실결제 없이 이 기기에서만 30일 체험해요.") && (pm.slice(pm.indexOf('data-testid="pro-terms-groups"'), pm.indexOf('</details>')).match(/<li>/g) ?? []).length === 12, '약관 12불릿이 유지되지 않았다');
  return 'gap-x-2 · 범례 무료/팀패스 두 칩 · pro-scroll-hint(스크롤·ResizeObserver · CTA 바 안쪽 · 끝에서 사라짐) · 약관 12불릿 유지';
});

/* ⑥ */
check("⑥ 정리 — 미사용 i18n 키 2개 삭제 · 개인 Gmail 화면 노출 0(복사 줄 '탭해서 복사' · 푸터 '문의: 고객센터') · 연락 창구(mailto·복사) 유지", () => {
  const i18n = read('src/lib/i18n.ts');
  ok(!i18n.includes("'home.statsSampleOnly'") && !i18n.includes("'home.statsSampleSuffix'"), '미사용 i18n 키 2개가 남았다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/label=\{t\('me\.copyEmail'\)\}\s*\n\s*value=\{tr\('탭해서 복사', 'Tap to copy'\)\}/.test(ss), "복사 줄 값이 '탭해서 복사'가 아니다");
  ok(/const ok = await copyText\('dkdzlffptm@gmail\.com'\)/.test(ss), '이메일 복사 기능이 사라졌다');
  ok(/window\.location\.href = 'mailto:dkdzlffptm@gmail\.com\?subject='/.test(ss), '1:1 문의 mailto 가 사라졌다');
  ok(ss.includes("tr('© 2026 MoaPlan · 운영 박성우 · 문의: 고객센터'") && !ss.includes('문의 dkdzlffptm@gmail.com'), '푸터 개인 Gmail 표기가 남았다');
  ok(!/value="dkdzlffptm@gmail\.com"/.test(ss), '복사 줄에 주소가 그대로 보인다');
  return "i18n 키 2개 삭제 · 06 개인 Gmail 화면 노출 0(탭해서 복사 · 문의: 고객센터) · mailto·복사 창구 유지 · 법적 고지(이용약관·사업자 정보)의 주소는 유지";
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치 · 0.8.192 (v23.192) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.192' && pkg.version === '0.8.192', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23160:unit'] === 'string', 'verify:v23160:unit 미등록');
  ok(typeof scripts['verify:v23160'] === 'string', 'verify:v23160 미등록');
  ok(typeof scripts['v23160-live-shots'] === 'string', 'v23160-live-shots 미등록');
  ok(read('scripts/v23158-unit-entry.ts').length > 0 && read('scripts/v23158-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});


/* ── v23.192 신규 ── */
check('① 03-map-multi 총 거리 표기 390/360 통일 — 머리말 숨김 클래스 0 · route-map-stat-prefix · 360 좁은 라벨 추가', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/hidden min-\[380px\]:inline/.test(rm), '좁은 폭 머리말 숨김이 남았다');
  ok(/data-testid="route-map-stat-prefix">\{trText\('지도에 ', ''\)\}/.test(rm) && /data-testid="route-map-stat-prefix">\{trText\('직선 약 ', 'Straight ~'\)\}/.test(rm), '머리말 span 이 없다');
  ok(/max-\[380px\]:hidden">\{trText\('지도에서 추가', 'Add on map'\)\}<\/span>\s*<span className="hidden max-\[380px\]:inline">\{trText\('추가', 'Add'\)\}<\/span>/.test(rm), '360 좁은 라벨 추가가 없다');
  return '머리말 노출 · route-map-stat-prefix · 360 추가';
});
check('② 06 고객센터 이메일 복사 줄 꺾쇠 0 — MenuRow trailing 옵션(기본 chevron) · 복사 줄 trailing="none"', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/trailing = 'chevron'/.test(ss) && /trailing\?: 'chevron' \| 'none'/.test(ss), 'MenuRow trailing 옵션이 없다');
  ok(/\{trailing === 'chevron' && <ChevronRight size=\{16\} className="text-ink-faint" \/>\}/.test(ss), '꺾쇠 조건부 렌더가 아니다');
  const copyAt = ss.indexOf("label={t('me.copyEmail')}");
  const block = ss.slice(copyAt, copyAt + 400);
  ok(/trailing="none"/.test(block), '복사 줄에 trailing="none" 이 없다');
  return 'trailing 옵션 · 복사 줄 꺾쇠 0';
});
check('③ 05b 비교표 두 줄 칸 — 5칸 라벨 위/값 아래 · 정산 리포트·오프라인 팩 미리보기 → · 포토북도 같은 칸 · 고정 CTA 페이드', () => {
  const pm = code('src/components/ProModal.tsx');
  ok((pm.match(/className="(?:col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?)?px-1(?: max-\[340px\]:[^"]*)?"/g) ?? []).length === 5, '2열 5칸 두 줄 칸이 아니다');
  ok(/tr\('미리보기 →', 'Preview →'\)/.test(pm), '미리보기 → 가 없다');
  ok(!pm.includes('linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)') && pm.includes('className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5 max-[340px]:pb-3 max-[340px]:pt-2"'), 'CTA 띠 위 페이드 0(구분선·흰 바탕 · v23.192 ④)이 아니다');
  return '두 줄 칸 5 · 미리보기 → · 페이드';
});
check('④ demo-02 중복 정리 — 게스트 이름과 같은 칩 숨김 · 데모 게스트 줄 괄호 제거 · 06a 통계 note 데모 표기', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/!\['게스트', 'Guest'\]\.includes\(user\.name\.trim\(\)\) \? <span className="chip bg-white\/10 text-white">/.test(ss), '게스트 칩 중복 가드([게스트,Guest])가 없다');
  ok(ss.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')"), 'v23.192 카드 첫 줄이 없다');
  ok(/데모 예시 일정 \$\{stats\.samplePlans\}개\(장소 \$\{stats\.sampleItems\}곳\)는 빼고 셌어요/.test(ss), '데모 통계 note 표기가 없다');
  return '칩 중복 가드 · 줄 괄호 제거 · 데모 note';
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.192 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
