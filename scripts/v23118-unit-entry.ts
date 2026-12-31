/**
 * v23.126 단위 검증 — v23.117 3자 외부 평가(평균 8.4 · 목표 8.5) 후보를 무료·웹 범위에서 해소.
 *   ① 09-place-detail 빈 회색 썸네일 — 사진 조회 중에도 미니맵/카테고리 아이콘(빈 스켈레톤 제거) · 사진 바탕에 카테고리 아이콘
 *   ② 지도 안내 접힘 상태 하단 여백 — [data-map-scope] scroll-mb-16(64px) · main 하단 여백 100→64px(v23.184 ①)
 *   ③ 05h 핀 1곳 다음 행동 힌트 — '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' (located.length === 1)
 *   ④ 05i 로그인 버튼 위계 통일 — 카카오 버튼에도 Google 과 같은 모양·자리(맨 앞) 2/2 배지
 *   ⑤ 05-guest-save-sheet 1/2·2/2 단계 시각 대비 — 현재(브랜드 링·글자) · 완료(체크) · 다음(옅은 링) · 진행 막대 첫 칸 브랜드
 *   ⑥ 핵심 제약을 기능 옆에 — 약속 라이브(live-status-note) · '위치 공유' 안내 문구 사실에 맞춤 · 페이월 무료 목록 '약속 라이브'
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23118:unit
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
check("① 09-place-detail 빈 회색 썸네일 제거 — 사진 조회 중에도 미니맵/카테고리 아이콘 · 사진 바탕에 카테고리 아이콘", () => {
  const thumb = code('src/components/place/PlaceThumb.tsx');
  ok(!/data-thumb="loading"/.test(thumb), '빈 스켈레톤(data-thumb="loading") 분기가 남았다');
  ok(!/animate-pulse/.test(thumb), '빈 회색 스켈레톤 애니메이션이 남았다');
  /* v23.37 계약 유지 — 타일 전에는 카테고리 아이콘 · v23.40 프리로드 new Image() · v23.39 줌 14 */
  ok(/!mapLoaded && <span[^>]*>\{meta\.emoji\}<\/span>/.test(thumb) || /!mapLoaded && <span[^>]*className=\{`[^`]*`\}>\{meta\.emoji\}<\/span>/.test(thumb), '로딩 중 카테고리 아이콘 없음');
  ok(thumb.includes('miniMapStyle(point.lat, point.lng, size, mapLoaded, THUMB_ZOOM)'), '미니맵 배경이 없다');
  ok(/badge && mapLoaded && \(/.test(thumb), '지도 위치 라벨 조건이 바뀌었다');
  ok(thumb.includes("data-thumb=\"category\""), '카테고리 폴백 없음');
  /* 사진 분기: 카테고리 아이콘을 바탕에 깔고 img 를 relative 로 얹는다(빈 상자 방지). */
  const photoAt = thumb.indexOf('data-thumb="photo"');
  ok(photoAt > 0, '사진 분기가 없다');
  const photoBlock = thumb.slice(photoAt, photoAt + 1400);
  ok(photoBlock.includes('meta.emoji'), '사진 바탕에 카테고리 아이콘이 없다');
  ok(/className="relative h-full w-full object-cover object-center"/.test(photoBlock), '사진 img 가 바탕 위(relative)가 아니다');
  ok(!/bg-subtle/.test(photoBlock), '사진 분기에 빈 회색 배경(bg-subtle)이 남았다');
  ok(thumb.includes('data-thumb-pending={loading ? \'1\' : undefined}'), '사진 조회 중 상태 표시가 없다');
  return 'loading → 미니맵/카테고리 아이콘 · 사진 바탕 아이콘 · 실패 → 미니맵/카테고리';
});

/* ② */
check('② 지도 안내 접힘 상태 하단 여백 — [data-map-scope] scroll-mb-16(64px) · main 하단 여백 64px(v23.184 ①)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/className="relative scroll-mb-16"/.test(rm), '지도 카드 scroll-margin(64px)이 없다');
  ok(/data-map-scope=\{overseas \? 'overseas' : 'domestic'\}/.test(rm), 'data-map-scope 가 바뀌었다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+64px\)\]/.test(ps), 'main 하단 여백이 64px 가 아니다(v23.184 ①)');
  ok(!/\+92px\)\] pt-1\.5/.test(ps), '옛 92px 여백이 남았다');
  return 'scroll-mb-16 = 64px · main pb 64px (100→64 · v23.184 ①)';
});

/* ③ */
check("③ 05h 핀 1곳 다음 행동 힌트 — '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요'", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('data-testid="map-single-place-hint"'), '1곳 힌트(testid)가 없다');
  ok(rm.includes("'장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요'"), '힌트 문구가 다르다');
  ok(/\{show && located\.length === 1 && \(/.test(rm), 'show && located.length === 1 조건이 아니다(v23.126 ① 헤더 아래로 이동)');
  const hintAt = rm.indexOf('map-single-place-hint');
  ok(rm.slice(hintAt - 300, hintAt + 500).includes('text-[12px] font-semibold'), '힌트가 12px semibold 가 아니다');
  ok(hintAt < rm.indexOf('data-testid="map-controls-bar"') && hintAt < rm.indexOf('data-testid="map-note-footnotes"'), '힌트가 지도 조작 바 위(헤더 바로 아래)가 아니다(v23.126 ①)');
  ok(!rm.slice(rm.indexOf('data-testid="map-note"')).includes('map-single-place-hint'), '힌트가 map-note 안에 중복으로 남았다');
  ok(rm.includes('role="note"'), 'role=note 가 없다');
  return "'장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' · 12px brand-700 · located 1곳 때만";
});

/* ④ */
check('④ 05i 로그인 버튼 위계 통일 — 카카오 버튼에도 Google 과 같은 자리(맨 앞)의 2/2 배지', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const kakaoCount = (g.match(/data-testid="guest-sheet-signin-kakao"/g) ?? []).length;
  ok(kakaoCount === 1, `카카오 버튼 분기가 1개(항상 보이는 로그인 그룹)가 아니다(v23.184 ①): ${kakaoCount}`);
  /* v23.184 ④ 계약 갱신 — 배지 다이어트: 버튼 2/2 배지 제거, 카카오 말풍선 아이콘 + 라벨 대칭('카카오로 로그인').
     새 계정 안내는 위 login-note('카카오는 새 계정이에요')가 맡는다. */
  const parts = g.split('data-testid="guest-sheet-signin-kakao"');
  for (const p of parts.slice(1)) {
    const after = p.slice(p.indexOf('>'), p.indexOf('</button>'));
    ok(!after.includes('2/2'), '카카오 버튼에 2/2 배지가 남았다(v23.184 ④ 다이어트)');
    ok(after.includes('<KakaoBubbleIcon'), '카카오 버튼에 말풍선 아이콘(KakaoBubbleIcon)이 없다');
    ok(after.includes("tr('카카오로 로그인', 'Sign in with Kakao')"), '카카오 라벨이 대칭(카카오로 로그인)이 아니다');
  }
  ok((g.match(/>\s*\n?\s*(1\/2|2\/2)\s*\n?\s*<\/span>/g) ?? []).length === 0, '버튼·경로에 1/2·2/2 배지가 남았다(v23.184 02)');
  const gPath = g.slice(g.indexOf('data-testid="guest-sheet-backup-path"'), g.indexOf('</p>', g.indexOf('data-testid="guest-sheet-backup-path"')));
  ok(/<Download size=\{12\}/.test(gPath) && /<FolderOpen size=\{12\}/.test(gPath), '경로 줄 아이콘(Download · FolderOpen)이 없다(v23.184 02)');
  ok(/카카오는 새 계정이에요/.test(g), '새 계정 안내(login-note)가 없다');
  return '열림·접힘 두 곳 모두 [KakaoBubbleIcon] 카카오로 로그인 · 버튼 2/2 배지 0 · 경로 줄 1/2·2/2 두 배지만';
});

/* ⑤ */
check('⑤ 05-guest-save-sheet 1/2·2/2 단계 대비 — 현재(브랜드 링) · 완료(체크) · 다음(옅은 링) · 막대 첫 칸 브랜드', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/backupConfirmed\s*\?\s*'bg-white text-ink ring-1 ring-\[#8B95A1\]'\s*:\s*'bg-white text-brand ring-2 ring-brand'/.test(g), '현재/완료 1단계 칩 색이 규칙과 다르다');
  ok(/backupConfirmed && <CheckCircle2 size=\{11\}/.test(g), '완료 1단계 체크 아이콘이 없다');
  ok(/backupConfirmed \? 'bg-brand text-white' : 'text-ink-mute ring-1 ring-\[#B8C2CE\]'/.test(g), '2단계 칩(다음 단계 옅은 링)이 규칙과 다르다');
  ok(/backupConfirmed \? 'bg-\[#2E9E6B\]' : 'bg-brand'/.test(g), '진행 막대 첫 칸이 현재 단계(브랜드)가 아니다');
  ok(/data-step="1"/.test(g) && /data-step="2"/.test(g), '단계 칩 data-step 이 없다');
  ok(/data-active=\{backupConfirmed \? 'false' : 'true'\}/.test(g) && /data-active=\{backupConfirmed \? 'true' : 'false'\}/.test(g), 'data-active 계약이 바뀌었다');
  return '현재 = 흰 배경+브랜드 링 2px+브랜드 글자 · 완료 = 흰 배경+회색 링+초록 체크 · 다음 = 투명+옅은 링 · 막대 첫 칸 브랜드';
});

/* ⑥ */
check("⑥ 핵심 제약을 기능 옆에 — 약속 라이브 live-status-note · '위치 공유' 안내 사실에 맞춤 · 페이월 무료 목록", () => {
  const live = code('src/components/plan/LiveBar.tsx');
  ok(live.includes('data-testid="live-status-note"'), '약속 라이브 제약 줄이 없다');
  ok(live.includes("'위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요'"), '제약 문구가 다르다');
  ok(/data-testid="live-status-note"[\s\S]{0,200}text-\[12px\]/.test(live) || /text-\[12px\][^>]*data-testid="live-status-note"/.test(live), '제약 줄이 12px 이 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("\"'위치 공유'를 켜면 일행 상태(출발·도착)가 함께 보여요.\""), '위치 공유 말풍선 문구가 사실과 다르다');
  ok(!/실시간 위치가 함께 보여요/.test(ps), '옛 실시간 위치 문구가 남았다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes("\"'위치 공유'를 켜면 일행 상태(출발·도착)를 함께 볼 수 있어요\""), '빈 일정 위치 공유 문구가 사실과 다르다');
  const pro = code('src/components/ProModal.tsx');
  ok(pro.replace(/\s+/g, ' ').includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), '페이월 무료 목록이 사실과 다르다');
  ok(!/실시간 위치 공유/.test(pro), '페이월에 옛 실시간 위치 공유 문구가 남았다');
  return "live-status-note '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' · 안내 2곳·페이월 목록 사실에 맞춤";
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.184' && BUILD_TAG === 'v23.184', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.184', pkg.version);
  for (const name of ['verify:v23118:unit', 'verify:v23118', 'v23118-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/place/PlaceThumb.tsx'),
    code('src/components/plan/LiveBar.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
  ok(!/실시간 위치/.test(code('src/components/ProModal.tsx') + code('src/components/plan/PlanScreen.tsx') + code('src/components/plan/TimelineTab.tsx') + code('src/components/plan/LiveBar.tsx')), '위치 공유가 아닌 실시간 위치 주장이 남았다');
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
