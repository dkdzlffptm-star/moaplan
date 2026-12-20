/** v23.87 데모 프로브 — 페이월 이용 안내 3묶음 · 랜드마크 다음 행동 · 지도 안내 각주 실측 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2387-probe');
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
const out = { at: new Date().toISOString() };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

  /* 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1100); }
  await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
  await p.waitForTimeout(400);
  out.terms = await p.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky');
    const r = d?.getBoundingClientRect();
    if (!d) return null;
    return {
      h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
      ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
      scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
      groups: [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => ({ id: el.getAttribute('data-testid'), text: (el.innerText ?? '').trim(), h: Math.round(el.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(el).fontSize) })),
      text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, 'paywall-terms.png') });
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
  await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(OUT, 'paywall-terms-bottom.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 빈 일정 → 랜드마크 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(250);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  const chipName = (await chip.innerText().catch(() => '')).replace(/^\\+\\s*/, '').trim();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(400); }
  out.landmark = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="landmark-next-action"]');
    const box = (id) => { const e = document.querySelector(`[data-testid="${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { text: (e.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor }; };
    return {
      strip: box('landmark-next-action'), map: box('landmark-next-map'), add: box('landmark-next-add'), close: box('landmark-next-close'), text: box('landmark-next-text'),
      toast: [...document.querySelectorAll('[role="status"]')].map((e) => (e.innerText ?? '').replace(/\s+/g, ' ').trim()).find((t) => /추가했어요/.test(t)) ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.chipName = chipName;
  await p.screenshot({ path: path.join(OUT, 'landmark-followup.png') });
  /* 지도 보기 클릭 */
  await p.getByTestId('landmark-next-map').click().catch(() => undefined);
  await p.waitForTimeout(900);
  out.afterMapClick = await p.evaluate(() => {
    const m = document.querySelector('[data-map-scope]')?.getBoundingClientRect();
    return { mapTop: m ? Math.round(m.top) : null, vh: window.innerHeight, scrollY: Math.round(window.scrollY), strip: Boolean(document.querySelector('[data-testid="landmark-next-action"]')) };
  });
  await p.screenshot({ path: path.join(OUT, 'landmark-map-after.png') });
  /* 다음 장소 추가 클릭 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByTestId('landmark-next-add').click().catch(() => undefined);
  await p.waitForTimeout(900);
  out.afterAddClick = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return { dialog: Boolean(dlg), title: dlg ? (dlg.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) : null, strip: Boolean(document.querySelector('[data-testid="landmark-next-action"]')), hasPlaceSearch: Boolean(document.querySelector('[data-testid="place-search-context"]')) };
  });
  await p.screenshot({ path: path.join(OUT, 'landmark-add-after.png') });
  out.errors = errs;
} catch (e) {
  out.error = e instanceof Error ? e.message : String(e);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
