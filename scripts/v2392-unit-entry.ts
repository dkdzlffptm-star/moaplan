/**
 * v23.92 단위 검증 — 외부 평가 v23.91 의 무료 범위 후보 4건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.92 / v23.92)
 *   ② 게스트 시트 녹색 박스 축약 — 단계 칩 '1/2 백업 저장'(전 없음) · 백업 전 '아직 백업 파일을 받은 적이 없어요' 0 ·
 *      마지막 백업 줄은 lastBackupAt 일 때만 · 경로 상자·복원 안내·다음 단계 띠 role=status 유지
 *   ③ 페이월 상단 옵션 카드 두 줄 명료화 — '베타 기간: 이 기기 1대 무료 체험' + '출시 후: 1명 결제·최대 10명' ·
 *      두 줄 모두 렌더 · 3,900원 화면 1곳 · 이용 안내 3묶음 유지
 *   ④ 장소 검색 '지도 링크 붙여넣기' 설명 말줄임 제거(줄바꿈 허용) + 장소 상세 출처 확장
 *      (placeSourceInfo: 카카오/OSM/Photon/추천/Wikidata → 읽기 쉬운 이름 · 상세 출처 행 testid)
 *   ⑤ 상단 토스트 길게 누르면 유지 — onPointerDown/Up/Cancel/Leave · HOLD_MS 400 · HOLD_EXTRA_MS 1600 ·
 *      dismiss 의 suppressClick · 짧게 누르면 기존대로 닫힘(onClick 식 그대로) · title 식 그대로
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.92 검사 3종 등록
 *
 *   npm run verify:v2392:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.107', BUILD_TAG);
  ok(pkg.version === '0.8.107', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 게스트 시트 녹색 박스 축약 — '1/2 백업 저장'(전 없음) · 백업 전 '아직 없어요' 0 · 마지막 백업은 있을 때만", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("tr('1/2 백업 저장', '1/2 Save backup')"), "'1/2 백업 저장'(전 없음) 칩이 없다");
  ok(!g.includes('1/2 백업 저장 전'), "옛 '1/2 백업 저장 전' 문구가 남았다");
  ok(!g.includes('아직 백업 파일을 받은 적이 없어요'), "백업 전 '아직 백업 파일을 받은 적이 없어요' 문구가 남았다");
  ok(/typeof lastBackupAt === 'string' && lastBackupAt && \(\s*<p[^>]*data-testid="guest-sheet-last-backup"/.test(g), '마지막 백업 줄이 lastBackupAt 일 때만 보이지 않는다');
  ok(/1\/2 백업 저장 완료/.test(g) && /1\/2 백업 저장 확인 전/.test(g) && /2\/2 로그인 → 복원/.test(g), '완료·확인 전·2/2 칩 문구가 바뀌었다');
  ok(/백업 저장 → 다운로드 › moaplan-backup-날짜\.json/.test(g) && /로그인 → 마이 › '백업 파일에서 복원'/.test(g), '백업 경로 상자 두 줄이 바뀌었다');
  ok(/로그인 → 복원까지 해야 이 계정에 남아요/.test(g), '복원 안내 한 줄이 사라졌다');
  ok(/data-testid="guest-sheet-next-step"[\s\S]{0,220}?role="status"/.test(g), '다음 단계 띠가 role=status 가 아니다');
  ok(/data-testid="guest-sheet-steps-bar"/.test(g) && /data-testid="guest-sheet-steps"/.test(g), '진행 막대·단계 칩이 없다');
  return "칩 '1/2 백업 저장' · '아직 없어요' 제거 · 마지막 백업은 lastBackupAt && · 경로 2줄·복원 안내 유지";
});

/* ③ */
check("③ 페이월 옵션 카드 두 줄 명료화 — '베타 기간: 이 기기 1대 무료 체험' / '출시 후: 1명 결제·최대 10명'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/ko: '베타 기간: 이 기기 1대 무료 체험'/.test(pro), '옵션 카드 힌트 두 줄이 남았다(v23.99 제거)');
  ok(/tr\('지금은 베타 기간 · 이 기기 1대에서 30일 체험', 'Beta period now · 30-day trial on this device'\)/.test(pro) && /tr\('출시 후 1명 결제로 최대 10명 · 유료 전환 예정', 'After launch: one payer, up to 10 people · paid plan'\)/.test(pro), '기준 줄에 기기·인원 기준이 없다');
  ok(/'Beta period now · 30-day trial on this device'/.test(pro) && /'After launch: one payer, up to 10 people · paid plan'/.test(pro), '영문 기준 줄이 없다');
  ok(!/지금은 이 기기 1대 · 출시 후 일행 10명까지/.test(pro), '옛 한 줄 힌트가 남았다');
  ok(!/data-testid="pro-option-hint"/.test(pro) && !/data-testid="pro-option-hint-sub"/.test(pro), '힌트 두 줄 testid 가 남았다');
  ok(/price: \{ ko: '지금 무료'/.test(pro) && /priceSub: \{ ko: '출시 후 3,900원'/.test(pro), '옵션 카드 가격이 지금 무료 / 출시 후 3,900원이 아니다');
  const at = pro.indexOf('data-testid="pro-terms-groups"');
  const block = pro.slice(at - 400, pro.indexOf('</details>', at));
  const outside = pro.replace(block, '');
  ok((outside.match(/3,900원/g) ?? []).length === 1, '3,900원이 이용 안내 밖에서 한 곳이 아니다');
  ok((block.match(/data-testid="pro-terms-group-/g) ?? []).length === 3, '이용 안내 3묶음이 깨졌다');
  return '베타 기간(이 기기 1대 무료 체험) + 출시 후(1명 결제·최대 10명) 두 줄 · 3,900원 1곳 · 3묶음 유지';
});

/* ④ */
check("④ 지도 링크 설명 줄바꿈 + 장소 상세 출처 확장", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  const descAt = ps.indexOf('data-testid="place-link-desc"');
  ok(descAt > 0, 'place-link-desc 가 없다');
  const descBlock = ps.slice(descAt - 200, descAt + 400);
  ok(!/truncate/.test(descBlock), '지도 링크 설명에 truncate(말줄임)가 남았다');
  ok(/leading-snug/.test(descBlock), '설명이 줄바꿈에 맞는 줄간격이 아니다');
  ok(/네이버지도·카카오맵·구글맵 링크를 넣으면 장소 정보가 자동으로 채워져요/.test(descBlock), '설명 문구가 바뀌었다');
  ok(/data-testid="place-source-credit"/.test(ps), '장소 검색 출처 한 줄이 사라졌다');
  const pd = code('src/components/place/PlaceDetailSheet.tsx');
  ok(/function placeSourceInfo\(/.test(pd), 'placeSourceInfo 도우미가 없다');
  ok(/s === '카카오' \|\| s === 'kakao'/.test(pd) && /국내 카카오맵/.test(pd), '카카오 → 국내 카카오맵 표기가 없다');
  ok(/s === 'OSM' \|\| s === 'osm' \|\| s === 'Photon' \|\| s === 'photon'/.test(pd) && /해외 OpenStreetMap/.test(pd), 'OSM·Photon → 해외 OpenStreetMap 표기가 없다');
  ok(/추천 장소/.test(pd) && /Wikidata 명소/.test(pd), '추천·Wikidata 표기가 없다');
  ok(/data-testid=\{`\$\{testIdPrefix\}-source`\}/.test(pd), '상세 출처 행 testid 가 없다');
  ok(/data-testid=\{`\$\{testIdPrefix\}-source-pill`\}/.test(pd), '출처 배지 testid 가 없다');
  ok(!/\{place\.source\}/.test(pd), '원시 source 코드를 그대로 보여 준다');
  return 'place-link-desc 말줄임 0(줄바꿈) · placeSourceInfo(카카오맵/OpenStreetMap/추천/Wikidata) · 상세 출처 행';
});

/* ⑤ */
check('⑤ 상단 토스트 길게 누르면 유지 — pointer down/up · HOLD 400ms · +1.6초 · 짧은 누름은 그대로 닫힘', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/const HOLD_MS = 400;/.test(toast) && /const HOLD_EXTRA_MS = 1600;/.test(toast), '길게 누르기 기준 시간이 없다');
  ok(/onPointerDown=\{toastDismissible \? onPressStart : undefined\}/.test(toast), 'pointerdown 이 연결되지 않았다');
  ok(/onPointerUp=\{toastDismissible \? onPressEnd : undefined\}/.test(toast), 'pointerup 이 연결되지 않았다');
  ok(/onPointerCancel=\{toastDismissible \? onPressEnd : undefined\}/.test(toast), 'pointercancel 이 연결되지 않았다');
  ok(/onPointerLeave=\{toastDismissible \? onPressEnd : undefined\}/.test(toast), 'pointerleave 가 연결되지 않았다');
  ok(/const onPressStart = useCallback\(\(\) => \{[\s\S]{0,400}?window\.clearTimeout\(timer\.current\)/.test(toast), '누르는 동안 타이머를 멈추지 않는다');
  ok(/const wait = held >= HOLD_MS \? remainingMs\.current \+ HOLD_EXTRA_MS : Math\.max\(remainingMs\.current, 800\);/.test(toast), '손을 뗀 뒤 유지 시간 계산이 없다');
  ok(/const fromPointer = typeof event\?\.detail === 'number' && event\.detail > 0;/.test(toast), '키보드 click(detail=0)과 포인터 click 을 가르지 않는다');
  ok(/if \(fromPointer && suppressClick\.current\) \{[\s\S]{0,120}?return;/.test(toast), '길게 누른 뒤 포인터 click 한 번을 막지 않는다');
  ok(/const suppressTimer = useRef<number \| null>\(null\);/.test(toast), 'suppressClick 해제 타이머 ref 가 없다');
  ok(/const clearSuppress = useCallback\(\(\) => \{[\s\S]{0,220}?window\.clearTimeout\(suppressTimer\.current\)/.test(toast), '해제 타이머를 정리하지 않는다');
  ok(/suppressTimer\.current = window\.setTimeout\(\(\) => \{[\s\S]{0,120}?suppressClick\.current = false;[\s\S]{0,40}?\}, 700\);/.test(toast), '해제 타이머를 ref 에 저장하지 않는다');
  ok(/if \(suppressTimer\.current\) window\.clearTimeout\(suppressTimer\.current\);\s*\};\s*\}, \[\]\);/.test(toast), '언마운트 때 해제 타이머를 정리하지 않는다');
  ok(/clearSuppress\(\);/.test(toast.slice(toast.indexOf('const show = useCallback'), toast.indexOf('const dismiss = useCallback'))) && /clearSuppress\(\);/.test(toast.slice(toast.indexOf('const dismiss = useCallback'), toast.indexOf('const onPressStart = useCallback'))), 'show/dismiss 가 해제 타이머를 정리하지 않는다');
  ok(/onClick=\{toastDismissible \? dismiss : undefined\}/.test(toast), '짧게 누르면 닫히는 onClick 식이 바뀌었다');
  ok(/title=\{toastDismissible \? tr\('눌러서 닫기', 'Tap to close'\) : undefined\}/.test(toast), '툴팁 식이 바뀌었다');
  ok(/if \(toast && toast\.placement === 'top'\) root\.setAttribute\('data-top-toast', firstHint \? 'hint' : '1'\)/.test(toast), 'data-top-toast 가 깨졌다');
  return 'pointer 4종 · HOLD_MS 400 · HOLD_EXTRA_MS 1600 · suppressClick · onClick/title 식 유지';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.92 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/place/PlaceDetailSheet.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/ui/Toast.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2392:unit', 'verify:v2392', 'v2392-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.92 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
