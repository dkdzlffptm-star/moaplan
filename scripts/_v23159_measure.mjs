/**
 * v23.162 실측 프로브(데모) — 홈 필터 탭·통계 · 06a 통계 · 05h 헤더(목적지/위치 공유/여행 토글) · 05b 비교표/스크롤.
 *   node scripts/_v23159_measure.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'before';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23159-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, home: {}, homeOwn: {}, plan: {}, me: {}, paywall: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1600); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 20; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')));
    if (ready) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(800);

  const readHome = () => p.evaluate(() => {
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
    const filterWrap = document.querySelector('.seg');
    const items = filterWrap ? [...filterWrap.querySelectorAll('button')].map((b) => ({
      text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: b.clientWidth, sw: b.scrollWidth, ...rect(b),
      html: b.innerHTML.slice(0, 400),
    })) : [];
    const stats = document.querySelector('[data-testid="home-stats"]');
    const nudge = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    const status = document.querySelector('[data-testid="home-guest-backup-status"]');
    const cta = document.querySelector('[data-testid="home-guest-backup-cta"]');
    return {
      stats: stats ? { text: (stats.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: stats.getAttribute('data-mode'), cw: stats.clientWidth, sw: stats.scrollWidth } : null,
      filters: items, filterWrap: rect(filterWrap),
      nudge: nudge ? { text: (nudge.innerText ?? '').replace(/\s+/g, ' ').trim(), ...rect(nudge), variant: nudge.getAttribute('data-variant') } : null,
      status: status ? { text: (status.innerText ?? '').trim(), cw: status.clientWidth, sw: status.scrollWidth, ...rect(status) } : null,
      cta: cta ? { text: (cta.innerText ?? '').trim(), ...rect(cta) } : null,
      progress: (() => { const el = document.querySelector('[data-testid="home-guest-backup-progress"]'); return el ? { cw: el.clientWidth, sw: el.scrollWidth, w: Math.round(el.getBoundingClientRect().width) } : null; })(),
      cards: [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)),
      heroText: (document.querySelector('[data-testid="home-hero"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 100),
      scrollW: document.documentElement.scrollWidth,
    };
  });

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(150);
    out.home[`w${w}`] = await readHome();
    await p.screenshot({ path: path.join(SHOT, `home-sample-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);

  /* 내 일정 만들기 */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(250);
    }
  }
  await p.waitForTimeout(400);

  /* 05h 헤더 실측 (390/360) */
  const readHeader = () => p.evaluate(() => {
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
    const controls = document.querySelector('[data-testid="plan-top-controls"]');
    const row = controls?.parentElement ?? null;
    const destSpan = dest?.querySelector('span.truncate') ?? null;
    return {
      dest: dest ? { ...rect(dest), cw: dest.clientWidth, sw: dest.scrollWidth, text: (dest.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      destSpan: destSpan ? { cw: destSpan.clientWidth, sw: destSpan.scrollWidth, text: (destSpan.innerText ?? '').trim() } : null,
      live: live ? { ...rect(live), text: (live.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      travel: travel ? { ...rect(travel), text: (travel.innerText ?? '').replace(/\s+/g, ' ').trim(), on: travel.getAttribute('data-on') } : null,
      controls: controls ? { ...rect(controls), cw: controls.clientWidth, sw: controls.scrollWidth } : null,
      row: row ? { ...rect(row), cw: row.clientWidth, sw: row.scrollWidth } : null,
      gapLiveTravel: live && travel ? Math.round(travel.getBoundingClientRect().left - live.getBoundingClientRect().right) : null,
      gapDestControls: dest && controls ? Math.round(controls.getBoundingClientRect().left - dest.getBoundingClientRect().right) : null,
      vw: window.innerWidth, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(450); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    out.plan[`w${w}`] = await readHeader();
    await p.screenshot({ path: path.join(SHOT, `plan-head-${TAG}-${w}.png`), clip: { x: 0, y: 0, width: w, height: 140 } });
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);

  /* 홈 own + 예시 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(150);
    out.homeOwn[`w${w}`] = await readHome();
    await p.screenshot({ path: path.join(SHOT, `home-own-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);

  /* 06a 마이 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  out.me = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('section .grid.grid-cols-2 > div')].map((d) => ({
      text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(d.getBoundingClientRect().height), w: Math.round(d.getBoundingClientRect().width),
    }));
    return { cards, bodyHas: /내 일정/.test(document.body.innerText ?? ''), scrollW: document.documentElement.scrollWidth };
  });
  await p.screenshot({ path: path.join(SHOT, `me-${TAG}-390.png`) });

  /* 페이월 접힘/펼침 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; }); await p.waitForTimeout(200);
    out.paywall[`fold${w}`] = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const glance = document.querySelector('[data-testid="pro-compare-glance"]');
      const ul = document.querySelector('[data-testid="pro-pass-unlocks"] ul');
      const lis = ul ? [...ul.children].map((li) => {
        const spans = [...li.querySelectorAll('span')].filter((s) => s.children.length === 0 || s.className.includes('flex'));
        const over = [...li.querySelectorAll('span')].filter((s) => s.scrollWidth > s.clientWidth + 1).map((s) => (s.innerText ?? '').trim());
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(li.getBoundingClientRect().width), h: Math.round(li.getBoundingClientRect().height), over, html: li.innerHTML.slice(0, 180) };
      }) : [];
      const legend = document.querySelector('[data-testid="pro-unlock-legend"]');
      const dr = dlg?.getBoundingClientRect();
      return {
        dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
        glance: rect(glance), lis, legend: legend ? { text: (legend.innerText ?? '').replace(/\s+/g, ' ').trim(), ...rect(legend) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(SHOT, `pay-fold-${TAG}-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  out.paywall.open = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sticky = dlg ? [...dlg.querySelectorAll(':scope > div')].pop() : null;
    const sr = sticky?.getBoundingClientRect();
    return {
      dialog: dr ? { h: Math.round(dr.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollTop: dlg.scrollTop } : null,
      accH: acc ? Math.round(acc.getBoundingClientRect().height) : null,
      sticky: sr ? { t: Math.round(sr.top), b: Math.round(sr.bottom), h: Math.round(sr.height) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(SHOT, `pay-open-${TAG}-390.png`) });
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(ROOT, 'qa-results', `_v23159_measure_${TAG}.json`), JSON.stringify(out, null, 1));
  if (server) await server.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
