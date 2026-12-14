/**
 * v23.28 단위 검증 — 이번 회차에 고친 것(검색 주소 말줄임·지도·공유 화면 터치 영역·인쇄 요일 중복)의 계약을 고정한다.
 *
 *   npm run verify:v2327:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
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

function main() {
  // VER-1 — 버전 한 곳(화면·백업·SW·package.json) 일치
  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  // ADDR-1 — 검색 결과 주소는 두 줄까지 보이고, 말줄임(…)이 실제로 그려지도록 텍스트를 block 으로 감싼다.
  check('ADDR-1 장소 검색 결과 주소가 두 줄 + 말줄임', () => {
    const src = read('src/components/plan/PlaceSheet.tsx');
    ok(src.includes('line-clamp-2 break-words leading-snug'), '주소 두 줄 클램프 없음');
    ok(src.includes('data-testid="place-remote-address"'), '주소 testid 없음');
    ok(src.includes('title={row.address}'), '주소 title 없음');
    // 예전 모양(flex 컨테이너 자체에 truncate)이 남아 있으면 말줄임이 그려지지 않는다.
    ok(!src.includes('mt-0.5 flex items-center gap-0.5 truncate text-[10.5px] text-ink-mute'), '옛 한 줄 truncate 주소 줄이 남음');
    return 'line-clamp-2 + title · 옛 truncate 0';
  });

  // SHARE-1 — 비회원 공유 화면의 링크 복사·내 일정으로·인쇄는 17px 글자 링크였다 → 32px 칩.
  check('SHARE-1 공유 화면 도구 세 개가 32px 칩', () => {
    const src = read('src/components/ShareScreen.tsx');
    const chips = (src.match(/min-h-\[32px\] items-center gap-1 rounded-lg bg-\[#F7F8FA\] px-2\.5/g) ?? []).length;
    ok(chips >= 3, `32px 칩 ${chips}개(3개 이상 필요)`);
    ok(src.includes('data-testid="share-print"') && src.includes('data-testid="share-copy-open"'), 'testid 유지');
    ok(!src.includes('className="flex items-center gap-1 text-[11.5px] font-semibold text-ink-soft"'), '옛 17px 글자 링크 버튼 잔존');
    return `칩 ${chips}개`;
  });

  // MAP-1 — 지도 전환 탭·지도 조작·확대 버튼을 32px 급으로.
  check('MAP-1 지도 위 버튼 크기 상향', () => {
    ok(read('src/components/map/MapProviderSwitch.tsx').includes('rounded-full px-2.5 py-1.5 text-[10px] font-bold'), '전환 탭 패딩');
    ok(read('src/components/plan/RouteMap.tsx').includes('flex min-h-[32px] items-center gap-1 rounded-full px-2.5 py-1.5'), '지도 조작 버튼');
    const css = read('src/index.css');
    ok(/\.mp-leaflet \.leaflet-bar a \{[^}]*width: 32px;[^}]*height: 32px;/s.test(css), 'Leaflet 확대 버튼 32px 아님');
    return '전환 탭 · 지도 조작 · +/− = 32px';
  });

  // PRINT-1 — 한 장 요약의 Day 머리글은 날짜 줄이 이미 요일을 담으므로 요일을 두 번 쓰지 않는다.
  check('PRINT-1 인쇄 요약 Day 머리글 요일 중복 없음', () => {
    const src = read('src/components/plan/PrintSummarySheet.tsx');
    ok(!src.includes('EN_DAY'), 'EN_DAY 잔존');
    ok(!src.includes('weekdayKo'), 'weekdayKo 잔존');
    ok(src.includes('Day {d} · {formatShort('), 'Day 머리글 모양이 아님');
    return "Day {d} · 12.19 (토)";
  });

  // TAP-2 — 빈 일정의 첫 장소 추가 버튼에 자동화용 testid(실제로 없어서 하네스가 8초 멈췄다).
  check('TAP-2 빈 일정 첫 장소 추가 testid', () => {
    ok(read('src/components/plan/TimelineTab.tsx').includes('data-testid="timeline-add-first"'), 'timeline-add-first 없음');
    return 'timeline-add-first';
  });

  // TAP-3 — 공유 화면 헤더의 언어 전환(25px)·로그인(29px)도 손가락 크기로.
  check('TAP-3 공유 헤더 언어 전환·로그인 32px', () => {
    ok(read('src/components/LoginScreen.tsx').includes('inline-flex min-h-[32px] items-center justify-center rounded-full px-2.5 py-1'), '언어 전환 버튼');
    ok(read('src/components/ShareScreen.tsx').includes('flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1.5'), '로그인 버튼');
    return 'lang-ko/lang-en · 로그인 = 32px';
  });

  // EN-1 — EN 공유 화면 헤더가 390px 에서 24px 넘치던 문제(로그인 글자 잘림) → 줄바꿈 허용 + 좁은 폭은 아이콘만.
  check('EN-1 공유 헤더 EN 오버플로 없음', () => {
    const src = read('src/components/ShareScreen.tsx');
    ok(src.includes('flex flex-wrap items-center gap-x-2 gap-y-1'), '헤더 flex-wrap 없음');
    ok(src.includes('<span className="hidden min-[420px]:inline">{t(\'share.signIn\')}</span>'), '로그인 글자 숨김 없음');
    ok(src.includes("aria-label={t('share.signIn')}"), '로그인 버튼 aria-label 없음');
    return 'flex-wrap + 아이콘만 + aria-label';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2327-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.28 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
