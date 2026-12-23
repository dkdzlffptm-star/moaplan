import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23113-probe');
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
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.waitForTimeout(1300);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const R = await p.evaluate(() => {
      const el = (id) => document.querySelector(`[data-testid="${id}"]`);
      const m = (id) => {
        const x = el(id);
        if (!x) return null;
        const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
        return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), lines: Math.round(r.height / lh), sw: x.scrollWidth, cw: x.clientWidth, fs: parseFloat(cs.fontSize) };
      };
      const baseline = el('pro-free-baseline');
      const br = baseline?.getBoundingClientRect();
      return {
        pos: m('pro-positioning'), now: m('pro-status-now'), launch: m('pro-status-launch'), nowRow: m('pro-status-now-row'), baseline: m('pro-free-baseline'),
        baselineKids: baseline ? [...baseline.children].map((c) => ({ tag: c.tagName, cls: c.className, h: Math.round(c.getBoundingClientRect().height) })) : [],
        option: m('pro-option-team'), optionH: el('pro-option-team')?.getBoundingClientRect().height,
        glance: m('pro-compare-glance'), cta: m('pro-trial-start'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log(`\n=== ${w}x${h} ===`);
    console.log(JSON.stringify(R, null, 1));
    await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* accordion open shot */
  const pass2 = p.getByText(/팀 패스/).first();
  if (await pass2.count()) { await pass2.click().catch(() => undefined); await p.waitForTimeout(1200); }
  await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, 'paywall-390-accordion.png') });
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
