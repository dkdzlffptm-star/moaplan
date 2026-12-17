/**
 * v23.57 부산물 확인 — 새 일정에서 장소를 검색해 담은 직후 타임라인 상단에 보이는
 * 검은 띠 + 흰 알약(부분 잘림)이 무엇인지 DOM 으로 확인한다. (데모)
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2357-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = {};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2000);
  }
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  await startNew.first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
  await p.waitForTimeout(900);
  if (await p.getByTestId('newplan-dest-skip-domestic').count()) await p.getByTestId('newplan-dest-skip-domestic').click().catch(() => undefined);
  await p.waitForTimeout(400);
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3000);
  if (await p.getByTestId('nickname-name').count()) {
    await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
    await p.getByTestId('nickname-save').click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  /* 장소 담기 */
  const add = (await p.getByTestId('timeline-add-first').count()) ? p.getByTestId('timeline-add-first').first() : p.getByTestId('timeline-add-place').first();
  if (await add.count()) {
    await add.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  await p.locator('input.input').first().fill('성수 카페').catch(() => undefined);
  for (let i = 0; i < 40; i += 1) {
    await p.waitForTimeout(350);
    if ((await p.locator('[data-testid="place-remote-result"]').count()) > 0) break;
  }
  if (await p.locator('[data-testid="place-remote-result"]').count()) {
    await p.locator('[data-testid="place-remote-result"]').first().click().catch(() => undefined);
    await p.waitForTimeout(1100);
    if (await p.getByTestId('place-save').count()) {
      await p.getByTestId('place-save').click().catch(() => undefined);
      await p.waitForTimeout(2500);
    }
  }
  for (const label of ['나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) {
      await b.click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }
  await p.waitForTimeout(6200);
  await p.screenshot({ path: path.join(OUT, 'after-add-place.png') });
  out.probe = await p.evaluate(() => {
    const info = [];
    for (const y of [95, 100, 105, 110, 120]) {
      const el = document.elementFromPoint(195, y);
      const chain = [];
      let cur = el;
      for (let i = 0; cur && i < 4; i += 1) {
        chain.push({
          tag: cur.tagName,
          cls: String(cur.className ?? '').slice(0, 90),
          testid: cur.getAttribute?.('data-testid') ?? null,
          text: (cur.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
          rect: (() => {
            const r = cur.getBoundingClientRect();
            return { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) };
          })(),
        });
        cur = cur.parentElement;
      }
      info.push({ y, chain });
    }
    /* 화면 상단 100~130 구간에 걸친 고정(sticky/fixed) 요소 */
    const stuck = [...document.querySelectorAll('*')]
      .filter((el) => {
        const cs = getComputedStyle(el);
        if (cs.position !== 'sticky' && cs.position !== 'fixed') return false;
        const r = el.getBoundingClientRect();
        return r.top < 140 && r.bottom > 60 && r.height > 10;
      })
      .map((el) => ({
        tag: el.tagName,
        cls: String(el.className ?? '').slice(0, 100),
        testid: el.getAttribute('data-testid'),
        text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
        pos: getComputedStyle(el).position,
        rect: (() => {
          const r = el.getBoundingClientRect();
          return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) };
        })(),
      }));
    return { info, stuck };
  });
  await ctx.close();
} catch (e) {
  out.error = e instanceof Error ? e.message : String(e);
} finally {
  writeFileSync(path.join(OUT, 'artifact-probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1).slice(0, 4000));
