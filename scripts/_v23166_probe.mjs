/** v23.167 미리 실측 — 05b 320 보조문 대시 줄 · 05b 5째 칸 리듬 · 06a 배너(데모) · 06b 1단계 카운트/2단계 버튼 한 줄 · 04b 점 aria */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

process.env.LD_LIBRARY_PATH = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync).concat(String(process.env.LD_LIBRARY_PATH ?? '')).join(':');
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23166-probe'); mkdirSync(SHOT, { recursive: true });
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
const lineTexts = () => p.evaluate(() => {
  const el = document.querySelector('[data-testid="pro-positioning"]');
  if (!el) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const lines = new Map();
  let n;
  while ((n = walker.nextNode())) {
    for (let i = 0; i < n.textContent.length; i += 1) {
      const ch = n.textContent[i];
      if (!ch.trim()) continue;
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
      const rect = r.getClientRects()[0]; if (!rect) continue;
      const key = Math.round(rect.top);
      const cur = lines.get(key) ?? ''; lines.set(key, cur + ch);
    }
  }
  return [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t);
});
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(900);

  /* 04b 점 aria */
  out.dots = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="home-guest-backup-bar"]');
    const nudge = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!bar) return null;
    const r = nudge?.getBoundingClientRect();
    const nr = bar.getBoundingClientRect();
    return {
      role: bar.getAttribute('role'), aria: bar.getAttribute('aria-label'), ariaHidden: bar.getAttribute('aria-hidden'),
      nudgeH: r ? Math.round(r.height) : null, nudgeTop: r ? Math.round(r.top) : null,
      nudgeBefore: nudge ? getComputedStyle(nudge, '::after').height : null,
      barH: Math.round(nr.height), nudgeAfterContent: nudge ? getComputedStyle(nudge, '::after').content : null,
    };
  });

  /* 05b 390 / 360 / 320 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    out[`pay${w}`] = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const li5 = dlg.querySelector('ul.grid > li:last-child');
      const lr = li5?.querySelector('span:first-child')?.getBoundingClientRect();
      const vr = li5?.querySelector('span:last-child')?.getBoundingClientRect();
      const lr5 = li5?.getBoundingClientRect();
      const cs = li5 ? getComputedStyle(li5) : null;
      const pos = dlg.querySelector('[data-testid="pro-positioning"]');
      return {
        dlgH: Math.round(dlg.getBoundingClientRect().height), dlgW: Math.round(dlg.getBoundingClientRect().width),
        dlgTop: Math.round(dlg.getBoundingClientRect().top),
        pos: pos ? { text: (pos.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(pos.getBoundingClientRect().height), cw: pos.clientWidth, sw: pos.scrollWidth } : null,
        li5: li5 ? { display: cs.display, justify: cs.justifyContent, gap: cs.gap, h: Math.round(lr5.height), labelL: lr ? Math.round(lr.left) : null, labelR: lr ? Math.round(lr.right) : null, valueL: vr ? Math.round(vr.left) : null, valueR: vr ? Math.round(vr.right) : null, liL: Math.round(lr5.left), liR: Math.round(lr5.right) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out[`pay${w}`] && (out[`pay${w}`].posLines = await lineTexts());
    await p.screenshot({ path: path.join(SHOT, `paywall-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 06a 배너 (데모) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  out.banner = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const bk = document.querySelector('[data-testid="guest-warn-backup"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const g = document.querySelector('[data-testid="guest-link-google"]');
    const later = document.querySelector('[data-testid="guest-warn-later"]');
    const body = document.querySelector('[data-testid="guest-warning-body"]');
    return {
      bannerH: b ? Math.round(b.getBoundingClientRect().height) : null,
      backup: bk ? { text: (bk.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(bk.getBoundingClientRect().height), badge: bk.querySelector('span')?.innerText?.trim() } : null,
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(note.getBoundingClientRect().height) } : null,
      next: next ? (next.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      google: Boolean(g), later: Boolean(later),
      body: (body?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(SHOT, '06a-banner-open-390.png') });

  /* 06a 배너 → 2단계 앵커(데모는 pointer 없음) */
  /* 06b — 데모 예시만 있을 때 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.delSampleOnly = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const li = [...dlg.querySelectorAll('ul li')].map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim());
    return { li, dlgH: Math.round(dlg.getBoundingClientRect().height) };
  });
  await p.screenshot({ path: path.join(SHOT, '06b-step1-demo-samples.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* 06b — 내 일정 1개 추가 후 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn2 = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn2.count()) { await delBtn2.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.delOwn1 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const li = [...dlg.querySelectorAll('ul li')].map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim());
    const cnt = dlg.querySelector('[data-testid="delete-count-line"]');
    const smp = dlg.querySelector('[data-testid="delete-sample-line"]');
    const agree = dlg.querySelector('input[type="checkbox"]');
    return { li, countText: cnt?.innerText?.replace(/\s+/g, ' ').trim() ?? null, sampleText: smp?.innerText?.replace(/\s+/g, ' ').trim() ?? null, statsPlan: document.querySelector('[data-testid="me-stat-plans"]')?.innerText?.trim(), dlgH: Math.round(dlg.getBoundingClientRect().height), agree: Boolean(agree) };
  });
  await p.screenshot({ path: path.join(SHOT, '06b-step1-own1.png') });
  /* 2단계 — 390 / 360 / 320 */
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  out.step2Phrase = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const pEl = dlg?.querySelector('p');
    return pEl ? { text: (pEl.innerText ?? '').replace(/\s+/g, ' ').trim(), html: pEl.innerHTML.replace(/\s+/g, ' ').slice(0, 260) } : null;
  });
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    out[`step2_${w}`] = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const btn = dlg?.querySelector('[data-testid="delete-confirm-btn"]');
      const back = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '이전') : null;
      if (!btn) return null;
      const r = btn.getBoundingClientRect(); const br = back?.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(btn); const rects = [...range.getClientRects()];
      const tops = new Set(rects.map((x) => Math.round(x.top / 6)));
      return { h: Math.round(r.height), w: Math.round(r.width), backW: br ? Math.round(br.width) : null, text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: tops.size, sw: btn.scrollWidth, cw: btn.clientWidth, dlgW: dlg.clientWidth };
    });
    await p.screenshot({ path: path.join(SHOT, `06b-step2-${w}.png`) });
  }
  out.errors = errors;
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 800);
}
writeFileSync(path.join(ROOT, 'qa-results', 'v23166-probe', 'probe.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
if (server) await server.close().catch(() => undefined);
