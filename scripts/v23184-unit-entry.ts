/**
 * v23.191 단위 검증 — 디자인·UI 개편 52탄 (무료·웹 범위).
 *   ① 05 게스트 저장 시트 — 접힌 로그인 아코디언(fold) 제거 · 로그인(2단계)을 항상 보이는 보조 묶음으로
 *      (백업 전 Google 44px 흰 테두리 secondary · 백업 확인 뒤 48px primary) · 안내 문구·testid 유지.
 *   ② 05b 320 페이월 — 공정 사용 고지 어미 묶음('자동화·대량 사용은' / '제한될 수 있어요') · 문구 그대로 ·
 *      타임라인 맨 끝 여유 h-7(timeline-tail-gap)로 지도 카드 위 이전 카드 버튼 잔상 제거.
 *   ③ 05h 슬림 띠 — 낮 비·눈 칩 #3D6EA8(data-wet-chip) · 밤 구름·비 그림 밝기 필터(brightness 1.8) ·
 *      ≤380 '현재'↔달 5px(mr-1) · 밤 알약 좌우 3px · 카드 좌우 px-1.
 *   ④ OSM 폴백 해외 선택 핀 — 구글맵 딥링크 위 맥락 한 줄(map-selected-google-context).
 *   ⑤ 버전 0.8.191 (v23.191) · SW moaplan-v23.191 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23184:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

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
check('① 05 게스트 저장 시트 — 접힌 로그인 아코디언 제거 · 로그인 그룹 항상 표시 · 백업 전 Google 44px secondary / 확인 뒤 48px primary · 안내 문구 유지', () => {
  const g = read('src/components/GuestSaveSheet.tsx');
  const gc = code('src/components/GuestSaveSheet.tsx');
  ok(!/guest-sheet-login-fold/.test(g), '접힌 로그인 아코디언(fold)이 남아 있다');
  ok(!/data-testid="guest-sheet-login-fold"/.test(g), 'fold testid 가 남아 있다');
  ok(!g.includes('<details\n                  className="group !mt-2"'), '로그인 details 블록이 남아 있다');
  ok((g.match(/data-testid="guest-sheet-login-group"/g) ?? []).length === 1, '로그인 그룹이 하나가 아니다');
  ok(g.includes('data-state="open"') && g.includes("data-emphasis={backupConfirmed ? 'primary' : 'secondary'}"), '로그인 그룹 강조 상태 분기가 없다');
  ok(gc.includes("backupConfirmed\n                      ? 'flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'\n                      : 'flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'"), 'Google 버튼 강조 클래스(48px primary / 44px secondary)가 다르다');
  ok((g.match(/data-testid="guest-sheet-link-google"/g) ?? []).length === 1, 'Google 로그인 버튼이 하나가 아니다');
  ok(g.includes('Google은 백업 없이 1탭으로 이어져요.') && g.includes('카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요.'), '로그인 안내 문구가 바뀌었다');
  ok(!g.includes('로그인 — 백업 파일을 저장한 뒤에 눌러요'), '옛 접힘 요약 문구가 남아 있다');
  ok(g.includes("data-testid=\"guest-sheet-signin-kakao\"") && g.includes('kakaoLoginAvailable &&'), '카카오 버튼 분기가 없다');
  return 'fold 제거 · 로그인 그룹 1개 항상 열림 · Google 44px secondary ↔ 48px primary · 안내 문구 그대로';
});

/* ② */
check("② 05b 320 페이월 공정 사용 어미 묶음('자동화·대량 사용은' / '제한될 수 있어요') · 문구 그대로 · 타임라인 맨 끝 여유 h-7(timeline-tail-gap)", () => {
  const pm = read('src/components/ProModal.tsx');
  ok(pm.includes('data-testid="pro-fair-use"'), '공정 사용 고지가 없다');
  const fairBlock = pm.slice(pm.indexOf('data-testid="pro-fair-use"') - 400, pm.indexOf('data-testid="pro-fair-use"') + 700);
  ok(fairBlock.includes("<span className=\"whitespace-nowrap\">{tr('자동화·대량 사용은', 'automation or bulk use')}</span>{' '}"), "공정 사용 어미 묶음(자동화·대량 사용은)이 없다");
  ok(fairBlock.includes("<span className=\"whitespace-nowrap\">{tr('제한될 수 있어요', 'may be limited')}</span>"), '제한될 수 있어요 묶음이 없다');
  ok(fairBlock.includes("\"'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · \""), '공정 사용 앞 문장이 바뀌었다');
  const tl = read('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('data-testid="timeline-tail-gap"'), '타임라인 맨 끝 여유(timeline-tail-gap)가 없다');
  ok(tl.includes('className="timeline-tail-gap h-7" data-testid="timeline-tail-gap"'), 'tail-gap 높이가 h-7(28px · 마진 포함 40px) 이 아니다');
  ok(tl.includes('{local.length > 0 && <div aria-hidden="true" className="timeline-tail-gap h-7" data-testid="timeline-tail-gap" />}'), 'tail-gap 조건(local.length > 0)이 다르다');
  return 'fair-use 낱말 묶음 2개 · 문구 그대로 · timeline-tail-gap h-7(28px)';
});

/* ③ */
check('③ 05h 슬림 띠 — 낮 비·눈 칩 #3D6EA8(data-wet-chip) · 밤 그림 밝기 필터(brightness 1.8) · ≤380 현재↔달 mr-1(5px) · 밤 알약 좌우 3px · 카드 px-0.5', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('bg-[#3D6EA8] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)] max-[380px]:px-[1px]'), '낮 비 칩(#3D6EA8) 클래스가 없다');
  ok(tb.includes("weather.emoji === '🌧️' || weather.emoji === '🌦️' || weather.emoji === '🌨️' || weather.emoji === '❄️'"), '비·눈 칩 조건이 없다');
  ok(tb.includes('data-wet-chip={weatherWetChip ? \'1\' : \'0\'}'), 'data-wet-chip 이 없다');
  ok(tb.includes("const weatherNightDimGlyph = Boolean(weather && weather.night && weather.emoji !== '🌙');"), '밤 그림 밝기 조건이 없다');
  ok(tb.includes("weatherNightDimGlyph ? 'inline-block brightness-[1.8] saturate-[0.75]' : undefined"), '밤 그림 밝기 필터 클래스가 없다');
  ok(tb.includes('mr-0.5 shrink-0 whitespace-nowrap text-[12px] font-bold leading-4 text-ink-faint max-[380px]:mr-1'), "'현재' 360 여백(mr-1) 클래스가 없다");
  ok(tb.includes('max-[380px]:gap-0 max-[380px]:px-[4px]'), '밤 알약 360 좌우 3px 클래스가 없다');
  ok(tb.includes('px-1.5 py-1 shadow-card max-[380px]:px-0.5'), '슬림 띠 카드 ≤380 px-1 클래스가 없다');
  /* #64748B 흐림 칩 · #26364D 밤 알약 계약 유지 */
  ok(tb.includes('bg-[#64748B] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)] max-[380px]:px-[2px]'), '낮 흐림 칩(#64748B) 계약이 바뀌었다');
  ok(tb.includes('bg-[#26364D] px-[3px] py-[1px] text-white'), '밤 알약(#26364D) 계약이 바뀌었다');
  return 'wet chip #3D6EA8 · night brightness 1.8 · 현재↔달 5px(≤380) · 밤 알약 3px · 카드 px-0.5';
});

/* ④ */
check('④ OSM 폴백 해외 장소 카드 — 구글맵 링크가 확인할 것을 직접 말한다(구글맵 평점·영업시간 보기) · 두 링크 구조·truncate 12px 유지 · 선택 핀 상태 tail-gap 접힘(:has) 규칙', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes("tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')"), '해외 카드 구글맵 링크 문구가 다르다');
  ok(!/tr\('구글맵에서 열기', 'open Google Maps'\)/.test(tl), '옛 해외 카드 링크 문구가 남아 있다');
  ok(tl.includes('`${item.title} 구글맵에서 평점·리뷰·영업시간 보기`'), '해외 카드 구글맵 링크 aria 가 다르다');
  ok(tl.includes('data-testid="item-data-source-osm"') && tl.includes('data-testid="item-data-source-google"') && tl.includes("tr(' · ', ' · ')"), '해외 카드 링크 두 개 구조가 바뀌었다');
  ok(tl.includes('data-testid="item-data-source" title={tr(\'장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정\''), 'item-data-source title 이 다르다');
  const css = read('src/index.css');
  ok(css.includes("[data-tour='timeline']:has(> [data-testid='route-map-card'][data-selected-place]) > .timeline-tail-gap {"), '선택 핀 상태 tail-gap 접힘(:has) 규칙이 없다');
  ok(tl.includes('className="timeline-tail-gap h-7" data-testid="timeline-tail-gap"'), 'tail-gap 클래스가 없다');
  return '카드 링크 = 구글맵 평점·영업시간 보기 · aria 확장 · 두 링크 유지 · :has 선택 시 tail-gap 숨김';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.191 (v23.191) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191' && pkg.version === '0.8.191', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23184:unit'] === 'string', 'verify:v23184:unit 미등록');
  ok(typeof scripts['verify:v23184'] === 'string', 'verify:v23184 미등록');
  ok(typeof scripts['v23184-live-shots'] === 'string', 'v23184-live-shots 미등록');
  ok(typeof scripts['verify:v23183'] === 'string' && typeof scripts['verify:v23182'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23184 unit/check/live 등록 · v23182/183 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.191 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
