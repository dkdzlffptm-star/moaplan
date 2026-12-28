/**
 * v23.156 실측 프로브 — ① 05h 해외 상세 지도 카드 하단 길찾기 단일 진입점(중복 0 · 높이) · ② 페이월 접힘/펼침(+가치 한 줄 위치) · ③ 접근성(이름·대비) 기초 측정
 *   npm run build:demo 선행 후  node scripts/_v23152_probe.mjs [tag]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'after';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const SHOT = path.join(ROOT, 'qa-results');
mkdirSync(path.join(SHOT, 'v23152-probe'), { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, map: {}, paywall: {}, a11y: {} };

const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};

/* 접근성 기초 측정 — 이름 없는 버튼·링크, alt 없는 img, 핵심 텍스트 대비(WCAG 4.5/3.0) */
const a11yAudit = () => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return false;
    return true;
  };
  const nameOf = (el) => {
    const aria = (el.getAttribute('aria-label') ?? '').trim();
    if (aria) return aria;
    const txt = ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim();
    if (txt) return txt;
    const title = (el.getAttribute('title') ?? '').trim();
    if (title) return title;
    const imgAlt = [...el.querySelectorAll('img[alt]')].map((i) => (i.getAttribute('alt') ?? '').trim()).filter(Boolean).join(' ');
    if (imgAlt) return imgAlt;
    const svgTitle = [...el.querySelectorAll('svg title')].map((t) => (t.textContent ?? '').trim()).filter(Boolean).join(' ');
    return svgTitle;
  };
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"], input[type="checkbox"], input[type="radio"]')) {
    if (!visible(el)) continue;
    if (!nameOf(el)) {
      const r = el.getBoundingClientRect();
      unnamed.push({ tag: el.tagName, testid: el.getAttribute('data-testid'), cls: (el.className ?? '').toString().slice(0, 70), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  const imgNoAlt = [...document.querySelectorAll('img')].filter((i) => visible(i) && !i.hasAttribute('alt')).map((i) => (i.getAttribute('src') ?? '').slice(-40));
  /* 대비 계산 — 조상 배경색을 알파 합성해 추정, 그라데이션 배경·이미지 배경·작은 장식 글자는 제외 */
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c ?? '');
    if (!m) return null;
    const p = m[1].split(',').map((s) => parseFloat(s));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const bgOf = (el) => {
    let cur = el;
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    const stack = [];
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { gradient: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) stack.push(c);
      cur = cur.parentElement;
    }
    for (let i = stack.length - 1; i >= 0; i -= 1) acc = blend(stack[i], acc);
    return acc;
  };
  const lowContrast = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('p, span, li, button, a, h1, h2, h3, label, strong, em, div')) {
    if (!visible(el)) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = bgOf(el);
    if (bg.gradient) continue;
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const eff = fg.a < 1 ? blend(fg, bg) : fg;
    const r = ratio(eff, bg);
    const need = large ? 3 : 4.5;
    if (r + 0.05 < need) {
      const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').slice(0, 34);
      const key = `${txt}|${Math.round(r * 10)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lowContrast.push({ txt, r: Math.round(r * 100) / 100, need, fs, fw, color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, testid: el.getAttribute('data-testid'), cls: (el.className ?? '').toString().slice(0, 50) });
    }
  }
  return { unnamed, imgNoAlt, lowContrast: lowContrast.slice(0, 30), lowContrastCount: lowContrast.length };
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* ③ 홈 접근성 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  out.a11y.home = await p.evaluate(a11yAudit);
  await p.screenshot({ path: path.join(SHOT, 'v23152-probe', `home-${TAG}.png`) });

  /* ① 해외 상세(오사카 · 랜드마크 1탭) → 지도 카드 하단 */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (let i = 0; i < 24; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(500);
  }
  const readMapBottom = () => p.evaluate(() => {
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60), href: el.getAttribute('href') ?? null, tag: el.tagName }; };
    const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
    const imgs = [...document.querySelectorAll('[data-testid="map-google-route"]')].length;
    const ext = document.querySelectorAll('[data-testid="map-external-directions"]').length;
    const apps = [...document.querySelectorAll('[data-testid^="map-directions-app-"]')].map((a) => ({ id: a.getAttribute('data-testid'), href: a.getAttribute('href') }));
    return {
      card: card ? { h: Math.round(card.getBoundingClientRect().height) } : null,
      map: bx('[data-map-scope]'), note: bx('[data-testid="map-note"]'), metaHead: bx('[data-testid="map-meta-head"]'),
      googleRoute: bx('[data-testid="map-google-route"]'), googleCount: imgs,
      ext: bx('[data-testid="map-external-directions"]'), extCount: ext, apps,
      fallbackBlock: bx('[data-testid="map-fallback-block"]'),
      dock: bx('[data-testid="map-directions-dock"]'),
      segs: bx('[data-testid="route-map-segments-wrap"]'),
      scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
    await p.waitForTimeout(450);
    out.map[w] = await readMapBottom();
    await p.screenshot({ path: path.join(SHOT, 'v23152-probe', `map-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  out.a11y.map = await p.evaluate(a11yAudit);

  /* ② 페이월 접힘 + 펼침 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) }; };
    const dr = dialog?.getBoundingClientRect();
    return {
      dialog: dr ? { h: Math.round(dr.height) } : null,
      visTextLen: (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim().length,
      vs: bx('[data-testid="pro-vs-alt"]'), free: bx('[data-testid="pro-pass-free-box"]'), glance: bx('[data-testid="pro-compare-glance"]'),
      details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open })),
    };
  });
  out.paywall.folded390 = await readPay();
  out.a11y.paywall = await p.evaluate(a11yAudit);
  await p.screenshot({ path: path.join(SHOT, 'v23152-probe', `paywall-${TAG}-390.png`) });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  out.paywall.open390 = await readPay();
  await p.screenshot({ path: path.join(SHOT, 'v23152-probe', `paywall-open-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 700);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(SHOT, `_v23152_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 6000));
