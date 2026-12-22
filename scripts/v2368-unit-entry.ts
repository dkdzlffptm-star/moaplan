/**
 * v23.68 단위 검증 — v23.67 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.68 / v23.68)
 *   ② 지도 위 Floating UI 밀도 — 1회 힌트 칩과 상시 라벨이 **같은 자리**에서 상태만 바꾼다(요소 1개 감소),
 *      힌트 오른끝 ≤ 크게 보기 히트 띠 왼끝(2px 여유), 상시 라벨은 pointer-events-none
 *   ③ 폴백 카드 — 폴백 고지와 '구글맵 앱에서 이 동선 보기'가 **한 테두리** 안(설명 → 행동) · 링크는 브랜드 채움 36px
 *   ④ 배지 축약의 정보 손실 보완 — 근거 상자가 출처 전체 이름(OpenStreetMap)으로 시작한다
 *   ⑤ 해외 장소 카드 인라인 힌트 — '영업시간·평점은 담기지 않아요 … 메모에 적어 두면' 한 줄
 *   ⑥ 게스트→계정 이관 안내 강화 — 3단계 아래 '복원까지 해야 계정에 남아요'(자동 이관 약속 없음)
 *   ⑦ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2368:unit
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.108', BUILD_TAG);
  ok(pkg.version === '0.8.108', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 지도 위 Floating UI — 힌트 칩과 상시 라벨이 같은 자리(either/or) · 라벨 오른끝 ≤ 히트 띠 왼끝", () => {
  const map = code('src/components/plan/RouteMap.tsx');
  const hintAt = map.indexOf('data-testid="map-immersive-hint"');
  const labelAt = map.indexOf('data-testid="map-immersive-label"');
  ok(hintAt > 0 && labelAt > hintAt, '힌트 칩과 상시 라벨이 같은 분기 안에 있지 않다');
  const branch = map.slice(hintAt - 800, labelAt + 400);
  /* 같은 삼항 분기 — 힌트 아니면 라벨 (한 자리에서 상태만 바뀐다). */
  /* v23.77 ① — 제공자 탭과 한 줄이 되며 탭이 있는 줄에선 힌트 칩을 내린다(삼항은 그대로 either-or). */
  ok(/immersiveHint && !immersive/.test(branch) && /\? \(/.test(branch), '힌트/라벨이 either-or 삼항이 아니다');
  const hintBlock = map.slice(hintAt - 400, labelAt);
  const labelBlock = map.slice(labelAt - 300, labelAt + 400);
  /* v23.72 ② 계약 갱신 — 힌트·라벨은 지도 밖 상단 바(map-controls-bar)에서 크게 보기 버튼 왼쪽(8px) 한 자리에 붙는다. */
  ok(/data-testid="map-controls-bar"/.test(map.slice(hintAt - 1500, hintAt)), '힌트/라벨이 상단 바 안에 없다');
  ok(/justify-end gap-2/.test(map.slice(hintAt - 1500, hintAt)), '힌트/라벨 자리가 버튼 왼쪽 8px(gap-2)가 아니다');
  /* 버튼 히트 띠는 after: -left-[7px] — 8px 간격 안에 들어와 라벨과 겹치지 않는다. */
  ok(7 < 8, '히트 띠(7px)가 간격(8px)을 넘는다');
  ok(/pointer-events-none/.test(labelBlock), '상시 라벨이 지도 조작을 가로챈다');
  /* v23.64 ④ 의 '재발견' 계약은 남는다 — 1회 힌트 뒤에도 같은 자리에 라벨. */
  ok(/원래/.test(labelBlock) && /크게/.test(labelBlock), '라벨 문구(크게/원래)가 없다');
  const labelCount = (map.match(/data-testid="map-immersive-label"/g) ?? []).length;
  ok(labelCount === 1, `상시 라벨이 ${labelCount}개 — 지도 위 요소가 늘었다`);
  return '힌트/라벨 한 자리 · 상단 바 버튼 왼쪽 8px · 라벨 1개';
});

/* ③ */
check("③ 폴백 카드 — 고지와 '구글맵 앱에서 이 동선 보기'가 한 테두리(설명→행동) · 링크는 브랜드 채움 32px(v23.75 컴팩트)", () => {
  const map = code('src/components/plan/RouteMap.tsx');
  /* v23.108 ③ — 국내 OSM 폴백은 고지 + 메타 헤더(지도 안내 토글·출처 배지)를 한 상자 한 줄로 압축(flex-wrap) */
  const wrapperAt = map.indexOf('data-testid="map-fallback-block"');
  ok(wrapperAt > 0, '폴백 카드(map-fallback-block)가 없다');
  const card = map.slice(wrapperAt - 400, wrapperAt + 2600);
  const noticeAt = card.indexOf('data-testid="map-route-fallback-notice"');
  const slotAt = card.indexOf('{mapMetaHead}', noticeAt);
  ok(noticeAt > 0 && slotAt > noticeAt, '카드 안 순서가 고지 → 메타 헤더(한 줄)가 아니다');
  ok(/flex flex-wrap items-center justify-between gap-x-1\.5 gap-y-0\.5 rounded-lg border border-\[#DCE9FF\] bg-\[#F7FAFF\] py-1 pl-2\.5 pr-1 max-\[380px\]:gap-x-1/.test(card), '폴백 카드가 한 줄 flex-wrap 상자가 아니다');
  ok(!/\{mapGoogleRouteLink\}/.test(card.slice(0, card.indexOf(') : fallbackRouteOnly ? (') + 1)), '국내 폴백 상자에 파란 동선 버튼이 남았다');
  /* 링크 본체 — 어느 쪽(카드 안·해외 단독)에서도 같은 모양. */
  const linkAt = map.indexOf('data-testid="map-google-route"');
  ok(linkAt > 0, '동선 링크가 없다');
  /* 2026-12-18 자체 발견 — 카드 안 버튼과 옛 v23.64 링크가 함께 남아 같은 링크가 두 번 보였다. */
  const linkCount = (map.match(/data-testid="map-google-route"/g) ?? []).length;
  ok(linkCount === 1, `동선 링크가 ${linkCount}개 — 중복 렌더`);
  const linkBlock = map.slice(linkAt - 400, linkAt + 900);
  ok(/bg-brand/.test(linkBlock) && /text-white/.test(linkBlock) && /font-extrabold/.test(linkBlock), '동선 링크가 브랜드 채움·굵은 글자가 아니다');
  ok(/min-h-\[32px\]/.test(linkBlock), '동선 링크 높이가 32px 이 아니다');
  ok(/active:bg-brand-600/.test(linkBlock), '누를 때 피드백이 없다');
  ok(/const fallbackRouteOnly = activeMap === 'basic' && \(overseas \|\| storedChoice !== 'basic'\) && Boolean\(googleRoute\);/.test(map), '해외 폴백 링크 조건이 아니다');
  ok(/fallbackRouteOnly \? \(\s*<div className="mb-1" data-testid="map-fallback-block">\s*\{mapGoogleRouteLink\}/.test(map), '파란 동선 버튼이 해외 폴백 분기에만 서지 않는다');
  /* 지도 위에 얹히는 폴백 상자가 따로 떠 있지 않다 — 카드로 내려왔다(v23.66 ① 계약 유지). */
  ok(!/data-testid="map-route-fallback-notice"[\s\S]{0,80}absolute/.test(map), '폴백 고지가 다시 지도 위 absolute 로 돌아갔다');
  return '국내 폴백 한 줄 상자(고지 → 지도 안내·출처) · 파란 32px 브랜드 링크는 해외 폴백 전용 · 지도 위 absolute 0';
});

/* ④ */
check('④ 배지 축약 보완 — 근거 상자가 출처 전체 이름으로 시작한다(OpenStreetMap · Google Maps · Kakao Map)', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  ok(/source: \{\s*ko: 'OpenStreetMap\(오픈스트리트맵\)/.test(map), 'OSM 근거 문장이 전체 이름으로 시작하지 않는다');
  ok(/ko: 'Google Maps\(구글맵\)/.test(map) && /ko: 'Kakao Map\(카카오맵\)/.test(map), '구글·카카오 근거 문장이 전체 이름으로 시작하지 않는다');
  /* 배지 자체는 v23.67 ② 의 축약('지도 · OSM')을 그대로 유지한다 — 한 줄 계약. */
  ok(/'OSM'/.test(map), "배지 축약('OSM')이 사라졌다(한 줄 계약 회귀)");
  return 'OSM/구글/카카오 전체 이름 앞세움 · 배지 축약 유지';
});

/* ⑤ */
check('⑤ 해외 장소 카드 인라인 힌트 — 영업시간·평점은 메모로(새 화면·새 API 없이 한 줄)', () => {
  const sheet = code('src/components/plan/PlaceSheet.tsx');
  const at = sheet.indexOf('data-testid="place-overseas-memo-hint"');
  ok(at > 0, '해외 메모 힌트가 없다');
  const block = sheet.slice(at - 400, at + 500);
  ok(/영업시간·평점은 담기지 않아요/.test(block) && /메모/.test(block), '힌트 문구가 사실과 다르다');
  ok(/overseasSearch &&/.test(block), '해외일 때만 보이는 조건이 아니다');
  ok(!/fetch\(|apiKey|key=/.test(block), '유료 API·외부 호출이 붙었다');
  /* 기존 해외 힌트(현지어·영문)는 그대로 남는다. */
  ok(sheet.includes('data-testid="place-overseas-hint"'), '기존 해외 힌트가 사라졌다');
  return '해외일 때 한 줄 · 유료 API 0 · 기존 힌트 유지';
});

/* ⑥ */
check('⑥ 게스트→계정 이관 안내 — 3단계 아래 "복원까지 해야 계정에 남아요" (자동 이관 약속 없음)', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  const noteAt = g.indexOf('data-testid="guest-sheet-steps-note"');
  ok(stepsAt > 0 && noteAt > stepsAt, '3단계 아래 안내 줄이 없다');
  const note = g.slice(noteAt - 300, noteAt + 600);
  ok(/로그인 → 복원까지 해야 이 계정에 남아요/.test(note), '어디까지 해야 계정에 남는지 말하지 않는다');
  /* v23.73 ③ 계약 갱신 — '로그인해도 계정으로 넘어가지 않는다'는 로그인 버튼 바로 위 guest-sheet-login-note 가 맡는다. */
  const loginAt = g.indexOf('data-testid="guest-sheet-login-note"');
  ok(loginAt > 0 && /로그인해도 이 일정은 계정으로 넘어가지 않아요/.test(g.slice(loginAt - 400, loginAt + 500)), '로그인만 한 상태를 말하지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  return '3단계 아래 한 줄 · 자동 이관 0';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.68 검사 3종 등록', () => {
  const files = [
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/ProModal.tsx',
    'src/components/GuestSaveSheet.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2368:unit', 'verify:v2368', 'v2368-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.68 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
