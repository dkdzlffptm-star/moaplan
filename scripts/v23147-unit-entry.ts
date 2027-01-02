/**
 * v23.148 단위 검증 — 새벽 집중 테스트 + 디자인·UI 개편 15탄 (직전 v23.146 3자 평가 후보 반영 · 무료·웹 범위).
 *   ① 마이 백업·복원 카드 주 강조 상태별 정리 — 게스트(백업 파일 저장 전)에는 '백업 파일 저장'이 주 강조(브랜드 채움),
 *      백업 파일을 받은 뒤·로그인 계정에서는 '복원'이 주 강조. data-backup-primary=save|restore · 44px·복원 포커스 링 유지.
 *   ② 구간 칩 '4km/h 추정' 점선 배지 반복 정리 — 좌표 있는 첫 구간(firstEstGapIndex)에만 배지, 나머지 구간은
 *      거리·도보 시간 칩(route-gap-km)과 길찾기 링크(route-go · title/aria 추정 근거)만 유지.
 *   ③ 빈 상태 마감 — 공동 보관함: 지역 필터에 장소가 없을 때 전용 문구 + '전체 장소 보기' 버튼(12px) ·
 *      보관함 지도 빈 상자 문구·버튼 12px · 정산 리포트 지출 0건 12px ink-mute.
 *   ④ 버전·서비스 워커 표기 일치(0.8.148 / v23.148) · 검사 3종 등록
 *
 *   npm run verify:v23147:unit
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
check('① 마이 백업 카드 주 강조 상태별 정리 — v23.201 계약 갱신: 게스트(백업 파일 저장 전·후 모두) backupSavePrimary = user.is_guest · 로그인 계정만 복원 주 버튼 · data-backup-primary=save|restore · 저장/복원 44px', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/const backupSavePrimary = user\.is_guest;/.test(ss), 'v23.201 backupSavePrimary 판정식(user.is_guest)이 없다');
  ok(ss.includes("data-backup-primary={backupSavePrimary ? 'save' : 'restore'}"), '그리드의 data-backup-primary 가 없다');
  const expAt = ss.lastIndexOf('data-testid="me-backup-export"');
  ok(expAt > 0, 'me-backup-export 가 없다');
  const expBlock = ss.slice(Math.max(0, expAt - 1200), expAt);
  ok(/backupSavePrimary\s*\?\s*'bg-brand text-white active:opacity-90'\s*:\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'/.test(expBlock), '저장 버튼 강조 분기가 다르다');
  ok(/min-h-\[44px\]/.test(expBlock), '저장 버튼 44px 가 없다');
  const resAt = ss.lastIndexOf('data-testid="me-restore-file"');
  ok(resAt > 0, 'me-restore-file 이 없다');
  const resBlock = ss.slice(Math.max(0, resAt - 1200), resAt);
  ok(/backupSavePrimary\s*\?\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'\s*:\s*'bg-brand text-white active:opacity-90'/.test(resBlock), '복원 버튼 강조 분기가 다르다');
  ok(/min-h-\[44px\]/.test(resBlock), '복원 버튼 44px 가 없다');
  ok(/restoreFocus \? 'ring-2 ring-brand ring-offset-2' : ''/.test(resBlock), '복원 포커스 링 강조가 사라졌다');
  ok(!/className="flex min-h-\[44px\].*bg-brand px-2 text-\[13px\] font-bold text-white/.test(ss), '복원 버튼에 고정 bg-brand 가 남았다');
  return 'backupSavePrimary(게스트∧백업 파일 저장 전) → 저장 브랜드 채움 · 복원 보조 / 그 외 → 복원 브랜드 채움 · 저장 보조 · data-backup-primary · 44px · ring 유지';
});

/* ② */
check("② 구간 칩 '4km/h 추정' 반복 배지 정리 — firstEstGapIndex(좌표 있는 첫 구간)에만 route-gap-estimate · 나머지 구간은 거리·도보 칩(route-gap-km)과 길찾기 링크(route-go)만 · title/aria 추정 근거 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const memoAt = tl.indexOf('const firstEstGapIndex = useMemo(');
  ok(memoAt > 0, 'firstEstGapIndex 계산이 없다');
  const memoTxt = tl.slice(memoAt, memoAt + 900);
  ok(/realCoordsOf\(item\)/.test(memoTxt) && /realCoordsOf\(next\)/.test(memoTxt), '좌표 판정이 없다');
  ok(/isSimpleMemo\(item\) \|\| isSimpleMemo\(next\)/.test(memoTxt) && /item\.flight_id === next\.flight_id/.test(memoTxt), '메모·항공 같은 구간 제외가 없다');
  ok(/\}, \[rows, local\]\);/.test(memoTxt), '의존성 [rows, local] 이 다르다');
  const estAt = tl.lastIndexOf('data-testid="route-gap-estimate"');
  ok(estAt > 0, 'route-gap-estimate 가 없다');
  ok(/\{km !== null && index === firstEstGapIndex && \(/.test(tl.slice(Math.max(0, estAt - 700), estAt)), '첫 구간에만 배지를 그리는 조건이 아니다');
  ok(tl.includes("tr('4km/h 추정', 'est. 4 km/h')"), '배지 문구가 바뀌었다');
  const kmAt = tl.lastIndexOf('data-testid="route-gap-km"');
  ok(kmAt > 0 && /\{km !== null && \(/.test(tl.slice(Math.max(0, kmAt - 260), kmAt)), '거리·도보 시간 칩이 모든 좌표 구간에 남아 있지 않다');
  ok(tl.includes("data-testid=\"route-go\"") && /실제 이동시간 아님 · 직선거리로 계산한 추정값이에요/.test(tl), '길찾기 링크·title 추정 근거가 사라졌다');
  ok(/const gapEstimate = km !== null \? tr\(`추정/.test(tl), 'aria 의 추정 표기가 사라졌다');
  const rm = code('src/components/plan/RouteMap.tsx');
  /* v23.148 ① — 지도 카드 구간 칩의 점선 '4km/h 추정' 배지는 접이식 '지도 안내'(map-note-estimate)로 통합됐다. */
  ok(rm.includes('data-testid="map-note-estimate"') && /실제 이동시간 아님 · 직선거리 추정\(도보 시속 4km 기준\)/.test(rm), '지도 카드 구간 추정 근거(안내·title)가 바뀌었다(v23.148 통합 반영)');
  return 'firstEstGapIndex(메모·항공 제외 · realCoordsOf) 첫 구간에만 배지 · route-gap-km/route-go/title/aria 유지 · RouteMap 구간 칩 배지는 map-note-estimate 로 통합(v23.148)';
});

/* ③ */
check('③ 빈 상태 마감 — 공동 보관함 지역 필터 0건 전용 문구 + 전체 장소 보기 버튼(stash-empty-all · 12px) · 보관함 지도 빈 상자(stash-map-empty) 문구 동기화 · 정산 리포트 지출 0건 12px ink-mute', () => {
  const st = code('src/components/stash/StashScreen.tsx');
  ok(/data-testid="stash-empty" data-empty-scope=\{region === '전체' \? 'board' : 'region'\}/.test(st), 'stash-empty · data-empty-scope 가 없다');
  ok(/region === '전체'\s*\n\s*\? tr\('아직 담은 장소가 없어요'/.test(st), '전체(보드) 빈 상태 문구 분기가 없다');
  ok(/tr\(`‘\$\{regionDisplayLabel\(region\)\}’에 담은 장소가 없어요`, `No places in “\$\{regionDisplayLabel\(region\)\}”`\)/.test(st), '지역 필터 빈 상태 문구가 없다');
  ok(st.includes("tr('다른 지역을 고르거나 전체 장소를 보세요.', 'Pick another region or view all places.')"), '지역 필터 빈 상태 안내가 없다');
  const allAt = st.lastIndexOf('data-testid="stash-empty-all"');
  ok(allAt > 0, '전체 장소 보기 버튼(stash-empty-all)이 없다');
  ok(/onClick=\{\(\) => setRegion\('전체'\)\}/.test(st.slice(Math.max(0, allAt - 400), allAt)), '전체 장소 보기 클릭 동작이 다르다');
  ok(/className="mt-2\.5 inline-flex min-h-\[36px\].*text-\[12px\] font-bold text-brand"/.test(st.slice(Math.max(0, allAt - 400), allAt)), '전체 장소 보기 버튼 스타일(36px · 12px)이 다르다');
  ok(!/text-\[11\.5px\] leading-relaxed text-ink-mute/.test(st), '보관함 빈 상태 11.5px 안내가 남았다');
  ok(/data-testid="stash-map-empty"/.test(st) && st.includes("tr('‘지도에서 첫 장소 찍기’를 누르면 지도가 열려요. 지도를 탭해 핀을 찍으면 보관함에 바로 저장돼요.'"), '보관함 지도 빈 상자 문구가 바뀌지 않았다');
  ok(!st.includes("tr('지도를 탭해 핀을 찍으면 보관함 카드로 바로 저장돼요.'"), '보관함 지도 빈 상자 옛 문구가 남았다');
  const sr = code('src/components/plan/SettlementReportSheet.tsx');
  ok(/data-testid="report-expenses-empty"/.test(sr) && /py-3 text-center text-\[12px\] text-ink-mute/.test(sr), '정산 리포트 지출 0건 12px ink-mute 가 아니다');
  ok(!/py-3 text-center text-\[11\.5px\] text-ink-faint/.test(sr), '정산 리포트 11.5px ink-faint 가 남았다');
  return '공동 보관함 지역 0건 문구+전체 장소 보기(36px) · stash-empty-scope · 지도 빈 상자 12px 문구 동기화 · 리포트 0건 12px ink-mute';
});

/* ④ */
check('④ 버전·서비스 워커 표기 일치 · 0.8.148 (v23.148) · 검사 3종 등록 · v23147 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.201', BUILD_TAG);
  ok(pkg.version === '0.8.201', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23147:unit') && scripts.includes('verify:v23147') && scripts.includes('v23147-live-shots'), 'v23147 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23147:unit'].includes('v23147-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.148 (v23.148) · sw ${SW_CACHE_VERSION} · verify:v23147:unit / verify:v23147 / v23147-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.148 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
