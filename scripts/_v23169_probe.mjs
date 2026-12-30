/** v23.169 미리 실측 — 00-home 예시 카드 2장 하단 레이아웃 · 04b 진행 점/상태/aria · 05b-320 접힌 페이월 견본·환불 접근성 (라이브 v23.169 기준) */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const SHOT = path.join(ROOT, 'qa-results', 'v23169-probe');
mkdirSync(SHOT, { recursive: true });
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
const out = {};
let token = null;
let cleanup = 'skip';
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(2400);
  token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch { return null; }
  });

  /* 1) 00-home 예시 카드 2장 레이아웃 실측 */
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => document.querySelectorAll('[data-testid="plan-card"]').length >= 1);
    if (ready) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  out.homeCards = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
    const cards = [...document.querySelectorAll('[data-testid="home-hero"], #home-example-list [data-testid="plan-card"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
    const detail = cards.map((c) => {
      const meta = c.querySelector('.mt-1\\.5.flex.flex-wrap') ?? [...c.querySelectorAll('span')].find((sp) => String(sp.className).includes('mr-[100px]'));
      const badge = c.querySelector('[data-testid="plan-example-badge"]');
      const share = c.parentElement?.querySelector('[data-testid="plan-share-quick"]');
      const h3 = c.querySelector('h3');
      const dateLine = h3?.nextElementSibling;
      const rows = [...c.querySelectorAll('div')].map((d) => ({ cls: String(d.className).slice(0, 40), ...r(d) }));
      return {
        title: (h3?.innerText ?? '').trim(), card: r(c), meta: r(meta), metaCls: meta ? String(meta.className) : null, metaText: (meta?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        badge: r(badge), share: r(share), shareParent: share?.parentElement ? r(share.parentElement) : null,
        h3: r(h3), date: r(dateLine),
        chev: r(c.querySelector('svg')?.parentElement),
        childTops: [...c.querySelectorAll('h3, p, span[data-testid="plan-example-badge"], .chip')].map((e) => ({ tag: e.tagName, tid: e.getAttribute('data-testid'), t: Math.round(e.getBoundingClientRect().top), b: Math.round(e.getBoundingClientRect().bottom), l: Math.round(e.getBoundingClientRect().left), r: Math.round(e.getBoundingClientRect().right) })).filter((e) => e.t > 0),
      };
    });
    return { scrollW: document.documentElement.scrollWidth, detail };
  });
  await p.screenshot({ path: path.join(SHOT, '00-home-390.png') });

  /* 2) 04b — 내 일정 만들기 (수동) 후 3상태 실측 */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(280);
    }
  }
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const readNudge = () => p.evaluate(() => {
    const n = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!n) return null;
    const bar = document.querySelector('[data-testid="home-guest-backup-bar"]');
    const st = document.querySelector('[data-testid="home-guest-backup-status"]');
    const cta = document.querySelector('[data-testid="home-guest-backup-cta"]');
    const dots = [...(bar?.querySelectorAll('[data-seg]') ?? [])].map((d) => ({ seg: d.getAttribute('data-seg'), bg: getComputedStyle(d).backgroundColor }));
    return { status: (st?.innerText ?? '').replace(/\s+/g, ' ').trim(), cta: (cta?.innerText ?? '').trim(), next: cta?.getAttribute('data-next'), aria: bar?.getAttribute('aria-label'), title: bar?.getAttribute('title') ?? null, btnAria: n.getAttribute('aria-label'), dots, h: Math.round(n.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth };
  });
  out.nudgeNone = await readNudge();
  await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.removeItem('moaplan.backup.confirmedAt'); });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  out.nudgeUnconfirmed = await readNudge();
  await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  out.nudgeConfirmed = await readNudge();
  await p.screenshot({ path: path.join(SHOT, '04b-confirmed-390.png') });

  /* 3) 05b-320 접힌 페이월 실측 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  out.pay320 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const hint = document.querySelector('[data-testid="pro-scroll-hint"]');
    const free = document.querySelector('[data-testid="pro-pass-free-box"]');
    const dr = dlg?.getBoundingClientRect();
    return {
      dlg: r(dlg), dlgScroll: dlg ? { sh: dlg.scrollHeight, ch: dlg.clientHeight, top: Math.round(dlg.scrollTop) } : null,
      foot: r(foot), hint: hint ? { ...r(hint), tag: hint.tagName, role: hint.getAttribute('role'), aria: hint.getAttribute('aria-label'), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), parentAriaHidden: hint.closest('[aria-hidden="true"]') ? true : false, contrast: getComputedStyle(hint).color + ' / ' + getComputedStyle(hint).backgroundColor } : null,
      acc: r(acc), sum: sum ? { ...r(sum), text: (sum.innerText ?? '').replace(/\s+/g, ' ').trim(), tag: sum.tagName, tabIndex: sum.tabIndex } : null,
      accOpen: acc?.open ?? null, free: r(free),
      visible: Boolean(dr) && Boolean(sum) && sum.getBoundingClientRect().top >= (dr?.top ?? 0) && sum.getBoundingClientRect().bottom <= (foot?.getBoundingClientRect().top ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(SHOT, '05b-320-top.png') });
  /* 320 에서 스크롤 끝까지 */
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(400);
  out.pay320Bottom = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sum = document.querySelector('[data-testid="pro-terms-accordion"] summary');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; };
    return { top: dlg ? Math.round(dlg.scrollTop) : null, sum: r(sum), foot: r(foot), hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')) };
  });
  await p.screenshot({ path: path.join(SHOT, '05b-320-bottom.png') });
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
  }
  out.cleanup = cleanup; out.errors = errors;
  writeFileSync(path.join(SHOT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 12000));
  await browser.close().catch(() => undefined);
}
