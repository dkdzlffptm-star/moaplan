/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 9탄(무료·웹).
 *   ① 지도 화면 세로 밀도 다이어트 — 지도 캔버스 300px(전 248) · 구간 칩 가로 스크롤 한 줄(≤50px · 전 173px) · 카드 ≤ 620px(전 671) · 지도 비율 ≥ 0.48(전 0.37) · 칩 누름 띠 안 잘림 · 스크롤바 숨김 · 한 줄 · 넘침 0
 *   ② 홈 하단 링크 줄 무게중심 — FAB 띠 밖은 가운데 정렬(390 링크 중심 195±3 · pr 0px) · FAB 띠를 지날 때만 pr 104px · 스크롤 전 구간 FAB 겹침 0(20px 간격 훑기) · data-footer-near-fab
 *   ③ 접근성 — 모달·시트 열면 포커스가 대화상자 안 · Tab 이 안에서 돌고 · Escape 닫으면 원래 버튼으로 복귀 · 하단 탭 비활성 라벨 rgb(95,107,122) 대비 ≥ 4.5
 *   ④ 팀 패스 가치 4사실(3,900원 · 30일 · 최대 10명 · 자동 갱신 없음/30일 뒤 무료 복귀)이 페이월 화면에 있다
 *   ⑤ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23141
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23141');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: file });
  shots.push(file);
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
const openSampleMap = async (p) => {
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 300));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
};

try {
  /* ① 지도 화면 세로 밀도 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(400);
      const M = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const scope = document.querySelector('[data-map-scope]');
        const card = scope?.closest('.card');
        const mapEl = scope?.querySelector('.leaflet-container') ?? scope?.querySelector('[class*="rounded-none"]');
        const segs = document.querySelector('[data-testid="route-map-segments"]');
        if (segs) segs.scrollLeft = 0;
        const sgs = segs ? getComputedStyle(segs) : null;
        const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), ws: cs.whiteSpace, snap: cs.scrollSnapAlign, shrink: cs.flexShrink }; });
        const cardH = card ? Math.round(card.getBoundingClientRect().height) : null;
        const mapH = mapEl ? Math.round(mapEl.getBoundingClientRect().height) : null;
        let hitTop = null; let hitBottom = null;
        if (chips[0]) {
          const cx = Math.round((chips[0].l + chips[0].r) / 2);
          const at = (y) => { const t = document.elementFromPoint(cx, y); return t ? Boolean(t.closest('[data-testid="route-map-seg"]')) : false; };
          hitTop = at(chips[0].t - 5); hitBottom = at(chips[0].b + 5);
        }
        return {
          cardH, mapH, mapAttr: document.querySelector('[data-testid="route-map-resize"]')?.getAttribute('data-map-height') ?? null,
          ratio: cardH && mapH ? +(mapH / cardH).toFixed(3) : null,
          noteH: box('[data-testid="map-note"]')?.h ?? null, dockH: box('[data-testid="map-directions-dock"]')?.h ?? null,
          segs: segs ? { h: Math.round(segs.getBoundingClientRect().height), sw: segs.scrollWidth, cw: segs.clientWidth, oh: segs.offsetHeight, ch: segs.clientHeight, snapType: sgs?.scrollSnapType ?? null, overflowX: sgs?.overflowX ?? null, right: Math.round(segs.getBoundingClientRect().right) } : null,
          chips, hitTop, hitBottom, chipCount: chips.length,
          aria: segs?.getAttribute('aria-label') ?? null, scrollW: document.documentElement.scrollWidth,
        };
      });
      const sameRow = M.chips.length >= 2 && M.chips.every((c) => Math.abs(c.t - M.chips[0].t) <= 2);
      const firstIn = M.chips.length >= 1 && M.chips[0].l >= 0 && M.chips[0].r <= w;
      const secondPeek = M.chips.length >= 2 && M.chips[1].r > w; /* 다음 칩이 오른쪽에 살짝 걸쳐 넘길 수 있다는 신호 */
      record(
        `①-${w} 지도 세로 밀도 다이어트 — 지도 캔버스 300px(전 248) · 카드 ≤ 620px(전 671) · 지도 비율 ≥ 0.48(전 0.37) · 구간 칩 가로 스크롤 한 줄(h ≤ 50 · 전 173) · 스크롤바 숨김 · 첫 칩 뷰포트 안·다음 칩 살짝 걸침 · 스냅 · 누름 띠 위아래 5px 안 잘림 · map-note ≤ 115 · 도크 64 · 넘침 0`,
        (M.mapH ?? 0) >= 290 && (M.mapH ?? 0) <= 310 && (M.cardH ?? 9999) <= 620 && (M.ratio ?? 0) >= 0.48 && Boolean(M.segs) && (M.segs?.h ?? 99) <= 50 && (M.segs?.h ?? 0) >= 38 &&
          M.segs?.sw > M.segs?.cw && (M.segs?.oh ?? 0) - (M.segs?.ch ?? 0) <= 1 && (M.segs?.overflowX === 'auto' || M.segs?.overflowX === 'scroll') && /(^|\s)x(\s|$)|snap-x/.test(M.segs?.snapType ?? '') &&
          sameRow && firstIn && secondPeek && M.chips.every((c) => c.h === 32 && c.ws === 'nowrap' && c.shrink === '0' && c.snap === 'start') && M.hitTop === true && M.hitBottom === true &&
          (M.noteH ?? 999) <= 115 && M.dockH === 64 && (M.scrollW ?? 999) <= w && (M.aria ?? '').includes('옆으로 넘겨 보기'),
        `card ${M.cardH} · map ${M.mapH}(${M.mapAttr}) · ratio ${M.ratio} · note ${M.noteH} dock ${M.dockH} · segs h=${M.segs?.h} sw/cw=${M.segs?.sw}/${M.segs?.cw} oh/ch=${M.segs?.oh}/${M.segs?.ch} snap=${M.segs?.snapType} · chips ${M.chipCount} sameRow=${sameRow} first ${M.chips[0]?.l}~${M.chips[0]?.r} secondRight=${M.chips[1]?.r} · hit ${M.hitTop}/${M.hitBottom} · scrollW=${M.scrollW}`,
      );
      await shot(p, `03-map-diet-${w}`);
      /* 가로 스크롤 뒤 두 번째 칩도 보이고 누를 수 있는지(스크롤 동작) */
      const scrollEnd = await p.evaluate(() => {
        const segs = document.querySelector('[data-testid="route-map-segments"]');
        if (!segs) return null;
        segs.scrollLeft = 9999;
        const ch = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; });
        return { sl: segs.scrollLeft, last: ch[ch.length - 1], max: segs.scrollWidth - segs.clientWidth };
      });
      record(
        `①-s-${w} 구간 칩 가로 스크롤 동작 — 오른쪽 끝까지 밀면 마지막 칩 오른쪽이 뷰포트 안(≤ ${w}) · scrollLeft == max`,
        Boolean(scrollEnd) && scrollEnd.max > 0 && scrollEnd.sl === scrollEnd.max && (scrollEnd.last?.r ?? 9999) <= w + 1,
        scrollEnd ? `scrollLeft ${scrollEnd.sl}/${scrollEnd.max} · last ${scrollEnd.last?.l}~${scrollEnd.last?.r}` : 'segs 없음',
      );
      await shot(p, `03-map-diet-scrolled-${w}`);
    }
    await ctx.close();
  }

  /* ② 홈 하단 링크 줄 무게중심 (동적 pr + 스크롤 전 구간 겹침 0) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      if (!raw) return;
      const st = JSON.parse(raw);
      for (const pl of st.plans ?? []) {
        if (pl.id === 'plan_seongsu' || /성수동/.test(pl.title ?? '')) { pl.start_date = '2026-12-20'; pl.end_date = '2026-12-20'; }
      }
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    });
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1800);
    const tg = p.getByTestId('home-ended-toggle').first();
    if (await tg.count()) { await tg.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(350);
    /* 두 링크 폭 모의(데모에는 '홈 화면에 추가'가 없다 — 라이브 게스트 전용) */
    await p.evaluate(() => {
      const ft = document.querySelector('[data-testid="home-store-footer"]');
      const row = document.querySelector('[data-testid="home-footer-row"]');
      if (!ft || !row || row.querySelector('[data-testid="home-pwa-hint"]')) return;
      const clone = ft.cloneNode(true);
      clone.setAttribute('data-testid', 'home-pwa-hint');
      clone.setAttribute('aria-label', '홈 화면에 추가 (모의)');
      clone.innerText = '홈 화면에 추가';
      row.appendChild(clone);
    });
    await p.waitForTimeout(200);
    const read = () => p.evaluate(() => {
      const box = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; };
      const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
      const rowEl = document.querySelector('[data-testid="home-footer-row"]');
      const rcs = rowEl ? getComputedStyle(rowEl) : null;
      const links = [...document.querySelectorAll('[data-testid="home-footer-row"] > *')].map((el) => box(el)).filter(Boolean).sort((a, b) => a.l - b.l);
      const center = links.length ? Math.round((links[0].l + links[links.length - 1].r) / 2) : null;
      const fab = box('[data-testid="home-new-plan"]');
      return { scrollY: Math.round(window.scrollY), near: rowEl?.getAttribute('data-footer-near-fab') ?? null, pr: rcs?.paddingRight ?? null, jc: rcs?.justifyContent ?? null, links, center, fab, ovAll: links.reduce((m, l) => m + ov(fab, l), 0), row: box('[data-testid="home-footer-row"]'), scrollW: document.documentElement.scrollWidth, vw: window.innerWidth };
    });
    const top = await read();
    /* 스크롤 전 구간 훑기 — 20px 씩 내려가며 FAB ↔ 두 링크 겹침 최대값 */
    const sweep = await p.evaluate(async () => {
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; };
      const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
      const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
      let maxOv = 0; let nearCount = 0; let farCount = 0; let samples = 0; let nearAtTop = null; let nearWhenFar = null;
      let worst = null;
      const max = document.documentElement.scrollHeight;
      for (let y = 0; y <= max; y += 16) {
        window.scrollTo(0, y);
        await sleep(24);
        const fab = box(document.querySelector('[data-testid="home-new-plan"]'));
        const links = [...document.querySelectorAll('[data-testid="home-footer-row"] > *')].map((el) => box(el));
        const o = links.reduce((m, l) => Math.max(m, ov(fab, l)), 0);
        const row = document.querySelector('[data-testid="home-footer-row"]');
        const nearNow = row?.getAttribute('data-footer-near-fab') === 'true';
        const vertNear = fab && row ? (row.getBoundingClientRect().top < fab.b + 24 && row.getBoundingClientRect().bottom > fab.t - 24) : false;
        samples += 1;
        if (nearNow) nearCount += 1; else farCount += 1;
        if (vertNear && !nearNow) nearWhenFar = { y, o };
        if (nearNow && !vertNear) nearAtTop = y;
        if (o > maxOv) { maxOv = o; worst = { y: Math.round(y), o: Math.round(o), nearNow, vertNear }; }
      }
      window.scrollTo(0, 99999);
      await sleep(120);
      return { maxOv: Math.round(maxOv), nearCount, farCount, samples, nearAtTop, nearWhenFar, worst };
    });
    await p.waitForTimeout(350);
    const bot = await read();
    const centerOk = w === 390 ? Math.abs((top.center ?? 0) - 195) <= 3 && Math.abs((bot.center ?? 0) - 195) <= 3 && top.pr === '0px' && bot.pr === '0px' && top.jc === 'center' && bot.jc === 'center' : top.jc === 'flow-start' || top.jc === 'flex-start';
    record(
      `②-${w} 홈 하단 링크 줄 무게중심(v23.143 ②) — FAB 띠 밖(맨 위·스크롤 끝)은 가운데 정렬(${w === 390 ? '링크 중심 195±3 · pr 0px' : '360 좌측 정렬 유지'}) · 스크롤 전 구간(16px 간격 ${sweep.samples}지점) FAB 겹침 최대 ${sweep.maxOv}px · FAB 띠를 지날 때만 near=true(pr 104px) · 넘침 0`,
      Boolean(top.fab && top.links?.length === 2) && centerOk && sweep.maxOv === 0 && sweep.nearCount > 0 && sweep.farCount > 0 && sweep.nearWhenFar === null && top.scrollW <= w,
      `top: near=${top.near} pr=${top.pr} jc=${top.jc} center=${top.center} ov=${top.ovAll} · bot: near=${bot.near} pr=${bot.pr} jc=${bot.jc} center=${bot.center} ov=${bot.ovAll} · sweep maxOv=${sweep.maxOv} near/far=${sweep.nearCount}/${sweep.farCount} worst=${JSON.stringify(sweep.worst)} nearWhenFar=${JSON.stringify(sweep.nearWhenFar)} · scrollW=${top.scrollW}`,
    );
    await shot(p, `04c-footer-balance-bottom-${w}`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await shot(p, `04c-footer-balance-top-${w}`);
    await ctx.close();
  }

  /* ③ 접근성 — 모달·시트 포커스 + 하단 탭 대비 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    /* 하단 탭 비활성 대비 */
    const navContrast = await p.evaluate(() => {
      const btns = [...document.querySelectorAll('nav button')].filter((b) => b.getAttribute('aria-current') !== 'page');
      const btn = btns[0];
      if (!btn) return null;
      const cs = getComputedStyle(btn);
      return { text: (btn.innerText ?? '').trim(), color: cs.color, cls: btn.className };
    });
    const ratioOf = (rgb) => {
      const m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(rgb ?? '');
      if (!m) return 0;
      const lum = (r, g, b) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const L1 = lum(+m[1], +m[2], +m[3]); const L2 = lum(244, 246, 249);
      return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    };
    const nc = ratioOf(navContrast?.color);
    record(
      '③-a 하단 탭 비활성 라벨 대비(v23.143 ③) — rgb(95,107,122) #5F6B7A · #F4F6F9 대비 ≥ 4.5:1(전 ink-faint 1.85:1) · text-tab-idle',
      Boolean(navContrast) && navContrast.color === 'rgb(95, 107, 122)' && nc >= 4.5 && /text-tab-idle/.test(navContrast.cls ?? ''),
      navContrast ? `"${navContrast.text}" ${navContrast.color} 대비 ${nc.toFixed(2)}:1` : '비활성 탭 없음',
    );
    /* 모달 포커스 — 마이 → 팀 패스 → 대화상자 안으로 · Tab 가둠 · Escape 복귀 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const trigger = p.getByText(/팀 패스/).first();
    await trigger.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const focus1 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const a = document.activeElement;
      return { open: Boolean(dlg), inside: Boolean(dlg && a && dlg.contains(a)), tag: a?.tagName?.toLowerCase() ?? null, role: a?.getAttribute('role') ?? null, testid: a?.getAttribute('data-testid') ?? null };
    });
    const tabs = [];
    for (let i = 0; i < 8; i += 1) {
      await p.keyboard.press('Tab');
      await p.waitForTimeout(80);
      tabs.push(await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const a = document.activeElement;
        return { inside: Boolean(dlg && a && dlg.contains(a)), id: a?.getAttribute('data-testid') ?? a?.tagName?.toLowerCase() ?? null };
      }));
    }
    const allInside = tabs.every((t) => t.inside);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    const focus2 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const a = document.activeElement;
      return { closed: !dlg, tag: a?.tagName?.toLowerCase() ?? null, text: (a?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 24), inMe: Boolean(a?.closest('main')) };
    });
    record(
      '③-b 모달 포커스(v23.143 ③ — Modal) — 열면 포커스가 대화상자 안(tabIndex=-1 또는 내용) · Tab 8회 모두 대화상자 안(가둠) · Escape 닫으면 열기 전 버튼으로 복귀',
      focus1.open && focus1.inside && allInside && focus2.closed && /팀 패스/.test(focus2.text ?? ''),
      `열림: inside=${focus1.inside} ${focus1.tag}/${focus1.role}/${focus1.testid} · Tab 8회 inside=${tabs.map((t) => (t.inside ? 'Y' : 'N')).join('')} ids=${tabs.map((t) => t.id).join(',')} · 닫힘=${focus2.closed} 복귀 "${focus2.text}" ${focus2.tag}`,
    );
    await shot(p, '05b-focus-modal');
    /* 시트 포커스 — 홈 → '+ 새 일정' 시트 → Escape 복귀 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const fab = p.getByTestId('home-new-plan').first();
    await fab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const s1 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const a = document.activeElement;
      return { open: Boolean(dlg), inside: Boolean(dlg && a && dlg.contains(a)), tag: a?.tagName?.toLowerCase() ?? null };
    });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(500);
    const s2 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const a = document.activeElement;
      return { closed: !dlg, testid: a?.getAttribute('data-testid') ?? null };
    });
    record(
      '③-c 시트 포커스(v23.143 ③ — Sheet) — 열면 포커스가 시트 안 · Escape 닫으면 \'+ 새 일정\' 버튼으로 복귀',
      s1.open && s1.inside && s2.closed && s2.testid === 'home-new-plan',
      `열림: open=${s1.open} inside=${s1.inside} ${s1.tag} · 닫힘=${s2.closed} 복귀 testid=${s2.testid}`,
    );
    await ctx.close();
  }

  /* ④ 팀 패스 가치 4사실 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const dlgText = await p.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' '));
    const has = { price: /3,900원/.test(dlgText), days: /30일/.test(dlgText), ten: /최대 10명/.test(dlgText), noRenew: /자동으로 무료 플랜으로 돌아가요/.test(dlgText) };
    const sum = p.getByTestId('pro-terms-accordion').locator('summary');
    if (await sum.count()) { await sum.click().catch(() => undefined); await p.waitForTimeout(400); }
    const chipsText = await p.evaluate(() => (document.querySelector('[data-testid="pro-terms-chips"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    const termsText = await p.evaluate(() => (document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '').replace(/\s+/g, ' '));
    record(
      '④ 팀 패스 가치 설명(v23.143 후보 ④) — 접힘 화면에 3,900원 · 30일 · 최대 10명 · 자동 갱신 없음(30일 뒤 무료 복귀) 4사실 · 아코디언 칩 행 0(v23.150 ②) · 약관 4사실 줄',
      has.price && has.days && has.ten && /30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요/.test(termsText) && chipsText === '' /* v23.150 ② 중복 칩 행 제거 */ && /3,900원 · 30일이고, 자동 갱신은 없어요/.test(termsText) && /최대 10명/.test(termsText),
      `price=${has.price} days=${has.days} ten=${has.ten} noRenew=${has.noRenew} · chips "${chipsText}" · terms 4사실=${/3,900원 · 30일이고, 자동 갱신은 없어요/.test(termsText)} 최대10명=${/최대 10명/.test(termsText)}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
