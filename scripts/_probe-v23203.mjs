/** v23.206 인라인 백업 알림 배치·겹침 실측 프로브 (데모 빌드 · 390/360) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23203-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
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
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const state = (p) => p.evaluate(() => {
  const n = document.querySelector('[data-testid="me-backup-notice"]');
  const hdr = document.querySelector('header');
  const card = document.querySelector('[data-testid="me-backup-card"]');
  const banner = document.querySelector('[data-testid="guest-save-warning"]');
  const toggle = document.querySelector('[data-testid="guest-warning-toggle"]');
  const note = document.querySelector('[data-testid="me-storage-note"]');
  const profile = document.querySelector('[data-testid="me-profile-card"]');
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  const badge = document.querySelector('[data-testid="me-last-backup"]');
  const toast = document.querySelector('[data-testid="toast"]');
  const R = (el) => { const b = el?.getBoundingClientRect(); return b ? { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) } : null; };
  let lines = [];
  if (n) {
    const span = n.querySelector('span');
    if (span) {
      const list = [];
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const txt = node.textContent ?? '';
        for (let i = 0; i < txt.length; i += 1) {
          const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
          const rc = rg.getBoundingClientRect();
          if (!rc.height) { rg.detach?.(); continue; }
          const top = Math.round(rc.top);
          let line = list.find((x) => Math.abs(x.top - top) <= 2);
          if (!line) { line = { top, text: '' }; list.push(line); }
          line.text += txt[i];
          rg.detach?.();
        }
      }
      list.sort((a, b) => a.top - b.top);
      lines = list.map((l) => l.text.replace(/\u00A0/g, ' ').trim());
    }
  }
  return {
    notice: R(n), text: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : null, lines, role: n?.getAttribute('role'), placement: n?.getAttribute('data-placement'),
    close: Boolean(document.querySelector('[data-testid="me-backup-notice-close"]')),
    raw: n?.querySelector('span')?.textContent ?? null,
    header: R(hdr), banner: R(banner), toggle: R(toggle), note: R(note), profile: R(profile), card: R(card), nav: R(nav),
    badge: badge ? (badge.innerText ?? '').trim() : null, toast: Boolean(toast),
    scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, sw: document.documentElement.scrollWidth, vw: window.innerWidth,
    btns: [...(card?.querySelectorAll('button') ?? [])].map((b) => R(b)),
  };
});
try {
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(250);
    const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    await dl;
    await p.waitForTimeout(350);
    const S = await state(p);
    await p.screenshot({ path: path.join(OUT, `notice-${w}.png`) });
    console.log(`=== ${w}`, JSON.stringify(S).slice(0, 1400));
    /* × 닫기 */
    await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
    await p.waitForTimeout(200);
    const closed = await p.evaluate(() => Boolean(document.querySelector('[data-testid="me-backup-notice"]')));
    console.log(`${w} after close → exists=${closed}`);
    /* 두 번째 백업 → 자동 숨김 시간 확인은 생략, 갱신 확인 */
    const dl2 = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    await dl2;
    await p.waitForTimeout(300);
    const S2 = await state(p);
    console.log(`${w} second → notice=${Boolean(S2.notice)} text=${S2.text}`);
    await p.waitForTimeout(5400);
    const gone = await p.evaluate(() => Boolean(document.querySelector('[data-testid="me-backup-notice"]')));
    console.log(`${w} after 5.4s → exists=${gone}`);
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
