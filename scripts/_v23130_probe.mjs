/** v23.131 후보 측정 프로브 — ① 03-map 저작권 표기↔+/− 간격 · ② 05h 비행기 아이콘/필 폭 · ③ 06a-me-top 보관 기간 줄 나눔·후보 폭 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23130_probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4176';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4176, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
};

try {
  /* ② 05h header pill + ③ me-storage-note (same context) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(800);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      if (w !== 390) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); }
      const S = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="me-storage-note"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), lh: cs.lineHeight, fs: cs.fontSize };
      });
      console.log(`③-${w} storage-note`, JSON.stringify(S));
    }
    const W = await p.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d');
      const cands = [
        '보관 기간: 앱을 지우기 전까지 · 지우기: 브라우저 설정 › 사이트 데이터 삭제 (백업 파일은 파일 관리자 › 다운로드)',
        '보관 기간: 앱을 지우기 전까지 · 지우기: 브라우저 설정 › 사이트 데이터 삭제',
        '백업 파일은 파일 관리자 › 다운로드',
        '백업: 파일 관리자 › 다운로드',
        '보관 기간: 앱을 지우기 전까지',
        '지우기: 브라우저 설정 › 사이트 데이터 삭제',
        '보관 기간: 앱 삭제 전까지 · 지우기: 브라우저 설정 › 사이트 데이터 삭제 · 백업: 파일 관리자 › 다운로드',
      ];
      const out = {};
      for (const w of [400, 600]) {
        c.font = `${w} 13px Pretendard, sans-serif`;
        out[w] = cands.map((s) => [Math.round(c.measureText(s).width), s]);
      }
      return out;
    });
    console.log('③ candidate widths', JSON.stringify(W, null, 1));

    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('svg');
        const sw = lbl?.querySelector('[role="switch"]');
        const dest = document.querySelector('[data-testid="plan-destination-open"]');
        return {
          live: box(live), dest: box(dest), group: box(group), label: box(lbl), plane: box(plane), sw: box(sw), lb: box(lb), st: box(st),
          liveToPlane: box(live) && box(plane) ? Math.round(box(plane).l - box(live).r) : null,
          planeToSwitch: box(plane) && box(sw) ? Math.round(box(sw).l - box(plane).r) : null,
          stateLeftGap: box(live) && box(st) ? Math.round(box(st).l - box(live).l) : null,
          groupRightPad: box(group) && box(sw) ? Math.round(box(group).r - box(sw).r) : null,
          liveToSwitch: box(live) && box(sw) ? Math.round(box(sw).l - box(live).r) : null,
          liveW: live ? Math.round(live.getBoundingClientRect().width) : null,
          destW: dest ? Math.round(dest.getBoundingClientRect().width) : null,
          divider: (() => { const d = group?.querySelector('span[aria-hidden]'); return box(d); })(),
          groupHTML: group ? group.outerHTML.slice(0, 200) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`②-${w} header`, JSON.stringify(H));
      await p.screenshot({ path: path.join(OUT, `header-${w}.png`) });
    }
    await ctx.close();
  }

  /* ① 03-map attribution ↔ zoom */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.locator('[data-map-scope]').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const A = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
        const attr = document.querySelector('.leaflet-control-attribution');
        const zoom = document.querySelector('.leaflet-control-zoom');
        const mapEl = document.querySelector('[data-map-scope]') ?? document.querySelector('.mp-leaflet');
        if (!attr) return { mapEl: box(mapEl) };
        const cs = getComputedStyle(attr);
        const a = box(attr); const z = box(zoom);
        return {
          map: box(mapEl), attr: a, zoom: z,
          vGap: z ? Math.round(a.t - z.b) : null,
          hGap: z ? Math.round(z.l - a.r) : null,
          overlapX: z ? Math.max(0, Math.min(a.r, z.r) - Math.max(a.l, z.l)) : null,
          overlapY: z ? Math.max(0, Math.min(a.b, z.b) - Math.max(a.t, z.t)) : null,
          text: attr.innerText, sw: attr.scrollWidth, cw: attr.clientWidth, fs: cs.fontSize, lh: cs.lineHeight, maxW: cs.maxWidth, mr: cs.marginRight, mb: cs.marginBottom, padding: cs.padding,
          link: attr.querySelector('a')?.innerText,
        };
      });
      console.log(`①-${w} map`, JSON.stringify(A));
      await p.screenshot({ path: path.join(OUT, `map-${w}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
