/**
 * v23.143 단위 검증 — 디자인·UI 개편 5탄 (직전 v23.136 평가 후보 반영 · 무료·웹 범위).
 *   ① 05b '패스 복원' 링크 시각 구분 강화 — 브랜드 글자(brand-700 #1655BA)·밑줄·옅은 브랜드 틴트 알약(bg #EEF4FF · ring #CFE0FF) · 굵은 글씨 · 32px/44px 누름 띠 · 문구 유지
 *   ② 03c 지도 펼침 정보 묶기 — 안내 한 줄(map-note-default-line)을 길찾기 도크에서 근거 묶음(map-meta-body)으로 올림(근거 상자 열림 시 숨김 유지) · 도크에는 추정·길찾기만
 *   ③ 05-guest-save-sheet 첫인상 슬림화 — 헤더·요약·안전 카드 여백 정리(pt-4·py-1.5 등) · 3단계 사실·경로 문구 그대로
 *   ④ 지도 폴백 한 줄 문구 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요'(구글·카카오)
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23137:unit
 */
import { readFileSync, existsSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
check("① 05b '패스 복원' 링크 시각 구분 — 브랜드 글자(brand-700)·밑줄·틴트 알약(bg #EEF4FF · ring #CFE0FF)·굵은 글씨 · 32px/44px · 문구 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-restore"');
  ok(at > 0, 'pro-restore 가 없다');
  const btn = pro.slice(at, at + 900);
  ok(/className="relative inline-flex min-h-\[32px\][^"]*rounded-full bg-\[#EEF4FF\][^"]*text-brand-700[^"]*underline[^"]*ring-1 ring-\[#CFE0FF\]/.test(btn), '복원 링크가 브랜드 틴트 알약·밑줄 링크 스타일이 아니다');
  ok(/font-bold/.test(btn) && /after:-inset-y-1\.5/.test(btn) && /after:inset-x-0/.test(btn), '굵은 글씨·44px 누름 띠가 아니다');
  ok(/tr\('패스 복원', 'Restore pass'\)/.test(btn), '문구가 바뀌었다');
  ok(/<RefreshCw size=\{11\} className="shrink-0" aria-hidden="true" \/>/.test(btn), '복원 아이콘이 없다');
  /* v23.143 ③ — 390px 에서 점과 복원 알약 테두리가 맞닿던 것을 4px 간격으로 띄운다(점 -mx-1 음수 여백 제거 · max-[380px]:hidden 유지). */
  const dotAt = pro.indexOf('text-[12px] leading-4 text-ink-faint max-[380px]:hidden');
  ok(dotAt > 0 && dotAt < at, '구분 점(text-ink-faint · max-[380px]:hidden)이 없다');
  ok(!/className="-mx-1 text-\[12px\] leading-4 text-ink-faint/.test(pro), '구분 점에 -mx-1 음수 여백이 남아 있다(v23.143 ③)');
  ok(/gap-x-1 gap-y-0\" data-testid=\"pro-footer-meta\"/.test(pro), '메타 행 간격(gap-x-1)이 바뀌었다');
  ok(pro.indexOf('data-testid="pro-iphone-webapp-hint"') < at, '아이폰 힌트가 복원보다 뒤에 있다');
  ok(pro.indexOf('data-testid="pro-cta-note-row"') < at, '고지 상자가 메타 행 위에 있지 않다');
  return 'brand-700 #1655BA · underline · bg #EEF4FF · ring #CFE0FF · font-bold · 32px/after±6 · 점 좌우 4px 간격(음수 여백 0) · 문구 유지';
});

/* ② */
check('② 03c 펼침 정보 묶기 — 안내 한 줄을 길찾기 도크 → 근거 묶음(map-meta-body)으로 · 근거 상자 열리면 숨김 · 도크는 추정+길찾기만', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const bodyAt = rm.indexOf('id="map-meta-body"');
  const footAt = rm.indexOf('data-testid="map-note-footnotes"');
  ok(bodyAt > 0 && footAt > bodyAt, 'map-meta-body / map-note-footnotes 가 없다');
  const bodyBlock = rm.slice(bodyAt, footAt);
  const footBlock = rm.slice(footAt, footAt + 4000);
  ok(/\{!badgeDetail && \(\s*<p className="mt-0 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(bodyBlock), '안내 한 줄이 근거 묶음(map-meta-body) 안에 !badgeDetail 조건으로 없다');
  ok(bodyBlock.indexOf('data-testid="map-badge-detail"') < bodyBlock.indexOf('data-testid="map-note-default-line"'), '안내 한 줄이 배지·근거 상자 뒤에 있지 않다');
  ok(!/data-testid="map-note-default-line"/.test(footBlock), '안내 한 줄이 아직 길찾기 도크 안에 있다');
  ok(/data-testid="map-note-detail"/.test(footBlock) && /data-testid="map-external-directions"/.test(footBlock) && /data-testid="map-directions-apps"/.test(footBlock), '도크에 추정·외부 길찾기·앱 링크가 남아 있지 않다');
  ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(bodyBlock), '안내 문구가 바뀌었다');
  ok((rm.match(/data-testid="map-badge-(source|eta|place|transit)"/g) ?? []).length === 4 && /data-testid="route-map-seg"/.test(rm), '배지 4개·구간 칩 계약이 바뀌었다');
  return '안내 한 줄 → 근거 묶음(배지 뒤) · 도크는 도보 추정+외부 길찾기+앱 링크 · 문구·testid 유지';
});

/* ③ */
check('③ 05-guest-save-sheet 첫인상 슬림화 — 헤더 pt-4·pb-1.5 · h2 mt-1 · 진행 알약 mt-0.5 · 요약·안전 카드 py-1.5 · 1단계 mt-1.5 · 사실·문구 유지', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  /* v23.143 ② — 헤더 워시를 걷고 평문 헤더(게스트 줄 → 제목 → 진행 알약)로 정리. */
  ok(/className="flex items-start justify-between gap-2"/.test(g) && /className="flex items-center gap-1 text-\[12px\] font-bold leading-4 text-ink-soft"/.test(g), '평문 헤더가 아니다');
  ok(/<h2 className="mt-0.5 break-keep text-\[18px\] font-extrabold leading-snug tracking-tight text-ink">/.test(g), '제목 위 여백이 mt-1 이 아니다');
  ok(/className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2 py-\[2px\] text-\[12px\] font-extrabold leading-4 text-brand-700 ring-1 ring-\[#B9D6FF\]"/.test(g), '진행 알약 위 여백이 mt-1 이 아니다');
  ok(/className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary"/.test(g), '평평한 요약 줄이 아니다');
  ok(/className="mt-1.5 border-t border-\[#EEF1F5\] pt-1.5" data-testid="guest-sheet-safe-card"/.test(g), '안전 섹션(구분선)이 아니다');
  ok(/mt-1 flex flex-wrap items-center gap-1 text-\[12px\] font-bold leading-4 text-ink-soft" data-testid="guest-sheet-steps"/.test(g), '단계 칩 mt-1 이 아니다');
  ok(/<div className="mt-1">\s*<p\s*className="flex items-center gap-1\.5 text-\[13px\] font-bold leading-snug text-brand-700"/.test(g), '1단계 소제목 mt-1 이 아니다(v23.143 다이어트)');
  ok(/mt-1 text-\[12px\] leading-\[18px\] text-ink-soft" data-testid="guest-sheet-backup-path"/.test(g), '경로 여백 계약이 바뀌었다(v23.143 다이어트 mt-1)');
  /* 사실 유지 */
  for (const t of ['이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요', '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료', '다운로드 › moaplan-backup-날짜.json', "마이 › '백업 파일에서 복원'", '1/2 백업 저장', '2/2 로그인 → 복원']) {
    ok(g.includes(t), `사실 문구가 빠졌다: ${t}`);
  }
  return '평문 헤더 · h2 mt-1 · 알약 mt-1 · 평평한 요약 줄 · 구분선 안전 섹션 · 1단계 mt-1.5 · 경로 유지 · 사실 6문구';
});

/* ④ */
check("④ 지도 폴백 한 줄 문구 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요'(구글·카카오) · 옛 '지도는 …' 없음", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', `Google 문구: ${MAP_TEXT.switchFallbackHintGoogle.ko}`);
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', `Kakao 문구: ${MAP_TEXT.switchFallbackHintKakao.ko}`);
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', 'en 문구가 바뀌었다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-switch-fallback-hint"/.test(rm) && /trText\(switchFallbackHint\.ko, switchFallbackHint\.en\)/.test(rm), '폴백 힌트 줄이 없다');
  ok(/fallbackNotice:\s*\{\s*ko: '기본 지도로 보는 중 · 핀과 동선은 그대로예요'/.test(code('src/lib/mapCopy.ts')), '폴백 고지 첫 줄 계약이 바뀌었다');
  return '구글·카카오 힌트 = 지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요 · en 동일 · 고지 첫 줄 유지';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.143$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.143', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23137"/.test(scripts) && /"verify:v23137:unit"/.test(scripts) && /"v23137-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23137-live-shots.mjs'), 'v23137-live-shots 스크립트 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
