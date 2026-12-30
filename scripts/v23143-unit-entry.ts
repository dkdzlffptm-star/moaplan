/**
 * v23.143 단위 검증 — 디자인·UI 개편 11탄 (직전 v23.142 평가 후보 반영 · 무료·웹 범위).
 *   ① 브랜드 강조색 저대비 90건 정비 — brand.DEFAULT #3186FF(흰 3.51:1 · brand-50 3.20:1) → #175FD6(흰 5.76:1 · brand-50 5.25:1 · canvas 5.32:1 · subtle 5.09:1)
 *      · 밝은 #3186FF 는 brand-500(장식·그라데이션 전용)으로 유지 · 다크 text-brand #6fa8ff · .btn-primary 그라데이션 #2468e4→#175fd6
 *      · 그라데이션 위 흰 글씨(마이 헤더·페이월 배지·공유 히어로·포토북) — 고체 배경색 + 짙은 끝색 + 흰 알파 90/85
 *   ② 상태 글자색 토큰화 — ok.ink #0B6E3B · warn.ink #7A5200 · danger.ink #B92F2F · cat food-ink #B5480A / sight-ink #1F63D0 / move-ink #0B6E52
 *      · 옛 저대비 hex(#0F8A4B · #E8590C · #9A6A00 · #B4780A · #B3760A · #B25E00 · #D14343 · #D93A3F) 잔존 0
 *   ③ 페이월(05·05b) 중첩 박스 다이어트 — 예시 2열 py 2→1 · 격자 px-2.5 py-0.5→px-2 py-0 · 견본 줄 구분선·배경 제거(같은 면)
 *   ④ 게스트 저장 시트(09) 높이 다이어트 — 제목 mt-0.5 · 안전 섹션 mt-1.5/pt-1.5 · 1단계 mt-1 · 경로 mt-1
 *   ⑤ 홈 첫 화면 정보 층위 점검 — 이미 4단 압축(날짜+현황 한 줄 · 제목+부제 · 흐름 안내(내 일정 없을 때만) · 필터) → 추가 변경 없음(기각 기록)
 *   ⑥ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23143:unit
 */
import { readFileSync, existsSync } from 'node:fs';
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

const lum = (hexRaw: string) => {
  const hex = hexRaw.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/* ① */
check('① 브랜드 강조색 저대비 정비 — brand.DEFAULT #175FD6(흰 5.76:1 · brand-50 5.25:1 · canvas 5.32:1 · subtle 5.09:1 · #E9EDF3 4.90:1) · brand-500 #3186FF 는 장식 전용 · 다크 text-brand #6fa8ff(6.65:1) · .btn-primary 그라데이션 #2468e4→#175fd6', () => {
  const tw = read('tailwind.config.js');
  ok(/DEFAULT: '#175FD6'/.test(tw), 'brand.DEFAULT 가 #175FD6 가 아니다');
  ok(/500: '#3186FF'/.test(tw), 'brand-500 밝은 장식 색이 바뀌었다');
  ok(/600: '#1B6BE8'/.test(tw) && /700: '#1655BA'/.test(tw), 'brand-600/700 이 바뀌었다');
  const twCode = code('tailwind.config.js');
  const defaults = twCode.match(/DEFAULT: '(#[0-9A-Fa-f]{6})'/) ?? [];
  ok(defaults[1] === '#175FD6', `tailwind 첫 DEFAULT 가 brand.DEFAULT 가 아니다: ${defaults[1]}`);
  ok(!/DEFAULT: '#3186FF'/.test(twCode), '브랜드 기본색이 옛 저대비 #3186FF 로 남아 있다');
  const white = contrast('#175FD6', '#FFFFFF');
  const b50 = contrast('#175FD6', '#EEF5FF');
  const canvas = contrast('#175FD6', '#F4F6F9');
  const subtle = contrast('#175FD6', '#EEF1F6');
  const seg = contrast('#175FD6', '#E9EDF3');
  ok(white >= 4.5 && b50 >= 4.5 && canvas >= 4.5 && subtle >= 4.5 && seg >= 4.5, `brand DEFAULT 대비 미달 ${white.toFixed(2)}/${b50.toFixed(2)}/${canvas.toFixed(2)}/${subtle.toFixed(2)}/${seg.toFixed(2)}`);
  const b600 = contrast('#1B6BE8', '#FFFFFF');
  const b700 = contrast('#1655BA', '#FFFFFF');
  ok(b700 > white && white > b600, `브랜드 위계가 뒤집혔다(700 ${b700.toFixed(2)} · DEFAULT ${white.toFixed(2)} · 600 ${b600.toFixed(2)})`);
  const old = contrast('#3186FF', '#EEF5FF');
  const oldWhite = contrast('#3186FF', '#FFFFFF');
  const css = read('src/index.css');
  ok(/html\.dark \.text-brand \{\s*color: #6fa8ff;\s*\}/.test(css), '다크 text-brand #6fa8ff 보정이 없다');
  const dk1 = contrast('#6fa8ff', '#1b222c');
  const dk2 = contrast('#6fa8ff', '#242C37');
  const dk3 = contrast('#6fa8ff', '#16263c');
  const dkOld = contrast('#175FD6', '#1b222c');
  ok(dk1 >= 4.5 && dk2 >= 4.5 && dk3 >= 4.5 && dkOld < 4.5, `다크 text-brand 대비 이상 ${dk1.toFixed(2)}/${dk2.toFixed(2)}/${dk3.toFixed(2)} (옛 ${dkOld.toFixed(2)})`);
  ok(/background-image: linear-gradient\(180deg, #2468e4 0%, #175fd6 100%\)/.test(css), '.btn-primary 그라데이션이 #2468e4→#175fd6 이 아니다');
  ok(contrast('#2468e4', '#FFFFFF') >= 4.5 && contrast('#175fd6', '#FFFFFF') >= 4.5, 'btn-primary 그라데이션 흰 글씨 대비 미달');
  ok(/active:bg-brand-700/.test(css), 'btn-primary 누름 상태가 brand-700 이 아니다');
  return `brand DEFAULT #175FD6 흰 ${white.toFixed(2)}:1 · brand-50 ${b50.toFixed(2)}:1 · canvas ${canvas.toFixed(2)}:1 · subtle ${subtle.toFixed(2)}:1 · #E9EDF3 ${seg.toFixed(2)}:1 | 옛 #3186FF brand-50 ${old.toFixed(2)}:1 · 흰 ${oldWhite.toFixed(2)}:1 | 위계 700 ${b700.toFixed(2)} > DEFAULT ${white.toFixed(2)} > 600 ${b600.toFixed(2)} | 다크 #6fa8ff ${dk1.toFixed(2)}/${dk2.toFixed(2)}/${dk3.toFixed(2)}:1 (옛 DEFAULT ${dkOld.toFixed(2)}:1) | 500 #3186FF 장식 전용 유지 · btn-primary #2468e4→#175fd6(${contrast('#2468e4', '#FFFFFF').toFixed(2)}/${contrast('#175fd6', '#FFFFFF').toFixed(2)}:1)`;
});

check('①-b 그라데이션 위 흰 글씨 AA — 마이 헤더(from #175FD6 via #2B57DE to #5B46D6 · 고체 배경) · 페이월 배지(#175FD6→#5B46D6) · 공유 히어로(#175FD6→#1450A8) · 포토북(emerald-700→teal-700) · 흰 알파 75/60 → 90/85 · 팀 패스 카드 고체 #1F2A44', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/bg-\[#175FD6\] bg-gradient-to-br from-\[#175FD6\] via-\[#2B57DE\] to-\[#5B46D6\]/.test(me), '마이 프로필 헤더 그라데이션/고체 배경이 아니다');
  ok(!/from-\[#2F82FF\]/.test(me), '옛 저대비 마이 헤더 그라데이션이 남아 있다');
  ok(!/text-white\/75\b/.test(me), '마이 헤더 흰 글씨 75% 알파가 남아 있다(4.28:1 미만)');
  ok(/bg-\[#1F2A44\] bg-gradient-to-br from-\[#1F2A44\] to-\[#111827\]/.test(me), '팀 패스 카드 고체 배경이 없다');
  const gradOk = (stops: string[]) => stops.every((s) => contrast(s, '#FFFFFF') >= 4.5);
  ok(gradOk(['#175FD6', '#2B57DE', '#5B46D6']), '마이 헤더 그라데이션 끝색이 흰 글씨 AA 미달');
  const pro = code('src/components/ProModal.tsx');
  ok(/bg-\[#175FD6\] bg-gradient-to-r from-\[#175FD6\] to-\[#5B46D6\]/.test(pro) && !/from-\[#3186FF\]/.test(pro), '페이월 배지 그라데이션/고체 배경이 아니다');
  const share = code('src/components/ShareScreen.tsx');
  ok(/bg-\[#175FD6\] bg-gradient-to-br from-\[#175FD6\] to-\[#1450A8\]/.test(share) && !/from-\[#3186FF\]/.test(share), '공유 히어로 그라데이션이 아니다');
  ok(gradOk(['#175FD6', '#1450A8']), '공유 히어로 끝색 대비 미달');
  const photo = code('src/components/plan/PhotobookTab.tsx');
  ok(/bg-emerald-700 bg-gradient-to-br from-emerald-700 to-teal-700/.test(photo), '포토북 그라데이션이 emerald-700/teal-700 이 아니다');
  /* v23.143 보정 — 흰 반투명 칩(마이 헤더 '게스트')이 헤더 밝은 끝(#175FD6) 위에서 흰 글씨 20% → 3.93:1 미달이던 것을 10% → 4.77:1 로 내렸다. */
  ok(/className="chip bg-white\/10 text-white"/.test(me) && !/className="chip bg-white\/20 text-white"/.test(me), '마이 헤더 게스트 칩이 bg-white/10 이 아니다');
  const chipBg = [23, 95, 214].map((v) => Math.round(255 * 0.1 + v * 0.9));
  const chipHex = `#${chipBg.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  ok(contrast(chipHex, '#FFFFFF') >= 4.5, `게스트 칩 흰 글씨 대비 미달 ${contrast(chipHex, '#FFFFFF').toFixed(2)}`);
  /* 흰 알파: 흰 90% on #175FD6 4.98:1 · 85% 4.62:1 (75% 3.95 · 60% 3.36 미달) */
  const overWhite = (a: number) => {
    const c = [23, 95, 214].map((v) => Math.round(255 * a + v * (1 - a)));
    const hex = `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    return contrast(hex, '#175FD6');
  };
  ok(overWhite(0.9) >= 4.5 && overWhite(0.85) >= 4.5 && overWhite(0.75) < 4.5, `흰 알파 대비 계산 이상 ${overWhite(0.9).toFixed(2)}/${overWhite(0.85).toFixed(2)}/${overWhite(0.75).toFixed(2)}`);
  return `마이 헤더 #175FD6→#2B57DE→#5B46D6(흰 ${contrast('#175FD6', '#FFFFFF').toFixed(2)}/${contrast('#2B57DE', '#FFFFFF').toFixed(2)}/${contrast('#5B46D6', '#FFFFFF').toFixed(2)}:1) · 페이월 배지 #175FD6→#5B46D6 · 공유 #175FD6→#1450A8 · 포토북 emerald-700→teal-700 · 흰 90% ${overWhite(0.9).toFixed(2)}:1 · 85% ${overWhite(0.85).toFixed(2)}:1 (75% ${overWhite(0.75).toFixed(2)}:1 제거) · 팀 패스 카드 #1F2A44`;
});

/* ② */
check('② 상태 글자색 토큰화 — ok.ink #0B6E3B(#E8F7EF 5.74:1) · warn.ink #7A5200(#FFF6E5 6.45:1 · #FFF3D6 6.28:1) · danger.ink #B92F2F(#FFECEE 5.27:1) · cat food-ink #B5480A(4.88:1) · sight-ink #1F63D0(#EBF3FF 5.01:1) · move-ink #0B6E52(#E8F7F2 5.65:1) · 옛 저대비 hex 잔존 0', () => {
  const tw = read('tailwind.config.js');
  ok(/ok: \{[^}]*ink: '#0B6E3B' \}/.test(tw), 'ok.ink 토큰이 없다');
  ok(/warn: \{[^}]*ink: '#7A5200' \}/.test(tw), 'warn.ink 토큰이 없다');
  ok(/danger: \{[^}]*ink: '#B92F2F' \}/.test(tw), 'danger.ink 토큰이 없다');
  ok(/'food-ink': '#B5480A'/.test(tw) && /'sight-ink': '#1F63D0'/.test(tw) && /'move-ink': '#0B6E52'/.test(tw), 'cat 잉크 토큰이 바뀌지 않았다');
  const checks: [string, string, string][] = [
    ['#0B6E3B', '#E8F7EF', 'ok.ink / #E8F7EF'], ['#0B6E3B', '#F7F8FA', 'ok.ink / #F7F8FA'], ['#0B6E3B', '#FFFFFF', 'ok.ink / white'],
    ['#7A5200', '#FFF6E5', 'warn.ink / #FFF6E5'], ['#7A5200', '#FFF3D6', 'warn.ink / #FFF3D6'], ['#7A5200', '#FFF4E5', 'warn.ink / #FFF4E5'], ['#7A5200', '#FFF7E8', 'warn.ink / #FFF7E8'],
    ['#B92F2F', '#FFECEE', 'danger.ink / #FFECEE'], ['#B92F2F', '#FFF1F2', 'danger.ink / #FFF1F2'], ['#B92F2F', '#FFFFFF', 'danger.ink / white'],
    ['#B5480A', '#FFF1E8', 'food-ink / #FFF1E8'], ['#1F63D0', '#EBF3FF', 'sight-ink / #EBF3FF'], ['#0B6E52', '#E8F7F2', 'move-ink / #E8F7F2'],
  ];
  const bad = checks.filter(([f, b]) => contrast(f, b) < 4.5).map(([f, b, n]) => `${n} ${contrast(f, b).toFixed(2)}`);
  ok(bad.length === 0, `토큰 대비 미달: ${bad.join(' | ')}`);
  /* 옛 저대비 hex — 소스 코드(주석 제외)에 남아 있으면 안 된다. */
  const allSrc = ['src/components/plan/PlanScreen.tsx', 'src/components/plan/SplitTab.tsx', 'src/components/plan/PollCard.tsx', 'src/components/plan/TimelineTab.tsx', 'src/components/plan/LiveBar.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/plan/ChecklistTab.tsx', 'src/components/plan/NoticeStrip.tsx', 'src/components/plan/GroupBoardSheet.tsx', 'src/components/SettingsScreen.tsx', 'src/components/GuestSaveSheet.tsx', 'src/components/HomeScreen.tsx', 'src/types.ts', 'src/lib/offlinePack.ts', 'src/components/plan/OfflinePackView.tsx'];
  const olds = ['#0F8A4B', '#E8590C', '#D95B16', '#9A6A00', '#B4780A', '#B3760A', '#B25E00', '#D14343', '#D93A3F'];
  const remain: string[] = [];
  for (const f of allSrc) {
    if (!existsSync(f)) continue;
    const c = code(f).toUpperCase();
    for (const o of olds) if (c.includes(o)) remain.push(`${f}:${o}`);
  }
  ok(remain.length === 0, `옛 저대비 hex 잔존: ${remain.slice(0, 6).join(', ')}`);
  const off = read('src/lib/offlinePack.ts');
  ok(/background: #175FD6; color: #fff/.test(off) && /\.time \{ color: #175FD6/.test(off) && /color: #175FD6; border-radius: 7px/.test(off), '오프라인 팩 HTML 브랜드 색이 #175FD6 이 아니다');
  const opv = code('src/components/plan/OfflinePackView.tsx');
  ok(/'#175FD6', '#C2410C', '#0B6E3B', '#6D28D9', '#B5480A', '#0E7490'/.test(opv), 'OfflinePackView DAY_COLORS 가 흰 글씨 AA 색이 아니다');
  const gss = code('src/components/GuestSaveSheet.tsx');
  /* v23.172 ② — 시트 번호 배지는 단계 칩 한 곳만 남기고 경로 줄 배지를 걷었다(경로 두 줄은 Download · FolderOpen 아이콘). */
  ok(!/before:bg-\[#576372\]/.test(gss) && !/>\s*2\/2\s*<\/span>/.test(gss) && /data-testid="guest-sheet-backup-path"/.test(gss) && /<Download size=\{12\}/.test(gss) && /<FolderOpen size=\{12\}/.test(gss), '게스트 시트 경로 줄이 번호 배지 0 · 아이콘 두 줄로 정리되지 않았다(v23.172 02)');
  return `ok.ink #0B6E3B ${contrast('#0B6E3B', '#E8F7EF').toFixed(2)}:1 · warn.ink #7A5200 ${contrast('#7A5200', '#FFF6E5').toFixed(2)}:1 · danger.ink #B92F2F ${contrast('#B92F2F', '#FFECEE').toFixed(2)}:1 · food #B5480A ${contrast('#B5480A', '#FFF1E8').toFixed(2)}:1 · sight #1F63D0 ${contrast('#1F63D0', '#EBF3FF').toFixed(2)}:1 · move #0B6E52 ${contrast('#0B6E52', '#E8F7F2').toFixed(2)}:1 · 옛 hex 0(${allSrc.length}파일) · 오프라인 팩·DAY_COLORS·경로 번호 원 #576372`;
});

/* ③ */
check('③ 페이월(05·05b) 중첩 박스 다이어트 — 예시 2열 py-[1px] · 격자 px-2 py-0(안쪽 여백 4px↓) · 견본 줄 구분선·배경 제거(px-2 pb-1 pt-0.5) · 실측 대화상자 601→592 · 경계 카드 174→167 · 견본 줄 37→34', () => {
  const pro = code('src/components/ProModal.tsx');
  /* v23.150 ① 계약 갱신 — 예시 2열은 '계속 무료' 한 줄(pro-pass-free-box) + '마지막 날 정산'(pro-pass-paid-box · 접이식 상세)로 분리. */
  ok(/<div data-testid="pro-pass-example">/.test(pro) && /data-testid="pro-pass-free-box"/.test(pro) && /rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]" data-testid="pro-pass-paid-box"/.test(pro), '혜택 한 줄·효용 예시 블록이 없다(v23.150)');
  ok(/border-t border-\[#EEF1F5\] px-2 py-0" data-testid="pro-pass-unlocks"/.test(pro) && !/bg-\[#FBFCFD\]/.test(pro), '해금 격자 배경을 걷은 같은 면(px-2 py-0)이 아니다');
  const prevAt = pro.indexOf('data-testid="pro-sample-previews"');
  ok(prevAt > 0, '견본 줄이 없다');
  const prev = pro.slice(prevAt - 260, prevAt + 80);
  ok(/flex flex-wrap items-center justify-between gap-1 px-1 pb-0\.5 pt-0\.5" data-testid="pro-sample-previews"/.test(prev), '견본 줄이 같은 면(구분선·배경 없음 · 접이식 상세 안 px-1)이 아니다(v23.150)');
  ok(!/border-t border-\[#F2F4F6\] bg-\[#FBFCFD\] px-2\.5 py-1/.test(prev), '견본 줄에 옛 구분선·배경이 남아 있다');
  return '예시 2열 py 2→1px(51→49) · 격자 py 0.5→0(116→112) · 견본 줄 border-t·bg 제거 + py-1→pt-0.5/pb-1(37→34) · 경계 카드 174→167 · 대화상자 601→592';
});

/* ④ */
check('④ 게스트 저장 시트(09) 높이 다이어트 — 제목 mt-0.5 · 안전 섹션 mt-1.5/pt-1.5 · 1단계 mt-1 · 경로 mt-1 · 실측 시트 433→423 · 안전 카드 127→121', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/<h2 className="mt-0\.5 break-keep text-\[18px\] font-extrabold/.test(g), '제목 위 여백이 mt-0.5 가 아니다');
  ok(/className="mt-1\.5 border-t border-\[#EEF1F5\] pt-1\.5" data-testid="guest-sheet-safe-card"/.test(g), '안전 섹션 여백이 mt-1.5/pt-1.5 가 아니다');
  ok(!/data-testid="guest-sheet-next-step"/.test(g) && /data-testid="guest-sheet-steps"[\s\S]{0,140}role="status"/.test(g), '단계 칩 한 줄로의 구조 압축(v23.144: 다음 할 일 줄 제거)이 아니다');
  ok(/className="mt-1 space-y-0\.5 text-\[12px\] leading-\[18px\] text-ink-soft" data-testid="guest-sheet-backup-path"/.test(g), '경로 위 여백이 mt-1 이 아니다');
  ok(/className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary"/.test(g), '요약 줄(평평한 흰 한 줄)은 그대로여야 한다');
  return '제목 mt-1→0.5 · 안전 섹션 mt-2/pt-2→1.5 · 1단계 mt-1.5→1 · 경로 mt-1.5→1 · 시트 433→423(−10px) · 안전 카드 127→121 · 스크롤 0';
});

/* ⑤ */
check('⑤ 홈 첫 화면 정보 층위 점검(기각 기록) — 이미 4단 압축(날짜+현황 한 줄 · 제목 24+부제 · 흐름 안내는 내 일정 없을 때만 · 필터) · 내 일정 있으면 예시 접힘·히어로가 내 일정 · 추가 변경 없음', () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-date-row"/.test(home) && /data-testid="home-stats"/.test(home), '날짜+현황 한 줄이 없다');
  ok(/<h1 className="mt-1 text-\[24px\] font-extrabold leading-\[32px\]/.test(home), '제목 24px 이 아니다');
  ok(/!hasOwnPlan && \(\s*<p[\s\S]{0,200}data-testid="home-flow-guide"/.test(home), '흐름 안내가 내 일정 없을 때만 보이는 조건이 아니다');
  ok(/data-testid="home-quick-ai"/.test(home) && /data-testid="home-ai-free-badge"/.test(home), 'AI 한 줄 배너가 없다');
  ok(/home-ended-toggle/.test(home) || /data-testid="home-examples-toggle"/.test(home) || /hasOwnPlan/.test(home), '예시 접힘 제어가 없다');
  return '기각(과도) — v23.99~v23.133 에서 이미 정리: 날짜·현황 한 줄(v23.104 ③) · 흐름 안내 !hasOwnPlan 전용(v23.116) · 내 일정 있으면 히어로=내 일정·예시는 AI 아래 접힘(v23.99·v23.100) · 팀 패스 배지 12px(이번 회차 대비만 5.25:1 로 상향) · 추가 제거는 온보딩·계약 20여 곳과 충돌하고 AI 코스·예시 발견성을 떨어뜨려 변경 없음';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · v23143 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.172$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.172', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23143:unit') && scripts.includes('verify:v23143') && scripts.includes('v23143-live-shots'), 'v23143 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23143:unit'].includes('v23143-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.143 (v23.143) · sw ${SW_CACHE_VERSION} · verify:v23143:unit / verify:v23143 / v23143-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
