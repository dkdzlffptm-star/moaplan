/**
 * v23.187 단위 검증 — 모아플랜 디자인·UI 개편 54탄(무료·웹 · 목표 9.5).
 *   ① 공동보관함 콜드스타트 — 빈 화면 바로 행동 둘(목록 붙여넣어 한 번에 담기 · 친구와 함께 초대) +
 *      StashAddSheet '여러 곳 한 번에 담기' 배치 붙여넣기(parseStashBatch: 줄·불릿·중복·이미 담김·링크·한도 20).
 *   ② N빵 정산 예시 — '각자 결제' 탭 결과(서준→지민 10,000 · 하늘→지민 13,000) · '예시 지우기' 후
 *      '예시로 1초 계산해 보기' 로 복구(기본 '한 명이 먼저 결제' 22,000 씩 2줄).
 *   ③ verify:qa 공유 스냅샷 크래시 원인 수정 — pwa.ts 첫 방문 controllerchange(클레임)는 새로고침하지 않는다
 *      (실행 중 워커 교체 때만 1회 새로고침). 서비스워커 VERSION 일치.
 *   ④ 05 게스트 저장 시트 — Google 1탭 트랙 문구 간결화('Google 로그인은 이 순서 없이 1탭이면 돼요.') · 1→2→3 칩 유지.
 *   ⑤ 공유 랜딩(#/s/<slug>) 하단 여백 계약 — main pb 96px(고정 CTA 바 69px 보다 큼) · hideAutoNotice 유지.
 *   ⑥ 버전 0.8.187 (v23.187) · SW moaplan-v23.187 · 검사 3종 등록.
 *
 *   npm run verify:v23187:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { parseStashBatch } from '../src/lib/stashBatch';
import { settleExpenses } from '../src/lib/settlement';
import type { Expense, Member } from '../src/types';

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
check("① 공동보관함 콜드스타트 — 빈 화면 '여러 곳 붙여넣어 담기'·'친구와 함께 초대' + StashAddSheet 목록 붙여넣기(parseStashBatch)", () => {
  const p = parseStashBatch(
    ['- 도톤보리 & 글리코상', '2. 구로몬 시장', '• 도톤보리 & 글리코상', '', '"오코노미야키 미즈노"', 'https://map.naver.com/p/entry/place/1234567', '이미담은곳'].join('\n'),
    { existing: ['이미담은곳'] },
  );
  ok(p.items.length === 5, `항목 수 ${p.items.length} ≠ 5`);
  ok(p.items[0].name === '도톤보리 & 글리코상' && p.items[0].state === 'new', '불릿·이름 정리가 다르다');
  ok(p.items[1].name === '구로몬 시장', '번호 목록 기호가 안 떨어졌다');
  ok(p.items[2].name === '오코노미야키 미즈노', '따옴표가 안 떨어졌다');
  ok(p.items[3].state === 'link' && p.items[3].url === 'https://map.naver.com/p/entry/place/1234567', '링크 줄이 분리되지 않았다');
  ok(p.items[4].state === 'existing', '이미 담은 이름이 existing 이 아니다');
  ok(p.addable === 4 && p.existing === 1 && p.links === 1 && p.overflow === 0, `집계 addable=${p.addable} existing=${p.existing} links=${p.links}`);
  const cap = parseStashBatch(Array.from({ length: 25 }, (_, i) => `장소 ${i + 1}`).join('\n'));
  ok(cap.items.length === 20 && cap.overflow === 5 && cap.addable === 20, `한도 20 ${cap.items.length}/${cap.overflow}`);

  const sa = code('src/components/stash/StashAddSheet.tsx');
  ok(sa.includes("import { parseStashBatch } from '../../lib/stashBatch';"), 'StashAddSheet 가 parseStashBatch 를 쓰지 않는다');
  ok(sa.includes('startBatch?: boolean;') && sa.includes('startBatch = false,'), 'startBatch prop 이 없다');
  ok(sa.includes('data-testid="stash-batch-toggle"') && sa.includes('data-testid="stash-batch-panel"') && sa.includes('data-testid="stash-batch-input"'), '배치 붙여넣기 UI(testid)가 없다');
  ok(sa.includes('data-testid="stash-batch-preview"') && sa.includes('data-testid="stash-batch-chip"') && sa.includes('data-testid="stash-batch-save"'), '배치 미리보기/저장 버튼이 없다');
  ok(sa.includes("source: '여러 곳 붙여넣기'"), '배치 저장 source 가 없다');
  ok(sa.includes("const board = await targetBoard();") && /\bsaved \+= 1;/.test(sa), '배치 저장이 targetBoard 로 보드를 보장하지 않는다');
  ok(sa.includes('await db.parseMapLink(item.url)'), '링크 줄이 parseMapLink 를 재사용하지 않는다');
  ok(sa.includes('setBatchOpen(Boolean(startBatch));'), '빈 보관함에서 배치 칸을 펼쳐 열지 않는다');

  const ss = code('src/components/stash/StashScreen.tsx');
  ok(ss.includes('data-testid="stash-empty-actions"') && ss.includes('data-testid="stash-empty-batch"') && ss.includes('data-testid="stash-empty-invite"'), '빈 보관함 바로 행동 버튼이 없다');
  const batchAt = ss.indexOf('data-testid="stash-empty-batch"');
  ok(batchAt > 0 && /setBatchStart\(true\);\s*setAddOpen\(true\);/.test(ss.slice(Math.max(0, batchAt - 500), batchAt)), '빈 화면 배치 버튼이 시트를 펼쳐 열지 않는다');
  const invAt = ss.indexOf('data-testid="stash-empty-invite"');
  ok(invAt > 0 && /if \(activeBoard\) openInvite\(activeBoard\);\s*else setBoardOpen\(true\);/.test(ss.slice(Math.max(0, invAt - 600), invAt)), '빈 화면 초대 버튼 동선이 다르다');
  ok(ss.includes('startBatch={batchStart}') && ss.includes('setBatchStart(false); setAddOpen(true);'), '헤더 장소 담기 버튼이 배치 상태를 초기화하지 않는다');
  return 'parseStashBatch 5줄(불릿·번호·따옴표·중복·링크·이미 담김) · 한도 20 · 빈 화면 버튼 2개 · batch UI 6 testid';
});

/* ② */
check("② N빵 예시 — '각자 결제' 결과(서준→지민 10,000 · 하늘→지민 13,000) · '예시 지우기' → '예시로 1초 계산해 보기' 복구", () => {
  const people: Member[] = [
    { id: 'demo-jimin', plan_id: 'p', name: '지민', is_me: true },
    { id: 'demo-seojun', plan_id: 'p', name: '서준', is_me: false },
    { id: 'demo-haneul', plan_id: 'p', name: '하늘', is_me: false },
  ];
  const [a, b, c] = ['demo-jimin', 'demo-seojun', 'demo-haneul'];
  const all = [a, b, c];
  const base = (payer2: string, payer3: string): Expense[] => [
    { id: 'd1', plan_id: 'p', payer_id: a, title: '저녁', amount: 45000, participant_ids: all, category: 'food', created_at: '' },
    { id: 'd2', plan_id: 'p', payer_id: payer2, title: '택시', amount: 12000, participant_ids: all, category: 'move', created_at: '' },
    { id: 'd3', plan_id: 'p', payer_id: payer3, title: '카페', amount: 9000, participant_ids: all, category: 'cafe', created_at: '' },
  ];
  const t = settleExpenses(base(a, a), people);
  ok(t.total === 66000 && t.per_person === 22000 && t.transfers.length === 2, `보통 결제 합계 ${t.total}/${t.per_person}/${t.transfers.length}`);
  ok(t.transfers.every((x) => x.amount === 22000 && x.to_id === a && x.from_id !== a), '보통 결제 송금이 22,000 × 2 가 아니다');
  const e = settleExpenses(base(b, c), people);
  const map = Object.fromEntries(e.transfers.map((x) => [x.from_id, x.amount]));
  ok(e.total === 66000 && e.per_person === 22000 && e.transfers.length === 2, `각자 결제 합계 ${e.total}/${e.per_person}/${e.transfers.length}`);
  ok(map[b] === 10000 && map[c] === 13000 && Object.values(Object.fromEntries(e.transfers.map((x) => [x.from_id, x.to_id]))).every((v) => v === a), `각자 결제 송금 ${JSON.stringify(map)}`);

  const st = code('src/components/plan/SplitTab.tsx');
  ok(st.includes("payer_id: demoMode === 'treasurer' ? a : b") && st.includes("payer_id: demoMode === 'treasurer' ? a : c"), '각자 결제 예시의 결제자가 다르다');
  ok(st.includes('data-testid="split-demo-mode-each"') && st.includes("onClick={() => setDemoMode('each')}"), "'각자 결제' 탭이 없다");
  ok(st.includes('data-testid="split-demo-reset"') && st.includes("onClick={() => setDemoMode('none')}"), "'예시 지우기' 가 없다");
  ok(st.includes('data-testid="split-demo-start"') && st.includes("onClick={() => setDemoMode('treasurer')}"), "'예시로 1초 계산해 보기' 복구 버튼이 없다");
  ok(st.includes("tr('예시로 1초 계산해 보기', 'Try a sample split')"), '복구 버튼 문구가 다르다');
  return 'treasurer 22,000×2 · each 서준 10,000·하늘 13,000 → 지민 · 지우기→복구 버튼';
});

/* ③ */
check('③ verify:qa 공유 스냅샷 Page crashed 원인 수정 — pwa.ts 첫 클레임(controllerchange)은 새로고침하지 않고 워커 교체만 1회', () => {
  const pwa = code('src/lib/pwa.ts');
  ok(/let hadController = Boolean\(navigator\.serviceWorker\.controller\);/.test(pwa), '첫 방문 컨트롤러 여부(hadController)를 기억하지 않는다');
  ok(pwa.includes('const landingOnShare = /^#\\/s\\//.test(location.hash) || /[?&]d=/.test(location.search);'), '공유 링크 첫 진입 판별(landingOnShare)이 없다');
  ok(/if \(!hadController\) \{\s*hadController = true;\s*if \(landingOnShare\) return;/.test(pwa), '공유 링크 첫 클레임에서 새로고침을 건너뛰지 않는다');
  ok(pwa.includes('window.location.reload();') && pwa.includes('if (reloading) return;'), '업데이트 새로고침·중복 방지가 사라졌다');
  ok(read('src/lib/pwa.ts').includes('v23.187 ③'), '수정 사유 주석(v23.187 ③)이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("await self.clients.claim();") && sw.includes("const VERSION = 'moaplan-v23.187';"), 'sw.js 버전 또는 클레임이 바뀌었다');
  ok(sw.includes("path.includes('/assets/') ||") && sw.includes("path.endsWith('.woff2') ||") && sw.includes("path.endsWith('.css') ||"), 'sw.js 정적 자산 캐시가 바뀌었다');
  for (const f of ['scripts/verify-ui.mjs', 'scripts/verify-pages.mjs', 'scripts/verify-improvements.mjs']) {
    ok(!read(f).includes("serviceWorkers: 'block'"), `${f} 이 SW 를 차단한 채로 돈다`);
  }
  return '공유 링크 첫 클레임만 reload 생략(landingOnShare) · 그 밖 첫 클레임·업데이트는 1회 reload 유지 · SW moaplan-v23.187';
});

/* ④ */
check("④ 05 게스트 저장 시트 — Google 1탭 트랙 문구 간결화 · 1→2→3 칩·1탭 알약 유지", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes('data-testid="guest-sheet-google-track"'), 'google-track 줄이 없다');
  ok(g.includes("tr('Google 로그인은 이 순서 없이 1탭이면 돼요.', 'Google sign-in skips this order — one tap.')"), 'Google 1탭 트랙 문구가 다르다');
  ok(!g.includes('Google만 연결할 때는'), '옛 모호한 문구가 남았다');
  ok(g.includes("tr('1 백업 파일 저장', '1 Save backup file')") && g.includes("tr('2 로그인', '2 Sign in')") && g.includes("tr('3 복원', '3 Restore')"), '3단계 칩 문구가 바뀌었다');
  ok(g.includes('data-testid="guest-sheet-google-1tap"') && g.includes("data-testid=\"guest-sheet-login-note\""), '1탭 알약·로그인 안내가 없다');
  return "Google 로그인은 이 순서 없이 1탭이면 돼요. · 3단계 칩·1탭 알약·로그인 안내 유지";
});

/* ⑤ */
check('⑤ 공유 랜딩 하단 여백 계약 — main pb 96px(고정 CTA 바보다 큼) · hideAutoNotice 유지 · 지도가 마지막 카드 뒤', () => {
  const sh = code('src/components/ShareScreen.tsx');
  ok(sh.includes('pb-[calc(env(safe-area-inset-bottom,0px)+96px)]'), '공유 랜딩 main 하단 여백(96px)이 바뀌었다');
  ok(sh.includes('data-testid="share-route-map"') && sh.includes('hideAutoNotice'), '지도 카드·hideAutoNotice 가 없다');
  const mapAt = sh.indexOf('data-testid="share-route-map"');
  const likeAt = sh.indexOf('마음에 드는 장소에 좋아요를 눌러 주세요');
  ok(mapAt > 0 && likeAt > mapAt, '지도 뒤에 이어지는 카드(좋아요 안내)가 없다 — 하단 스크롤에서 출처가 CTA 에 가릴 수 있다');
  return 'main pb 96px · 지도 뒤 좋아요·공유 안내 카드 · hideAutoNotice 유지';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.187 (v23.187) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.187' && pkg.version === '0.8.187', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23187:unit'] === 'string', 'verify:v23187:unit 미등록');
  ok(typeof scripts['verify:v23187'] === 'string', 'verify:v23187 미등록');
  ok(typeof scripts['v23187-live-shots'] === 'string', 'v23187-live-shots 미등록');
  ok(typeof scripts['verify:v23186'] === 'string' && typeof scripts['verify:v23185'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23187 unit/check/live 등록`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.187 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
