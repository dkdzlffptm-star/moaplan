/**
 * v23.142 실측 프로브 — 데모 빌드(dist · 4173 preview).
 *  ① 색 토큰: text-ink-faint / text-ink-mute 를 쓰는 보이는 캡션의 계산 색·배경·대비, 페이지별 최소 대비
 *  ② 구간 칩 가로 스크롤 발견성: 페이드(data-visible)·첫 방문 힌트·탭 뒤 스크롤·기억(moaplan.routeSegHint.v1)·행 높이 45 유지
 *  ③ 지도 높이 저장값 변형: moaplan.mapHeight.route = 200 / 420 / 9999 / 50 / 'abc' → 로드 클램프, 드래그·키보드 상한, 초기화
 *  ④ '크게 보기' 진입 강조: 라벨·버튼 계산 색(전 ink-soft → brand-700) · 몰입 토글 높이
 *
 *   node scripts/_v23142_probe.mjs [suffix]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const suffix = process.argv[2] ?? 'after';
const OUT = path.join(ROOT, 'qa-results', `_v23142_probe_${suffix}`);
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
  await p.waitForTimeout(1000);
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
  await p.waitForTimeout(700);
};

const out = { at: new Date().toISOString(), suffix, colors: {}, segs: {}, height: {}, immersive: {} };

const contrastAudit = (p) => p.evaluate(() => {
  const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); if (!m) return null; const v = m[1].split(',').map((x) => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const cr = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const rows = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.sr-only')) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    const cls = String(el.className ?? '');
    const tok = /text-ink-faint/.test(cls) ? 'faint' : /text-ink-mute/.test(cls) ? 'mute' : null;
    if (!tok) continue;
    const fgRaw = parse(cs.color); if (!fgRaw) continue;
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    let node = el;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { bg = c.a >= 0.999 ? c : over(c, bg); if (c.a >= 0.999) break; }
      node = node.parentElement;
    }
    const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
    rows.push({ tok, ratio: +cr(fg, bg).toFixed(2), color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 28) });
  }
  const minBy = {};
  for (const t of ['faint', 'mute']) {
    const rs = rows.filter((x) => x.tok === t);
    minBy[t] = rs.length ? { n: rs.length, min: Math.min(...rs.map((x) => x.ratio)), worst: rs.sort((a, b) => a.ratio - b.ratio)[0] } : null;
  }
  return { minBy, sample: rows.slice(0, 6) };
});

const mapMeasure = (p) => p.evaluate(() => {
  const box = (sel) => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  const segs = document.querySelector('[data-testid="route-map-segments"]');
  const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
  const hint = document.querySelector('[data-testid="route-map-segments-hint"]');
  const handle = document.querySelector('[data-testid="route-map-resize"]');
  const mapEl = document.querySelector('[data-map-scope] .leaflet-container') ?? document.querySelector('[data-map-scope] [class*="rounded-none"]');
  const fcs = fade ? getComputedStyle(fade) : null;
  const immBtn = document.querySelector('[data-testid="map-immersive"]');
  const immLabel = document.querySelector('[data-testid="map-immersive-label"]');
  return {
    segs: segs ? { ...box(segs), sw: segs.scrollWidth, cw: segs.clientWidth, sl: Math.round(segs.scrollLeft), more: segs.getAttribute('data-seg-more') } : null,
    fade: fade ? { ...box(fade), opacity: fcs?.opacity, visible: fade.getAttribute('data-visible'), bg: fcs?.backgroundImage?.slice(0, 60), pe: fcs?.pointerEvents } : null,
    hint: hint ? { ...box(hint), text: (hint.innerText ?? '').trim(), color: getComputedStyle(hint).color, fs: parseFloat(getComputedStyle(hint).fontSize) } : null,
    handle: handle ? { h: box(handle).h, attr: handle.getAttribute('data-map-height'), vmin: handle.getAttribute('aria-valuemin'), vmax: handle.getAttribute('aria-valuemax'), vnow: handle.getAttribute('aria-valuenow') } : null,
    mapH: mapEl ? Math.round(mapEl.getBoundingClientRect().height) : null,
    imm: immBtn ? { w: box(immBtn).w, h: box(immBtn).h, bg: getComputedStyle(immBtn).backgroundColor, color: getComputedStyle(immBtn).color, border: getComputedStyle(immBtn).borderColor, pressed: immBtn.getAttribute('aria-pressed') } : null,
    immLabel: immLabel ? { text: (immLabel.innerText ?? '').trim(), color: getComputedStyle(immLabel).color, visible: box(immLabel).w > 0 } : null,
    scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
  };
});

try {
  /* ① 색 토큰 대비 — 홈 · 일정 타임라인 · 지도 · 마이 · 페이월 */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await enterGuest(p);
  out.colors.home = await contrastAudit(p);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2200); }
  out.colors.planTimeline = await contrastAudit(p);
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(500);
  out.colors.planMap = await contrastAudit(p);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  out.colors.me = await contrastAudit(p);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  out.colors.paywall = await contrastAudit(p);
  await p.keyboard.press('Escape').catch(() => undefined);
  await ctx.close();

  /* ② 구간 칩 페이드·힌트 (첫 방문 → 탭 → 스크롤 → 새로고침) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c2.addInitScript(initScript);
    const q = await c2.newPage();
    q.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await enterGuest(q);
    await openSampleMap(q);
    await q.waitForTimeout(500);
    const first = await mapMeasure(q);
    await q.screenshot({ path: path.join(OUT, `segs-first-${w}.png`) });
    if (first.hint) {
      await q.getByTestId('route-map-segments-hint').click().catch(() => undefined);
      await q.waitForTimeout(700);
    }
    const afterTap = await mapMeasure(q);
    await q.screenshot({ path: path.join(OUT, `segs-after-tap-${w}.png`) });
    const stored = await q.evaluate(() => localStorage.getItem('moaplan.routeSegHint.v1'));
    /* 맨 끝까지 밀면 페이드가 사라진다 */
    await q.evaluate(() => { const s = document.querySelector('[data-testid="route-map-segments"]'); if (s) s.scrollLeft = 9999; });
    await q.waitForTimeout(400);
    const atEnd = await mapMeasure(q);
    await q.screenshot({ path: path.join(OUT, `segs-end-${w}.png`) });
    await q.reload({ waitUntil: 'networkidle' });
    await q.waitForTimeout(1600);
    await openSampleMap(q);
    const revisit = await mapMeasure(q);
    out.segs[w] = { first, afterTap, atEnd, revisit, stored };
    await c2.close();
  }

  /* ③ 지도 높이 저장값 변형 */
  {
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c3.addInitScript(initScript);
    const q = await c3.newPage();
    q.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await enterGuest(q);
    for (const saved of ['200', '420', '9999', '50', 'abc']) {
      await q.evaluate((v) => localStorage.setItem('moaplan.mapHeight.route', v), saved);
      await q.reload({ waitUntil: 'networkidle' });
      await q.waitForTimeout(1500);
      await openSampleMap(q);
      const m = await mapMeasure(q);
      out.height[`saved_${saved}`] = { attr: m.handle?.attr, mapH: m.mapH, scrollW: m.scrollW };
    }
    /* 드래그 상한: 핸들을 아래로 크게 끌어도 640(또는 화면 82%)을 넘지 않는다 */
    await q.evaluate(() => localStorage.setItem('moaplan.mapHeight.route', '300'));
    await q.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await q.waitForTimeout(1600);
    await openSampleMap(q);
    const hb = (await mapMeasure(q)).handle;
    const hb2 = hb;
    if (hb2) {
      await q.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
      await q.waitForTimeout(300);
      const el = await q.getByTestId('route-map-resize').boundingBox();
      if (el) {
        await q.mouse.move(el.x + el.width / 2, el.y + el.height / 2);
        await q.mouse.down();
        await q.mouse.move(el.x + el.width / 2, el.y + el.height / 2 + 500, { steps: 12 });
        await q.mouse.up();
        await q.waitForTimeout(400);
      }
    }
    const afterDrag = await mapMeasure(q);
    /* 한 번 더 크게 끌어 640 상한 확인 */
    await q.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
    await q.waitForTimeout(300);
    const el2 = await q.getByTestId('route-map-resize').boundingBox();
    if (el2) {
      await q.mouse.move(el2.x + el2.width / 2, el2.y + el2.height / 2);
      await q.mouse.down();
      await q.mouse.move(el2.x + el2.width / 2, el2.y + el2.height / 2 + 600, { steps: 12 });
      await q.mouse.up();
      await q.waitForTimeout(400);
    }
    const afterDragMax = await mapMeasure(q);
    /* 키보드 ↑/↓ */
    await q.getByTestId('route-map-resize').focus().catch(() => undefined);
    await q.keyboard.press('ArrowDown');
    await q.waitForTimeout(250);
    const afterKeyDown = await mapMeasure(q);
    await q.keyboard.press('ArrowUp');
    await q.waitForTimeout(250);
    const afterKeyUp = await mapMeasure(q);
    /* 더블클릭 초기화 → 300 */
    await q.getByTestId('route-map-resize').dblclick({ timeout: 5000 }).catch(() => undefined);
    await q.waitForTimeout(500);
    const afterReset = await mapMeasure(q);
    out.height.dragStart = hb2; out.height.afterDrag = afterDrag.handle; out.height.afterDragMax = afterDragMax.handle; out.height.afterKeyDown = afterKeyDown.handle; out.height.afterKeyUp = afterKeyUp.handle; out.height.afterReset = afterReset.handle;
    out.height.storedAfter = await q.evaluate(() => localStorage.getItem('moaplan.mapHeight.route'));

    await c3.close();
  }

  /* ④ 크게 보기 진입 강조 — 새 컨텍스트에서 깨끗하게(토스트·긴 스크롤 영향 없음) */
  {
    const c4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c4.addInitScript(initScript);
    const q = await c4.newPage();
    q.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await enterGuest(q);
    await openSampleMap(q);
    await q.waitForTimeout(400);
    const m0 = await mapMeasure(q);
    await q.screenshot({ path: path.join(OUT, 'immersive-off-390.png') });
    await q.getByTestId('map-immersive').click({ timeout: 5000 }).catch((e) => errors.push('imm click: ' + String(e?.message ?? e).slice(0, 120)));
    await q.waitForTimeout(1000);
    const m1 = await mapMeasure(q);
    await q.screenshot({ path: path.join(OUT, 'immersive-on-390.png') });
    await q.getByTestId('map-immersive').click({ timeout: 5000 }).catch(() => undefined);
    await q.waitForTimeout(700);
    const m2 = await mapMeasure(q);
    out.immersive = { before: { imm: m0.imm, label: m0.immLabel }, on: { imm: m1.imm, mapH: m1.mapH, label: m1.immLabel }, off: { imm: m2.imm, mapH: m2.mapH } };
    await c4.close();
  }
  out.errors = errors;
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
