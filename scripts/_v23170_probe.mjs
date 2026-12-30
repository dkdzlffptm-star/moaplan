/** v23.170 미리 실측 (로컬 데모) — 카드 장소 수 아이콘 · 05h 슬림 띠 폭 · 03d 유틸 위계 · 05b-320 스티키 헤더/접이식 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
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
const OUT = path.join(ROOT, 'qa-results', 'v23170-probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(800);

  /* A. 홈 카드 메타 rows */
  const homeCards = await p.evaluate(() => {
    const iconName = (el) => { const s = el.querySelector('svg'); return s ? String(s.getAttribute('class') ?? '') : null; };
    const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
    return cards.map((c) => {
      const r = c.getBoundingClientRect();
      const svgs = [...c.querySelectorAll('svg')].map((s) => ({ cls: String(s.getAttribute('class') ?? ''), w: Math.round(s.getBoundingClientRect().width), h: Math.round(s.getBoundingClientRect().height), top: Math.round(s.getBoundingClientRect().top), color: getComputedStyle(s).color })).filter((s) => !/chevron/.test(s.cls));
      const hero = c.getAttribute('data-testid') === 'home-hero';
      return { type: hero ? 'hero' : 'list', title: (c.querySelector('h3')?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), svgs };
    });
  });
  console.log('HOMECARDS', JSON.stringify(homeCards, null, 1));

  /* B. 05h 컴팩트 띠 — 새 오사카 일정 → 랜드마크 1탭 */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(OUT, 'probe-03d.png') });
  const d03 = await p.evaluate(() => {
    const bx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, fw: cs.fontWeight, color: cs.color, bg: cs.backgroundColor }; };
    const q = (s) => bx(document.querySelector(s));
    const quick = document.querySelector('[data-testid="empty-quick-fill"]');
    const chips = [...(quick?.querySelectorAll('button') ?? [])].map((b) => ({ id: b.getAttribute('data-testid'), t: (b.innerText ?? '').trim(), ...bx(b) }));
    return {
      flow: q('[data-testid="empty-flow"]'), add: q('[data-testid="timeline-add-first"]'), guest: q('[data-testid="empty-guest-note"]'),
      ai: q('[data-testid="empty-ai-fill"]'), lm: q('[data-testid="empty-landmark-suggest"]'),
      lmText: (document.querySelector('[data-testid="empty-landmark-suggest"] p')?.innerText ?? '').trim(),
      lmChips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((c) => ({ t: (c.innerText ?? '').trim(), ...bx(c) })),
      quick: q('[data-testid="empty-quick-fill"]'), chips,
      emptyArt: q('.empty-art'),
    };
  });
  console.log('D03', JSON.stringify(d03));
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(600);
  }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    const tb = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      const kids = [...row.children].map((k) => { const b = k.getBoundingClientRect(); return { tid: k.getAttribute('data-testid'), text: (k.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; });
      return { compact: el.getAttribute('data-compact'), h: Math.round(r.height), w: Math.round(rr.width), cw: row.clientWidth, sw: row.scrollWidth, text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), kids };
    });
    console.log('TRAVELBAR', w, JSON.stringify(tb));
    await p.screenshot({ path: path.join(OUT, `probe-05h-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* C. 05b 320 스티키 헤더·접이식 실측 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P320 = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), rr: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const hint = document.querySelector('[data-testid="pro-scroll-hint"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    return { dlg: r(dlg), hdr: r(hdr), acc: r(acc), sum: r(sum), hint: r(hint), hintText: (hint?.innerText ?? '').trim(), foot: r(foot), scroll: { sh: dlg.scrollHeight, ch: dlg.clientHeight, st: Math.round(dlg.scrollTop) } };
  });
  console.log('P320', JSON.stringify(P320));
  /* click hint and see natural result (currently scroll only) */
  if (await p.getByTestId('pro-scroll-hint').count()) { await p.getByTestId('pro-scroll-hint').click().catch(() => undefined); await p.waitForTimeout(900); }
  const P320after = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    return { hdr: r(hdr), sum: r(sum), foot: r(foot), open: acc?.open, st: Math.round(dlg.scrollTop), sh: dlg.scrollHeight, active: document.activeElement?.tagName };
  });
  console.log('P320after', JSON.stringify(P320after));
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ homeCards, d03, results, errors }, null, 1));
} catch (e) {
  console.error('FATAL', e);
} finally {
  await browser.close();
  if (server) await server.close();
}
