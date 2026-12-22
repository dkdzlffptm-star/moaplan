/** v23.110 로컬 실측 프로브 — 360 오사카 카드 배지 줄바꿈 · 모달 딤(오버레이 배경) 값 (390/360) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
process.env.LD_LIBRARY_PATH = [...[sysroot, ...deps].filter((d) => existsSync(d)), String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const OUT = path.join(process.cwd(), 'qa-results', 'v23107-probe');
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.PROBE_PORT ?? 4174);
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const BASE = `http://127.0.0.1:${PORT}`;
const tag = process.argv[2] ?? 'probe';

await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1000);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
for (let i = 0; i < 15; i += 1) {
  const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
  if (cards > 0) break;
  await p.waitForTimeout(600);
}
await p.waitForTimeout(1200);

const measure = () => p.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
  const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
  const out = [];
  for (const card of cards) {
    const title = card.querySelector('h3')?.innerText ?? '';
    const topRow = card.querySelector('h3')?.parentElement?.previousElementSibling;
    const pollZero = card.querySelector('[data-testid="plan-card-poll-zero"]');
    const peopleZero = card.querySelector('[data-testid="plan-card-people-zero"]');
    const pollBadge = card.querySelector('[data-testid="plan-card-poll-badge"]');
    const peopleBadge = card.querySelector('[data-testid="plan-card-people-badge"]');
    const ex = card.querySelector('[data-testid="plan-example-badge"]');
    const meta = ex?.parentElement ?? null;
    const metaKids = meta ? [...meta.children].map((c) => ({ tag: c.tagName, cls: c.className.slice(0, 40), txt: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 16), ...r(c) })) : [];
    out.push({
      title,
      card: r(card),
      topRow: r(topRow),
      poll: r(pollZero ?? pollBadge),
      people: r(peopleZero ?? peopleBadge),
      sameRowTop: Boolean(pollZero ?? pollBadge) && Boolean(peopleZero ?? peopleBadge) ? Math.abs(r(pollZero ?? pollBadge).t - r(peopleZero ?? peopleBadge).t) <= 2 : null,
      example: r(ex),
      meta: r(meta),
      metaKids,
      exampleSameLineAsFirst: meta ? Math.abs((r(ex)?.t ?? 0) - (r(meta)?.t ?? 0)) <= 4 : null,
    });
  }
  const invite = [...document.querySelectorAll('[data-testid="plan-share-quick"]')].map((el) => ({ ...r(el), txt: el.innerText.replace(/\s+/g, ' ').trim() }));
  const heroEl = document.querySelector('[data-testid="home-hero"]');
  return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, cards: out, invite, hasHero: Boolean(heroEl) };
});

for (const [w, h] of [[360, 800], [390, 844]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(500);
  await p.evaluate(() => window.scrollTo(0, 99999));
  await p.waitForTimeout(500);
  const m = await measure();
  console.log(`\n== home ${w} (${tag}) ==`);
  console.log(JSON.stringify(m, null, 1));
  await p.screenshot({ path: path.join(OUT, `${tag}-home-${w}.png`) });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
}

/* 모달 딤 — 게스트 시트(My) / 페이월(Modal) */
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(300);
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
const gwt = p.getByTestId('guest-warning-toggle');
if (await gwt.count()) { await gwt.first().click().catch(() => undefined); await p.waitForTimeout(450); }
const info = p.getByTestId('me-guest-save-info');
if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
const sheetBg = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const overlay = dlg.parentElement;
  const cs = getComputedStyle(overlay);
  return { cls: overlay.className, bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter, z: cs.zIndex };
});
console.log('\n== sheet overlay ==', JSON.stringify(sheetBg));
await p.screenshot({ path: path.join(OUT, `${tag}-sheet-390.png`) });
/* 로그인 아코디언 펼침 */
const fold = p.locator('[data-testid="guest-sheet-login-fold"] summary');
if (await fold.count()) { await fold.click().catch(() => undefined); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `${tag}-sheet-login-open-390.png`) }); }
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(500);

await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1200);
const modalBg = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const overlay = dlg.parentElement;
  const cs = getComputedStyle(overlay);
  return { cls: overlay.className, bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter, z: cs.zIndex };
});
console.log('== modal overlay ==', JSON.stringify(modalBg));
await p.screenshot({ path: path.join(OUT, `${tag}-paywall-390.png`) });
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(300);

await browser.close();
await server.close();
