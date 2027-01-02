/** v23.206 탐침 — 360px 상세 헤더 날짜 줄 실측 + 실증 캡처 동선(오프라인 팩·정산 리포트·AI 코스) 확인. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23195-probe');
mkdirSync(OUT, { recursive: true });
{
  const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = deps.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
try {
  for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    const cards = await p.evaluate(() => [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((c) => ({ id: c.getAttribute('data-testid'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 90) })));
    console.log(`[cards ${vp.width}]`, JSON.stringify(cards));
    // 여행 2박 3일 일정을 연다 — hero 가 있으면 hero, 없으면 첫 카드
    const openTarget = p.locator('[data-testid="home-hero"]').first();
    if (await openTarget.count()) await openTarget.click().catch(() => undefined);
    else await p.getByTestId('plan-card').first().click().catch(() => undefined);
    for (let i = 0; i < 25; i += 1) { if (/#\/plan\//.test(p.url())) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(2000);
    if (await p.getByTestId('tour-overlay').count()) await p.getByTestId('tour-skip-x').click().catch(() => undefined);
    await p.screenshot({ path: path.join(OUT, `plan-open-${vp.width}.png`) });
    const H = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-header-date"]');
      const h1 = document.querySelector('[data-testid="plan-header"] h1');
      const hdr = document.querySelector('[data-testid="plan-header"]');
      if (!el) return { none: true, h1: h1?.innerText ?? null };
      const r = el.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(el);
      const rects = Array.from(rg.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
      const maxR = Math.max(...rects.map((x) => x.right));
      rg.detach?.();
      const cs = getComputedStyle(el);
      return {
        text: el.innerText, sw: el.scrollWidth, cw: el.clientWidth, rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) },
        textRight: Math.round(maxR), title: h1?.innerText, titleLines: h1 ? Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)) : null,
        overflow: el.scrollWidth - el.clientWidth, overflowStyle: cs.textOverflow, ws: cs.whiteSpace, fs: cs.fontSize,
        hdrW: hdr ? Math.round(hdr.getBoundingClientRect().width) : null,
        btns: [...document.querySelectorAll('[data-testid="plan-pdf"], [data-testid="plan-share"], [data-testid="plan-tools"]')].map((b) => { const br = b.getBoundingClientRect(); return { t: b.getAttribute('data-testid'), l: Math.round(br.left), r: Math.round(br.right), w: Math.round(br.width) }; }),
      };
    });
    console.log(`[header-date ${vp.width}]`, JSON.stringify(H));
    if (vp.width === 390) {
      // 정산 탭 → 리포트 카드 → 리포트 결과
      const splitTab = p.getByTestId('plan-subtab-split');
      if (await splitTab.count()) {
        await splitTab.click().catch(() => undefined);
        await p.waitForTimeout(1200);
        const S = await p.evaluate(() => ({
          reportCard: (document.querySelector('[data-testid="settlement-report-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
          reportSample: Boolean(document.querySelector('[data-testid="report-sample-preview"]')),
        }));
        console.log('[split]', JSON.stringify(S));
        await p.screenshot({ path: path.join(OUT, 'split-tab.png') });
        const rc = p.getByTestId('settlement-report-card');
        if (await rc.count()) {
          await rc.first().click().catch(() => undefined);
          await p.waitForTimeout(1200);
          const R = await p.evaluate(() => ({
            sheet: Boolean(document.querySelector('[data-testid="settlement-report-sheet"]')),
            rows: document.querySelectorAll('[data-testid="report-transfer-rows"] > *').length,
            members: document.querySelectorAll('[data-testid="report-member-rows"] > *').length,
            cur: document.querySelectorAll('[data-testid="report-currency-rows"] > *').length,
            gate: Boolean(document.querySelector('[data-testid="report-gate"]')),
            csv: Boolean(document.querySelector('[data-testid="report-csv"]')),
            text: (document.querySelector('[data-testid="settlement-report-sheet"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 400),
          }));
          console.log('[report]', JSON.stringify(R));
          await p.screenshot({ path: path.join(OUT, 'report-sheet.png') });
          await p.keyboard.press('Escape').catch(() => undefined);
          await p.waitForTimeout(500);
        }
      }
      // 도구 → 오프라인 팩
      const tools = p.getByTestId('plan-tools');
      if (await tools.count()) {
        await tools.click().catch(() => undefined);
        await p.waitForTimeout(700);
        const off = p.getByTestId('more-offline-pack');
        if (await off.count()) {
          await off.click().catch(() => undefined);
          await p.waitForTimeout(1000);
          const O = await p.evaluate(() => ({
            sheet: Boolean(document.querySelector('[data-testid="offline-pack-sheet"]')),
            gate: Boolean(document.querySelector('[data-testid="offline-pack-gate"]')),
            save: Boolean(document.querySelector('[data-testid="offline-pack-save"]')),
            saved: Boolean(document.querySelector('[data-testid="offline-pack-saved"]')),
            preview: Boolean(document.querySelector('[data-testid="offline-pack-preview"]')),
          }));
          console.log('[offline]', JSON.stringify(O));
          await p.screenshot({ path: path.join(OUT, 'offline-sheet.png') });
          await p.keyboard.press('Escape').catch(() => undefined);
          await p.waitForTimeout(500);
        } else {
          console.log('[offline] no more-offline-pack; tools testids:', await p.evaluate(() => [...document.querySelectorAll('[data-testid^="more-"]')].map((e) => e.getAttribute('data-testid')).join(',')));
          await p.keyboard.press('Escape').catch(() => undefined);
          await p.waitForTimeout(400);
        }
      }
      // 도구 → AI 코스
      if (await tools.count()) {
        await tools.click().catch(() => undefined);
        await p.waitForTimeout(700);
        const ai = p.getByTestId('more-ai-fill');
        if (await ai.count()) {
          await ai.click().catch(() => undefined);
          await p.waitForTimeout(1000);
          const A = await p.evaluate(() => ({
            run: Boolean(document.querySelector('[data-testid="ai-run"]')),
            free: (document.querySelector('[data-testid="ai-free-limit"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
            text: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 300),
          }));
          console.log('[ai]', JSON.stringify(A));
          await p.screenshot({ path: path.join(OUT, 'ai-modal.png') });
        }
      }
    }
    await ctx.close();
  }
} catch (e) {
  console.error('ERR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
