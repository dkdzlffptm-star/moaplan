/**
 * v23.151 단위 검증 — 디자인·UI 개편 19탄 (무료·웹 범위).
 *   ① 05 페이월 접이식 위계 단정화 — 접이식 두 줄(pro-more-details + pro-terms-accordion)을
 *      한 줄 `pro-terms-accordion`('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)')로 합친다.
 *      기본 닫힘 · 펼침 = 견본 버튼 2개 → 기준 문단('위 표') → 효용 예시('마지막 날 정산') → 약관 3묶음(12사실 글자 그대로).
 *   ② 05 페이월 2열 5칸 리듬 — 마지막 홀수 칸(포토북 사진 담기)을 가운데 정렬 한 줄(justify-center · gap-1.5 · h-6)로.
 *   ③ 05 페이월 무료 대안 대비 가치 한 줄(pro-vs-alt) — v23.170 접이식 안(견본 버튼 아래·기준 문단 위)으로 이동.
 *      문구 '카톡 투표·구글 시트 대신 — ' + '한도 없이, 정산 파일까지' · 12px 한 줄 그대로.
 *   ④ 05h 지도 카드 컨트롤 줄 — 1회 힌트 '지도 크게 보기'를 두 번째 버튼(칩)에서 ⤢ 버튼의 글자 라벨(span)로 합친다.
 *      (버튼 요소는 map-immersive 하나 · 32×32 유지 · 요약 라벨 '크게'/'원래' 계약 그대로)
 *   ⑤ 05h 360px 지도 카드 제목 말줄임 해소 — 좁은 폭(<380px)에서 수치 머리말('지도에 '/'총 ')만 숨겨
 *      'Day 1 동선 지도 · 1곳' 이 온전히 보이게 하고, 온전한 문장은 aria-label 이 읽는다.
 *   ⑥ 버전·서비스 워커 표기 일치(0.8.151 / v23.151) · 검사 3종 등록(verify:v23151:unit · verify:v23151 · v23151-live-shots)
 *
 *   npm run verify:v23151:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 05 페이월 접이식 위계 단정화 — 한 줄 pro-terms-accordion(견본 · 무료 비교 · 이용 안내) · 기본 닫힘 · 펼침 순서 견본→기준 문단→효용 예시→약관 12사실', () => {
  const pro = code('src/components/ProModal.tsx');
  ok((pro.match(/<details/g) ?? []).length === 1, `<details> 가 ${(pro.match(/<details/g) ?? []).length}개다`);
  ok(!/data-testid="pro-more-details"/.test(pro), 'v23.150 의 두 번째 접이식(pro-more-details)이 남았다');
  const accAt = pro.indexOf('<details');
  const acc = pro.slice(accAt, pro.indexOf('</details>', accAt));
  ok(/data-testid="pro-terms-accordion"/.test(acc.slice(0, acc.indexOf('>') + 1)), '한 줄 접이식의 testid 가 pro-terms-accordion 이 아니다');
  ok(!/\sopen\b/.test(acc.slice(0, acc.indexOf('>') + 1)), '접이식이 기본 펼침이다');
  ok(/tr\('견본 · 무료 비교 · 이용 안내 \(가격·결제·환불\)', 'Samples · free compare · details \(price, billing, refunds\)'\)/.test(acc), '요약 라벨이 바뀌었다');
  const iSample = acc.indexOf('data-testid="pro-sample-previews"');
  const iReport = acc.indexOf('data-testid="pro-sample-report"');
  const iOffline = acc.indexOf('data-testid="pro-sample-offline"');
  const iBasis = acc.indexOf('data-testid="pro-free-basis"');
  const iExample = acc.indexOf('data-testid="pro-pass-example"');
  const iPaid = acc.indexOf('data-testid="pro-pass-paid-box"');
  const iGroups = acc.indexOf('data-testid="pro-terms-groups"');
  ok(iSample > 0 && iReport > iSample && iOffline > iReport, '견본 버튼 2개가 접이식 안 맨 위에 나란히 없다');
  ok(iBasis > iReport && iBasis < iExample, '기준 문단(pro-free-basis)이 견본 버튼 아래 · 효용 예시 위에 없다');
  ok(/무료 한도는 이 기기 기준 · 항목별 한도는 위 표/.test(acc), '기준 문단 문구(위 표)가 아니다');
  ok(iExample > 0 && iPaid > iExample && iGroups > iPaid, '접이식 안 순서가 견본 → 기준 문단 → 효용 예시 → 약관 3묶음 이 아니다');
  ok((acc.match(/<ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">/g) ?? []).length === 3, '약관 불릿 목록 3묶음이 아니다');
  ok((acc.match(/<li>/g) ?? []).length === 12, `약관 불릿이 ${(acc.match(/<li>/g) ?? []).length}개다(12사실)`);
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험해요',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '안드로이드는 Google Play에서 결제와 환불을 처리해요',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ]) ok(acc.includes(fact), `약관 사실 누락: ${fact}`);
  return 'details 1 · pro-terms-accordion 기본 닫힘 · 견본→기준 문단→효용 예시→약관 12사실';
});

/* ② */
check('② 05 페이월 2열 5칸 리듬(v23.170 두 줄 칸) — 모든 칸 라벨 위·값 아래 · 정산 리포트/오프라인 팩 무료 상태(미리보기 →) · 포토북도 같은 칸 · 문구 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  const gridAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  const grid = pro.slice(gridAt, pro.indexOf('data-testid="pro-vs-alt"', gridAt));
  ok(/grid grid-cols-2/.test(grid), '2열 격자가 아니다');
  ok((grid.match(/className="(?:col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?)?px-1(?: max-\[340px\]:[^"]*)?"/g) ?? []).length === 5, '2열 5칸(포토북도 같은 칸)이 아니다');
  ok((grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '5칸 모두 값 줄이 아니다');
  ok(/tr\('미리보기 →', 'Preview →'\)/.test(grid), '정산 리포트·오프라인 팩 무료 상태(미리보기 →)가 없다');
  ok(/포토북 사진 담기/.test(grid) && /Photo book/.test(grid) && /tr\('30장 →', '30 →'\)/.test(grid) && /tr\('무제한', 'unlimited'\)/.test(grid), '포토북 문구가 바뀌었다');
  return '2열 5칸 두 줄 칸 · 미리보기 → · 문구 그대로';
});

/* ③ */
check("③ 05 페이월 가치 한 줄(pro-vs-alt) — v23.170 접이식 안으로 이동(견본 버튼 바로 아래 · 기준 문단 위) · 문구·12px 한 줄·금액 없음 그대로", () => {
  const pro = code('src/components/ProModal.tsx');
  const iUnlocks = pro.indexOf('data-testid="pro-pass-unlocks"');
  const iVs = pro.indexOf('data-testid="pro-vs-alt"');
  const iFree = pro.indexOf('data-testid="pro-pass-free-box"');
  const iTerms = pro.indexOf('data-testid="pro-terms-accordion"');
  const iSamples = pro.indexOf('data-testid="pro-sample-previews"');
  const iNote = pro.indexOf('data-testid="pro-free-note"');
  /* v23.170 ② 계약 갱신 — 기본 화면 정보 다이어트로 가치 한 줄을 접이식 안(견본 버튼 아래·기준 문단 위)으로 내렸다. */
  ok(iUnlocks > 0 && iVs > 0 && iFree > 0 && iTerms > 0 && iSamples > 0 && iNote > 0, '페이월 요소가 없다');
  ok(iVs < iTerms && iUnlocks < iVs && iVs < iFree, 'v23.170 ② — 가치 한 줄이 기본(접힘) 화면 격자 아래 · 계속 무료 위에 없다');
  ok(iTerms < iSamples && iSamples < iNote, '접이식 안 순서가 견본 버튼 → 기준 문단 이 아니다');
  const block = pro.slice(iVs - 60, iVs + 420);
  ok(/tr\('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets'\)/.test(block), '앞 문구가 다르다');
  ok(/tr\('한도 없이, 정산 파일까지', 'no limits, settlement files'\)/.test(block), '강조 문구가 다르다');
  ok(/text-\[12px\] leading-4/.test(block), '12px 한 줄이 아니다');
  ok(!/3,900원/.test(block), '가치 줄에 금액이 들어갔다(금액 1곳 계약)');
  return '가치 한 줄 = v23.170 ② 기본(접힘) 화면 격자 아래·계속 무료 위 복원 · 문구·12px 그대로';
});

/* ④ */
check("④ 05h 지도 컨트롤 — 1회 힌트 '지도 크게 보기'를 칩 버튼에서 ⤢ 버튼의 글자 라벨(span)로 · 버튼은 map-immersive 하나 · 32×32 · 8px 간격", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const iHint = rm.indexOf('data-testid="map-immersive-hint"');
  ok(iHint > 0, 'map-immersive-hint 가 없다');
  const hintBlock = rm.slice(iHint - 500, iHint + 200);
  ok(/<span[\s\S]{0,400}data-testid="map-immersive-hint"/.test(hintBlock), '힌트가 span(글자 라벨)이 아니다');
  ok(!/<button[^>]*data-testid="map-immersive-hint"/.test(rm), '힌트가 아직 별도 버튼(칩)이다');
  ok(!/ring-1 ring-\[#DCE9FF\]/.test(hintBlock), '힌트 칩 테두리(링)가 남았다');
  ok(/onClick=\{toggleImmersive\}/.test(hintBlock), '글자를 눌러도 같은 토글이 아니다');
  ok(/aria-hidden="true"[\s\S]{0,80}data-testid="map-immersive-hint"|data-testid="map-immersive-hint"[\s\S]{0,200}aria-hidden="true"/.test(rm.slice(iHint - 500, iHint + 300)), '힌트 라벨이 aria-hidden 이 아니다(버튼 aria-label 과 이중 낭독)');
  const iBtn = rm.indexOf('data-testid="map-immersive"');
  ok(iBtn > iHint, 'map-immersive 버튼이 힌트 라벨 오른쪽에 없다');
  const btnBlock = rm.slice(iBtn - 900, iBtn + 400);
  ok(/flex h-8 w-8 items-center justify-center rounded-full/.test(btnBlock), '⤢ 버튼이 32×32 원형이 아니다');
  ok(/aria-label=\{immersive \? trText\('지도 원래 크기로', 'Back to normal map size'\) : trText\('지도 크게 보기', 'Expand map'\)\}/.test(btnBlock), '버튼 aria-label 계약이 바뀌었다');
  ok(/data-testid="map-immersive-label"/.test(rm), "사용 뒤 라벨('크게'/'원래')이 사라졌다");
  ok(/gap-2 \$\{canSwitchMap/.test(rm), '컨트롤 줄 간격(gap-2)이 바뀌었다');
  return '힌트 = span 라벨(테두리 0 · 같은 토글 · aria-hidden) + ⤢ 32×32 버튼 하나 · map-immersive-label 유지';
});

/* ⑤ */
check('⑤ 05h 360px 지도 카드 제목 말줄임 해소(v23.170) — 390·360 모두 수치 머리말(지도에 / 총 ) 노출 · aria-label 온전한 문장 · 360 은 지도에서 추가→추가로 자리 확보', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const iStat = rm.indexOf('data-testid="route-map-stat"');
  ok(iStat > 0, 'route-map-stat 이 없다');
  const stat = rm.slice(iStat - 400, iStat + 1600);
  ok(/data-testid="route-map-stat-prefix">\{trText\('지도에 ', ''\)\}/.test(stat), '지도에 머리말이 없다');
  ok(/data-testid="route-map-stat-prefix">\{trText\('직선 약 ', 'Straight ~'\)\}/.test(stat), '총 머리말이 없다');
  ok(!/hidden min-\[380px\]:inline/.test(stat), 'v23.170 은 좁은 폭에서도 머리말을 숨기지 않는다');
  ok(/max-\[380px\]:hidden">\{trText\('지도에서 추가', 'Add on map'\)\}/.test(rm) && /hidden max-\[380px\]:inline">\{trText\('추가', 'Add'\)\}/.test(rm), '360 좁은 라벨(추가)이 없다');
  ok(/aria-label=\{[\s\S]{0,400}지도에 \$\{located\.length\}곳/.test(stat), 'aria-label 온전한 문장이 없다');
  ok(/before:mr-0\.5 before:text-ink-faint before:content-\['·'\]/.test(stat), '가운뎃점 계약이 바뀌었다');
  ok(/trText\('Day \{n\} 동선 지도', 'Day \{n\} route map', \{ n: day \}\)/.test(rm), '제목 문구가 바뀌었다');
  ok(/title=\{trText\('Day \{n\} 이동 동선 지도', 'Day \{n\} route map', \{ n: day \}\)\}/.test(rm), '제목 title 온전한 문장이 사라졌다');
  return 'route-map-stat · 390/360 머리말 노출(지도에 / 총 ) · 360 추가 라벨 · aria-label 온전 · 제목·title 그대로';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치 · 0.8.151 (v23.151) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.170' && pkg.version === '0.8.170', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23151:unit'] === 'string', 'verify:v23151:unit 미등록');
  ok(typeof scripts['verify:v23151'] === 'string', 'verify:v23151 미등록');
  ok(typeof scripts['v23151-live-shots'] === 'string', 'v23151-live-shots 미등록');
  ok(read('scripts/v23150-unit-entry.ts').includes('v23150') && read('scripts/v23150-check.mjs').includes('v23150'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.151 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
