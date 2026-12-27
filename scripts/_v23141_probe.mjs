/**
 * v23.142 전/후 실측 프로브 — 데모 빌드(dist · 4173 preview).
 *  ① 지도 화면 세로 밀도: 카드 헤더·상단 바·폴백 힌트·지도·크기 핸들·안내(map-note)·구간 칩·하단 액션 바 높이 → 지도 캔버스 비율
 *  ② 홈 하단 링크 줄 무게중심: 접힘/펼침/스크롤 끝에서 row 중심 ↔ 뷰포트 중심 오프셋, 링크 rect, FAB 겹침, paddingRight/justify
 *
 *   node scripts/_v23141_probe.mjs [suffix]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const suffix = process.argv[2] ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23141_probe_${suffix}`);
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1200);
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

const measureMap = (p) => p.evaluate(() => {
  const el = (sel) => document.querySelector(sel);
  const box = (sel) => { const e = typeof sel === 'string' ? el(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  const scope = el('[data-map-scope]');
  const card = scope?.closest('.card');
  const cardKids = card ? [...card.children].map((c) => ({ id: c.getAttribute('data-testid') ?? c.className.slice(0, 24), h: Math.round(c.getBoundingClientRect().height) })) : [];
  const header = scope?.previousElementSibling;
  const mapEl = scope?.querySelector('.leaflet-container') ?? scope?.querySelector('[class*="rounded-none"]');
  const handle = el('[data-testid="route-map-resize"]');
  const note = el('[data-testid="map-note"]');
  const noteKids = note ? [...note.children].map((c) => ({ id: c.getAttribute('data-testid') ?? c.tagName, h: Math.round(c.getBoundingClientRect().height) })) : [];
  const bar = el('.timeline-action-bar');
  const segs = el('[data-testid="route-map-segments"]');
  const mapH = mapEl ? Math.round(mapEl.getBoundingClientRect().height) : null;
  const cardH = card ? Math.round(card.getBoundingClientRect().height) : null;
  const chromeH = cardH != null && mapH != null ? cardH - mapH : null;
  return {
    cardH, mapH, chromeH, ratio: cardH && mapH ? +(mapH / cardH).toFixed(3) : null,
    header: box(header), controls: box('[data-testid="map-controls-bar"]'), fallbackHint: box('[data-testid="map-switch-fallback-hint"]'),
    map: box(mapEl), handle: box(handle), note: box(note), noteKids,
    fallbackBlock: box('[data-testid="map-fallback-block"]'), dock: box('[data-testid="map-directions-dock"]'),
    foot: box('[data-testid="map-note-footnotes"]'), apps: box('[data-testid="map-directions-apps"]'), ext: box('[data-testid="map-external-directions"]'),
    segs: box(segs), actionBar: box(bar), cardKids,
    mapHeightAttr: handle?.getAttribute('data-map-height') ?? null,
    dry: handle?.getAttribute('data-map-height-dry') ?? null,
    scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
    singleHint: box('[data-testid="map-single-place-hint"]'),
    immLabel: box('[data-testid="map-immersive-label"]'), imm: box('[data-testid="map-immersive"]'), drag: box('[data-testid="map-drag-toggle"]'),
  };
});

const measureHome = (p) => p.evaluate(() => {
  const box = (sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
  const fab = box('[data-testid="home-new-plan"]');
  const pwa = box('[data-testid="home-pwa-hint"]');
  const ft = box('[data-testid="home-store-footer"]');
  const rowEl = document.querySelector('[data-testid="home-footer-row"]');
  const row = box(rowEl);
  const kids = rowEl ? [...rowEl.children].map((c) => box(c)) : [];
  const cs = rowEl ? getComputedStyle(rowEl) : null;
  const vw = window.innerWidth;
  const links = rowEl ? [...rowEl.querySelectorAll('a,button')].map((c) => ({ ...box(c), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20) })) : [];
  // 시각 무게중심: 링크들의 좌우 끝 중간
  let center = null;
  if (links.length) center = Math.round((Math.min(...links.map((k) => k.l)) + Math.max(...links.map((k) => k.r))) / 2);
  return {
    scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, vw, scrollW: document.documentElement.scrollWidth,
    fab, pwa, ft, row, kids, links, center, vpCenter: Math.round(vw / 2), offset: center != null ? center - Math.round(vw / 2) : null,
    pr: cs?.paddingRight ?? null, pl: cs?.paddingLeft ?? null, jc: cs?.justifyContent ?? null,
    ovPwa: ov(fab, pwa), ovFt: ov(fab, ft), ovLinks: Math.max(0, ...links.map((k) => ov(fab, k))),
    gapFtFab: fab && ft ? fab.t - ft.b : null, gapLinksFab: fab && links.length ? fab.t - Math.max(...links.map((k) => k.b)) : null,
    endedOpen: document.querySelector('[data-testid="home-ended-toggle"]')?.getAttribute('aria-expanded') ?? null,
    near: fab && row ? (fab.t - row.b) : null,
  };
});

const out = { at: new Date().toISOString(), suffix, map: {}, home: {} };

try {
  /* ① 지도 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' }) ?? undefined).catch(() => undefined);
      await p.waitForTimeout(400);
      out.map[`${w}-closed`] = await measureMap(p);
      await p.screenshot({ path: path.join(OUT, `map-closed-${w}.png`) });
      const tg = p.getByTestId('map-meta-toggle').first();
      if (await tg.count()) { await tg.click().catch(() => undefined); await p.waitForTimeout(500); out.map[`${w}-open`] = await measureMap(p); await p.screenshot({ path: path.join(OUT, `map-open-${w}.png`) }); await tg.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
    await ctx.close();
  }
  /* ② 홈 하단 링크 줄 */
  {
    for (const [w, h] of [[390, 844], [360, 800]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await ctx.addInitScript(initScript);
      const p = await ctx.newPage();
      await enterGuest(p);
      // plan_seongsu 를 과거로 옮겨 '종료된 일정'을 만든다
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
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(400);
      out.home[`${w}-collapsed-top`] = await measureHome(p);
      await p.screenshot({ path: path.join(OUT, `home-${w}-collapsed-top.png`) });
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(400);
      out.home[`${w}-collapsed-bottom`] = await measureHome(p);
      await p.screenshot({ path: path.join(OUT, `home-${w}-collapsed-bottom.png`) });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      const tg = p.getByTestId('home-ended-toggle').first();
      if (await tg.count()) { await tg.click().catch(() => undefined); await p.waitForTimeout(800); }
      out.home[`${w}-expanded-top`] = await measureHome(p);
      await p.screenshot({ path: path.join(OUT, `home-${w}-expanded-top.png`) });
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(400);
      out.home[`${w}-expanded-bottom`] = await measureHome(p);
      await p.screenshot({ path: path.join(OUT, `home-${w}-expanded-bottom.png`) });
      await ctx.close();
    }
  }
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const m = out.map['390-closed'];
console.log('MAP 390 closed', JSON.stringify({ cardH: m.cardH, mapH: m.mapH, chromeH: m.chromeH, ratio: m.ratio, header: m.header?.h, controls: m.controls?.h, fallbackHint: m.fallbackHint?.h, handle: m.handle?.h, note: m.note?.h, noteKids: m.noteKids, fallbackBlock: m.fallbackBlock?.h, dock: m.dock?.h, apps: m.apps?.h, segs: m.segs?.h, actionBar: m.actionBar?.h }));
const m2 = out.map['360-closed'];
console.log('MAP 360 closed', JSON.stringify({ cardH: m2.cardH, mapH: m2.mapH, chromeH: m2.chromeH, ratio: m2.ratio, header: m2.header?.h, controls: m2.controls?.h, fallbackHint: m2.fallbackHint?.h, handle: m2.handle?.h, note: m2.note?.h, noteKids: m2.noteKids, fallbackBlock: m2.fallbackBlock?.h, dock: m2.dock?.h, apps: m2.apps?.h, segs: m2.segs?.h, actionBar: m2.actionBar?.h }));
for (const k of Object.keys(out.home)) {
  const x = out.home[k];
  console.log('HOME', k, JSON.stringify({ row: x.row, center: x.center, vpCenter: x.vpCenter, offset: x.offset, pr: x.pr, jc: x.jc, links: x.links.map((l) => [l.l, l.r, l.t, l.b]), fab: [x.fab?.l, x.fab?.r, x.fab?.t, x.fab?.b], ovLinks: x.ovLinks, ovFt: x.ovFt, ovPwa: x.ovPwa, gapLinksFab: x.gapLinksFab, near: x.near, scrollH: x.scrollH }));
}
