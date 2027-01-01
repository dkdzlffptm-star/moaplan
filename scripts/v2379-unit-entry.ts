/**
 * v23.80 단위 검증 — v23.78 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.80 / v23.80)
 *   ② 지도 폴백 카드 한 줄 스트립 — 고지(왼쪽) + 구글맵 동선 버튼(오른쪽) · 짧은 문구 · title/sr-only 이유 유지 · MAP_TEXT 사용
 *   ③ 마이크로 캡션 12px 상향 — 지도 한계 줄·메타 토글·자세히·기본 줄·배지 근거·자세히 본문 / 빈 일정 흐름·위치 안내·게스트 안내
 *   ④ AI 코스·보조 진입점 텍스트 미니멀화 — 빈 일정 AI 버튼 'AI 코스' · 보조 칩 '메모'·'지도 선택' · 홈 AI 설명 줄 제거 · 홈 하단 '백업 내보내기'
 *   ⑤ 백업 후 로그인·복원 안내 문구 일관성 — 게스트 시트 step2 = 마이 › 고급 › '백업 파일에서 복원' · 홈 카드 설명 경로 · 홈 복원 완료 '복원 완료 ·' · 마이 게스트 복원 힌트
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록
 *
 *   npm run verify:v2379:unit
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
  ok(BUILD_TAG === 'v23.185', BUILD_TAG);
  ok(pkg.version === '0.8.185', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 폴백 카드 한 줄 스트립 — 고지 왼쪽 + 구글맵 동선 버튼 오른쪽 · 사유 title/sr-only 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const blockAt = rm.indexOf('data-testid="map-fallback-block"');
  ok(blockAt > 0, 'map-fallback-block 이 없다');
  const block = rm.slice(Math.max(0, blockAt - 700), blockAt + 2600);
  ok(/flex items-center justify-center(?: max-\[380px\]:mb-1)?'\} gap-1 rounded-\[14px\] border border-\[#DCE9FF\] bg-\[#F7FAFF\] px-2 py-0\.5/.test(block), '폴백 스트립이 한 줄 가운데 정렬이 아니다(v23.126 ②)');
  const noticeAt = block.indexOf('data-testid="map-route-fallback-notice"');
  const slotAt = block.indexOf('{mapMetaHead}', noticeAt);
  ok(noticeAt > 0 && slotAt > noticeAt, '고지 → 지도 안내·출처 한 줄 순서가 아니다(v23.110 ③)');
  ok(/className="sr-only"/.test(block) && !/trText\('기본 지도로 보는 중'/.test(block), '보이는 고지는 걷어내고 sr-only 로만 둔다(v23.126 ②)');
  ok(/MAP_TEXT\.fallbackNotice/.test(block) && /MAP_TEXT\.fallbackWhy/.test(block), '전체 안내·이유가 MAP_TEXT 한 곳을 쓰지 않는다');
  ok(/data-testid="map-route-fallback-why"/.test(block), 'sr-only 이유가 없다');
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(block), '이유 title 툴팁이 없다');
  ok(/data-testid="map-switch-fallback-hint"[\s\S]{0,160}role="status"/.test(rm), 'role=status 가 없다(v23.126 — 힌트가 맡는다)');
  /* v23.185 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기'(map-google-route)는 걷고, 동선 전체 길찾기는 도크의 '외부 지도 길찾기' 알약 하나가 맡는다. */
  ok(!/data-testid="map-google-route"/.test(rm) && !/fallbackRouteOnly/.test(rm) && !/mapGoogleRouteLink/.test(rm), 'v23.151 해외 풀폭 동선 버튼이 남았다');
  const linkAt = rm.indexOf('data-testid="map-external-directions"');
  ok(linkAt > 0, '외부 지도 길찾기 알약이 없다');
  const link = rm.slice(linkAt - 800, linkAt + 5600);
  ok(/href={googleRoute}/.test(link) && /min-h-\[36px\]/.test(link), '알약이 googleRoute · 36px 가 아니다');
  ok(/bg-brand-600/.test(link) && /text-white/.test(link), '알약이 브랜드 채움·흰 글자가 아니다');
  ok(/trText\('외부 지도 길찾기', 'Map app directions'\)/.test(link), "알약 라벨이 '외부 지도 길찾기'가 아니다");
  ok(/trText\(\s*`Day 전체\(첫 장소 → 마지막, 경유지 포함\) 외부 지도 앱 길찾기 열기 — 무료 · 새 창/.test(link), 'aria 에 무료·새 창 안내가 없다');
  ok(!/data-testid="map-route-fallback-notice"[\s\S]{0,80}absolute/.test(rm), '폴백 고지가 지도 위 absolute 로 돌아갔다');
  return '한 줄 상자(고지+지도 안내 토글·출처 배지) · 동선 길찾기 알약 하나(map-external-directions · googleRoute) · 풀폭 0';
});

/* ③ */
check('③ 마이크로 캡션 12px 상향 — 지도 한계 줄·메타·기본 줄·근거 / 빈 일정 흐름·위치·게스트 안내', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/<span className="text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '지도 한계 줄이 13px ink-soft 가 아니다');
  ok(/한 번 더 누르면 외부 지도 길찾기/.test(rm), '한계 줄 문구가 바뀌었다');
  const toggleAt = rm.indexOf('data-testid="map-meta-toggle"');
  ok(toggleAt > 0 && /text-\[12px\] font-bold text-ink-soft/.test(rm.slice(toggleAt - 500, toggleAt)), '메타 토글 12px 가 아니다');
  ok(!/data-testid="map-note-more"/.test(rm), "v23.80 ② '자세히' 별도 버튼이 남았다(단일 아코디언으로 대체)");
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(rm), '기본 안내 줄이 12px·mt-1 이 아니다(v23.85 압축)');
  ok(/text-\[12px\] leading-\[17px\] text-ink-soft"\s*data-testid="map-badge-detail"/.test(rm), '배지 근거가 12px 가 아니다(v23.126 ③ 행간 17px)');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), "'자세히' 본문이 12px 각주로 통일됐다(v23.88 ④)");
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="empty-flow"/.test(tl), '빈 일정 흐름 캡션이 12px 가 아니다');
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700"\s*data-testid="live-hint-empty"/.test(tl), '위치 공유 안내가 12px 가 아니다');
  ok(/text-\[12px\] font-semibold leading-5 text-brand-700"\s*data-testid="empty-guest-note"/.test(tl), '게스트 안내가 12px leading-5 가 아니다');
  return '한계 줄·토글·자세히·기본 줄·근거·본문 12px · 흐름/위치/게스트 안내 12px';
});

/* ④ */
check('④ AI 코스·보조 진입점 텍스트 미니멀화 — 빈 일정 AI 코스 · 칩 메모/지도 선택 · 홈 AI 설명 줄 제거 · 백업 내보내기', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/tr\('AI 코스', 'AI course'\)/.test(tl) && !/tr\('AI 10초 코스', 'AI 10-sec course'\)/.test(tl), "빈 일정 AI 버튼 라벨이 'AI 코스'가 아니다");
  const memoAt = tl.indexOf('data-testid="memo-add-empty"');
  ok(/tr\('메모', 'Note'\)/.test(tl.slice(memoAt - 400, memoAt + 120)), "메모 칩 라벨이 '메모'가 아니다");
  const mapAt = tl.indexOf('data-testid="map-add-place-empty"');
  ok(/tr\('지도 선택', 'On map'\)/.test(tl.slice(mapAt - 400, mapAt + 120)), "지도 칩 라벨이 '지도 선택'이 아니다");
  const aiAt = hs.indexOf('data-testid="home-quick-ai"');
  const aiCard = hs.slice(aiAt, aiAt + 1500);
  ok(!/home\.aiDesc/.test(aiCard), '홈 AI 보조 줄에 설명 문단이 남았다');
  ok(/tr\('백업 파일 저장', 'Save backup file'\)/.test(hs), "홈 하단 버튼 라벨이 '백업 파일 저장'(v23.185 ④ 용어 통일)이 아니다");
  /* 핵심 행동(첫 장소 추가 48px)과 공개 코스·협업 칩은 그대로. */
  ok(/min-h-\[48px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-brand px-3 py-3 text-\[14\.5px\] font-extrabold text-white/.test(tl), '첫 장소 추가 48px 버튼이 바뀌었다');
  ok(/data-testid="empty-course-fill"/.test(tl) && /data-testid="empty-invite-chip"/.test(tl) && /data-testid="empty-poll-chip"/.test(tl), '보조·협업 칩이 사라졌다');
  return "AI 'AI 코스' · 칩 '메모'·'지도 선택' · 홈 AI 설명 줄 0 · '백업 내보내기' · 첫 CTA 48px 불변";
});

/* ⑤ */
check("⑤ 백업 후 로그인·복원 안내 일관성 — 시트 step2 = 마이 › 고급 › '백업 파일에서 복원' · 홈/마이 같은 말", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
    ok(/마이 › '백업 파일에서 복원'/.test(g), '시트 2단계 다음 행동이 새 경로(마이 › 백업 파일에서 복원)와 다르다(v23.84 ①)');
  ok(/복원하면 계정에 남아요/.test(g), '복원 안내 한 줄이 사라졌다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/백업 파일을 이 계정으로 옮겨요 — 마이 › '백업 파일에서 복원'을 누르면 새 일정으로 불러와요\./.test(hs), '홈 가져오기 카드 설명이 새 경로를 말하지 않는다(v23.126 ④)');
  ok(/복원 완료 · 일정 \$\{restoreComplete\.plans\}개를 이 계정에 불러왔어요/.test(hs), '홈 복원 완료 문구가 마이와 같은 말(복원 완료)로 시작하지 않는다');
  ok(/백업 파일에서 복원/.test(hs), '홈 가져오기 경로에 메뉴 이름이 없다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-guest-restore-hint"/.test(me), '마이 게스트 복원 힌트가 없다');
  ok(/게스트 때 백업해 두었다면 — 백업 파일 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요\./.test(me), '마이 힌트 문구가 시트·홈과 어긋난다(v23.84 ① 상단 카드 · v23.126 ② 3단계 순서)');
  ok(/\{!user\.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice && \(/.test(me), '마이 힌트 노출 조건이 로그인 사용자·백업 존재로 한정되지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(g + hs + me), '자동 이관을 약속하고 있다(보류 항목)');
  return "시트·홈·마이 모두 '마이 › 고급 › 백업 파일에서 복원' · 홈 복원 완료 '복원 완료 · …' · 마이 게스트 힌트 · 자동 이관 0";
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/SettingsScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2379:unit', 'verify:v2379', 'v2379-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · v23.80 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.80 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
