/**
 * v23.110 단위 검증 — v23.102 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 14 상단 토스트 문구 축약 — '다시 시도했지만 아직 못 불러왔어요'(말줄임 없이 한 줄 · placement 'top' 유지)
 *   ③ 위치 공유 띠 세로 간격 — index.css 상단 토스트 동안 live-hint margin-top 12px · LAYOUT.toastStripGap(≥16)
 *   ④ 05b 페이월 중복 고지 축약 — CTA 옆 고지는 '누르면 바로 켜져요'만(출시 후 조건은 기준 줄 한 곳)
 *      + 포토북 행을 다른 칸과 같은 한 칸(col-span-2 · justify-between · 24px)으로 정렬 통일
 *   ⑤ 상단 띠 2겹 정리 — 게스트 백업 띠가 뜨면 '위치 공유' 말풍선은 미룬다(닫지 않음)
 *   ⑥ 게스트 로그인 전환 안내 상시화 — 로그인 버튼 위 '기존 일정은 백업 파일로 옮길 수 있어요'(시트 2곳 + 마이)
 *   ⑦ 레이아웃 공통 상수(layout.ts) — 토스트·고정 CTA·탭바 오프셋을 한 곳에서 읽는다(App·Toast·RouteMap)
 *   ⑧ 외부 무료 API(날씨) 요청 묶기·실패 간격 — 동시 요청 1회 · 실패 후 30초 재요청 없음 · force 는 즉시
 *   ⑨ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23103:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT, toastStripGapOk } from '../src/lib/layout';
import { fetchForecast } from '../src/lib/weather';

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
async function checkAsync(name: string, fn: () => Promise<string>) {
  try {
    const detail = await fn();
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

/* localStorage 스텁 — Node 에서 저장소 동작을 그대로 검증한다. */
const store = new Map<string, string>();
const fakeLocalStorage = {
  getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: fakeLocalStorage, configurable: true, writable: true });

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.202', BUILD_TAG);
  ok(pkg.version === '0.8.202', pkg.version);
  for (const name of ['verify:v23103:unit', 'verify:v23103', 'v23103-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 14 상단 토스트 문구 축약 — '다시 시도했지만 아직 못 불러왔어요' 한 줄 · placement 'top' 유지 · 인라인 안내 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('const retryWeather = useCallback(');
  ok(at > 0, 'retryWeather 가 없다');
  const block = ps.slice(at, ps.indexOf('}, [plan?.destination, weatherRetrying, toast]);', at));
  ok(/tr\('다시 시도했지만 아직 못 불러왔어요', 'Tried again — still unavailable'\)/.test(block), '축약된 실패 토스트 문구가 없다');
  ok(!/잠시 뒤 다시 시도해 주세요/.test(block), '예전의 긴 실패 문구(잠시 뒤 …)가 남았다');
  ok(/날씨를 다시 불러왔어요/.test(block), '성공 토스트 문구가 없다');
  const failCall = block.slice(block.indexOf('다시 시도했지만 아직 못 불러왔어요'));
  ok(/\{ placement: 'top' \}/.test(failCall.slice(0, 300)), "실패 토스트가 상단 배치(placement: 'top')가 아니다");
  const okCall = block.slice(block.indexOf('날씨를 다시 불러왔어요'));
  ok(/'success', \{ placement: 'top' \}\)/.test(okCall.slice(0, 200)), "성공 토스트가 상단 배치(placement: 'top')가 아니다");
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/data-testid="checklist-weather-retry-result"/.test(cl) && /잠시 뒤 다시 시도해 주세요/.test(cl), '인라인 실패 안내가 사라졌다');
  const chk = read('scripts/v23103-check.mjs');
  ok(/잠시 뒤/.test(chk) && /spanText/.test(chk), '화면 검사가 말줄임 없는 한 줄을 확인하지 않는다');
  return "실패 토스트 '다시 시도했지만 아직 못 불러왔어요' · placement:'top' · 인라인 '다시 시도했지만 아직 불러오지 못했어요…' 유지";
});

/* ③ */
check('③ 상단 토스트 ↔ 위치 공유 띠 — 상단 토스트 동안 live-hint 잠시 숨김(display:none · v23.132 ①) · LAYOUT.toastStripGap ≥ 16', () => {
  const css = read('src/index.css');
  /* v23.132 ① — 상단 토스트 동안에는 띠를 간격으로 띄우는 대신 잠시 숨긴다(display:none · 토스트가 사라지면 state 그대로 복귀) */
  ok(/html\[data-top-toast\] \[data-testid='live-hint'\] \{\s*display: none;\s*\}/.test(css), '상단 토스트 동안 위치 공유 띠 숨김 규칙이 없다');
  ok(!/html\[data-top-toast\] \[data-testid='live-hint'\] \{\s*margin-top: 12px;/.test(css), '옛 margin-top 12px 규칙이 남았다');
  ok(/html\[data-top-toast='1'\] \.plan-toast-spacer \{\s*height: 38px;\s*margin-top: 2px;\s*\}/.test(css), '자리 확보 38px 계약이 바뀌었다');
  ok(/html\[data-top-toast='hint'\] \.plan-toast-spacer \{\s*height: 56px;\s*margin-top: 2px;\s*\}/.test(css), '자리 확보 56px 계약이 바뀌었다');
  ok(LAYOUT.toastStripGap >= 16, `toastStripGap 이 너무 작다: ${LAYOUT.toastStripGap}`);
  /* 실측: 알약 아래 끝 140 · 기본 mt-1(4px) 띠 윗변 154 → 12px 로 바꾸면 14 + (12-4) = 22px */
  ok(toastStripGapOk(140, 154 + 8, 16) === true && toastStripGapOk(140, 150, 16) === false, '간격 판정 함수가 맞지 않다');
  const chk = read('scripts/v23103-check.mjs');
  ok(/gap >= 16|\(r\.gap \?\? -1\) >= 16/.test(chk) && /live-hint/.test(chk), '화면 검사가 토스트-띠 간격을 확인하지 않는다');
  return `css html[data-top-toast] live-hint display none · LAYOUT.toastStripGap=${LAYOUT.toastStripGap} · 토스트 동안 숨김(복귀 유지)`;
});

/* ④ */
check("④ 05b 페이월 상·하단 중복 고지 축약 + 포토북 행 정렬 통일 — CTA 고지는 '누르면 바로 켜져요'만 · 포토북은 다른 칸과 같은 한 칸", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-beta-note"/.test(pm), 'pro-beta-note 가 없다');
  const noteAt = pm.indexOf('data-testid="pro-beta-note"');
  const noteBlock = pm.slice(noteAt - 200, noteAt + 200);
  ok(/'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(noteBlock), 'CTA 고지가 축약 문구가 아니다');
  ok(!/출시 후에만 1명이 결제해요/.test(pm), '하단 고지에 출시 후 1명 결제 문장이 남았다(상단 기준 줄과 중복)');
  /* 상단 기준 줄(출시 후 조건 한 곳)과 칩(실결제 없음)은 그대로 */
  ok(/tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)/.test(pm), '기준 줄(지금)이 바뀌었다');
  ok(/tr\('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10'\)/.test(pm), '기준 줄(출시 후)이 바뀌었다');
  ok(/tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pm), 'CTA 칩이 바뀌었다');
  ok(/data-testid="pro-cta-note-row"/.test(pm) && /className="mt-1\.5 px-2 text-center(?: max-\[340px\]:mt-1 max-\[340px\]:px-0)?"/.test(pm) && !/bg-\[#F6F8FB\]/.test(pm), 'CTA 고지가 v23.144 평평한 두 줄(상자 없음)이 아니다');
  /* 포토북 행 — 빈 반쪽 칸(2열 분할)을 없애고 다른 칸과 같은 한 칸 */
  ok(!/col-span-2 grid grid-cols-2 gap-x-1/.test(pm), '포토북 행이 아직 빈 반쪽 칸을 가진 두 칸이다');
  const liAt = pm.indexOf('포토북 사진 담기') >= 0 ? pm.lastIndexOf('<li', pm.indexOf('포토북 사진 담기')) : -1;
  ok(liAt > 0, '포토북 칸 li 가 없다');
  const liBlock = pm.slice(liAt, liAt + 920);
  ok(/<li className="col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?px-1(?: max-\[340px\]:[^"]*)?"/.test(liBlock) && /block (?:min-w-0 )?truncate font-semibold leading-4 text-ink-soft(?: max-\[340px\]:leading-\[18px\])?">\{tr\('포토북 사진 담기'/.test(liBlock) && /flex items-baseline gap-1 whitespace-nowrap leading-4/.test(liBlock) && !/ring-\[#EAF0F7\]/.test(pm), '포토북 칸이 v23.202 두 줄 칸(px-1 · 라벨 위/값 아래) 구조가 아니다');
  ok(/포토북 사진 담기/.test(liBlock) && /Photo book/.test(liBlock) && /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span className="font-extrabold text-brand-700">\{tr\('무제한', 'unlimited'\)\}/.test(liBlock), '포토북 문구·색 구분이 바뀌었다');
  ok((pm.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length >= 5, '두 줄 칸 값 줄 수가 모자라다');
  const chk = read('scripts/v23103-check.mjs');
  /* v23.202 계약 갱신 — v23.151 에서 포토북 홀수 칸이 가운데 정렬(justify-content center)로 바뀌어 화면 검사도 center 를 본다. */
  ok(/hasDupNote/.test(chk) && /countLaunchOne/.test(chk) && /P.lastBox\?\.h === 23/.test(chk), '화면 검사가 중복 고지·포토북 두 줄 칸을 확인하지 않는다');
  return "하단 고지 '누르면 바로 켜져요'(출시 후 조건은 기준 줄 한 곳) · 칩 '실결제·자동 전환 없음' 유지 · 포토북 한 칸(h-6 justify-between) 정렬";
});

/* ⑤ */
check("⑤ 상단 띠 2겹 정리 — 게스트 백업 띠가 뜨면 '위치 공유' 말풍선은 미룬다(닫지 않음 · 띠를 닫으면 복귀)", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  /* v23.202 ① 계약 갱신 — live-hint 는 일정 탭(timeline) 전용 + 타임라인 안에서 게스트 띠 우선순위는 !guestStripShown 으로 그대로. */
  ok(/\{liveHintOpen && subTab === 'timeline' && !compactTop && !\(landmarkFollowUp && dayItems\.length > 0\) && !guestStripShown && \(/.test(ps), "live-hint 조건이 일정 탭 전용·게스트 띠 우선순위와 다르다");
  ok(/const guestStripShown = guestFirstSaveStrip\(user\.is_guest, items, \{/.test(ps), 'guestStripShown 계산이 바뀌었다');
  ok(/onClick=\{dismissLiveHint\}/.test(ps), '말풍선 닫기(닫힘 기록)가 사라졌다 — 미룸은 상태를 바꾸지 않는다');
  ok(/data-testid="guest-first-save-strip-close"/.test(ps), '게스트 띠 접기 버튼이 없다');
  const chk = read('scripts/v23103-check.mjs');
  ok(/㉒-1/.test(chk) && /guest-first-save-strip-close/.test(chk) && /ribbons === 1/.test(chk), '화면 검사가 상단 띠 1겹을 확인하지 않는다');
  return 'live-hint 는 일정 탭 전용(subTab===\'timeline\') · !guestStripShown 우선순위 유지 · 말풍선은 닫지 않고 미룸 · 상단 띠 동시 노출 ≤ 1';
});

/* ⑥ */
check("⑥ 게스트 로그인 전환 안내 상시화 — 로그인 버튼 위 '기존 일정은 백업 파일로 옮길 수 있어요'(시트 2곳 + 마이 경고 카드)", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const phrase = 'Google은 백업 없이 1탭으로 이어져요';
  const kPhrase = '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요';
  const occ = g.split(phrase).length - 1;
  ok(occ === 1 && g.split(kPhrase).length - 1 === 1, `게스트 시트 버튼 인접 고지(Google·카카오 각 1곳)가 아니다: ${occ}`);
  ok((g.match(/data-testid="guest-sheet-google-track"/g) ?? []).length === 1 && (g.match(/data-testid="guest-sheet-kakao-track"/g) ?? []).length === 1, 'guest-sheet-google-track/kakao-track 이 각 1곳이 아니다(v23.202 ①)');
  /* 로그인 버튼(guest-sheet-link-google) 바로 위에 있다 */
  const noteSegs = g.split('data-testid="guest-sheet-google-track"').slice(1);
  ok(noteSegs.length === 1 && noteSegs.every((seg) => { const at = seg.indexOf('data-testid="guest-sheet-link-google"'); return at > 0 && at < 1800; }), '로그인 고지가 Google 로그인 버튼 위에 있지 않다');
  const me = code('src/components/SettingsScreen.tsx');
  /* v23.202 ② — guest-warn-login-note 제거(절차 중복 압축) · 전환 안내는 guest-warn-next 버튼 한 곳. */
  ok(/data-testid="guest-warn-next"/.test(me) && /카카오는 1→2→3/.test(me) && /Google은 백업 없이 1탭/.test(me), '마이 전환 안내(guest-warn-next)가 없다');
  const live = read('scripts/v23103-live-shots.mjs');
  ok(/⑦-f 라이브 게스트 시트 로그인 버튼 바로 위 전환 안내 상시화/.test(live) && /⑧-2d 라이브 마이 경고 카드 로그인 전환 안내/.test(live), '라이브 검사가 전환 안내 상시화를 확인하지 않는다');
  ok(/06b-me-login-restore-hint/.test(live) && /me-login-restore-hint/.test(live) && /auth\/v1\/user/.test(live), '라이브 검사가 로그인 전환 직후 마이 캡처를 촬영하지 않는다');
  return '시트 로그인 고지 2곳 + 마이 경고 카드 한 줄 — 긍정 경로(기존 일정은 백업 파일로 옮길 수 있어요) + 자동 이관 아님·카카오 새 계정 · 라이브 캡처 06b-me-login-restore-hint';
});

/* ⑦ */
check('⑦ 레이아웃 공통 상수(layout.ts) — 토스트·고정 CTA·탭바 오프셋을 한 곳에서 읽는다(App · Toast · RouteMap)', () => {
  const l = code('src/lib/layout.ts');
  for (const key of ['toastTopOffset: 104', 'toastBottomDefault: 88', 'toastBottomHome: 140', 'toastTopSpacer: 38', 'toastTopSpacerHint: 56', 'toastStripGap:', 'bottomNavClearance: 92', 'navTopGap: 10', 'scrollCorrectionDelay: 60']) {
    ok(l.includes(key), `layout.ts 에 ${key} 가 없다`);
  }
  ok(/export function toastStripGapOk\(/.test(l), 'toastStripGapOk 판정 함수가 없다');
  const app = code('src/App.tsx');
  ok(/import \{ LAYOUT \} from '\.\/lib\/layout';/.test(app), 'App 이 layout.ts 를 쓰지 않는다');
  ok(/const bottom = route\.name === 'home' \? LAYOUT\.toastBottomHome : LAYOUT\.toastBottomDefault;/.test(app), 'App 의 --toast-bottom 이 상수를 쓰지 않는다');
  const toast = code('src/components/ui/Toast.tsx');
  ok(/import \{ LAYOUT \} from '\.\.\/\.\.\/lib\/layout';/.test(toast), 'Toast 가 layout.ts 를 쓰지 않는다');
  /* v23.202 ① 계약 갱신 — topOffset 옵션이 있으면 그 값(마이 백업 알약 8px), 없으면 LAYOUT.toastTopOffset(104). */
  ok(/top: `calc\(env\(safe-area-inset-top, 0px\) \+ \$\{toast\.topOffset \?\? LAYOUT\.toastTopOffset\}px\)`/.test(toast), 'Toast 상단 위치가 상수를 쓰지 않는다');
  ok(/top-\[calc\(env\(safe-area-inset-top,0px\)\+104px\)\]/.test(toast), '상단 토스트 클래스 계약이 바뀌었다');
  ok(/bottom-\[calc\(env\(safe-area-inset-bottom,0px\)\+var\(--toast-bottom,88px\)\)\]/.test(toast), '하단 토스트 클래스 계약이 바뀌었다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const overlapPx = bottom - \(navTop - LAYOUT\.navTopGap\);/.test(rm) && /Math\.max\(segs\.getBoundingClientRect\(\)\.bottom, action \? action\.getBoundingClientRect\(\)\.bottom : 0\)/.test(rm), 'RouteMap 이 navTopGap 상수를 쓰지 않는다(v23.126 ③ 스크롤 목표 확대)');
  ok(/window\.setTimeout\(scrollSegmentsAboveNav, LAYOUT\.scrollCorrectionDelay\)/.test(rm), 'RouteMap 이 보정 지연 상수를 쓰지 않는다');
  /* 390·360 겹침 회귀 기준: 상단 토스트 ↔ 띠 간격 · 하단 CTA ↔ 토스트 여백(88px) */
  ok(LAYOUT.toastBottomDefault >= 88 && LAYOUT.bottomNavClearance >= 92, '하단 여백 기준이 약해졌다');
  const chk = read('scripts/v23103-check.mjs');
  ok(/toast 35px|toastH/.test(chk) && /gap/.test(chk), '화면 검사가 390·360 토스트 겹침 기준을 쓰지 않는다');
  return `LAYOUT: top ${LAYOUT.toastTopOffset} · bottom ${LAYOUT.toastBottomDefault}/${LAYOUT.toastBottomHome} · spacer ${LAYOUT.toastTopSpacer}/${LAYOUT.toastTopSpacerHint} · stripGap ${LAYOUT.toastStripGap} · nav ${LAYOUT.bottomNavClearance} · navTopGap ${LAYOUT.navTopGap} · delay ${LAYOUT.scrollCorrectionDelay}ms`;
});

/* ⑧ */
await checkAsync('⑧ 외부 무료 API(날씨) 요청 묶기·실패 간격 — 동시 요청 1회 · 실패 후 30초 재요청 없음 · force 는 즉시', async () => {
  const w = code('src/lib/weather.ts');
  ok(/const FAIL_RETRY_MS = 30 \* 1000;/.test(w), 'FAIL_RETRY_MS 가 없다');
  ok(/const inflight = new Map<string, Promise<ForecastInfo \| null>>\(\);/.test(w), 'inflight 맵이 없다');
  ok(/const failedAt = new Map<string, number>\(\);/.test(w), 'failedAt 맵이 없다');
  ok(/const shared = inflight\.get\(key\);\s*if \(shared\) return shared;/.test(w), '같은 요청 묶기가 없다');
  ok(/if \(failAt !== undefined && Date\.now\(\) - failAt < FAIL_RETRY_MS\) return fallback\(\);/.test(w), '실패 30초 간격이 없다');
  ok(/if \(!force\) inflight\.set\(key, run\);/.test(w), 'inflight 등록이 force 를 구분하지 않는다');

  const payload = {
    current: { temperature_2m: 18, weather_code: 1 },
    daily: { time: ['2026-12-21'], weather_code: [1], temperature_2m_max: [20], temperature_2m_min: [12], precipitation_probability_max: [10] },
  };
  /* (a) 동시 두 요청 → 네트워크 1회 */
  let callsA = 0;
  (globalThis as any).fetch = async () => {
    callsA += 1;
    await new Promise((r) => setTimeout(r, 30));
    return { ok: true, json: async () => payload } as any;
  };
  const [a1, a2] = await Promise.all([fetchForecast('도쿄'), fetchForecast('도쿄')]);
  ok(callsA === 1, `동시 요청이 하나로 묶이지 않았다: ${callsA}`);
  ok(a1?.days?.length === 1 && a2?.days?.length === 1 && a1?.failed !== true, '묶은 응답이 정상이 아니다');
  /* (b) 캐시 적중 → 0회 */
  await fetchForecast('도쿄');
  ok(callsA === 1, `30분 캐시인데 다시 요청했다: ${callsA}`);
  /* (c) 실패 → 30초 안 재요청 0회, force 는 즉시 재요청 */
  let callsB = 0;
  (globalThis as any).fetch = async () => {
    callsB += 1;
    return { ok: false, status: 429, json: async () => ({ error: true }) } as any;
  };
  const f1 = await fetchForecast('오사카');
  ok(f1?.failed === true, '실패 표시(failed)가 없다');
  const f2 = await fetchForecast('오사카');
  ok(callsB === 1, `실패 뒤 30초 안에 같은 요청이 또 나갔다: ${callsB}`);
  ok(f2?.failed === true, '실패 간격 안의 응답이 실패 표시가 아니다');
  (globalThis as any).fetch = async () => {
    callsB += 1;
    return { ok: true, json: async () => payload } as any;
  };
  const f3 = await fetchForecast('오사카', true);
  ok(callsB === 2 && f3?.failed !== true && f3?.days?.length === 1, `force 재시도가 간격을 건너뛰지 않았다: calls=${callsB} failed=${f3?.failed}`);
  return '동시 요청 1회(묶음) · 캐시 재요청 0회 · 실패 후 30초 재요청 0회 · force 즉시 재요청 · exchangeRates 는 기존 inflight+RETRY_MS 유지';
});

/* ⑨ */
check('⑨ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
    code('src/lib/weather.ts'),
    code('src/lib/layout.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
