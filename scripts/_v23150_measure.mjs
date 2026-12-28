/**
 * v23.150 실측 프로브 — ① 05 페이월 기본 모달(접힘) 밀도 · ② 05h 해외 상세(랜드마크 직후) 상단 적재 높이 전/후.
 *   npm run build:demo 선행(또는 기존 dist) 후  node scripts/_v23150_measure.mjs [tag]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'before';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = { at: new Date().toISOString(), tag: TAG, paywall: {}, follow: {} };

const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* ① 05 페이월 기본 모달(접힘) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const vis = r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
      return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), vis };
    };
    const dr = dialog?.getBoundingClientRect();
    const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return {
      dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), w: Math.round(dr.width), sh: dialog.scrollHeight, st: dialog.scrollTop, ch: dialog.clientHeight } : null,
      visTextLen: visText.length,
      visText: visText.slice(0, 500),
      boxes: {
        option: box('pro-option-team'), glance: box('pro-compare-glance'), example: box('pro-pass-example'), baseline: box('pro-free-baseline'),
        unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'),
        cta: box('pro-trial-start'), noteRow: box('pro-cta-note-row'), footer: box('pro-footer-meta'), restore: box('pro-restore'),
      },
      details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(d.getBoundingClientRect().height) })),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    out.paywall[w] = await readPay();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23150-${TAG}-paywall-${w}.png`) });
  }
  /* 펼침(새 접힘 섹션이 있다면 펼친 상태 실측) */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.evaluate(() => {
    for (const d of document.querySelectorAll('[role="dialog"] details')) {
      if (!d.open && d.getAttribute('data-testid') !== 'pro-terms-accordion') d.querySelector('summary')?.click();
    }
  });
  await p.waitForTimeout(450);
  out.paywallOpen = await readPay();
  await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23150-${TAG}-paywall-open-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 05h 해외 상세(오사카) — 빈 일정 → 추천 랜드마크 1탭 직후 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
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
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('timeline-add-first').count()) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) {
      if (await p.getByTestId('landmark-next-action').count()) break;
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(500);
  }
  const readFollow = () => p.evaluate(() => {
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
    const item = document.querySelector('[data-item-id]');
    const map = document.querySelector('[data-map-scope]');
    const tbr = document.querySelector('[data-testid="travelbar-row"]');
    return {
      header: bx('header'), tbarWrap: bx('[data-testid="plan-travelbar-wrap"]'), tbar: bx('[data-testid="travelbar"]'), tbarRow: bx('[data-testid="travelbar-row"]'),
      tbarRowH: tbr ? Math.round(tbr.getBoundingClientRect().height) : null,
      dayAll: bx('[data-testid="plan-tab-all"]'), chip: bx('[data-testid="guest-device-chip"]'), banner: bx('[data-testid="landmark-next-action"]'),
      summary: bx('[data-testid="timeline-summary"]'),
      item: item ? { t: Math.round(item.getBoundingClientRect().top), b: Math.round(item.getBoundingClientRect().bottom), text: (item.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) } : null,
      map: map ? { t: Math.round(map.getBoundingClientRect().top), b: Math.round(map.getBoundingClientRect().bottom) } : null,
      vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      hasBanner: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    out.follow[w] = await readFollow();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23150-${TAG}-follow-${w}.png`) });
  }
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 500);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23150_measure_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
