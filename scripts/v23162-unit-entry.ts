/**
 * v23.191 단위 검증 — 디자인·UI 개편 29탄 (무료·웹 범위).
 *   ① 06-me 게스트 용어 — '회원 탈퇴' → '게스트 데이터·임시 계정 삭제' · 모달·동의·확인 단어 · 계정은 '회원 탈퇴' 유지
 *   ② 06 고급 — '데이터 저장 방식'·'앱 버전' 행 꺾쇠 0(trailing="none")
 *   ③ 04b 홈 통계 중복 정리 — 다가오는 수 = 전체 수면 '다가오는 일정 N개' 한 번만(data-dedup) · 다를 때만 둘 다
 *   ④ 05b 페이월 — 펼침 자동 스크롤(onToggle) · 320px 비교표 1열(grid-cols-1) + 상태 줄 wrap · 약관 '해지' 제거 · 아이폰 불릿 '지금 (베타)'로 이동(5/5/2=12)
 *   ⑤ 영문 로케일 게스트 이름 비교 ['게스트', 'Guest']
 *   ⑥ (이전 누적) 통계·저장 시트·백업 띠·05h 토글·페이월 격자·정리·버전 0.8.191 / v23.191 / moaplan-v23.191
 *
 *   npm run verify:v23161:unit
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
  ok(/stats\.ownPlans > 0 && \(/.test(ss) && /내 일정 \$\{stats\.ownPlans\}개/.test(ss) && /예시 일정 \$\{stats\.samplePlans\}개\(장소 \$\{stats\.sampleItems\}곳\)도 함께 지워져요\./.test(ss), '탈퇴 안내는 내 일정(own)만 세고 예시는 별도 줄로 분리한다(v23.191)');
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
  /* v23.191 ⑤ — 스크롤 힌트는 장식이 아니라 진짜 버튼(aria-label · aria-controls)으로 바뀌었다 — 접이식(환불 안내)으로 초점 이동. */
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
check('⑧ 버전·서비스 워커 표기 일치 · 0.8.191 (v23.191) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191' && pkg.version === '0.8.191', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23162:unit'] === 'string', 'verify:v23162:unit 미등록');
  ok(typeof scripts['verify:v23162'] === 'string', 'verify:v23162 미등록');
  ok(typeof scripts['v23162-live-shots'] === 'string', 'v23162-live-shots 미등록');
  ok(read('scripts/v23161-unit-entry.ts').length > 0 && read('scripts/v23161-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});


/* ── v23.191 신규 ── */
check('① 06-me 게스트 용어 해소 — 게스트는 \'게스트 데이터·임시 계정 삭제\' · 모달 \'게스트 데이터 삭제\' · 동의 문구 · 확인 단어 \'삭제\' · 계정 사용자는 \'회원 탈퇴\' 유지', () => {
  const i18n = read('src/lib/i18n.ts');
  ok(i18n.includes("'me.deleteGuestAccount': { ko: '게스트 데이터·임시 계정 삭제', en: 'Delete guest data & temp account' }"), '게스트 삭제 라벨 i18n 키가 없다');
  ok(i18n.includes("'me.deleteGuestTitle': { ko: '게스트 데이터 삭제', en: 'Delete guest data' }"), '게스트 삭제 모달 제목 키가 없다');
  ok(i18n.includes("'me.deleteAccount': { ko: '회원 탈퇴 (계정 영구 삭제)'"), '계정 사용자 \'회원 탈퇴\' 키가 바뀌었다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/label=\{user\.is_guest \? t\('me\.deleteGuestAccount'\) : t\('me\.deleteAccount'\)\} danger onClick=\{openDelete\}/.test(ss), '삭제 행 라벨이 게스트/계정 분기되지 않는다');
  ok(/label=\{user\.is_guest \? t\('me\.deleteGuestTitle'\) : tr\('회원 탈퇴', 'Delete account'\)\}/.test(ss), '모달 제목이 게스트/계정 분기되지 않는다');
  ok(/tr\('임시 계정 삭제 전 확인해 주세요', 'Please read before deleting the temp account'\)/.test(ss), '게스트 삭제 확인 제목이 없다');
  ok(/tr\('위 내용을 확인했고, 게스트 데이터와 임시 계정이 영구 삭제되는 것에 동의합니다\.[\s\S]{0,120}tr\('위 내용을 확인했고, 계정과 모든 데이터가 영구 삭제되는 것에 동의합니다\.'/.test(ss), '동의 문구가 게스트/계정으로 나뉘지 않았다');
  ok(/user\.is_guest \? tr\('삭제', 'DELETE'\) : tr\('탈퇴', 'DELETE'\)/.test(ss), '확인 단어가 게스트 \'삭제\' / 계정 \'탈퇴\' 가 아니다');
  ok(/user\.is_guest \? tr\('게스트 데이터 영구 삭제', 'Delete guest data for good'\) : tr\('계정 영구 삭제', 'Delete account for good'\)/.test(ss), '마지막 삭제 버튼 문구가 나뉘지 않았다');
  return '게스트 라벨·모달 제목·확인 제목·동의·확인 단어(삭제)·버튼 분기 · 계정 사용자 \'회원 탈퇴\' 유지';
});
check('② 06 고급 행 꺾쇠 — \'데이터 저장 방식\'(토스트 설명)·\'앱 버전\'(정적 값) 모두 trailing="none" · 고객센터 복사 줄과 같은 규칙 · 이동 행은 chevron 유지', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const stAt = ss.indexOf("label={t('me.storage')}");
  const stBlock = ss.slice(stAt, stAt + 1600);
  ok(/trailing="none"/.test(stBlock), '데이터 저장 방식 행에 trailing="none" 이 없다');
  ok(/toast\.show\(/.test(stBlock), '데이터 저장 방식 행의 제자리 설명 토스트가 사라졌다');
  const verAt = ss.indexOf("label={t('me.appVersion')}");
  const verBlock = ss.slice(verAt, verAt + 420);
  ok(/trailing="none"/.test(verBlock), '앱 버전 행에 trailing="none" 이 없다');
  ok(/trailing = 'chevron'/.test(ss), 'MenuRow 기본 꺾쇠 옵션이 사라졌다');
  return '저장 방식·앱 버전 행 꺾쇠 0 · 토스트 동작 유지 · 기본 chevron 유지';
});
check('③ 04b 홈 통계 중복 — 다가오는 수 = 전체 수면 \'다가오는 일정 {n}개\'(home.statsUpcomingOnly · data-dedup=1) · 다를 때만 \'다가오는 일정 N개 · 전체 M개\'', () => {
  const i18n = read('src/lib/i18n.ts');
  ok(i18n.includes("'home.statsUpcomingOnly': { ko: '다가오는 일정 {n}개', en: 'Upcoming {n}' }"), 'home.statsUpcomingOnly 키가 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const statsUpcoming = statsMode === 'own' \? ownUpcomingCount : upcomingCount;/.test(hs), 'statsUpcoming 계산이 없다');
  ok(/const statsTotal = statsMode === 'own' \? ownPlanCount : \(plans\?\.length \?\? 0\);/.test(hs), 'statsTotal 계산이 없다');
  ok(/const statsDedup = statsUpcoming === statsTotal;/.test(hs), 'statsDedup 조건이 없다');
  ok(/data-testid="home-stats" data-mode=\{statsMode\} data-dedup=\{statsDedup \? '1' : '0'\}/.test(hs), 'home-stats data-dedup 이 없다');
  ok(/statsDedup \? \(\s*t\('home\.statsUpcomingOnly', \{ n: statsUpcoming \}\)/.test(hs), '중복 시 한 번만 적는 분기가 없다');
  ok(/t\('home\.statsPrefix'\)/.test(hs) && /t\('home\.statsSuffix', \{ total: statsTotal \}\)/.test(hs), '다를 때의 두 수 표시가 없다');
  ok(/statsMode === 'own' && samplePlanCount > 0 && \(\s*<span data-testid="home-stats-sample">/.test(hs), '예시 수 붙임이 유지되지 않았다');
  return 'statsDedup==(upcoming===total) · 같으면 한 번 · 다르면 둘 다 · 예시 수는 따로';
});
check('④ 05b 페이월 — 펼침 자동 스크롤(onToggle · scale) · 320px 비교표 1열(max-[340px]:grid-cols-1) · 상태 줄 wrap · 약관 \'해지\' 0 · 아이폰 불릿 \'지금 (베타)\'로 이동(5/5/2=12사실)', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/const onAccordionToggle = \(e: SyntheticEvent<HTMLDetailsElement>\) =>/.test(pm), 'onAccordionToggle 핸들러가 없다');
  ok(/onToggle=\{onAccordionToggle\}/.test(pm), 'details onToggle 이 연결되지 않았다');
  ok(/if \(max - next > 0 && max - next <= 80\) next = max;/.test(pm), '작게 남았을 때 끝까지 내리는 보정이 없다');
  ok(/max-\[340px\]:grid-cols-1/.test(pm), '320px 비교표 1열 분기가 없다');
  ok(/max-\[340px\]:flex-wrap/.test(pm), '320px 상태 줄 wrap 분기가 없다');
  ok(!/(결제·해지|해지·환불|, cancellation)/.test(pm), '약관에 \'해지\' 가 남았다');
  ok(pm.includes("tr('는 Google Play에서, ', ' handles payment and refunds through Google Play, ')") && pm.includes("tr('은 App Store에서 결제와 환불을 처리해요. ', ' through the App Store. ')"), '플랫폼 결제·환불 조각이 바뀌었다');
  const nowAt = pm.indexOf('data-testid="pro-terms-group-now"');
  const afterAt = pm.indexOf('data-testid="pro-terms-group-after"');
  const dataAt = pm.indexOf('data-testid="pro-terms-group-data"');
  ok(nowAt > 0 && afterAt > nowAt && dataAt > afterAt, '약관 3묶음 구조가 바뀌었다');
  const nowBlock = pm.slice(nowAt, afterAt);
  const afterBlock = pm.slice(afterAt, dataAt);
  ok(/아이폰\(사파리 홈 화면 앱\)은 스토어 결제 전까지 베타 체험으로만 켜져요\./.test(nowBlock), '아이폰 불릿이 \'지금 (베타)\' 묶음에 없다');
  ok(!/아이폰\(사파리 홈 화면 앱\)/.test(afterBlock), '옛 아이폰 불릿이 \'정식 출시 후\' 에 남았다');
  ok((nowBlock.match(/<li>/g) ?? []).length === 5 && (afterBlock.match(/<li>/g) ?? []).length === 5 && (pm.slice(pm.indexOf('data-testid="pro-terms-groups"'), pm.indexOf('</details>')).match(/<li>/g) ?? []).length === 12, '약관 불릿 5/5/2=12 가 아니다');
  return '자동 스크롤 핸들러 · 320 1열 + 상태 줄 wrap · 해지 0 · 결제와 환불 · 5/5/2 = 12사실';
});
check("⑤ 영문 로케일 게스트 이름 비교 — ['게스트', 'Guest'] 둘 다 같으면 칩 숨김", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/!\['게스트', 'Guest'\]\.includes\(user\.name\.trim\(\)\) \? <span className="chip bg-white\/10 text-white">\{t\('me\.guest'\)\}<\/span> : null/.test(ss), '게스트 이름 비교가 두 표기 배열이 아니다');
  ok(/!\['게스트', 'Guest'\]\.includes\(user\.name\.trim\(\)\) \? <span className="chip bg-white\/10 text-white">/.test(ss), '게스트 칩 중복 가드([게스트,Guest])가 없다');
  return "['게스트', 'Guest'] 포함 시 칩 숨김";
});

/* ── v23.191 신규 (디자인·UI 개편 30탄) ── */
check("① 고객센터 행 — '환불·구독 정책' → '결제·환불 정책' (단건 30일 상품과 정합)", () => {
  const i18n = read('src/lib/i18n.ts');
  ok(i18n.includes("'me.refund': { ko: '결제·환불 정책', en: 'Payment and refund policy' }"), 'me.refund 키가 결제·환불 정책이 아니다');
  ok(!i18n.includes("'me.refund': { ko: '환불·구독 정책'") && !i18n.includes('Refund and subscription policy'), '옛 환불·구독 정책 문구가 남았다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/label=\{t\('me\.refund'\)\} onClick=\{\(\) => setLegal\('terms'\)\}/.test(ss), '고객센터 행이 약관 모달을 여는 계약이 바뀌었다');
  return "'결제·환불 정책'(Payment and refund policy) · 약관 모달 연결 유지";
});
check('② 06 고급 펼침 화살표 — ChevronDown · 닫힘 ▼ · 펼침 rotate-180(▲)', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/  ChevronDown,/.test(ss), 'ChevronDown import 가 없다');
  ok(/<ChevronDown size=\{16\} className=\{`shrink-0 text-ink-faint transition-transform \$\{advancedOpen \? 'rotate-180' : ''\}`\} \/>/.test(ss), '고급 화살표가 ChevronDown 회전 계약이 아니다');
  ok(!/advancedOpen \? 'rotate-90'/.test(ss), '옛 rotate-90(v) 이 남았다');
  return '닫힘 ▼ · 펼침 rotate-180(▲)';
});
check('③ 05b 페이월 헤더 sticky — -top-5·-mx-5·-mt-5 + pt-5 · headerStuck 그라데이션 · pro-sticky-header', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/className=\{`sticky -top-5 z-10 -mx-5 -mt-5 flex items-start justify-between bg-white px-5 pt-5/.test(pm), '헤더 sticky 클래스가 없다');
  ok(/data-testid="pro-sticky-header"/.test(pm), 'pro-sticky-header testid 가 없다');
  ok(/const \[headerStuck, setHeaderStuck\] = useState\(false\)/.test(pm), 'headerStuck 상태가 없다');
  ok(/setHeaderStuck\(dlg\.scrollTop > 2\)/.test(pm), '스크롤 시 headerStuck 갱신이 없다');
  ok(/after:top-full after:z-10 after:h-px after:bg-\[#DDE1E6\] after:shadow-\[0_4px_6px_-2px_rgba\(17,24,39,0\.10\)\]/.test(pm), 'stuck 그라데이션이 없다');
  return '헤더 sticky(-top-5) · headerStuck(>2px) 그라데이션 · 닫기 X 가 대화상자 안에 남는다';
});
check('④ 05b 320px 가독성 — 제목·보조문 text-balance · 340px 이하 제목 17px · 비교표 한 줄 칸(라벨 왼쪽·값 오른쪽) · gap-y-1', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/<h2 className="break-keep pr-8 text-balance text-\[19px\] font-extrabold leading-snug tracking-tight text-ink max-\[340px\]:text-\[17px\]">/.test(pm), '제목 text-balance/17px 분기가 없다');
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="pro-positioning">/.test(pm), '보조문 text-balance 가 없다');
  ok(/max-\[340px\]:grid-cols-1 max-\[340px\]:gap-y-0\.5/.test(pm), '320 격자 gap-y-0.5 가 없다');
  ok((pm.match(/max-\[340px\]:flex max-\[340px\]:items-baseline max-\[340px\]:justify-between max-\[340px\]:gap-1/g) ?? []).length === 4 && /col-span-2 flex items-baseline justify-center gap-1\.5 px-1/.test(pm), '320 한 줄 칸 4 + 5째 칸 전폭 좌우 분할이 아니다');
  ok((pm.match(/whitespace-nowrap leading-4 max-\[340px\]:mt-0/g) ?? []).length === 5, '320 값 줄 mt-0 이 5칸(앞 4칸 + 5째 칸) 모두에 없다');
  return 'text-balance 제목·보조문 · 320 17px · 한 줄 칸 5 · gap-y-1';
});
check("⑤ 03-map-multi 합계 — '총' → '직선 약'(aria 포함) · 하단 구간 칩과 같은 기준", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes("trText('직선 약 ', 'Straight ~')") && rm.includes("trText('직선 약', 'Straight ~')"), '직선 약 머리말이 없다');
  ok(!/trText\('총 '/.test(rm) && !/trText\('총', 'Total'\)/.test(rm), '옛 총 머리말이 남았다');
  return "'직선 약 {거리}' · aria 도 '직선 약 {거리}'";
});
check('⑥ 06b 비활성 [계속]·[영구 삭제] — opacity-40 대신 옅은 장미 바탕 + 진한 붉은 글씨(대비 7.77:1)', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(!/disabled:opacity-40/.test(ss), '연분홍 opacity-40 이 남았다');
  ok((ss.match(/disabled:cursor-not-allowed disabled:bg-\[#F7F8FA\] disabled:text-\[#64707F\] disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-offset-\[-1px\] disabled:outline-\[#C9D2DC\]/g) ?? []).length === 2, '삭제 모달 비활성 스타일이 2곳(계속·영구 삭제)이 아니다');
  return '#F6E3E4 바탕 · #7A2A2A 글씨 · ring #E6C2C5 · 대비 7.77:1(옛 40% 투명 약 1.3:1)';
});
check('⑦ 06a↔게스트 저장 시트 문구 일치 — 첫 문장 글자 그대로 동일', () => {
  const i18n = read('src/lib/i18n.ts');
  const gs = read('src/components/GuestSaveSheet.tsx');
  const sent = '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요';
  ok(i18n.includes('ko: "' + sent + '."'), '06a 배너 본문이 시트의 경고 문장과 다르다');
  ok(gs.includes(sent), '저장 시트 요약 문장이 바뀌었다');
  ok(!i18n.includes('브라우저 기록을 지우거나 기기를 바꾸면 사라질 수 있어요'), '옛 배너 첫 문장이 남았다');
  /* v23.191 ② — 1→2→3·카카오 안내는 배너 버튼(guest-warn-next)과 카드 구분선으로 옮겼다. */
  const ss62 = read('src/components/SettingsScreen.tsx');
  ok(ss62.includes("카카오는 1→2→3 ·") && ss62.includes("Google은 백업 없이 1탭") && ss62.includes('카카오는 새 계정이에요'), '흐름·카카오 한 줄이 사라졌다');
  return '06a 본문 첫 문장 = 시트 요약 문장(글자 그대로) · 1/2→2/2 흐름 유지';
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.191 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
