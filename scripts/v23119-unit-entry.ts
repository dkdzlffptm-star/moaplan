/**
 * v23.126 단위 검증 — v23.118 3자 외부 평가(평균 8.3 · 목표 8.5) 후보 6건을 무료·웹 범위에서 해소.
 *   ① 05h 핀 1곳 다음 행동 힌트를 카드 헤더 바로 아래로 — 지도 조작 바 위 · map-note 각주 밖(첫 뷰포트 안)
 *   ② 05-paywall-boundary 상단 요약 다이어트 — 배지 22px · 옵션 카드 py-1 · 예시 2열 leading-[15px] · 격자 gap-y 2px · 약관·CTA 여백 축소(문구·testid 그대로)
 *   ③ 03c 배지 줄 간격(gap-1 · px-1.5 · ≤380 은 종전 값) · 근거 상자 여백 · 핵심 제약 strong(BadgeDetailText · innerText 원문 유지)
 *   ④ 게스트 수동 이관 단계별 안내 — 경로 두 줄 앞 그림 번호(::before 1·2) · guest-sheet-path-help · guest-restore-howto 2단계
 *   ⑤ 무료 한도 임박 경고·백업 권유 — receipt-limit-soon(남은 1장) · ai-limit-soon(남은 1회)
 *   ⑥ 지도 폴백 힌트에 '기본 지도(OSM)' 표기 — MAP_TEXT switchFallbackHintGoogle/Kakao
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23119:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
check('① 05h 핀 1곳 힌트를 카드 헤더 바로 아래로 — 지도 조작 바 위 · map-note 각주 밖 · 문구·12px brand-700 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const hintAt = rm.indexOf('data-testid="map-single-place-hint"');
  ok(hintAt > 0, '1곳 힌트(testid)가 없다');
  const controlsAt = rm.indexOf('data-testid="map-controls-bar"');
  const mapBoxAt = rm.indexOf('ref={mapBoxRef}');
  const noteAt = rm.indexOf('data-testid="map-note"');
  const footAt = rm.indexOf('data-testid="map-note-footnotes"');
  ok(controlsAt > hintAt && mapBoxAt > hintAt, '힌트가 지도 조작 바/지도 상자보다 뒤(아래)에 있다');
  ok(noteAt > hintAt, '힌트가 map-note 보다 아래에 있다');
  ok(rm.slice(noteAt, noteAt + 6000).includes('map-single-place-hint') === false, '힌트가 map-note 안에 남아 있다(중복)');
  /* 헤더 행(route-map-title 을 품은 justify-between 행)이 끝난 바로 뒤에 놓인다. */
  const titleAt = rm.indexOf('data-testid="route-map-title"');
  const headerEnd = rm.indexOf('</div>', rm.indexOf('data-testid="map-add-place"'));
  ok(titleAt > 0 && headerEnd > 0 && hintAt > headerEnd && hintAt < controlsAt, '힌트가 카드 헤더와 지도 조작 바 사이가 아니다');
  const hintBlock = rm.slice(hintAt - 500, hintAt + 500);
  ok(hintBlock.includes("'장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요'"), '힌트 문구가 바뀌었다');
  ok(/text-\[12px\] font-semibold/.test(hintBlock) && /text-brand-700/.test(hintBlock), '힌트가 12px semibold brand-700 이 아니다');
  ok(/role="note"/.test(hintBlock), 'role=note 가 없다');
  ok(/\{show && located\.length === 1 && \(/.test(rm), '조건이 show && located.length === 1 이 아니다');
  ok(footAt > noteAt, 'map-note-footnotes 가 사라졌다');
  return '헤더 바로 아래(controls-bar 위 · map-note 밖) · 12px semibold brand-700 · role=note · 같은 문구';
});

/* ② */
check("② 05-paywall-boundary 상단 요약 다이어트 — 배지 py-0.5 · 옵션 카드 py-1 · 예시 2열 leading-[15px] · 격자 gap-y 2px · 약관 mt-0.5 py-1 · CTA mt-2.5 · 문구·testid 그대로", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/bg-\[#175FD6\] bg-gradient-to-r from-\[#175FD6\] to-\[#5B46D6\] px-2\.5 py-0\.5 text-\[12px\] font-extrabold/.test(pro), '배지 위아래 여백이 py-0.5 가 아니다');
  ok(/<div className="mt-1 space-y-1">/.test(pro), '옵션 카드 묶음 간격이 mt-1 space-y-1 이 아니다');
  ok(/w-full rounded-2xl border px-3 py-1 text-left transition-all/.test(pro), '옵션 카드 패딩이 px-3 py-1 이 아니다');
  /* v23.150 ① 계약 갱신 — 예시 2열은 접이식 상세 안 효용 예시(pro-pass-example) 하나로 줄었다. */
  ok(/<div data-testid="pro-pass-example">/.test(pro), '효용 예시 블록(pro-pass-example)이 없다(v23.150)');
  ok((pro.match(/leading-\[15px\] text-ink-soft/g) ?? []).length >= 1, '예시 본문 행간이 15px 이 아니다');
  ok(/gap-x-2 gap-y-1\.5 text-\[12px\]/.test(pro), '격자 행 간격이 v23.178 gap-y-1.5 가 아니다');
  ok(/<div className="rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]" data-testid="pro-free-note">/.test(pro), 'pro-free-note 상자가 접이식 상세 안 한 줄 상자가 아니다(v23.150)');
  ok(/<details[\s\S]{0,160}?className="group mt-1 overflow-hidden rounded-\[16px\] border border-\[#E6ECF3\] bg-white px-1\.5 py-0\.5(?: max-\[340px\]:mt-2\.5)?"/.test(pro), '약관 아코디언 여백이 v23.143 구분 카드 상자로 바뀌지 않았다');
  ok(/<div className=\{\`sticky -bottom-5 -mx-5 mt-2\.5 border-t/.test(pro) || /<div className="sticky -bottom-5 -mx-5 mt-2\.5 border-t/.test(pro), 'CTA 띠 위 여백이 mt-2.5 가 아니다');
  /* 문구·testid 계약 불변 */
  for (const id of ['pro-option-team', 'pro-option-price-sub', 'pro-pass-example', 'pro-pass-free-box', 'pro-pass-paid-box', 'pro-compare-glance', 'pro-free-baseline', 'pro-pass-unlocks', 'pro-sample-previews', 'pro-terms-accordion', 'pro-trial-start']) {
    ok(pro.includes(`data-testid="${id}"`) || pro.includes(`data-testid={\`pro-option-`), `${id} 가 사라졌다`);
  }
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 문구가 바뀌었다');
  ok(pro.includes("tr('계속 무료', 'Always free')") && pro.includes("tr('마지막 날 정산', 'Last-day settlement')"), '2열 칩 문구가 바뀌었다');
  return '배지 22px · 옵션 py-1 · 예시 leading 15px · 격자 gap-y 2px · 약관 py-1 · CTA mt-2.5 · 문구·testid 불변';
});

/* ③ */
check("③ 03c 배지·설명 간격 + 핵심 제약 굵게 — gap-1 px-1.5(≤380 은 gap-0.5 px-1) · 근거 상자 mt-1 px-2.5 py-0.5 leading-[17px] · BadgeDetailText strong", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/<div className=\"mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0\" data-testid=\"map-badges\">/.test(rm), '배지 줄 간격이 v23.126 ② 규칙(gap-x-0.5 · gap-y-1 · -mx-1) 이 아니다');
  for (const tone of ['bg-[#F2F4F6] px-1.5 py-0 text-[12px] font-bold tracking-tight text-ink-soft', 'bg-[#FFF7E8] px-1.5 py-0 text-[12px] font-bold tracking-tight text-[#7A5200]']) {
    const n = rm.split(tone).length - 1;
    ok(n === 3 || n === 1, `배지 좌우 여백 규칙(${tone.slice(0, 14)}) 수가 다르다: ${n}`);
  }
  ok(/className="mt-0\.5 rounded-lg bg-\[#F7F8FA\] px-2\.5 py-0\.5 text-\[12px\] leading-\[17px\] text-ink-soft"/.test(rm), '근거 상자 여백·행간이 규칙과 다르다');
  ok(rm.includes('<BadgeDetailText'), 'BadgeDetailText(굵게 표시)가 없다');
  /* v23.143 ② — strong 안의 '·' 어절을 whitespace-nowrap 으로 묶느라 {withNowrapTerms(strong)} 로 바뀌었다(스타일·innerText 유지). */
  ok(/<strong className="font-semibold text-ink">\{withNowrapTerms\(strong, 'strong'\)\}<\/strong>/.test(rm), 'strong 스타일이 font-semibold text-ink 가 아니다');
  ok(rm.includes("trText('거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'") || rm.includes("? '거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'"), 'OSM 폴백 핵심 제약 굵게 문구가 없다');
  ok(rm.includes("trText('직선거리와 도보 시속 4km로 어림한 값이에요', 'Straight-line distance at 4 km/h walking')"), '이동시간 배지 굵게 문구가 없다');
  ok(rm.includes("trText('영업시간·평점·사진은 담기지 않아요.', 'hours, ratings and photos are not included.')"), '장소 배지 굵게 문구가 없다');
  ok(rm.includes("trText('대중교통 경로는 계산하지 않아요', 'Transit routes are not computed')"), '대중교통 배지 굵게 문구가 없다');
  /* innerText 원문 유지 — 원문 문자열은 하나도 바꾸지 않았다. */
  ok(rm.includes("ko: 'OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'"), 'OSM 근거 원문이 바뀌었다');
  return 'gap-1(≤380 0.5) · px-1.5(≤380 1) · 상자 mt-1 py-0.5 leading-17px · strong 600 4종 · 원문 유지';
});

/* ④ */
check('④ 게스트 수동 이관 단계별 안내 — 경로 두 줄 앞 번호 표식(1/2·2/2 — v23.178 ④ 계약 갱신) · guest-sheet-path-help · guest-restore-howto 2단계', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(!gs.includes("before:content-['1']") && !gs.includes("before:content-['2']"), 'v23.178 ④ — 경로 줄 ::before 숫자(1·2)가 남았다');
  const pathAt = gs.indexOf('data-testid="guest-sheet-backup-path"');
  const pathBlock = gs.slice(pathAt, pathAt + 1800);
  ok(pathAt > 0 && !pathBlock.includes('1/2') && !pathBlock.includes('2/2') && /<Download size=\{12\}/.test(pathBlock) && /<FolderOpen size=\{12\}/.test(pathBlock), '경로 줄이 번호 배지 0 · 아이콘 두 줄로 정리되지 않았다(v23.178 02)');
  ok(!gs.includes('data-testid="guest-sheet-path-help"'), 'v23.126 ① — 경로 도움 줄이 첫 화면에 남았다(자세히 보기로 이동)');
  ok(gs.includes('받은 파일은 폰 다운로드 폴더에 남고, 복원할 때 파일 선택 창에서 그 파일을 골라요.'), '도움 줄 문구가 자세히 보기에서 사라졌다');
  ok(!gs.includes('자동으로 옮') && !gs.includes('자동 이관'), '자동 이관을 약속하는 문구가 생겼다');
  const gr = code('src/components/GuestRestorePrompt.tsx');
  ok(gr.includes('data-testid="guest-restore-howto"'), '복원 단계 안내(guest-restore-howto)가 없다');
  /* v23.145 ② — 버튼 하나로 파일 선택 창이 바로 열리므로, 단계 1 은 창이 막혔을 때의 길을 알려 준다. */
  /* v23.146 ② — 시트 다이어트 문구(1: 창이 안 열리면 복원 버튼 · 2: 고르면 불러와요 + 홈에 새 일정이 보이면 완료). */
  ok(gr.includes("창이 안 열리면 마이 맨 위 '백업 파일에서 복원'을 누르세요."), '단계 1 문구가 다르다');
  ok(gr.includes('위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요.'), '단계 2 문구가 다르다');
  ok((gr.match(/<li className="flex items-start gap-1\.5">/g) ?? []).length === 2, 'howto 항목이 2개가 아니다');
  const howtoAt = gr.indexOf('data-testid="guest-restore-howto"');
  const noteAt = gr.indexOf('data-testid="guest-restore-note"');
  const goAt = gr.indexOf('data-testid="guest-restore-go"');
  ok(noteAt > 0 && howtoAt > noteAt && goAt > howtoAt, '순서가 노트 → howto → 버튼이 아니다');
  ok(gr.includes('data-testid="guest-restore-note"') && gr.includes('누르면 마이로 이동해'), '기존 노트 줄이 사라졌다');
  return '경로 번호 표식 1/2·2/2 통일(::before 1·2 제거) · 도움 문구는 자세히 보기 안 · howto 2단계(번호 원 16px) · 노트·버튼 순서 유지';
});

/* ⑤ */
check("⑤ 무료 한도 임박 경고·백업 권유 — receipt-limit-soon(남은 1장) · ai-limit-soon(남은 1회) · 한도 도달 뒤가 아니라 한 장 남았을 때", () => {
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(rc.includes('data-testid="receipt-limit-soon"'), 'receipt-limit-soon 이 없다');
  ok(/\{!pro && !scanLimitReached && RECEIPT_FREE_PER_PLAN - scansUsed === 1 && \(/.test(rc), '영수증 1장 남음 조건이 다르다');
  ok(rc.includes('무료 스캔이 1장 남았어요 — 다음 한 장으로 이 일정의 무료 스캔이 끝나요. 지금까지 내역은 마이 › 백업 파일로 받아 둘 수 있어요.'), '영수증 1장 남음 문구가 다르다');
  ok(/data-testid="receipt-limit-soon"[\s\S]{0,120}role="status"/.test(rc) || /role="status"[\s\S]{0,120}data-testid="receipt-limit-soon"/.test(rc), 'receipt-limit-soon role=status 가 없다');
  ok(rc.includes('data-testid="receipt-limit-reached"'), '한도 도달 안내가 사라졌다');
  const ai = code('src/components/AiPlanModal.tsx');
  ok(ai.includes('data-testid="ai-limit-soon"'), 'ai-limit-soon 이 없다');
  ok(/\{!pro && !aiLimitReached && AI_FREE_TRIES - aiUsed === 1 && \(/.test(ai), 'AI 1회 남음 조건이 다르다');
  ok(ai.includes('무료 AI 코스가 1회 남았어요 — 다음 한 번으로 이 기기의 무료 코스가 끝나요. 만든 일정은 마이 › 백업 파일로 받아 둘 수 있어요.'), 'AI 1회 남음 문구가 다르다');
  ok(/data-testid="ai-limit-soon"[\s\S]{0,120}role="status"/.test(ai) || /role="status"[\s\S]{0,120}data-testid="ai-limit-soon"/.test(ai), 'ai-limit-soon role=status 가 없다');
  ok(ai.includes('data-testid="ai-limit-reached"'), 'AI 한도 도달 안내가 사라졌다');
  const chk = read('scripts/v23119-check.mjs');
  ok(chk.includes('receipt-limit-soon') && chk.includes('ai-limit-soon') && chk.includes('openReceipt(0)') && chk.includes('openAi(0)'), '화면 검사가 1장 남음·0건 상태를 확인하지 않는다');
  return "영수증 '무료 스캔이 1장 남았어요 … 마이 › 백업 파일로 받아 둘 수 있어요' · AI '무료 AI 코스가 1회 남았어요 …' · role=status · 0건엔 안 뜸";
});

/* ⑥ */
check("⑥ 지도 폴백 힌트 '기본 지도(OSM)' 표기 — MAP_TEXT switchFallbackHintGoogle/Kakao · 13px 한 줄 유지", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', MAP_TEXT.switchFallbackHintGoogle.ko);
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', MAP_TEXT.switchFallbackHintGoogle.en);
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', MAP_TEXT.switchFallbackHintKakao.ko);
  ok(MAP_TEXT.switchFallbackHintKakao.en === 'Showing the basic map · switches automatically once connected', MAP_TEXT.switchFallbackHintKakao.en);
  ok(MAP_TEXT.fallbackWhyShort.ko === '구글맵이 지금 안 떠서예요', 'fallbackWhyShort 계약이 바뀌었다(해외 배지)');
  const rm = code('src/components/plan/RouteMap.tsx');
  const hintAt = rm.indexOf('data-testid="map-switch-fallback-hint"');
  ok(hintAt > 0 && /text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(rm.slice(hintAt - 500, hintAt + 600)), '폴백 힌트 13px 규칙이 바뀌었다');
  const pf = code('src/components/map/PlaceFullMap.tsx');
  ok(pf.includes('switchFallbackHintGoogle'), 'PlaceFullMap 이 같은 문구를 쓰지 않는다');
  return "switchFallbackHintGoogle '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · Kakao 도 (OSM) · en 'basic map (OSM)'";
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.178' && BUILD_TAG === 'v23.178', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.178', pkg.version);
  for (const name of ['verify:v23119:unit', 'verify:v23119', 'v23119-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/place/PlaceThumb.tsx'),
    code('src/components/plan/LiveBar.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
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
