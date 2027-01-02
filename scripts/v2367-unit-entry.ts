/**
 * v23.67 단위 검증 — v23.66 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.67 / v23.67)
 *   ② 지도 조작 버튼 터치 히트 44px — 보이는 크기 32px 유지, `after:` 가짜 요소로 누르는 띠만 넓히고
 *      잠금↔크게 보기 8px 시각 간격은 그대로 · 두 히트 띠는 y=44 경계에서만 맞닿는다(겹침 0)
 *   ③ '근거 더 보기' 펼침 배지 밀도 — 배지 문구를 줄이고 `contents` 로 한 줄에 이어 붙인다(접힘 계약 유지)
 *   ④ 빈 일정 CTA 위계 — 1차(장소 추가·AI 10초 코스)만 브랜드 채움, 메모·지도·공개 코스는 보조 칩
 *   ⑤ 팀 패스 상태 문구 — '실결제·자동 전환 없음' 한 곳 + 고지는 금액 안내만(중복 제거)
 *   ⑥ 게스트 백업 3단계 — '백업 파일 저장 → 로그인 → 복원' 한 줄
 *   ⑦ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2367:unit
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
  ok(BUILD_TAG === 'v23.198', BUILD_TAG);
  ok(pkg.version === '0.8.198', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 조작 버튼 — 상단 바에서 보이는 32px 유지 · after: 히트 띠 44px(위아래·좌우 7px) · 두 띠 겹침 0', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  const lockAt = map.indexOf('data-testid="map-drag-toggle"');
  ok(lockAt > 0, '지도 조작 토글이 사라졌다');
  const lockBlock = map.slice(lockAt - 700, lockAt);
  ok(/min-h-\[32px\]/.test(lockBlock), '지도 조작 토글 보이는 높이(32px) 계약이 깨졌다');
  /* v23.72 ② 계약 갱신 — 지도 위 플로팅(top-2 right-2) → 지도 밖 상단 바(map-controls-bar) · v23.143 ③ 창 3000→4200(버튼 강조 클래스 증가) */
  ok(/data-testid="map-controls-bar"/.test(map.slice(lockAt - 4200, lockAt)), '지도 조작이 상단 바(map-controls-bar) 안에 없다');
  ok(!/absolute right-2 top-2 z-\[500\]/.test(lockBlock), '지도 조작이 아직 지도 위 플로팅(top-2 right-2)이다');
  /* 위아래 7px씩 → 32+14=46 명목(실측 ≥44). 옆 버튼과 8px 간격이어도 좌우 띠 7px 확장은 겹치지 않는다(7 < 8). */
  ok(/after:absolute/.test(lockBlock) && /after:-top-\[7px\]/.test(lockBlock) && /after:-bottom-\[7px\]/.test(lockBlock) && /after:left-0/.test(lockBlock) && /after:right-0/.test(lockBlock) && /after:content-\[''\]/.test(lockBlock),
    '지도 조작 토글 히트 띠(위아래 7px)가 없다');
  const immAt = map.indexOf('data-testid="map-immersive"');
  ok(immAt > 0, '크게 보기 버튼이 사라졌다');
  const immBlock = map.slice(immAt - 900, immAt);
  ok(/flex h-8 w-8/.test(immBlock), '크게 보기 버튼 보이는 크기(32×32) 회귀');
  ok(!/style=\{\{ top: 48 \}\}/.test(immBlock), '크게 보기가 아직 지도 위(top 48)다');
  ok(/after:absolute/.test(immBlock) && /after:-top-\[7px\]/.test(immBlock) && /after:-bottom-\[7px\]/.test(immBlock) && /after:-left-\[7px\]/.test(immBlock) && /after:-right-\[7px\]/.test(immBlock),
    '크게 보기 히트 띠(위아래·좌우 7px)가 없다');
  ok(/justify-end gap-2/.test(map.slice(immAt - 2500, immAt)), '상단 바 버튼 간격(gap-2 = 8px)이 아니다');
  ok(32 + 7 + 7 === 46 && 32 + 7 + 7 >= 44, '히트 띠 합산(32+14)이 44px 이상이 아니다');
  ok(7 < 8, '히트 띠 좌우 확장(7px)이 간격(8px)을 넘는다');
  return '상단 바 · 시각 32px · 간격 8px · 히트 44px(after ±7px, 겹침 0)';
});

/* ③ */
check("③ 메타 아코디언 펼침 배지 — 문구 축약 4개가 한 줄(안쪽 '근거 더 보기' 없음)", () => {
  const map = code('src/components/plan/RouteMap.tsx');
  const wrapAt = map.indexOf('data-testid="map-badges"');
  const wrap = map.slice(wrapAt, map.indexOf('{badgeDetail && (', wrapAt));
  ok(!/map-badges-more/.test(wrap), "안쪽 '근거 더 보기' 토글이 남았다");
  ok(/mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0/.test(map.slice(wrapAt - 160, wrapAt)), '배지 4개가 한 줄 flex-wrap 이 아니다(v23.99 mb-0.5)');
  ok(/장소 · 이름·좌표/.test(wrap), "장소 배지 문구가 '장소 · 이름·좌표'로 줄지 않았다");
  ok(/대중교통 · 앱에서/.test(wrap), "대중교통 배지 문구가 '대중교통 · 앱에서'로 줄지 않았다");
  ok(/: 'OSM'\}/.test(wrap), "지도 출처 배지가 'OSM' 으로 줄지 않았다");
  ok(/OpenStreetMap/.test(map), '전체 이름(OpenStreetMap) 근거가 사라졌다');
  /* v23.73 ① 접힘 계약: 메타 아코디언(metaOpen) 안에서 배지 4개가 나란히 보인다 */
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(map) && /\{metaOpen && \(/.test(map), '메타 아코디언 접힘 조건이 사라졌다');
  ok((wrap.match(/<button/g) ?? []).length === 4, '배지 버튼이 4개(지도·이동시간·장소·대중교통)가 아니다');
  return "지도·OSM / 이동시간·추정 / 장소·이름·좌표 / 대중교통·앱에서 — 한 줄 · 메타 아코디언 안";
});

/* ④ */
check('④ 빈 일정 CTA 위계 — 1차는 첫 장소 추가 하나(브랜드 채움) · AI 코스는 테두리 보조 · 게스트 안내 한 줄 · 보조 칩 3개', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="timeline-add-first"');
  ok(at > 0, '첫 장소 추가 버튼이 없다');
  const addBtn = tl.slice(tl.lastIndexOf('<button', at), tl.indexOf('</button>', at));
  ok(/min-h-\[48px\]/.test(addBtn) && /bg-brand/.test(addBtn) && /text-white/.test(addBtn) && /w-full/.test(addBtn), '첫 장소 추가가 1차 강조(브랜드 채움·48px·전체 폭)가 아니다');
  const aiAt = tl.indexOf('data-testid="empty-ai-fill"');
  ok(aiAt > 0, 'AI 10초 코스 버튼이 없다');
  const aiBtn = tl.slice(tl.lastIndexOf('<button', aiAt), tl.indexOf('</button>', aiAt));
  /* v23.69 ① 계약 갱신 — AI 코스는 1차 채움이 아니라 브랜드 테두리 흰 버튼(보조)이다. */
  ok(/bg-white/.test(aiBtn) && /text-brand/.test(aiBtn) && /border-brand/.test(aiBtn) && /min-h-\[44px\]/.test(aiBtn), 'AI 10초 코스가 보조(흰 배경·브랜드 테두리·글자)가 아니다');
  ok(!/\bbg-brand\b(?!-)/.test(aiBtn), 'AI 10초 코스가 아직 1차 채움이다');
  ok(aiAt > at && aiAt < tl.indexOf('data-testid="empty-quick-fill"'), 'AI 코스가 첫 장소 추가 아래(보조 줄)에 있지 않다');
  /* v23.69 ① — 게스트에게 로그인 없이 시작할 수 있음을 알리는 한 줄(첫 버튼 바로 아래) */
  const noteAt = tl.indexOf('data-testid="empty-guest-note"');
  ok(noteAt > at && noteAt < aiAt, '게스트 안내 한 줄(empty-guest-note)이 첫 버튼과 AI 코스 사이에 없다');
  ok(/로그인 없이 바로 시작/.test(tl.slice(noteAt - 200, noteAt + 500)), "'로그인 없이 바로 시작' 문구가 없다");
  ok(/isGuest && \(/.test(tl.slice(noteAt - 300, noteAt)), '게스트 안내가 isGuest 조건부가 아니다');
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/isGuest=\{user\.is_guest\}/.test(plan), 'PlanScreen 이 게스트 여부를 TimelineTab 에 넘기지 않는다');
  /* 보조 칩 3개 — 브랜드 채움·주황 강조가 아니라 흰 배경 + ink-soft + 작은 글자 */
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill']) {
    const i = tl.indexOf(`data-testid="${id}"`);
    ok(i > 0, `${id} 가 없다`);
    const btn = tl.slice(tl.lastIndexOf('<button', i), tl.indexOf('</button>', i));
    ok(!/\bbg-brand\b(?!-)/.test(btn) && !/bg-\[#EEF5FF\]/.test(btn) && !/bg-\[#F4F0FF\]/.test(btn) && !/bg-\[#FFF9EC\]/.test(btn), `${id} 가 아직 1차 강조 색이다`);
    /* v23.198 ④ — 03d 하단 유틸리티 위계: 흰 바탕·연회색 테두리 알약(보조 버튼으로 읽히게). */
    ok(/text-ink-soft/.test(btn) && /border border-\[#8A95A3\] bg-white px-1\.5/.test(btn), `${id} 가 보조 흰 테두리 알약(ink-soft)이 아니다`);
    ok(/after:absolute/.test(btn) && /after:-top-\[6px\]/.test(btn), `${id} 보조 칩에 누르는 띠(44px)가 없다`);
  }
  ok(tl.indexOf('data-testid="empty-flow"') < tl.indexOf('data-testid="timeline-add-first"'), '흐름 안내가 첫 버튼 위에 있다(v2362 계약)');
  return '1차: 첫 장소 추가 하나(브랜드 채움·48px) · 게스트 한 줄 · AI 코스(테두리 보조) · 보조 칩 3개';
});

/* ⑤ */
check("⑤ 팀 패스 상태 문구 — '실결제·자동 전환 없음' 한 곳 + 고지는 금액 안내만", () => {
  const pro = code('src/components/ProModal.tsx');
  const rowAt = pro.indexOf('data-testid="pro-cta-note-row"');
  ok(rowAt > 0, 'CTA 고지 줄(pro-cta-note-row)이 사라졌다');
  const row = pro.slice(rowAt, rowAt + 900);
  ok(/data-testid="pro-cta-beta-chip"/.test(row) && /실결제·자동 전환 없음/.test(row), "칩이 '실결제·자동 전환 없음'이 아니다");
  ok(/data-testid="pro-beta-note"/.test(row) && /누르면 바로 켜져요/.test(row), '고지가 누른 뒤 동작(30일 기능)을 말하지 않는다(v23.99)');
  const noteBlock = row.slice(row.indexOf('data-testid="pro-beta-note"')).split('</p>')[0];
  ok(!/결제 없/.test(noteBlock), '고지가 칩의 결제 없음 문구를 되풀이한다');
  ok(!/베타/.test(noteBlock), "고지 문장 안에 '베타'가 들어갔다(v2340 계약)");
  ok((row.match(/실결제·자동 전환 없/g) ?? []).length === 1 && !/실결제 없/.test(row), '결제 없음 문구가 CTA 근처에서 한 곳 이상이거나 옛 칩 문구가 남았다');
  ok(/data-testid="pro-trial-start"/.test(pro) && /(결제 없이 30일 체험 켜기|결제 없이 30일 체험 켜기|베타 기간 무료로 써 보기)/.test(pro), 'CTA 라벨 회귀');
  return '칩 = 실결제 없음 · 고지 = 누르면 바로 켜져요 · 결제 없음 1곳';
});

/* ⑥ */
check("⑥ 게스트 백업 3단계 — '백업 파일 저장 → 로그인 → 복원' 한 줄(기존 시트 계약 유지)", () => {
  const sheet = code('src/components/GuestSaveSheet.tsx');
  const at = sheet.indexOf('data-testid="guest-sheet-steps"');
  ok(at > 0, '3단계 줄(guest-sheet-steps)이 없다');
  const line = sheet.slice(at - 120, at + 3000); /* v23.70 — 상태 문구가 붙어 길어졌다 */
  for (const word of ['백업 파일 저장', '로그인', '복원']) ok(line.includes(word), `3단계에 '${word}' 가 없다`);
  ok(/→/.test(line), '단계 사이 화살표가 없다');
  ok(/flex flex-wrap items-center/.test(line), '3단계가 한 줄 흐름으로 배치되지 않았다');
  /* v23.143 ② — '자세히 보기'(3단 설명)가 맨 아래로 내려가 steps 앞에 있지는 않다. 단계 줄은 안전 섹션 안·마지막 백업·확인 버튼 앞에 그대로. */
  ok(sheet.indexOf('data-testid="guest-sheet-steps"') > sheet.indexOf('data-testid="guest-sheet-safe-card"') && sheet.indexOf('data-testid="guest-sheet-steps"') < sheet.indexOf('data-testid="guest-sheet-last-backup"'),
    '3단계 줄이 안전 섹션 안(마지막 백업·확인 앞) 제자리가 아니다');
  for (const keep of ['data-testid="guest-sheet-backup-confirm"', 'data-testid="guest-sheet-backup-confirmed"', 'data-testid="guest-sheet-last-backup"', 'data-testid="guest-sheet-google-track"', 'data-testid="guest-sheet-kakao-track"', 'data-testid="guest-sheet-backup"', 'data-testid="guest-save-sheet"']) {
    ok(sheet.includes(keep), `${keep} 계약이 사라졌다`);
  }
  return '1 백업 파일 저장 → 2 로그인 → 3 복원 (한 줄) · 기존 시트 testid 유지';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.67 검사 3종 등록', () => {
  const files = [
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/ProModal.tsx',
    'src/components/GuestSaveSheet.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  /* 보류 항목: 자동 이관·카카오 승계 문구가 생기지 않았다 */
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2367:unit', 'verify:v2367', 'v2367-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.67 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
