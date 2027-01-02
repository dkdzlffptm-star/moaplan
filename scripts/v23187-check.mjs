/**
 * v23.203 화면 검증 (데모 빌드 · 390×844) — 모아플랜 디자인·UI 개편 54탄.
 *   ① 공동보관함 콜드스타트 — 빈 화면(보드 0) → 바로 행동 2개(여러 곳 붙여넣어 담기 · 친구와 함께 초대) →
 *      초대: 보드 만들기 → 초대 링크(#/stash?board=) → 보드 있는 빈 화면은 '초대 링크 보내기' →
 *      목록 붙여넣기: 배치 칸 펼침 · 4줄(불릿·번호·링크) 미리보기 4곳 → 저장 → 4곳 담김(링크는 오사카성 이름·좌표).
 *   ② N빵 예시 — '각자 결제' 탭 결과(서준 10,000 · 하늘 13,000 → 지민) · '예시 지우기' → 복구 버튼 → 다시 예시.
 *   ③ 05 시트 — Google 1탭 트랙 새 문구 한 줄 · 3단계 칩 유지(데모: 시트 안 문구).
 *   ④ 공유 랜딩 하단 스크롤 — OSM 출처 표기와 고정 CTA 바 교차 0(실측).
 *   ⑤ 마이 버전 0.8.203 (v23.203) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23187
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23187');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const makeCtx = async (viewport) => {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  return { ctx, p };
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
};

try {
  const { ctx, p } = await makeCtx({ width: 390, height: 844 });
  await enterGuest(p);
  /* 콜드스타트 재현 — 데모 기본 시드의 보드·장소를 비워 '보드 0 · 장소 0' 신규 계정 상태로 만든다. */
  const cleared = await p.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key) ?? '{}');
    st.boards = []; st.stashes = [];
    localStorage.setItem(key, JSON.stringify(st));
    return { boards: st.boards.length, stashes: st.stashes.length };
  });

  /* ① 공동보관함 콜드스타트 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const E0 = await p.evaluate(() => {
    const btn = (id) => document.querySelector(`[data-testid="${id}"]`);
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), h: Math.round(b.height), w: Math.round(b.width) }; };
    return {
      empty: Boolean(btn('stash-empty')),
      scope: btn('stash-empty')?.getAttribute('data-empty-scope'),
      batch: r(btn('stash-empty-batch')), invite: r(btn('stash-empty-invite')),
      batchText: (btn('stash-empty-batch')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      inviteText: (btn('stash-empty-invite')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      boards: document.querySelectorAll('[data-testid="stash-active-board"]').length,
      scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
    };
  });
  await shot(p, '01-stash-empty');
  record('①-a 공동보관함 콜드스타트 — 빈 보드 · 바로 행동 2개(붙여넣어 담기 40px · 친구와 함께 초대 40px · 초대는 보드 만들기 안내) · 넘침 0',
    E0.empty && E0.scope === 'board' && E0.boards === 0 && Boolean(E0.batch) && E0.batch.h >= 40 && Boolean(E0.invite) && E0.invite.h >= 40 &&
    E0.batchText.includes('여러 곳 한 번에 붙여넣어 담기') && E0.inviteText.includes('공동 보드 만들기') && E0.scrollW <= 390,
    JSON.stringify(E0).slice(0, 500));

  /* 초대: 보드 만들기 → 초대 링크 */
  await p.getByTestId('stash-empty-invite').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const newBoardOpen = await p.evaluate(() => ({ name: Boolean(document.querySelector('[data-testid="stash-board-name"]')), create: Boolean(document.querySelector('[data-testid="stash-board-create"]')) }));
  await p.getByTestId('stash-board-name').fill('오사카 맛집 보드').catch(() => undefined);
  await p.waitForTimeout(200);
  await shot(p, '01b-stash-board-new');
  await p.getByTestId('stash-board-create').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const INV = await p.evaluate(() => {
    const link = document.querySelector('[data-testid="stash-invite-link"]');
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return {
      link: txt(link), copy: Boolean(document.querySelector('[data-testid="stash-invite-copy"]')), share: Boolean(document.querySelector('[data-testid="stash-invite-share"]')),
      sheet: Boolean(document.querySelector('[data-testid="stash-invite-sheet"]')) || Boolean(link),
      active: txt(document.querySelector('[data-testid="stash-active-board"]')),
    };
  });
  await shot(p, '01c-stash-invite');
  record("①-b 보드 만들기 → 초대 링크 자동 열림 — '오사카 맛집 보드' · 링크 #/stash?board= · 복사·공유 버튼",
    newBoardOpen.name && newBoardOpen.create && /#\/stash\?board=/.test(INV.link) && INV.copy && INV.share && INV.active === '오사카 맛집 보드',
    JSON.stringify(INV).slice(0, 400));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* 보드가 있는 빈 화면 → 초대 버튼 문구 */
  const E1 = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="stash-empty-invite"]');
    return { text: (b?.innerText ?? '').replace(/\s+/g, ' ').trim(), empty: Boolean(document.querySelector('[data-testid="stash-empty"]')) };
  });
  record("①-c 보드 있는 빈 화면 — 초대 버튼 '친구와 함께 담기 — 초대 링크 보내기' 로 바뀜",
    E1.empty && E1.text.includes('초대 링크 보내기'), JSON.stringify(E1));

  /* 목록 붙여넣기 → 4곳 한 번에 담기 */
  await p.getByTestId('stash-empty-batch').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const B0 = await p.evaluate(() => ({
    panel: Boolean(document.querySelector('[data-testid="stash-batch-panel"]')),
    input: Boolean(document.querySelector('[data-testid="stash-batch-input"]')),
    toggle: Boolean(document.querySelector('[data-testid="stash-batch-toggle"]')),
    sheet: Boolean(document.querySelector('[data-testid="stash-add-sheet"]')),
  }));
  const LIST = ['- 도톤보리 & 글리코상', '2. 구로몬 시장', '"오코노미야키 미즈노"', 'https://www.google.com/maps/place/%EC%98%A4%EC%82%AC%EC%B9%B4%EC%84%B1/@34.6873,135.5259,17z'].join('\n');
  await p.getByTestId('stash-batch-input').fill(LIST).catch(() => undefined);
  await p.waitForTimeout(450);
  const B1 = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const prev = document.querySelector('[data-testid="stash-batch-preview"]');
    return {
      addable: prev?.getAttribute('data-addable'),
      text: txt(prev),
      chips: [...document.querySelectorAll('[data-testid="stash-batch-chip"]')].map((c) => ({ t: txt(c), s: c.getAttribute('data-state') })),
      saveText: txt(document.querySelector('[data-testid="stash-batch-save"]')),
      saveDisabled: document.querySelector('[data-testid="stash-batch-save"]')?.disabled ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '02-stash-batch');
  record("①-d 목록 붙여넣기 미리보기 — 4줄 → '담을 곳 4곳'(불릿·번호·따옴표 정리 · 링크 줄 🔗) · 저장 버튼 '4곳 한 번에 담기' · 넘침 0",
    B0.panel && B0.input && B0.toggle && B0.sheet && B1.addable === '4' && /담을 곳 4곳/.test(B1.text) && B1.chips.length === 4 &&
    B1.chips[0].t === '도톤보리 & 글리코상' && B1.chips[1].t === '구로몬 시장' && B1.chips[2].t === '오코노미야키 미즈노' && B1.chips[3].s === 'link' &&
    B1.saveText === '4곳 한 번에 담기' && B1.saveDisabled === false && B1.scrollW <= 390,
    JSON.stringify({ B0, B1 }).slice(0, 700));

  await p.getByTestId('stash-batch-save').click().catch(() => undefined);
  /* v23.203 ① — 이름 줄은 지역·좌표를 찾아 채우므로 저장이 몇 초 걸린다(결과가 뜰 때까지 기다린다). */
  let B2 = null;
  for (let i = 0; i < 50; i += 1) {
    await p.waitForTimeout(500);
    B2 = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        count: txt(document.querySelector('[data-testid="stash-add-count"]')),
        inputVal: document.querySelector('[data-testid="stash-batch-input"]')?.value ?? null,
        toast: txt(document.querySelector('[data-testid="toast"], [role="status"]')),
      };
    });
    if (/이번에 \d+곳 담았어요/.test(B2.count ?? '')) break;
  }
  await p.getByTestId('stash-add-done').click().catch(() => undefined);
  await p.waitForTimeout(1600);
  const B3 = await p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const cards = [...document.querySelectorAll('main h3')].map((h) => txt(h));
    const body = document.body.innerText;
    return {
      cards,
      n: cards.length,
      members: txt(document.querySelector('[data-testid="stash-board-members"]')),
      mapCard: Boolean(document.querySelector('[data-testid="stash-map-card"]')),
      linkSaved: /오사카성/.test(body),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '03-stash-saved');
  record("①-e 목록 4곳 한 번에 저장 — '이번에 4곳 담았어요' · 입력 비움 · 완료 뒤 목록 4곳(오사카성 포함) · 지도 카드 · 넘침 0",
    /이번에 4곳 담았어요/.test(B2.count) && (B2.inputVal === '' || B2.inputVal === null) && B3.n === 4 && B3.cards.includes('도톤보리 & 글리코상') && B3.cards.includes('구로몬 시장') && B3.cards.includes('오코노미야키 미즈노') && B3.linkSaved && B3.mapCard && B3.scrollW <= 390,
    JSON.stringify({ B2, B3 }).slice(0, 600));

  /* ② N빵 각자 결제 · 지우기 · 복구 */
  const seeded = await p.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key) ?? '{}');
    const base = st.plans?.[0];
    if (!base) return null;
    const plan = { ...base, id: 'plan_v23187', title: '오사카 2박 3일 먹방 여행', start_date: '2027-01-21', end_date: '2027-01-23', share_slug: 'osaka-v23187', is_public: true, destination: '오사카', currency: 'JPY', travel_mode: true, photos: [], polls: [], checklist: [], budget_krw: 0, memo: '' };
    const rows = [
      ['도톤보리 & 글리코상', '10:00', 'sight', '해질 무렵 네온', 34.6687, 135.5013],
      ['구로몬 시장 먹거리 투어', '12:30', 'food', '참치 초밥·타코야키', 34.665, 135.506],
    ];
    const items = rows.map((r, i) => ({ id: `itm_v23187_1_${i}`, plan_id: 'plan_v23187', day_index: 1, sort_order: i, time: r[1], title: r[0], category: r[2], memo: r[3], address: '일본 오사카', cost: 0, is_custom_place: true, likes: 0, lat: r[4], lng: r[5], open_hours: '', closed_day: '', voucher: null }));
    st.plans = st.plans.filter((x) => x.id !== 'plan_v23187');
    st.items = st.items.filter((x) => x.plan_id !== 'plan_v23187');
    st.plans.push(plan); st.items.push(...items);
    st.members = st.members.filter((m) => m.plan_id !== 'plan_v23187');
    st.members.push({ id: 'mem_v23187_me', plan_id: 'plan_v23187', name: '나', is_me: true, is_owner: true });
    localStorage.setItem(key, JSON.stringify(st));
    return { plans: st.plans.length, items: st.items.length };
  });
  record('②-0 데모 시드 — 지출 0 · 오사카 여행 일정(장소 2곳 · 공유)', Boolean(seeded) && seeded.items >= 2, JSON.stringify(seeded));

  await p.goto(`${BASE}/#/plan/plan_v23187`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const readDemo = () => p.evaluate(() => {
    const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const demo = document.querySelector('[data-testid="split-demo"]');
    return {
      mode: demo?.getAttribute('data-demo-mode') ?? null,
      result: txt(document.querySelector('[data-testid="split-demo-result"]')),
      transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map(txt),
      eachSelected: document.querySelector('[data-testid="split-demo-mode-each"]')?.getAttribute('aria-selected'),
      start: Boolean(document.querySelector('[data-testid="split-demo-start"]')),
      demo: Boolean(demo),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const D1 = await readDemo();
  await p.getByTestId('split-demo-mode-each').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const D2 = await readDemo();
  await shot(p, '04-split-each');
  record("②-a '각자 결제' 탭 — 총 66,000원 · 1인당 22,000원 · 서준 10,000·하늘 13,000 → 지민 2줄 · 탭 선택 표시 · 넘침 0",
    D1.mode === 'treasurer' && D1.transfers.length === 2 && D1.transfers.every((t) => /22,000원/.test(t)) &&
    D2.mode === 'each' && D2.eachSelected === 'true' && /총 66,000원·1인당 22,000원/.test(D2.result ?? '') && D2.transfers.length === 2 &&
    D2.transfers.some((t) => /^서준 → 지민 10,000원$/.test(t)) && D2.transfers.some((t) => /^하늘 → 지민 13,000원$/.test(t)) && D2.scrollW <= 390,
    JSON.stringify({ D1, D2 }).slice(0, 700));

  await p.getByTestId('split-demo-reset').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const D3 = await readDemo();
  await p.getByTestId('split-demo-start').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const D4 = await readDemo();
  await shot(p, '05-split-reset-restored');
  record("②-b '예시 지우기' → 복구 — 예시 0 · '예시로 1초 계산해 보기' 1 → 누르면 예시 복귀('한 명이 먼저 결제' 22,000원 × 2)",
    D3.demo === false && D3.start === true && D4.demo === true && D4.mode === 'treasurer' && D4.transfers.length === 2 && D4.transfers.every((t) => /22,000원/.test(t)),
    JSON.stringify({ D3, D4 }).slice(0, 500));

  /* ③ 05 시트 문구 — 데모에서는 마이의 게스트 저장 안내 칩(me-guest-save-info)으로 연다 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  let S05 = null;
  if (await p.getByTestId('guest-warning-toggle').count()) {
    await p.getByTestId('guest-warning-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  if (await p.getByTestId('me-guest-save-info').count()) {
    await p.getByTestId('me-guest-save-info').first().click().catch(() => undefined);
    await p.waitForTimeout(800);
    S05 = await p.evaluate(() => {
      const txt = (el) => (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const track = document.querySelector('[data-testid="guest-sheet-google-track"]');
      const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
      return {
        open: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
        track: txt(track), trackH: track ? Math.round(track.getBoundingClientRect().height) : null,
        steps: txt(steps),
        loginNote: txt(document.querySelector('[data-testid="guest-sheet-login-note"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '06-guest-save-sheet');
    await p.keyboard.press('Escape').catch(() => undefined);
  }
  /* v23.203 ① — 1탭 안내는 실서버 로그인 묶음(게스트-sheet-login-group) 안으로 옮겼다(데모는 로그인 묶음이 없어 미표시). */
  record("③ 05 게스트 저장 시트 — 3단계 칩 유지 · 데모는 로그인 묶음 없음(1탭 안내는 실서버 전용, 실서버 라이브 검사가 확인) · 한 줄",
    Boolean(S05) && S05.open && !S05.track && /1 백업 파일 저장.*2 로그인.*3 복원/.test(S05.steps ?? '') && S05.scrollW <= 390,
    JSON.stringify(S05).slice(0, 500));

  /* ④ 공유 랜딩 하단 스크롤 — OSM 출처 표기 vs 고정 CTA 바 */
  await p.goto(`${BASE}/#/s/osaka-v23187`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('.leaflet-control-attribution')))) break; await p.waitForTimeout(400); }
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(600);
  const SH = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
    const attr = document.querySelector('.leaflet-control-attribution');
    const bar = document.querySelector('div.fixed.inset-x-0.bottom-0');
    const cta = document.querySelector('[data-testid="share-accept-cta"]') || bar?.querySelector('button');
    return { attr: r(attr), attrText: (attr?.innerText ?? '').replace(/\s+/g, ' ').trim(), bar: r(bar), cta: r(cta), ctaText: (cta?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollY: Math.round(window.scrollY), docH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '07-share-landing-bottom');
  const gap = SH.attr && SH.bar ? SH.bar.top - SH.attr.bottom : null;
  record("④ 공유 랜딩 스크롤 하단 — OSM 출처('Leaflet | © OpenStreetMap contributors') ↔ 고정 CTA 바 교차 0 · 여유 ≥ 0px · 넘침 0",
    Boolean(SH.attr) && Boolean(SH.bar) && /Leaflet \| © OpenStreetMap/.test(SH.attrText) && gap !== null && gap > 0 && SH.attr.right <= SH.bar.right && SH.scrollY + SH.vh >= SH.docH - 2 && SH.scrollW <= 390,
    JSON.stringify({ ...SH, gap }).slice(0, 600));

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(400);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(LABEL)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  record(`⑤ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
  await ctx.close();
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.203 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
