/**
 * v23.146 작업용 임시 프로브 — 타임라인 상단 안내·카드 출처 줄·복원 시트·검색 0건/실패 화면 실측.
 *   node scripts/_v23146_probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23146-probe');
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
  await p.waitForTimeout(900);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(180);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};

try {
  /* A. 타임라인 (성수동 국내 · 오사카 해외) */
  for (const [label, re] of [['seongsu', /성수동/], ['osaka', /오사카/]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    const card = p.getByRole('button', { name: re }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2000); }
    const m = await p.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35))) }; };
      const items = [...document.querySelectorAll('[data-item-id]')].map((el) => ({ h: Math.round(el.getBoundingClientRect().height), hasSrc: Boolean(el.querySelector('[data-testid="item-data-source"]')), srcText: el.querySelector('[data-testid="item-data-source"]')?.innerText.replace(/\s+/g, ' ').trim() ?? null }));
      return { summary: box(q('[data-testid="timeline-summary"]')), note: box(q('[data-testid="timeline-data-note"]')), noteFull: q('[data-testid="timeline-data-note"]')?.innerText ?? null, items, scrollW: document.documentElement.scrollWidth };
    });
    console.log(`\n[A-${label}]`, JSON.stringify(m));
    await shot(p, `A-${label}-390`);
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(400);
    const m360 = await p.evaluate(() => { const el = document.querySelector('[data-testid="timeline-data-note"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35))), sw: el.scrollWidth, cw: el.clientWidth, scrollW: document.documentElement.scrollWidth }; });
    console.log(`[A-${label}-360]`, JSON.stringify(m360));
    await shot(p, `A-${label}-360`);
    await ctx.close();
  }

  /* B. 복원 안내 시트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const g = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35))) }; };
      return { dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        body: one('guest-restore-body'), steps: one('guest-restore-steps'), check: one('guest-restore-check'), file: one('guest-restore-file'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), later: one('guest-restore-later'),
        items: [...document.querySelectorAll('[data-testid="guest-restore-howto"] li')].map((li) => ({ text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height) })) };
    });
    console.log('\n[B-restore]', JSON.stringify(g));
    await shot(p, 'B-restore-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(400);
    const g360 = await p.evaluate(() => { const prompt = document.querySelector('[data-testid="guest-restore-prompt"]'); const dlg = prompt?.closest('[role="dialog"]'); return dlg ? { dlgH: Math.round(dlg.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth } : null; });
    console.log('[B-restore-360]', JSON.stringify(g360));
    await shot(p, 'B-restore-360');
    await ctx.close();
  }

  /* C. 장소 검색 0건 · 오프라인 실패 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    const card = p.getByRole('button', { name: /성수동/ }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2200); }
    const add = p.getByTestId('timeline-add-place').first();
    if (await add.count()) { await add.click().catch(() => undefined); await p.waitForTimeout(700); }
    const searchInp = p.getByTestId('place-search-input').first();
    if (await searchInp.count()) {
      await searchInp.fill('ㅋㅋㅋ없는장소').catch(() => undefined);
      await p.waitForTimeout(6000);
      await shot(p, 'C-search-empty-390');
      const t = await p.evaluate(() => ({ body: document.body.innerText.slice(0, 900), noRes: Boolean(document.querySelector('[data-testid="place-no-results"]')), remote: Boolean(document.querySelector('[data-testid="place-remote-results"]')), more: Boolean(document.querySelector('[data-testid="place-more-input-toggle"]')), scrollW: document.documentElement.scrollWidth }));
      console.log('\n[C-empty]', JSON.stringify(t).slice(0, 1500));
    } else {
      console.log('\n[C] search input not found', await p.evaluate(() => document.body.innerText.slice(0, 400)));
    }
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    const card = p.getByRole('button', { name: /성수동/ }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2200); }
    const add = p.getByTestId('timeline-add-place').first();
    if (await add.count()) { await add.click().catch(() => undefined); await p.waitForTimeout(700); }
    await ctx.setOffline(true).catch(() => undefined);
    const searchInp = p.getByTestId('place-search-input').first();
    if (await searchInp.count()) {
      await searchInp.fill('성수 카페').catch(() => undefined);
      await p.waitForTimeout(5000);
      await shot(p, 'C-search-offline-390');
      const t = await p.evaluate(() => ({ noRes: Boolean(document.querySelector('[data-testid="place-no-results"]')), remoteSource: document.querySelector('[data-testid="place-remote-source"]')?.innerText ?? null, buttons: [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().top > 300).slice(0, 12).map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)) }));
      console.log('\n[C-offline]', JSON.stringify(t).slice(0, 1200));
    }
    await ctx.close();
  }
} catch (e) {
  console.error('PROBE ERROR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
