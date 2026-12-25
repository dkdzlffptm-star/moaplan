/** v23.132 사전 측정 — 둘째 일정 토스트 ↔ AI 코스 버튼·하단 칩 / 360 준비물 탭 제목 / 배지 줄 실측(데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23128_probe');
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
const init = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(init);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
    await p.waitForTimeout(1200);
    const makePlan = async () => {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(900);
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1000);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(800); }
      else if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(700); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
      await p.waitForTimeout(700);
      return p.evaluate(() => {
        const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const t = document.querySelector('[data-testid="toast"]');
        const tr = t?.getBoundingClientRect();
        const ai = bx('[data-testid="empty-ai-fill"]');
        const q = bx('[data-testid="empty-quick-fill"]');
        const inv = bx('[data-testid="empty-invite-chip"]');
        const poll = bx('[data-testid="empty-poll-chip"]');
        const title = bx('header h1');
        const hdr = bx('header');
        const tab = bx('nav');
        return {
          text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          toast: tr ? { top: Math.round(tr.top), bottom: Math.round(tr.bottom), h: Math.round(tr.height), fs: getComputedStyle(t).fontSize, lh: getComputedStyle(t).lineHeight, padT: getComputedStyle(t).paddingTop } : null,
          ai, q, inv, poll, title, hdr, tab,
          titleText: document.querySelector('header h1')?.innerText,
          titleLH: document.querySelector('header h1') ? getComputedStyle(document.querySelector('header h1')).lineHeight : null,
          titleFS: document.querySelector('header h1') ? getComputedStyle(document.querySelector('header h1')).fontSize : null,
        };
      });
    };
    const first = await makePlan();
    await p.waitForTimeout(4900);
    const second = await makePlan();
    await p.screenshot({ path: path.join(OUT, `nudge-${w}.png`) });
    console.log(`\n[NUDGE ${w}] first:`, JSON.stringify(first));
    console.log(`[NUDGE ${w}] second:`, JSON.stringify(second));
    await ctx.close();
  }
} finally {
  await browser.close();
  if (server) await server.close();
}
