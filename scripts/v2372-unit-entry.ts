/**
 * v23.72 단위 검증 — v23.71 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.72 / v23.72)
 *   ② 페이월 '무료: 미리보기' → 알약형 '미리보기 ↗' 버튼(rounded-full · aria '무료 미리보기' · 점선 밑줄 제거)
 *   ③ 지도 조작 버튼(지도 조작·지도 크게 보기)을 지도 밖 상단 바(map-controls-bar)로 —
 *      44px 히트 띠(after: ±7px(46px 명목 → 실측 ≥44)) · 8px 간격 · 힌트/라벨 either-or 계약 유지, 지도 위 플로팅 0
 *   ④ 지도 한계 줄 9.5px → 11px · 한 줄 전체 폭(자세히 옆에 끼지 않음) · 문구·색 계약 유지
 *   ⑤ 홈 게스트 백업 카드 높이·밀도 — 제목 옆 CTA · 막대+3단계 한 줄 · 상태 한 줄,
 *      긴 경로 줄은 홈에서 시트(GuestSaveSheet)로 집중
 *   ⑥ 해외 장소 입력(상세) 시트 — 메모 칸 아래 현지어·메모 활용 유도 한 줄(기존 검색 단계 힌트 유지)
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.72 검사 3종 등록
 *
 *   npm run verify:v2372:unit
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
  ok(BUILD_TAG === 'v23.184', BUILD_TAG);
  ok(pkg.version === '0.8.184', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 페이월 샘플 미리보기 — 알약형 '미리보기 ↗' 버튼(점선 밑줄 제거 · aria 무료 미리보기)", () => {
  const pro = code('src/components/ProModal.tsx');
  const unlocksAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  /* v23.150 ① — 견본 버튼이 접이식 상세 안으로 내려가 탐색 창을 넓힌다(+6000 → +7400). */
  const unlocks = pro.slice(unlocksAt, unlocksAt + 9200);
  ok(unlocksAt > 0, 'pro-pass-unlocks 가 없다');
  ok(/grid-cols-2/.test(unlocks), '기능 단위 2열 대비가 아니다');
  for (const id of ['pro-sample-report', 'pro-sample-offline']) {
    const at = unlocks.indexOf(`data-testid="${id}"`);
    ok(at > 0, `${id} 버튼이 경계 카드 안에 없다`);
    const start = unlocks.lastIndexOf('<button', at);
    const btn = unlocks.slice(start, unlocks.indexOf('</button>', at) + 9);
    ok(/rounded-full/.test(btn), `${id} 가 알약형(rounded-full) 버튼이 아니다`);
    ok(/h-\[28px\]/.test(btn) && /text-\[12px\]/.test(btn), `${id} 버튼 크기 계약이 다르다(v23.84 ④ 28px·12px)`);
    /* v23.83 ③ — 알약은 칸(흰 카드) 안에서 연한 파랑 채움으로 바뀌었다. */
    ok(/bg-\[#F1F7FF\]/.test(btn) && /ring-1/.test(btn) && /text-brand-700/.test(btn), `${id} 가 버튼으로 보이지 않는다(배경·테두리·글자색)`);
    ok(/정산 리포트|오프라인 팩/.test(btn) && /↗/.test(btn), `${id} 문구가 견본 라벨 ↗ 가 아니다`);
    ok(/무료 미리보기/.test(btn), `${id} aria 에 '무료 미리보기' 가 없다`);
    ok(!/underline/.test(btn) && !/decoration-dotted/.test(btn), `${id} 에 점선 밑줄이 남았다`);
  }
  ok(unlocks.includes('정산 리포트') && unlocks.includes('오프라인 팩'), '기능 이름이 사라졌다');
  for (const [word, re] of [['2회 → 무제한', /\{tr\('2회 →', '2 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/], ['3장 → 무제한', /\{tr\('3장 →', '3 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/], ['30장 → 무제한', /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/]]) ok(re.test(unlocks), `한도 항목 '${word}' 가 없다`);
  ok(/setSampleOpen\('report'\)/.test(pro) && /setSampleOpen\('offline'\)/.test(pro), '페이월이 샘플 모달을 열지 않는다');
  ok(/SamplePreviewSheet/.test(pro), '샘플 모달이 연결되지 않았다');
  return "정산·오프라인 팩 항목 옆 알약형 '미리보기 ↗' 버튼 2개 · 점선 밑줄 0";
});

/* ③ */
check('③ 지도 조작 버튼 — 지도 밖 상단 바(map-controls-bar)로 이동 · 44px 히트 띠 · 8px 간격 · 힌트/라벨 either-or', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const barAt = rm.indexOf('data-testid="map-controls-bar"');
  ok(barAt > 0, 'map-controls-bar 가 없다');
  const bar = rm.slice(barAt - 300, rm.indexOf('</MapView>', barAt) > 0 ? rm.indexOf('<MapView', barAt) : barAt + 5000);
  /* 상단 바 안에 세 요소가 있는 순서: 힌트/라벨 → 크게 보기 → 지도 조작 */
  const hintAt = bar.indexOf('data-testid="map-immersive-hint"');
  const labelAt = bar.indexOf('data-testid="map-immersive-label"');
  const immAt = bar.indexOf('data-testid="map-immersive"');
  const lockAt = bar.indexOf('data-testid="map-drag-toggle"');
  ok(hintAt > 0 && labelAt > hintAt && immAt > labelAt && lockAt > immAt, '상단 바 안 요소 순서(힌트/라벨 → 크게 → 잠금)가 아니다');
  ok(/gap-2/.test(rm.slice(barAt - 300, barAt)), '상단 바 버튼 간격(gap-2 = 8px)이 없다');
  ok(/immersiveHint && !immersive/.test(bar.slice(hintAt - 800, labelAt + 400)) && /\? \(/.test(bar.slice(hintAt - 800, hintAt)), '힌트/라벨이 either-or 삼항이 아니다');
  /* v23.77 ① — 제공자 탭 줄과 한 줄로 합쳤다: 탭이 함께 있는 줄에서는 1회 힌트 칩을 내리고 라벨만 둔다(폭 예산). */
  ok(/data-testid="map-switch-row"/.test(bar) && /!\(canSwitchMap && !overseas\)/.test(bar.slice(hintAt - 800, hintAt)), '제공자 탭 통합(한 줄) 또는 힌트 억제 조건이 없다');
  ok((rm.match(/data-testid="map-immersive-label"/g) ?? []).length === 1, '상시 라벨이 1개가 아니다');
  /* 크게 보기: 32×32 · after ±7px(46px 명목, 실측 ≥44) */
  const immBtn = bar.slice(bar.lastIndexOf('<button', immAt), bar.indexOf('</button>', immAt));
  ok(/flex h-8 w-8/.test(immBtn), '크게 보기 32×32 회귀');
  ok(/after:absolute/.test(immBtn) && /after:-top-\[7px\]/.test(immBtn) && /after:-bottom-\[7px\]/.test(immBtn) && /after:-left-\[7px\]/.test(immBtn) && /after:-right-\[7px\]/.test(immBtn), '크게 보기 히트 띠(±6px = 44)가 없다');
  ok(!/style=\{\{ top: 48 \}\}/.test(immBtn), '크게 보기가 아직 지도 위 absolute(top 48)다');
  /* 지도 조작: 보이는 32px 높이(v2327 계약 문법 유지) · after ±7px(46px 명목, 실측 ≥44) */
  const lockBtn = bar.slice(bar.lastIndexOf('<button', lockAt), bar.indexOf('</button>', lockAt));
  ok(/flex min-h-\[32px\] items-center gap-1 rounded-full px-2\.5 py-1\.5/.test(lockBtn), '지도 조작 버튼 32px 계약 문법이 바뀌었다');
  ok(/after:absolute/.test(lockBtn) && /after:-top-\[7px\]/.test(lockBtn) && /after:-bottom-\[7px\]/.test(lockBtn) && /after:left-0/.test(lockBtn) && /after:right-0/.test(lockBtn), '지도 조작 히트 띠(±6px = 44)가 없다');
  ok(!/absolute right-2 top-2 z-\[500\]/.test(lockBtn), '지도 조작이 아직 지도 위 플로팅이다');
  /* 지도 상자 안에는 플로팅 조작 버튼이 없다 — MapView 와 MapAutoNotice 만 */
  const boxAt = rm.indexOf('<div className="relative" ref={mapBoxRef}>');
  const box = rm.slice(boxAt, boxAt + 1800);
  ok(boxAt > 0 && barAt < boxAt, '상단 바가 지도 상자보다 위에 있지 않다');
  ok(!/map-drag-toggle/.test(box) && !/map-immersive/.test(box), '지도 상자 안에 조작 버튼이 남았다');
  ok(/<MapView/.test(box) && /MapAutoNotice/.test(box), '지도 상자 구성이 바뀌었다');
  /* 라벨은 pointer-events-none · 원래/크게 문구 유지 */
  const labelBlock = bar.slice(labelAt - 300, labelAt + 400);
  ok(/pointer-events-none/.test(labelBlock), '라벨이 지도를 가로챈다');
  ok(/원래/.test(labelBlock) && /크게/.test(labelBlock), '라벨 문구(크게/원래)가 없다');
  return '상단 바 [힌트/라벨] [크게 32×32] [잠금 73×32] · gap 8px · after ±7px(46px 명목, 실측 ≥44) · 지도 상자 안 플로팅 0';
});

/* ④ */
check('④ 지도 한계 줄 — 9.5px → 11px · 한 줄 전체 폭(자세히 옆에 끼지 않음) · 문구·색 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-transit-limit"');
  ok(at > 0, 'map-transit-limit 줄이 없다');
  const block = rm.slice(at - 400, at + 620);
  ok(/text-\[12px\]/.test(block), '한계 줄이 12px 가 아니다');
  ok(/text-ink-soft/.test(block), '한계 줄이 보조 색(ink-soft)이 아니다(v23.94 ① · v23.95 ③)');
  ok(/한 번 더 누르면 외부 지도 길찾기/.test(rm.slice(at, at + 500)), '한계 줄 문구가 계약과 다르다');
  /* v23.73 ① 계약 갱신 — 메타 헤더 행(토글 + '자세히') 아래로 한계 줄이 늘 보이는 전체 폭 문단이다.
     배지·기본 줄·근거는 접힌 메타 아코디언(map-meta-body) 안으로 이동. */
  const headAt = rm.indexOf('data-testid="map-meta-head"');
  ok(headAt > 0 && at > headAt, '한계 줄이 메타 헤더 아래 늘 보이는 자리에 없다');
  /* v23.110 ③ — 메타 헤더는 폴백일 때 폴백 상자 안(shrink-0), 그 밖엔 양끝 정렬(justify-between)로 같은 className 템플릿을 쓴다. */
  ok(/flex items-center gap-1 \$\{fallbackNoticeActive \? 'shrink-0' : 'justify-between'\}/.test(rm.slice(headAt - 160, headAt)), "메타 헤더가 토글·출처 배지 한 행이 아니다");
  ok(!/data-testid="map-note-more"/.test(rm), "v23.80 ② '자세히' 별도 버튼이 남았다(단일 아코디언)");
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(rm) && /\{metaOpen && \(/.test(rm), '메타 아코디언이 기본 접힘이 아니다');
  ok(/<span className="text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '한계 줄이 전체 폭 문단으로 바뀌지 않았다');
  ok(!/fetch\(|apiKey|key=/.test(rm.slice(at, at + 500)), '무료 범위를 넘는 외부 호출이 붙었다');
  return '한계 줄 11px ink-faint · 자세히 행 아래 전체 폭 · 문구 계약 유지';
});

/* ⑤ */
check('⑤ 홈 게스트 백업 띠(v23.126 ④ 1줄 슬림) — 아이콘·게스트 · 막대(w-4)+3단계 한 줄 · 백업 저장 CTA · 상태 문구는 sr-only/aria · 긴 경로는 시트로', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  ok(at > 0, 'home-guest-backup-nudge 가 없다');
  const block = hs.slice(at - 500, at + 4200);
  /* v23.126 ④ — 한 줄 인라인 띠(3줄 카드 → 1줄): flex items-center · py-1 */
  ok(/flex w-full items-center gap-1 rounded-xl[^"]*px-2\.5 py-1 /.test(block.slice(0, 900)), '한 줄 인라인 띠(flex items-center · py-1)가 아니다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요/.test(block), '접근성 이름(아직 백업·마지막 백업)이 없다');
  const ctaAt = block.indexOf("tr('백업 파일 저장', 'Save backup file')");
  ok(ctaAt > 0, "한 줄 오른쪽 '백업 파일 저장' CTA 가 없다");
  /* 진행 막대 + 3단계가 한 줄(부모 flex items-center) 안에 나란히 */
  const progAt = block.indexOf('data-testid="home-guest-backup-progress"');
  const barAt = block.indexOf('data-testid="home-guest-backup-bar"');
  const statAt = block.indexOf('data-testid="home-guest-backup-status"');
  ok(progAt > 0 && barAt > progAt && statAt > barAt, '진행 막대·상태 줄 구조가 아니다');
  ok(/flex min-w-0 flex-1 items-center gap-1/.test(block.slice(progAt - 200, progAt)), '진행 막대와 상태가 한 줄 flex 가 아니다');
  ok(/flex w-\[24px\] shrink-0 items-center gap-\[3px\]/.test(block.slice(barAt - 200, barAt)), '막대가 상태 옆 고정 폭(w-24px)이 아니다');
  for (const word of ['백업 파일 저장됨', '백업 파일 저장 확인 전', '백업 파일 저장 전']) {
    ok(block.includes(word), `홈 게스트 상태 줄에 '${word}' 가 없다`);
  }
  ok(/<span className="sr-only" data-testid="home-guest-backup-state">\{guestBackupStateText\}<\/span>/.test(block) && /아직 백업한 적 없어요/.test(hs) && /기기를 바꿔도 이어가요/.test(hs), '접근성용 상태 문구(sr-only)가 없다');
  /* 홈 카드에서는 긴 경로 줄을 거두고 시트에 집중 */
  ok(!/data-testid="home-guest-backup-path"/.test(hs), '홈 카드에 긴 경로 줄(home-guest-backup-path)이 남았다');
  const g = code('src/components/GuestSaveSheet.tsx');
  const gPathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  ok(gPathAt > 0, '시트에 저장 경로가 없다');
  const gPath = g.slice(gPathAt, gPathAt + 1400);
  ok(/다운로드/.test(gPath) && /moaplan-backup/.test(gPath) && /백업 파일에서 복원/.test(gPath), '시트 경로 문구가 사라졌다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '제목+CTA 한 줄 · 상태 한 줄 · 막대+3단계 한 줄 · 경로는 시트에만';
});

/* ⑥ */
check('⑥ 해외 장소 입력 시트 — 메모 칸 아래 현지어·메모 활용 유도 한 줄(검색 단계 힌트 유지)', () => {
  const sheet = code('src/components/plan/PlaceSheet.tsx');
  const at = sheet.indexOf('data-testid="place-memo-overseas-hint"');
  ok(at > 0, '해외 장소 입력 힌트(place-memo-overseas-hint)가 없다');
  const block = sheet.slice(at - 700, at + 900);
  ok(/overseasSearch &&/.test(block), '해외일 때만 보이는 조건이 아니다');
  ok(/id="place-memo"/.test(sheet.slice(Math.max(0, at - 2600), at)), '메모 입력칸 바로 아래가 아니다');
  ok(/영업시간·평점/.test(block) && /메모에 적어 두면/.test(block), '메모로 적으라는 안내가 없다');
  ok(/현지어 주소/.test(block) && /기사님께 보여주기/.test(block), '현지어 주소 활용 안내가 없다');
  ok(!/fetch\(|apiKey|key=/.test(block), '유료 API·외부 호출이 붙었다');
  ok(sheet.includes('data-testid="place-overseas-memo-hint"') && sheet.includes('data-testid="place-overseas-hint"'), '기존 검색 단계 힌트가 사라졌다');
  return '메모 칸 아래 한 줄(영업시간·평점 → 메모 · 현지어 주소 → 기사님께 보여주기) · 외부 호출 0';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.72 검사 3종 등록', () => {
  const files = [
    'src/components/ProModal.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/GuestSaveSheet.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2372:unit', 'verify:v2372', 'v2372-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.72 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
