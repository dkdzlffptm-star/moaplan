/**
 * v23.58 단위 검증 — 무료/유료 경계 한 화면 고정 · 지도 카드 하단 설명문 접기 · '다른 방법으로 추가' 행동어 ·
 *                    지도 폴백 고지 시인성 · 버전·서비스워커 일치
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.58)
 *   ② ProModal — '계속 무료'(약속 라이브·일정 공유·기본 지도·N빵 정산) + '패스에서 열려요'(다섯 경계)를
 *      접지 않고 한 카드에 둔다 · 3,900원 1회 · 접힌 5행 상세(v23.47 ②) 불변
 *   ③ RouteMap — 지도 카드 하단 긴 설명문을 한 줄 + '자세히'로 접는다 · 4km 기준 문구는 '자세히' 안에 보존 ·
 *      배지 근거 계약(v23.52 ①·v23.53 ②) 불변
 *   ④ PlaceSheet — '기타 입력 방식' → '다른 방법으로 추가'(라벨·0건 안내) · 접기/메뉴 계약 불변
 *   ⑤ 지도 폴백 고지 시인성 — RouteMap·MapPickerSheet 같은 배지 모양(10.5px·아이콘·테두리) · 문구는 MAP_TEXT 한 곳
 *   ⑥ 무료 원칙·보류 항목 불변(유료 API·카드·도메인 0)
 *   ⑦ 하네스·계약 동기화(v2354 단위 라벨 계약) · 신설 스크립트 등록
 *
 *   npm run verify:v2358:unit
 */
import { readFileSync, readdirSync } from 'node:fs';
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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.162', BUILD_TAG);
  ok(pkg.version === '0.8.162', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② ProModal — 무료/유료 경계(계속 무료 4가지 + 패스에서 열리는 5가지)를 접지 않은 한 카드에', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-compare-glance"/.test(pro), '경계 카드(pro-compare-glance)가 없다');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-terms-accordion"', glanceAt));
  /* v23.110 ① 계약 갱신 — '계속 무료' 목록은 경계 카드 위 2열 무료 칸(pro-pass-free-box) 한 곳이 맡는다(중복 줄 pro-free-forever 제거). */
  const freeAt = pro.indexOf('data-testid="pro-pass-free-box"');
  /* v23.150 ① 계약 갱신 — '계속 무료'는 혜택 격자 아래 한 줄(pro-pass-free-box)로 이동. */
  ok(freeAt > pro.indexOf('data-testid="pro-pass-unlocks"', glanceAt) && freeAt < pro.indexOf('data-testid="pro-terms-accordion"', glanceAt), "'계속 무료' 한 줄이 혜택 격자 아래에 없다(v23.151)");
  const freeBox = pro.slice(freeAt, pro.indexOf('data-testid="pro-pass-paid-box"', freeAt));
  ok(/계속 무료/.test(freeBox), "'계속 무료' 제목이 없다");
  for (const word of ['약속 라이브', '일정 공유', '기본 지도', 'N빵 정산']) {
    ok(freeBox.includes(word), `계속 무료 항목 '${word}' 가 없다`);
  }
  ok(!/data-testid="pro-free-forever"/.test(pro), "중복 '계속 무료' 줄(pro-free-forever)이 남았다");
  ok(/data-testid="pro-pass-unlocks"/.test(glance), "'패스에서 열려요' 줄이 없다");
  /* v23.83 ③ 계약 갱신 — 2열 칸은 [이름][값] 으로 나뉜다. */
  for (const word of [
    'AI 코스',
    '영수증',
    '정산 리포트',
    '오프라인 팩',
    '포토북',
  ]) {
    ok(glance.includes(word), `잠기는 경계 '${word}' 가 없다`);
  }
  /* 두 줄 모두 접힘(details) 밖 — 접지 않은 영역에서 바로 읽힌다. */
  const headerAt = glance.indexOf('data-testid="pro-free-baseline"');
  const unlockAt = glance.indexOf('data-testid="pro-pass-unlocks"');
  ok(headerAt > 0 && unlockAt > headerAt, '기준 줄·경계 줄의 순서가 뒤집혔다');
  ok(!/<details[\s\S]*pro-pass-unlocks/.test(glance.slice(0, unlockAt)), "경계 줄이 접힘 안에 들어갔다");
  /* 기존 계약 유지 — 3행 한눈 비교(v23.56) · 금액 1회(v23.43) · 접힌 5행 상세(v23.47 ②) */
  /* v23.83 ③ 계약 갱신 — 3행 표 → '패스에서 열려요' 2열 칸(AI 2회·영수증 3장·무제한). */
  ok(/data-testid="pro-pass-unlocks"/.test(glance), '2열 칸이 사라졌다');
  ok(/AI 코스/.test(glance) && /2회/.test(glance) && /3장/.test(glance) && /무제한/.test(glance), '무료 한도 → 팀 패스 값이 사라졌다');
  ok(/일정 1건 · 30일/.test(pro) && /최대 10명/.test(pro), '기간·인원 표기가 사라졌다');
  ok((glance.match(/3,900원/g) ?? []).length === 0 && /data-testid="pro-option-price-sub"/.test(pro) && (pro.slice(0, glanceAt).match(/3,900원/g) ?? []).length === 1, '경계 카드에서 금액이 반복되거나 옵션 카드 보조 줄에 없다(v23.94 ②)');
  ok(/지금 베타 · 이 기기만/.test(glance) && /출시 후 1명 결제 · 최대 10명/.test(glance), '기준 줄이 사라졌다(v23.99 상태 두 줄 정리)');
  /* v23.84 ④ — 접힌 비교표는 2열 경계 격자로 통합(접힘 없음). */
  ok(!/pro-compare-toggle/.test(pro), '중복 비교표가 남았다');
  const termsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  const details = pro.slice(pro.lastIndexOf('<details', termsAt), termsAt + 200);
  ok(!/\sopen\b/.test(details), '자세한 이용 안내가 기본 펼침이다');
  const grid = pro.slice(pro.indexOf('data-testid="pro-pass-unlocks"'), pro.indexOf('data-testid="pro-sample-previews"'));
  ok((grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '경계 격자 칸 수가 5가 아니다');
  /* 위치 공유·일정 공유가 유료로 넘어간 것처럼 읽히지 않게 — 프로 쪽 문장에 그 낱말이 없다. */
  const proSide = glance.slice(glance.indexOf('pro-pass-unlocks'));
  ok(!/약속 라이브|일정 공유/.test(proSide.slice(0, 900)), '무료 기능이 패스 혜택으로 섞였다');
  return `계속 무료 4 · 패스 5 · 한눈 3행 · 3,900원 1회`;
});

/* ③ */
check('③ RouteMap — 지도 카드 하단 설명문을 한 줄 + 자세히로 접고, 4km 기준은 자세히 안에 보존', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\);/.test(rm) && !/noteDetail/.test(rm), '메타 아코디언 단일 상태가 아니다(v23.80 ② 자세히 단계 제거)');
  ok(/data-testid="map-meta-body"/.test(rm) && /data-testid="map-note-default-line"/.test(rm), '한 줄 기본 안내가 없다');
  const lineAt = rm.indexOf('data-testid="map-note-default-line"');
  const line = rm.slice(lineAt, rm.indexOf('</p>', lineAt));
  ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(line), '한 줄 요지가 없다');
  ok(!/지도 출처/.test(line), '지도 출처가 기본 줄에 남아 두 줄이 된다(배지가 이미 말한다)');
  ok(!/직선거리와 도보 시속 4km/.test(line), '긴 4km 설명이 기본 줄에 그대로 남았다(밀도 축소 실패)');
  ok(/data-testid="map-meta-toggle"/.test(rm) && /aria-expanded=\{metaOpen\}/.test(rm) && !/data-testid="map-note-more"/.test(rm), '단일 메타 토글·aria-expanded 계약이 아니다(v23.80 ②)');
  ok(/data-testid="map-note-detail"/.test(rm) && /data-testid="map-note-estimate"/.test(rm) && /시속 4km 기준 어림값/.test(rm), '펼침 본문 안에 4km 기준 문구(map-note-estimate)가 없다');
  const detailAt = rm.indexOf('data-testid="map-note-detail"');
  ok(/OpenStreetMap\(오픈스트리트맵\)/.test(rm), '지도 출처 전체 이름이 배지 근거에 없다');
  /* v23.73 ① 교차검증 반영 — '자세히'는 헤더에 늘 보이므로 배지 근거와 독립적으로 열린다(!badgeDetail 가드 없음). */
  const bodyAt = rm.indexOf('id="map-meta-body"');
  ok(bodyAt > 0 && detailAt > bodyAt && detailAt < rm.indexOf('data-testid="map-transit-limit"'), '상세 안내가 메타 펼침 본문 안에 있지 않다(v23.80 ②)');
  /* v23.53 ② 계약 — 배지 근거가 열린 동안 기본 줄은 그대로 감춘다. */
  ok(/\{!badgeDetail && \(\s*<>\s*<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(rm) && rm.indexOf('data-testid="map-note-default-line"') > rm.indexOf('id="map-meta-body"'), '배지 근거 계약(기본 줄 감춤 · 펼침 근거 묶음 안 v23.143 ①)이 깨졌다');
  ok(/배지를 누르면 근거/.test(rm), "닫힌 상태의 '배지를 누르면 근거' 문구가 없다");
  return '한 줄 + 자세히 · 4km 문구 보존 · 배지 계약 유지';
});

/* ④ */
check("④ PlaceSheet — '기타 입력 방식' → '다른 방법으로 추가'(라벨·0건 안내·이름 변환 카드 동일)", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/tr\('다른 방법으로 추가', 'Add another way'\)/.test(ps), "'다른 방법으로 추가' 라벨이 없다");
  ok(!/기타 입력 방식/.test(read('src/components/plan/PlaceSheet.tsx')), "옛 라벨('기타 입력 방식')이 코드·주석에 남았다");
  const toggleAt = ps.indexOf('data-testid="place-more-input-toggle"');
  const toggle = ps.slice(toggleAt, toggleAt + 700);
  ok(/다른 방법으로 추가/.test(toggle), '접기 토글 이름이 바뀌지 않았다');
  ok(/aria-expanded=\{moreInputOpen\}/.test(ps) && /data-testid="place-more-input-toggle"/.test(ps), 'v2354 접기 계약이 사라졌다');
  ok(/data-testid="place-name-other-way"/.test(ps) && /다른 방법으로 추가/.test(ps), '이름 변환 카드와 낱말이 다르다');
  ok(/지도 검색 결과가 없어요 · '다른 방법으로 추가'에서 고를 수 있어요/.test(ps), '0건 안내가 새 라벨을 가리키지 않는다');
  ok(/data-testid="place-more-input-menu"/.test(ps), 'v2355 메뉴 계약이 사라졌다');
  return "'다른 방법으로 추가' · 0건 안내 · 메뉴 계약 유지";
});

/* ⑤ */
check('⑤ 지도 폴백 고지 — 두 화면 같은 모양(10.5px·아이콘·테두리·role=status) · 문구는 MAP_TEXT 한 곳', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const mp = code('src/components/map/MapPickerSheet.tsx');
  const mc = read('src/lib/mapCopy.ts');
  for (const [file, src, id] of [
    ['RouteMap', rm, 'map-route-fallback-notice'],
    ['MapPickerSheet', mp, 'map-picker-fallback-notice'],
  ] as const) {
    const at = src.indexOf(`data-testid="${id}"`);
    ok(at > 0, `${file}: 폴백 배지가 없다`);
    const block = src.slice(Math.max(0, at - 700), at + 1400);
    /* v23.75 ② — RouteMap 폴백 고지는 11.5px·작은 아이콘(10)으로 컴팩트하게, MapPickerSheet 배지는 10.5px 유지. */
    /* v23.126 ② 계약 갱신 — RouteMap 보이는 고지는 탭 직하단 13px 힌트가 맡고(notice 는 sr-only) MapPickerSheet 만 배지 글씨. */
    ok(file === 'RouteMap' ? /text-\[13px\] font-semibold leading-\[18px\]/.test(src.slice(src.indexOf('data-testid="map-switch-fallback-hint"') - 300, src.indexOf('data-testid="map-switch-fallback-hint"') + 300)) : /text-\[(10\.5|11\.5|12|13)px\] font-bold/.test(block), `${file}: 배지 글자가 시인성 크기(10.5/11.5/12/13px)가 아니다`);
    ok(file === 'RouteMap' ? /<Info size=\{12\}/.test(src.slice(src.indexOf('data-testid="map-switch-fallback-hint"') - 300, src.indexOf('data-testid="map-switch-fallback-hint"') + 300)) : /<Info size=\{1[01]\}/.test(block), `${file}: 안내 아이콘이 없다`);
    /* v23.68 ③ 계약 갱신 — RouteMap 고지는 '폴백 카드'(map-fallback-block) 안 첫 줄로 들어가
       테두리·배경을 **카드가** 맡는다(고지 자체의 shadow-md 는 밀도 때문에 걷었다). MapPickerSheet 는 그대로. */
    ok(
      /border border-\[#DCE9FF\]/.test(block) && (/shadow-md/.test(block) || /map-fallback-block/.test(block)),
      `${file}: 테두리·그림자가 없다`,
    );
    ok(file === 'RouteMap' ? /data-testid="map-switch-fallback-hint"[\s\S]{0,160}role="status"/.test(src) : /role="status"/.test(block), `${file}: 보조기기 상태(role=status)가 없다`);
    ok(/MAP_TEXT\.fallbackNotice/.test(block) && /MAP_TEXT\.fallbackWhy/.test(block), `${file}: 문구가 MAP_TEXT 한 곳을 쓰지 않는다`);
  }
  ok(/fallbackNotice: \{[\s\S]*?기본 지도로 보는 중 · 핀과 동선은 그대로예요/.test(mc), 'v23.33 톤 문구가 바뀌었다');
  ok(/fallbackWhy: \{[\s\S]*?구글맵이 지금 안 떠서예요 · 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요/.test(mc), 'v23.56 ③ 이유 줄이 바뀌었다');
  return '두 화면 10.5~12px · 아이콘 · 테두리 · role=status';
});

/* ⑥ */
check('⑥ 무료 원칙 불변 — 유료 API·카드·커스텀 도메인 0 · 팀 패스 값 불변 · 보류 항목 미구현', () => {
  const pro = code('src/components/ProModal.tsx');
  const pkg = read('package.json');
  ok(/price: \{ ko: '지금 무료'/.test(pro), '옵션 카드 가격이 무료가 아니다(실결제 없음)');
  ok(/3,900원/.test(pro), '팀 패스 금액이 사라졌다');
  ok(!/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land/.test(pkg), '유료 지도 API 의존이 생겼다');
  const srcFiles = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx)$/.test(f));
  const offenders: string[] = [];
  for (const f of srcFiles) {
    const src = read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '');
    if (/stripe\.com\/v1|checkout\.stripe|toss payments/i.test(src)) offenders.push(f);
  }
  ok(offenders.length === 0, `결제 SDK 호출: ${offenders.join(',')}`);
  return '팀 패스 3,900원 · 실결제 0 · 유료 지도 0';
});

/* ⑦ */
check('⑦ 하네스·계약 동기화 — v2354 단위의 라벨 계약이 새 낱말을 보고, 신설 스크립트가 package.json 에 있다', () => {
  const v2354 = read('scripts/v2354-unit-entry.ts');
  ok(/다른 방법으로 추가/.test(v2354) && !/기타 입력 방식/.test(v2354), "v2354 단위가 옛 라벨('기타 입력 방식')을 기대한다");
  const pkg = JSON.parse(read('package.json'));
  for (const key of ['verify:v2358:unit', 'verify:v2358', 'v2358-live-shots']) {
    ok(Boolean(pkg.scripts?.[key]), `package.json 에 ${key} 가 없다`);
  }
  ok((pkg.scripts['verify:v2358:unit'] as string).includes('v2358-unit-entry.ts'), 'v2358 단위 번들 경로가 다르다');
  return 'v2354 라벨 계약 갱신 · v2358 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.58 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
