/**
 * v23.142 ③ — 접근성 자동 감사 1바퀴 (무료 Playwright 직접 감사 · 외부 도구 없음).
 * 주요 화면(홈·일정 타임라인·지도·페이월·마이) + 모달에서
 *   A) 아이콘 전용 버튼/링크의 접근 가능한 이름(aria-label/labelledby/title/img alt)
 *   B) 본문 텍스트 색 대비 (WCAG 4.5:1 · 큰 글자 3:1 · 그라데이션 배경은 별도 표기)
 *   C) 모달 포커스 이동(열면 대화상자 안으로) · 닫기(Escape) 뒤 포커스 복귀
 * 를 실측해 출력한다.
 *
 *   npm run build:demo && node scripts/_v23141_a11y_audit.mjs [outSuffix]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const suffix = process.argv[2] ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23141_a11y_${suffix}`);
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

const auditPage = (p) => p.evaluate(() => {
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c ?? '');
    if (!m) return null;
    const v = m[1].split(',').map((x) => parseFloat(x));
    return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 };
  };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = ({ r, g, b }) => {
    const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrast = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    if (el.closest('.sr-only')) return false;
    return true;
  };
  const nameOf = (el) => {
    const label = (el.getAttribute('aria-label') ?? '').trim();
    if (label) return label;
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim(); if (t) return t; }
    const txt = (el.innerText ?? '').trim();
    if (txt) return txt.slice(0, 40);
    const title = (el.getAttribute('title') ?? '').trim();
    if (title) return title;
    const img = el.querySelector('img[alt]');
    if (img && img.getAttribute('alt').trim()) return img.getAttribute('alt').trim();
    const hidden = [...el.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label')).filter(Boolean);
    if (hidden.length) return hidden.join(' ');
    return '';
  };

  /* A) 아이콘 전용 버튼·링크 이름 없음 */
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="switch"], input[type="checkbox"], input[type="radio"]')) {
    if (!visible(el)) continue;
    const nm = nameOf(el);
    const textish = (el.innerText ?? '').trim();
    if (!nm) unnamed.push({ tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') ?? '', cls: (el.className ?? '').toString().slice(0, 60), html: el.outerHTML.slice(0, 120) });
    else if (!textish && nm.length < 2) unnamed.push({ tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') ?? '', cls: String(el.className).slice(0, 60), html: el.outerHTML.slice(0, 120), why: 'name<2' });
  }

  /* B) 텍스트 대비 */
  const low = [];
  const seen = new Set();
  const all = [...document.querySelectorAll('body *')];
  for (const el of all) {
    if (el.closest('.sr-only') || el.closest('[aria-hidden="true"]')) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize); const fw = parseInt(cs.fontWeight, 10) || 400;
    const fgRaw = parse(cs.color); if (!fgRaw) continue;
    let bg = { r: 255, g: 255, b: 255, a: 1 }; let grad = false;
    let node = el;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== 'none' && /gradient/.test(s.backgroundImage)) grad = true;
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { bg = c.a >= 0.999 ? c : over(c, bg); if (c.a >= 0.999) break; }
      node = node.parentElement;
    }
    const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
    const ratio = contrast(fg, bg);
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const need = large ? 3 : 4.5;
    if (ratio + 0.05 < need) {
      const key = `${Math.round(ratio * 100)}|${cs.color}|${fs}|${(el.innerText ?? '').trim().slice(0, 24)}`;
      if (seen.has(key)) continue; seen.add(key);
      low.push({ ratio: +ratio.toFixed(2), need, fs, fw, color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, grad, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 46), testid: el.getAttribute('data-testid') ?? '', tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 70) });
    }
  }
  low.sort((a, b) => a.ratio - b.ratio);
  return { unnamed, low: low.slice(0, 40), lowCount: low.length, counts: { interactive: document.querySelectorAll('button, a[href], [role="button"], [role="switch"]').length } };
});

const out = { at: new Date().toISOString(), suffix, screens: {}, modal: null };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1200);
  out.screens.home = await auditPage(p);

  /* 일정 — 타임라인 */
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  out.screens.planTimeline = await auditPage(p);

  /* 지도 탭 */
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  out.screens.planMap = await auditPage(p);

  /* 마이 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  out.screens.me = await auditPage(p);

  /* 페이월(모달) + 포커스 이동·복귀 */
  const trigger = p.getByText(/팀 패스/).first();
  if (await trigger.count()) { await trigger.click().catch(() => undefined); await p.waitForTimeout(1300); }
  const dialogOpen = await p.evaluate(() => Boolean(document.querySelector('[role="dialog"]')));
  out.screens.paywall = await auditPage(p);
  const focusIn = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const a = document.activeElement;
    return { open: Boolean(dlg), active: a ? `${a.tagName.toLowerCase()}[${a.getAttribute('data-testid') ?? (a.innerText ?? '').trim().slice(0, 20)}]` : null, inside: Boolean(dlg && a && dlg.contains(a) && a !== dlg) };
  });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  const afterClose = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const a = document.activeElement;
    return { stillOpen: Boolean(dlg), active: a ? `${a.tagName.toLowerCase()}[${a.getAttribute('data-testid') ?? (a.innerText ?? '').trim().slice(0, 24)}]` : null };
  });
  out.modal = { dialogOpen, focusIn, afterClose };
  out.errors = errors;
  await ctx.close();
} finally {
  writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
for (const [name, r] of Object.entries(out.screens)) {
  console.log(`\n== ${name} · interactive ${r.counts.interactive} · unnamed ${r.unnamed.length} · lowContrast ${r.lowCount}`);
  for (const u of r.unnamed.slice(0, 12)) console.log('  UNNAMED', JSON.stringify(u));
  for (const l of r.low.slice(0, 12)) console.log('  LOW', JSON.stringify(l));
}
console.log('\nMODAL', JSON.stringify(out.modal));
console.log('ERRORS', out.errors?.length ?? 0);
