import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* */ } });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1500);
  const S = await p.evaluate(() => {
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    const st = raw ? JSON.parse(raw) : null;
    const sess = localStorage.getItem('moaplan.demo.session.v1');
    if (!st) return { keys: Object.keys(localStorage), raw: raw?.slice(0, 300) };
    const plan = st.plans?.[0];
    const items = (st.items ?? []).filter((i) => i.plan_id === plan?.id);
    const trim = (o) => { if (!o) return o; const c = { ...o }; for (const k of Object.keys(c)) if (typeof c[k] === 'string' && c[k].length > 120) c[k] = c[k].slice(0, 40) + '…'; return c; }; return { itemKeys: items[0] ? Object.keys(items[0]) : null, item0: trim(items[0]), item1: trim(items[1]), itemDay2: trim(items[5]), member0: st.members?.[0], members: (st.members ?? []).filter((m) => m.plan_id === plan?.id), planId: plan?.id, planOwner: plan?.owner_id, sessions: sess, n: { plans: st.plans?.length, items: st.items?.length } };
  });
  console.log(JSON.stringify(S).slice(0, 4000));
} finally { await browser.close(); await server.close().catch(() => undefined); }
