/**
 * v23.206 단위 검증 — 모아플랜 디자인·UI 개편 55탄(무료·웹 · 목표 9.5).
 *   ① 일괄 저장 자동 지역·좌표 보완 — pickBatchMatch(이름 매칭·힌트 가까운 순) · batchNameTokens ·
 *      regionForBatchPlace(한글 주소→기존 · 영문 주소 도시 · 좌표 가까운 도시) · nearestDestinationCity.
 *   ② StashAddSheet 저장 경로 — resolveBatchPlace 사용 · 붙여넣은 이름 유지 · 히트 지역·좌표·카테고리 저장 ·
 *      못 찾은 수(batchMissed) 정직 안내 · '기타' 폴백 · 옛 '지역·카테고리는 자동으로 채워요' 제거.
 *   ③ 공동보관함 자잘한 정리 — 멤버 '게스트, 나' 중복 제거(cleanMemberNames · createBoard members: []) ·
 *      '{who}님이 담음' · 빈 화면 주 버튼 1개(상단 장소 담기 secondary) · 검색 placeholder 짧게.
 *   ④ 공유 랜딩 Google 버튼 문구 — '베타 테스터 전용' 제거 → 'Google로 계속하기'.
 *   ⑤ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 검사 등록.
 *
 *   npm run verify:v23188:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import {
  batchNameTokens,
  batchMatchScore,
  pickBatchMatch,
  regionForBatchPlace,
  nearestDestinationCity,
  destinationCityInAddress,
  pickBatchLatinMatch,
} from '../src/lib/batchPlaceResolve';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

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
check('① 일괄 저장 이름 매칭 — pickBatchMatch(정확·부분·흔한 낱말 제외·힌트 가까운 순) · 알맹이 토큰', () => {
  const t1 = batchNameTokens('도톤보리 & 글리코상');
  ok(t1.includes('도톤보리') && t1.includes('글리코상') && !t1.some((t) => /[&]/.test(t)), `토큰 ${JSON.stringify(t1)}`);
  const t2 = batchNameTokens('구로몬 시장');
  ok(t2.length === 1 && t2[0] === '구로몬', `흔한 낱말 '시장' 이 안 빠졌다 ${JSON.stringify(t2)}`);
  const t3 = batchNameTokens('성수 카페');
  ok(t3.length === 1 && t3[0] === '성수', `'카페' 가 안 빠졌다 ${JSON.stringify(t3)}`);

  const rows = [
    { name: '도톤보리', address: '서울 송파구 올림픽로32길 28', lat: 37.5136, lng: 127.1095 },
    { name: 'Dotonbori', address: 'Chūō Ward, Osaka, Osaka Prefecture, Japan', lat: 34.6686, lng: 135.4989 },
    { name: 'Mizuno', address: 'Dōtonbori 1-4-15, Chūō Ward, Osaka, Japan', lat: 34.6683, lng: 135.5032 },
  ];
  ok(batchMatchScore('도톤보리', rows[0]) === 100, '정확 이름 점수 100 이 아니다');
  ok(batchMatchScore('도톤보리 & 글리코상', rows[1]) === 0, '한글 질의가 영문 이름에 0점이어야 한다');
  const exact = pickBatchMatch('도톤보리', rows, null);
  ok(exact?.name === '도톤보리', `정확 일치 선택 ${exact?.name}`);
  const nearOsaka = pickBatchMatch('도톤보리', rows, { lat: 34.69, lng: 135.5 });
  ok(nearOsaka?.name === '도톤보리', '같은 점수면 먼저 나온 행을 유지해야 한다');
  const hintOnly = [
    { name: 'Mizuno', address: 'Dōtonbori, Osaka', lat: 34.6683, lng: 135.5032 },
    { name: 'Mizuno', address: 'Kobe', lat: 34.6903, lng: 135.191 },
  ];
  const near = pickBatchMatch('미즈노', [...hintOnly, { name: '미즈노', address: '오사카', lat: 34.67, lng: 135.5 }], { lat: 34.69, lng: 135.5 });
  ok(near?.name === '미즈노', `힌트 가까운 결과 선택 ${near?.name}`);
  ok(pickBatchMatch('도톤보리', [{ name: 'Dotonbori', address: 'Osaka', lat: 34.6686, lng: 135.4989 }], null) === null, '번역 이름(영문)은 이름 매칭에서 빠져야 한다(별도 신뢰 규칙)');
  ok(pickBatchMatch('없는곳', rows, null) === null, '안 맞는 이름이 선택됐다');
  const noCoords = pickBatchMatch('도톤보리', [{ name: '도톤보리', address: '서울' }], null);
  ok(noCoords === null, '좌표 없는 행은 고르면 안 된다');
  /* v23.206 보정 — 번역을 기다리지 않는 영문 지명 일치('도톤보리 & 글리코상' → Dotonbori) */
  const latinMacron = pickBatchLatinMatch('도톤보리 & 글리코상', [{ name: 'Dōtonbori', address: 'Chuo, Osaka', lat: 34.6686, lng: 135.4989 }], null);
  ok(latinMacron?.name === 'Dōtonbori', `장음 기호 영문 일치 ${latinMacron?.name}`);
  const latin = pickBatchLatinMatch('도톤보리 & 글리코상', rows, null);
  ok(latin?.name === 'Dotonbori', `영문 지명 일치 ${latin?.name}`);
  ok(pickBatchLatinMatch('오코노미야키 미즈노', rows, null) === null, '사전에 없는 고유음은 영문 일치로 잡으면 안 된다');
  ok(pickBatchLatinMatch('성수 카페', rows, null) === null, "'성수 카페' 처럼 사전에 없는 조합은 영문 일치 없음");
  const latin2 = pickBatchLatinMatch('도톤보리 & 글리코상', [
    { name: 'Dotonbori', address: 'Ichirizuka, Tokyo', lat: 35.7752, lng: 139.6957 },
    { name: 'Dotonbori', address: 'Chuo, Osaka', lat: 34.6687, lng: 135.499 },
  ], { lat: 34.69, lng: 135.5 });
  ok(latin2?.address === 'Chuo, Osaka', `힌트 가까운 영문 일치 ${latin2?.address}`);
  return '흔한 낱말 제외(구로몬·성수) · 정확 100점 · 한글↔영문 0점 · 좌표 필수 · 영문 지명 일치(Dotonbori)';
});

/* ② */
check('② 지역 이름 — regionForBatchPlace(한글 주소 그대로 · 영문 주소 도시 · 좌표 가까운 도시 · 폴백)', () => {
  ok(regionForBatchPlace('서울 성동구 아차산로9길 8', 37.5447, 127.0582) === '서울 성동구', `국내 주소 ${regionForBatchPlace('서울 성동구 아차산로9길 8', 37.5447, 127.0582)}`);
  const osakaAddr = regionForBatchPlace('Chūō Ward, Osaka, Osaka Prefecture, Japan', 34.6686, 135.4989);
  ok(osakaAddr === '오사카', `영문 주소 지역 ${osakaAddr}`);
  ok(regionForBatchPlace('Chūō Ward, Osaka, Osaka Prefecture, Japan', 34.6686, 135.4989, { lang: 'en' }) === 'Osaka', 'EN 지역 표기');
  const byCoords = regionForBatchPlace('Kuromon Market', 34.6653, 135.507);
  ok(byCoords === '오사카', `좌표만으로 지역 ${byCoords}`);
  ok(regionForBatchPlace('도톤보리, Dotonbori 1, Chūō Ward, 오사카시, 오사카부, 일본', 34.6687, 135.499) === '오사카', `한글 섞인 해외 주소(오사카시) ${regionForBatchPlace('도톤보리, Dotonbori 1, Chūō Ward, 오사카시, 오사카부, 일본', 34.6687, 135.499)}`);
  ok(regionForBatchPlace('', null, null, { hintLabel: '오사카' }) === '오사카', '힌트 폴백');
  ok(regionForBatchPlace('', null, null) === '기타', '아무 정보 없으면 기타');
  const near = nearestDestinationCity(34.6686, 135.4989);
  ok(near?.city === '오사카', `가까운 도시 ${near?.city}`);
  ok(nearestDestinationCity(0, 0) === null, '한가운데 바다처럼 먼 곳은 null 이어야 한다');
  const inAddr = destinationCityInAddress('Chūō Ward, Osaka, Osaka Prefecture, Japan');
  ok(inAddr?.city === '오사카', `주소 도시 ${inAddr?.city}`);
  return `국내 '서울 성동구' · 해외 '오사카'('Osaka') · 좌표→'오사카' · 폴백 '기타'`;
});

/* ③ */
check("③ StashAddSheet 저장 경로 — resolveBatchPlace 로 지역·좌표 보완 · 원래 이름 유지 · 못 찾으면 '기타' + 정직 안내", () => {
  const sa = code('src/components/stash/StashAddSheet.tsx');
  ok(sa.includes("import { resolveBatchPlace, type ResolvedBatchPlace } from '../../lib/batchPlaceResolve';"), 'resolveBatchPlace import 없음');
  ok(/await resolveBatchPlace\(nameItems\[idx\]\.name, hint \?\? null/.test(sa), '이름 줄이 resolveBatchPlace 를 쓰지 않는다');
  ok(sa.includes('const resolved = new Array<ResolvedBatchPlace | null>(nameItems.length).fill(null);'), '이름 줄 자동 보완 배열이 없다');
  ok(sa.includes('const deadline = Date.now() + 34000;') && sa.includes('Math.min(4, nameItems.length)'), '배치 자동 보완 예산·동시 실행이 없다(v23.206: 34초·동시4)');
  ok(sa.includes('name: item.name,') && sa.includes('region: hit.region || hint?.label || \'기타\','), '히트 저장이 원래 이름·지역을 유지하지 않는다');
  ok(sa.includes('lat: hit.lat,') && sa.includes('lng: hit.lng,'), '히트 좌표 저장 없음');
  ok(sa.includes('missed += 1;') && sa.includes('region: hint?.label || \'기타\',') && sa.includes('lat: null,'), "못 찾은 줄의 '기타'·핀 없음 저장이 없다");
  ok(sa.includes('data-testid="stash-batch-missed"') && sa.includes('`핀이 없는 장소 ${batchMissed}곳 — 이름·지역만 담았어요. 지도에서 추가로 핀을 찍어 보세요`') && sa.includes('`핀이 없는 장소 ${batchMissed}곳 — 이름만 담았어요. 지도에서 추가로 핀을 찍어 보세요`'), '정직한 보조 안내가 없다');
  ok(sa.includes('`${saved}곳을 담았어요 · ${missed}곳은 위치를 찾지 못했어요.`'), '토스트 정직 문구가 없다');
  ok(!sa.includes('지역·카테고리는 자동으로 채워요'), '옛 모순 안내 문구가 남았다');
  ok(sa.includes('지역·좌표는 이름으로 찾아 자동으로 채워요'), '새 안내 문구가 없다');
  ok(sa.includes("tr('장소·주소 검색 (예: 성수 카페)', 'Search a place (e.g. Seongsu cafe)')"), '짧은 placeholder 가 아니다');
  ok(!sa.includes('장소명·주소 검색 (예: 성수 카페, 오사카 라멘)'), '옛 긴 placeholder 가 남았다');
  return 'resolveBatchPlace · 34초·동시4 · 원래 이름 유지 · 히트 지역·좌표 · 기타+핀없음 정직 안내 · 짧은 placeholder';
});

/* ④ */
check("④ 공동보관함 자잘한 정리 — 멤버 중복 제거 · '담음' 말투 · 빈 화면 주 버튼 1개 · 공유 랜딩 Google 문구", () => {
  const ss = code('src/components/stash/StashScreen.tsx');
  ok(ss.includes('function cleanMemberNames('), 'cleanMemberNames 없음');
  ok(ss.includes("{cleanMemberNames(activeBoard.members).join(', ')}</strong>"), '멤버 표시에 정리 함수가 없다');
  ok(ss.includes("const board = await db.createBoard({ name: tr('내 보관함', 'My stash'), members: [] });"), '기본 보드가 members: [] 를 넘기지 않는다');
  ok(!ss.includes('members: [myName ||'), "새 보드가 '나'까지 넘겨 중복이 된다");
  ok(ss.includes("{tr('{who}님이 담음', 'added by {who}'"), "'담음' 말투가 아니다");
  ok(!ss.includes('님이 던짐'), "옛 '던짐' 말투가 남았다");
  ok(ss.includes('data-variant={') && ss.includes("'secondary'") && ss.includes("'primary'") && ss.includes('data-testid="stash-add-open"'), '빈 화면 상단 장소 담기 보조 전환이 없다');
  ok((ss.match(/bg-brand text-white/g) ?? []).length >= 1, '주 버튼 스타일이 사라졌다');

  const i18n = code('src/lib/i18n.ts');
  ok(i18n.includes("'share.googleBeta': { ko: 'Google로 계속하기', en: 'Continue with Google' },"), '공유 랜딩 Google 문구가 다르다');
  ok(!read('src/lib/i18n.ts').includes('베타 테스터'), '베타 테스터 문구가 남았다');
  const sh = code('src/components/ShareScreen.tsx');
  ok(!sh.includes('베타 테스터'), 'ShareScreen 주석/문구에 베타 테스터가 남았다');
  return "cleanMemberNames · members: [] · '{who}님이 담음' · 상단 담기 secondary · 'Google로 계속하기'";
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.206 (v23.206) · 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.206' && pkg.version === '0.8.206', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23188:unit'] === 'string', 'verify:v23188:unit 미등록');
  ok(typeof scripts['verify:v23188'] === 'string', 'verify:v23188 미등록');
  ok(typeof scripts['v23188-live-shots'] === 'string', 'v23188-live-shots 미등록');
  ok(typeof scripts['verify:v23187'] === 'string' && typeof scripts['verify:v23186'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23188 unit/check/live 등록`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.206 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
