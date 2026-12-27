/**
 * v23.148 실측 프로브 — 상세 화면 상단 밀도(레이어별 높이) · 홈 카드 배지 줄(390/360) · 지도 카드 하단 추정 문구 반복.
 *   npm run build:demo 선행(또는 기존 dist) 후  node scripts/_v23148_measure.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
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
const out = { at: new Date().toISOString(), detail: {}, home: {}, map: {} };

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

  /* 홈 카드 배지 줄 실측 (390 · 360) — 예시 카드 2장 + 스트레스 카드(공유·투표·일행 있음) */
  await p.evaluate(() => {
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    const st = JSON.parse(raw || '{}');
    st.plans = st.plans ?? [];
    const base = st.plans[0];
    if (base && !st.plans.find((x) => x.id === 'plan_stress_v23148')) {
      const clone = JSON.parse(JSON.stringify(base));
      clone.id = 'plan_stress_v23148';
      clone.title = '공유받은 오사카 3박 4일 여행 계획';
      clone.kind = 'travel';
      clone.owner_id = 'u_other_owner_v23148';
      clone.is_public_template = false;
      clone.polls = [{ id: 'poll_v23148', closed: false, options: [] }];
      clone.share_guests = [{ id: 'g1', name: '민수' }, { id: 'g2', name: '지영' }];
      st.plans.push(clone);
    }
    localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const cards = await p.evaluate(() => [...document.querySelectorAll('[data-testid="plan-card"]')].map((card) => {
      const row = card.querySelector('h3')?.parentElement?.querySelector(':scope > div');
      const kids = row ? [...row.children].map((el) => { const r = el.getBoundingClientRect(); return { cls: (el.className || '').toString().slice(0, 40), t: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), x: Math.round(r.left), r: Math.round(r.right), y: Math.round(r.top), h: Math.round(r.height) }; }) : [];
      const title = (card.querySelector('h3')?.innerText ?? '').trim();
      const rr = card.getBoundingClientRect();
      return { title: title.slice(0, 24), cardW: Math.round(rr.width), kids, overflow: row ? row.scrollWidth - row.clientWidth : null };
    }));
    out.home[w] = { cards, scrollW: await p.evaluate(() => document.documentElement.scrollWidth) };
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23148-measure-home-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* 상세 화면 상단 레이어 실측 */
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 20; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(600);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const d = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      return {
        header: box('header'),
        dest: box('[data-plan-destination]'),
        dayStrip: box('[data-testid="plan-tab-all"]'),
        strip: box('[data-testid="guest-first-save-strip"]'),
        summary: box('[data-testid="timeline-summary"]'),
        note: box('[data-testid="timeline-data-note"]'),
        firstItem: box('[data-item-id]'),
        mapCard: box('[data-map-scope]') ?? box('.card'),
        scrollW: document.documentElement.scrollWidth,
        vh: window.innerHeight,
      };
    });
    out.detail[w] = d;
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23148-measure-detail-${w}.png`) });
  }

  /* 지도 카드 하단 — 현재 추정 문구가 보이는 곳 전부 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-seg').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(250); }
  await p.evaluate(() => document.querySelector('[data-testid="map-directions-dock"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(500);
  out.map.collapsed = await p.evaluate(() => {
    const txt = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 70), w: Math.round(r.width), h: Math.round(r.height) }; };
    return {
      headerEst: txt('[data-testid="map-fallback-estimate"]'), toggle: txt('[data-testid="map-meta-toggle"]'), source: txt('[data-testid="map-source-badge"]'),
      dock: txt('[data-testid="map-directions-dock"]'), noteDetail: txt('[data-testid="map-note-detail"]'), ext: txt('[data-testid="map-external-directions"]'),
      segs: [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height) }; }),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v23148-measure-map-390.png') });
  await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
  await p.waitForTimeout(500);
  out.map.open = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-meta-body"]');
    const r = el?.getBoundingClientRect();
    return { h: r ? Math.round(r.height) : null, text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 260), note: (() => { const n = document.querySelector('[data-testid="map-note"]'); const nr = n?.getBoundingClientRect(); return nr ? { h: Math.round(nr.height), t: Math.round(nr.top), b: Math.round(nr.bottom) } : null; })() };
  });
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v23148-measure-map-open-390.png') });
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 500);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', '_v23148_measure.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
