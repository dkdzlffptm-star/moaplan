/**
 * v23.36 UX 탐색 2 — 준비물·공동보관함·비회원 공유·마이(백업) 여정 (390×844, 데모)
 *   npm run build:demo && node scripts/v2336-walk2.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2336', 'ux');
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
const newCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { window.localStorage.setItem('moaplan:tour:optout', '1'); window.localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await newCtx();
const page = await ctx.newPage();
const notes = [];
const diag = [];
const steps = [];
page.on('pageerror', (e) => notes.push(`PAGEERROR ${String(e).slice(0, 160)}`));
const shot = async (name, p = page) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(320); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const measure = async (label, p = page) => {
  const r = await p.evaluate(() => {
    const small = [];
    document.querySelectorAll('button, [role="button"], a[href]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.bottom < 0 || rect.top > innerHeight) return;
      if (rect.height < 32 || rect.width < 32) small.push({ t: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 26), w: Math.round(rect.width), h: Math.round(rect.height) });
    });
    return { docOverflow: document.documentElement.scrollWidth - innerWidth, small: small.slice(0, 10), smallCount: small.length };
  });
  return { label, ...r };
};
const step = async (name, fn) => { try { await fn(); steps.push({ name, ok: true }); } catch (e) { steps.push({ name, ok: false, error: String(e).slice(0, 180) }); } };
async function closeSheet() {
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click().catch(() => undefined);
  else await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
}
async function guestSignIn() {
  for (let i = 0; i < 12; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1700); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(800);
  }
}
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 12000 });
  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 12000 });

  // 준비물
  await step('checklist', async () => {
    await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
    await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
    await page.getByRole('button', { name: /준비물/ }).last().click();
    await page.waitForTimeout(1000);
    await shot('20-checklist-top');
    diag.push(await measure('checklist'));
    const packs = page.getByTestId('checklist-packs');
    if (await packs.count()) { await packs.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await shot('21-checklist-packs'); diag.push(await measure('checklist-packs')); }
    const weather = page.getByTestId('checklist-weather');
    if (await weather.count()) { await weather.scrollIntoViewIfNeeded(); await page.waitForTimeout(450); await shot('22-checklist-weather'); }
    const add = page.getByRole('button', { name: /담기|추가/ }).first();
    notes.push(`준비물 담기 버튼 ${await add.count()}`);
  });

  // 공동보관함(일정 → 후보 장소 담기)
  await step('stash', async () => {
    await page.getByRole('button', { name: /^일정/ }).last().click();
    await page.waitForTimeout(800);
    const pick = page.getByRole('button', { name: /공동보관함에서 장소 담기/ }).first();
    if (!(await pick.count())) { notes.push('보관함 진입 버튼 없음'); return; }
    await pick.scrollIntoViewIfNeeded();
    await pick.click();
    await page.waitForTimeout(1400);
    await shot('23-stash-pick');
    diag.push(await measure('stash-pick'));
    await closeSheet();
    // 홈 → 공동보관함 탭
    await page.getByRole('button', { name: /공동보관함/ }).first().click();
    await page.waitForTimeout(1200);
    await shot('24-stash-screen');
    diag.push(await measure('stash-screen'));
    const addBtn = page.getByTestId('stash-add-direct').first();
    if (await addBtn.count()) { await addBtn.click(); await page.waitForTimeout(700); await shot('25-stash-add'); diag.push(await measure('stash-add')); await closeSheet(); }
  });

  // 공유 → 비회원 열람
  let link = '';
  await step('share-public', async () => {
    await page.getByRole('button', { name: /^일정/ }).last().click();
    await page.waitForTimeout(700);
    await page.getByTestId('plan-share').first().click();
    await page.waitForTimeout(1200);
    await shot('26-share-sheet');
    diag.push(await measure('share-sheet'));
    link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
    if (!link) link = ((await page.getByText(/\/s\//).first().textContent().catch(() => '')) ?? '').trim();
    notes.push(`공유 링크 ${link.slice(0, 80)}`);
    await closeSheet();
    if (!link) return;
    const gctx = await newCtx();
    const gp = await gctx.newPage();
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(1500);
    await shot('27-share-public-top', gp);
    diag.push(await measure('share-public', gp));
    await gp.getByTestId('share-route-map').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await gp.waitForTimeout(900);
    await shot('28-share-public-map', gp);
    const info = await gp.evaluate(() => ({ h: document.body.scrollHeight, text: document.body.innerText.slice(0, 900) }));
    writeFileSync(path.join(OUT, 'share-public-text.txt'), info.text);
    notes.push(`공유 화면 높이 ${info.h}`);
    await gctx.close();
  });

  // 마이 → 백업 복원 진입(파일 선택창까지)
  await step('backup', async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^마이/ }).last().click();
    await page.waitForTimeout(900);
    const adv = page.getByTestId('me-advanced-toggle');
    if (await adv.count()) { await adv.click(); await page.waitForTimeout(500); }
    const restore = page.getByRole('button', { name: /백업 파일에서 복원/ }).first();
    if (await restore.count()) {
      await restore.scrollIntoViewIfNeeded();
      await shot('29-backup-row');
      diag.push(await measure('backup-row'));
      notes.push('백업 복원 행 있음');
    } else notes.push('백업 복원 행 없음');
    // 테마 칩 크기
    const theme = page.getByRole('button', { name: '다크', exact: true }).first();
    if (await theme.count()) { const b = await theme.boundingBox(); notes.push(`다크 칩 ${Math.round(b.width)}×${Math.round(b.height)}`); }
  });
} catch (e) {
  notes.push(`FATAL ${String(e).slice(0, 250)}`);
  await shot('99-fatal2').catch(() => undefined);
}
writeFileSync(path.join(OUT, 'walk2.json'), JSON.stringify({ at: new Date().toISOString(), steps, diag, notes }, null, 1));
console.log(steps.map((s) => `${s.ok ? 'OK' : 'NG'} ${s.name}${s.ok ? '' : ' — ' + s.error}`).join('\n'));
console.log(notes.join('\n'));
for (const d of diag) console.log('DIAG', d.label, 'overflow', d.docOverflow, 'small', d.smallCount, JSON.stringify(d.small.slice(0, 6)));
await browser.close();
if (server) await server.close();
