/**
 * v23.206 임시 계측 프로브 — ① 3회째 백업 알림 띠 2줄(48px) ② 탭바 위 스크롤 페이드 + 닉네임 카드 경계
 * ③ 복원 실패 원인별 인라인 경고(me-restore-error) 7종.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23206-probe');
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
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
const noticeInfo = (p) => p.evaluate(() => {
  const n = document.querySelector('[data-testid="me-backup-notice"]');
  if (!n) return null;
  const card = document.querySelector('[data-testid="me-backup-card"]');
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  const fade = document.querySelector('[data-testid="nav-scroll-fade"]');
  const nr = n.getBoundingClientRect();
  const cr = card?.getBoundingClientRect();
  const nv = nav?.getBoundingClientRect();
  const fr = fade?.getBoundingClientRect();
  const span = n.querySelector('span.flex-1');
  const lines = [];
  if (span) {
    const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const txt = node.textContent ?? '';
      for (let i = 0; i < txt.length; i += 1) {
        const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
        const rc = rg.getBoundingClientRect();
        if (!rc.height) { rg.detach?.(); continue; }
        const top = Math.round(rc.top);
        let line = lines.find((x) => Math.abs(x.top - top) <= 2);
        if (!line) { line = { top, text: '' }; lines.push(line); }
        line.text += txt[i];
        rg.detach?.();
      }
    }
  }
  lines.sort((a, b) => a.top - b.top);
  const nick = [...document.querySelectorAll('h2, h3, p, span')].find((el) => (el.innerText ?? '').trim() === '닉네임');
  const nr2 = nick ? nick.getBoundingClientRect() : null;
  return {
    count: n.getAttribute('data-backup-count'), h: Math.round(nr.height), top: Math.round(nr.top), bottom: Math.round(nr.bottom),
    lines: lines.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
    cardBottom: cr ? Math.round(cr.bottom) : null, navTop: nv ? Math.round(nv.top) : null,
    fade: fr ? { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height), bg: getComputedStyle(fade).backgroundImage.slice(0, 80), pe: getComputedStyle(fade).pointerEvents } : null,
    nick: nr2 ? { top: Math.round(nr2.top), bottom: Math.round(nr2.bottom), clipped: Math.round(nr2.bottom) > (nv ? nv.top : 0) } : null,
    sw: document.documentElement.scrollWidth,
  };
});
const results = [];
try {
  /* 390 */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  results.push(['390-top-no-notice', await noticeInfo(p)]);
  await p.screenshot({ path: path.join(OUT, '390-top.png') });
  /* 3 backups */
  for (let k = 1; k <= 3; k += 1) {
    const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    await dl;
    await p.waitForTimeout(350);
    results.push([`390-backup-${k}`, await noticeInfo(p)]);
    if (k === 3) await p.screenshot({ path: path.join(OUT, '390-backup3.png') });
  }
  /* restore failures */
  const files = {
    'broken.json': '{"app":"moaplan","data": {"plans": [ ',
    'foreign.json': JSON.stringify({ app: 'other-app', data: { plans: [] } }),
    'newer.json': JSON.stringify({ app: 'moaplan', version: '9.9.9', exported_at: '2027-01-03T00:00:00.000Z', data: { plans: [], boards: [], saved_places: [] } }),
    'baddata.json': JSON.stringify({ app: 'moaplan', version: '0.8.206', data: { plans: [{ plan: { id: 3 }, items: 'x' }] } }),
    'empty.json': JSON.stringify({ app: 'moaplan', version: '0.8.206', items: {}, data: { plans: [], boards: [], saved_places: [] } }),
    'invalid.json': JSON.stringify({ hello: 'world' }),
  };
  const R = {};
  for (const [name, body] of Object.entries(files)) {
    const fp = path.join(OUT, name);
    writeFileSync(fp, body);
    await p.locator('input[type="file"]').setInputFiles(fp).catch(() => undefined);
    await p.waitForTimeout(600);
    R[name] = await p.evaluate(() => {
      const a = document.querySelector('[data-testid="me-restore-error"]');
      if (!a) return { found: false, toast: document.querySelector('[data-testid="toast"]')?.innerText ?? null };
      const r = a.getBoundingClientRect();
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const cr = card?.getBoundingClientRect();
      return {
        found: true, code: a.getAttribute('data-error-code'), role: a.getAttribute('role'),
        title: a.querySelector('[data-testid="me-restore-error-title"]')?.innerText,
        body: a.querySelector('[data-testid="me-restore-error-body"]')?.innerText,
        safe: a.querySelector('[data-testid="me-restore-error-safe"]')?.innerText,
        file: a.querySelector('[data-testid="me-restore-error-file"]')?.innerText,
        close: Boolean(a.querySelector('[data-testid="me-restore-error-close"]')),
        top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height),
        aboveCard: cr ? r.bottom <= cr.top : null, sw: document.documentElement.scrollWidth,
        toast: document.querySelector('[data-testid="toast"]')?.innerText ?? null,
        modal: Boolean(document.querySelector('[data-testid="restore-preview"]')),
      };
    });
    if (name === 'broken.json') await p.screenshot({ path: path.join(OUT, '390-restore-error-broken.png') });
  }
  results.push(['390-restore-errors', R]);
  await p.getByTestId('me-restore-error-close').click().catch(() => undefined);
  await p.waitForTimeout(200);
  results.push(['390-error-closed', await p.evaluate(() => Boolean(document.querySelector('[data-testid="me-restore-error"]')))]);
  await ctx.close();

  /* 360 */
  const ctx3 = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx3.addInitScript(initScript);
  const p3 = await ctx3.newPage();
  await enterGuest(p3);
  await p3.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p3.waitForTimeout(1200);
  results.push(['360-top-no-notice', await noticeInfo(p3)]);
  await p3.screenshot({ path: path.join(OUT, '360-top.png') });
  for (let k = 1; k <= 3; k += 1) {
    const dl = p3.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p3.getByTestId('me-backup-export').first().click().catch(() => undefined);
    await dl;
    await p3.waitForTimeout(350);
    results.push([`360-backup-${k}`, await noticeInfo(p3)]);
    if (k === 3) await p3.screenshot({ path: path.join(OUT, '360-backup3.png') });
  }
  await ctx3.close();
} catch (e) {
  results.push(['ERROR', String(e).slice(0, 400)]);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
for (const [k, v] of results) console.log(k, JSON.stringify(v));
