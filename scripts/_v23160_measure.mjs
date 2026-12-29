/**
 * v23.161 실측 프로브(데모) — RouteMap 헤더 수치('총 ' 접두) 390/360 · 05b 페이월(격자 2줄 칸 · 페이드 · 높이) · 06 복사 줄 꺾쇠 · 06a 게스트 이름/칩·통계 note.
 *   node scripts/_v23160_measure.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'run';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23160-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, map: {}, paywall: {}, me: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(700);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* 1. 오사카 예시 → 지도 탭 */
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(400);
    out.map[`w${w}`] = await p.evaluate(() => {
      const title = document.querySelector('[data-testid="route-map-title"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const row = title?.closest('.flex.items-center.justify-between');
      const add = document.querySelector('[data-testid="map-add-place"]');
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), l: Math.round(b.left), r: Math.round(b.right), cw: e.clientWidth, sw: e.scrollWidth }; };
      const prefix = document.querySelector('[data-testid="route-map-stat-prefix"]');
      return {
        row: R(row), rowSW: row ? row.scrollWidth - row.clientWidth : null,
        title: { text: title?.innerText ?? '', ...R(title), h: Math.round(title?.getBoundingClientRect().height ?? 0) },
        stat: { text: stat?.innerText.trim() ?? '', aria: stat?.getAttribute('aria-label') ?? '', prefix: prefix?.innerText ?? null, prefixDisplay: prefix ? getComputedStyle(prefix).display : null, ...R(stat) },
        add: { text: (add?.innerText ?? '').replace(/\s+/g, ' ').trim(), ...R(add) },
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(SHOT, `map-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* 2. 마이 → 페이월 (390/360) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  out.me.top = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="me-profile-card"]');
    const head = card?.querySelector('div');
    const name = head?.querySelector('h2')?.innerText ?? null;
    const chips = [...(head?.querySelectorAll('span') ?? [])].map((s) => (s.innerText ?? '').trim()).filter(Boolean).slice(0, 3);
    const note = document.querySelector('[data-testid="me-stats-note"]')?.innerText ?? null;
    const line = document.querySelector('[data-testid="me-backup-guest-line"]')?.innerText ?? null;
    const demoNote = document.querySelector('[data-testid="me-backup-login-demo-note"]')?.innerText?.replace(/\s+/g, ' ').trim() ?? null;
    return { name, chips, note, line, demoNote, scrollW: document.documentElement.scrollWidth };
  });
  await p.screenshot({ path: path.join(SHOT, `me-top-${TAG}-390.png`) });
  /* 06 복사 줄 꺾쇠 */
  out.me.copyRow = await p.evaluate(() => {
    const row = [...document.querySelectorAll('button')].find((b) => /고객센터 이메일 복사/.test(b.innerText ?? ''));
    if (!row) return null;
    const svgs = [...row.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? ''));
    return { text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), chevrons: svgs.filter((c) => /chevron-right/.test(c)).length, svgCount: svgs.length };
  });
  await p.evaluate(() => document.querySelector('[data-testid="me-version-row"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, `me-version-${TAG}-390.png`) });

  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const visText = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
      const row = li.classList.contains('h-6') ? li : li.querySelector(':scope > span');
      return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), cw: row?.clientWidth ?? null, sw: row?.scrollWidth ?? null, jc: row ? getComputedStyle(row).justifyContent : null };
    });
    const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const cs = sticky ? getComputedStyle(sticky, '::before') : null;
    return {
      dialogH: dr ? Math.round(dr.height) : null, visLen: visText.length, cells,
      hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
      stickyBefore: cs ? { content: cs.content, h: cs.height, top: cs.top, bg: cs.backgroundImage.slice(0, 80) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(200);
    out.paywall[`w${w}`] = await readPay();
    await p.screenshot({ path: path.join(SHOT, `paywall-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(600);
  out.paywall.openTop = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390.png`) });
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
  await p.waitForTimeout(500);
  out.paywall.openBottom = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-bottom-${TAG}-390.png`) });
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23160_measure_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
