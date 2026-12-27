/**
 * v23.149 실측 프로브 — ① 상세 상단 접이식 데이터 안내(요약 카드 안 ⓘ) 전/후 높이 · ② 페이월 아코디언 다이어트 전/후.
 *   npm run build:demo 선행(또는 기존 dist) 후  node scripts/_v23149_measure.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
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
const out = { at: new Date().toISOString(), detail: {}, noteOpen: {}, paywall: {} };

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

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* ① 상세 화면 상단 레이어 실측 — 접힘(기본) → ⓘ 펼침 */
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 20; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(600);
  const readDetail = () => p.evaluate(() => {
    const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const noteEl = document.querySelector('[data-testid="timeline-data-note"]');
    const ncs = noteEl ? getComputedStyle(noteEl) : null;
    const nr = noteEl?.getBoundingClientRect();
    const tl = document.querySelector('[data-item-id]');
    return {
      header: box('header'),
      dayStrip: box('[data-testid="plan-tab-all"]'),
      strip: box('[data-testid="guest-first-save-strip"]'),
      summary: box('[data-testid="timeline-summary"]'),
      toggle: box('[data-testid="timeline-data-note-toggle"]'),
      toggleHit: (() => { const t = document.querySelector('[data-testid="timeline-data-note-toggle"]'); if (!t) return null; const r = t.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(hit && (t === hit || t.contains(hit))); })(),
      toggleAria: document.querySelector('[data-testid="timeline-data-note-toggle"]')?.getAttribute('aria-expanded') ?? null,
      note: nr ? { t: Math.round(nr.top), b: Math.round(nr.bottom), h: Math.round(nr.height), text: (noteEl.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(ncs.fontSize), color: ncs.color, lines: Math.max(1, Math.round(nr.height / (parseFloat(ncs.lineHeight) || 15))), inSummary: Boolean(noteEl.closest('[data-testid="timeline-summary"]')), svg: Boolean(noteEl.querySelector('svg')) } : null,
      firstTimeline: tl ? Math.round(tl.getBoundingClientRect().top) : null,
      scrollW: document.documentElement.scrollWidth,
      vh: window.innerHeight,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    out.detail[w] = await readDetail();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23149-measure-detail-${w}.png`) });
  }
  /* ⓘ 펼침 — 390 · 360 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.getByTestId('timeline-data-note-toggle').click().catch(() => undefined);
  await p.waitForTimeout(450);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    out.noteOpen[w] = await readDetail();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23149-measure-detail-note-open-${w}.png`) });
  }
  await p.getByTestId('timeline-data-note-toggle').click().catch(() => undefined);
  await p.waitForTimeout(350);

  /* ② 페이월 아코디언 — 펼침 상태 실측(390 · 360) */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByRole('button', { name: /팀 패스|무료로 시작|패스/ }).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1300); }
  if (!(await p.locator('[role="dialog"]').count())) {
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
  }
  const sumToggle = p.locator('[data-testid="pro-terms-accordion"] summary').first();
  if (await sumToggle.count()) {
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
    await p.waitForTimeout(350);
    out.paywall[w] = await p.evaluate(() => {
      const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
      if (!acc) return null;
      const r = acc.getBoundingClientRect();
      const groups = [...acc.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => ({ id: el.getAttribute('data-testid'), h: Math.round(el.getBoundingClientRect().height), li: el.querySelectorAll('li').length, strong: el.querySelectorAll('strong').length }));
      const liStrong = [...acc.querySelectorAll('li strong')].map((s) => ({ text: (s.textContent ?? '').trim(), weight: getComputedStyle(s).fontWeight, fs: parseFloat(getComputedStyle(s).fontSize) }));
      return {
        open: acc.hasAttribute('open'), h: Math.round(r.height), chips: document.querySelectorAll('[data-testid="pro-terms-chips"]').length,
        summary: (acc.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        liCount: acc.querySelectorAll('li').length, groups, liStrong,
        text: (acc.innerText ?? '').replace(/\s+/g, ' ').trim().length, scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23149-measure-paywall-${w}.png`) });
  }
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 500);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', '_v23149_measure.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
