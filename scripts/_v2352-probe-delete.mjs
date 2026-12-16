/**
 * v23.52 원인 추적용 프로브 — 데모 시드 일정에서 '장소 삭제 → 실행 취소' 가 왜 안 먹는지.
 *   node scripts/_v2352-probe-delete.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
  } catch {}
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await page.waitForTimeout(1500);
}
if (await page.getByTestId('profile-save').count()) {
  await page.getByTestId('profile-save').click().catch(() => undefined);
  await page.waitForTimeout(2200);
}
const hero = page.getByTestId('home-hero');
if (await hero.count()) {
  await hero.click();
  await page.waitForTimeout(2000);
}
console.log('url', page.url());
const before = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-item-id]')];
  const del = document.querySelector('[data-testid="timeline-item-delete"]');
  const mapOpen = document.querySelector('[data-testid="map-badges"]') !== null;
  const r = del?.getBoundingClientRect();
  const at = r ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
  return {
    count: rows.length,
    titles: rows.slice(0, 4).map((el) => (el.querySelector('h4')?.textContent ?? '').trim()),
    mapOpen,
    delBox: r ? { y: Math.round(r.y), h: Math.round(r.height) } : null,
    atPoint: at ? `${at.tagName}.${String(at.className).slice(0, 40)}` : null,
    scrollY: Math.round(window.scrollY),
  };
});
console.log('before', JSON.stringify(before));
const toggle = page.getByTestId('timeline-edit-toggle');
if (await toggle.count()) {
  const pressed = await toggle.getAttribute('aria-pressed').catch(() => null);
  if (pressed !== 'true') await toggle.click();
  await page.waitForTimeout(400);
}
const delBtn = page.getByTestId('timeline-item-delete').first();
await delBtn.scrollIntoViewIfNeeded().catch(() => undefined);
await page.waitForTimeout(200);
await delBtn.click();
await page.waitForTimeout(700);
const after = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-item-id]')];
  return {
    count: rows.length,
    titles: rows.slice(0, 4).map((el) => (el.querySelector('h4')?.textContent ?? '').trim()),
    toast: (document.querySelector('[data-testid="toast-action"]')?.textContent ?? '').trim(),
    toastAll: [...document.querySelectorAll('[data-testid="toast"], [role="status"]')].map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)),
    sheet: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
    modal: [...document.querySelectorAll('[role="dialog"]')].length,
    bodyTail: document.body.innerText.replace(/\s+/g, ' ').slice(-160),
  };
});
console.log('after', JSON.stringify(after));
await page.screenshot({ path: 'qa-results/v2352/90-probe-delete.png' });
await browser.close().catch(() => undefined);
if (server) await server.close();
