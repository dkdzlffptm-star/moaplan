/**
 * v23.36 11:00 회차 — 실사용자 UX 탐색(390×844, 데모 빌드)
 * 이번 회차에 덜 봤던 여정: AI 10초 코스 생성·수정 / 준비물·공동보관함 / 비회원 공유 #/s/... / 마이페이지·백업
 *
 *   npm run build:demo && node scripts/v2336-walk.mjs
 * 결과: qa-results/v2336/ux/*.png · qa-results/v2336/ux/walk.json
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
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'ko-KR', timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try { window.localStorage.setItem('moaplan:tour:optout', '1'); window.localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ }
  });
  return ctx;
};
const ctx = await newCtx();
const page = await ctx.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => pageErrors.push(String(e)));

const steps = [];
const notes = [];
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(320); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
/** 화면 진단: 가로 넘침·보이는 버튼 최소 크기·본문 글자 크기 분포 */
const measure = async (label) => {
  const r = await page.evaluate(() => {
    const vw = window.innerWidth;
    const docOverflow = document.documentElement.scrollWidth - vw;
    const small = [];
    document.querySelectorAll('button, [role="button"], a[href]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return;
      if (rect.height < 32 || rect.width < 32) {
        small.push({ t: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28), w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    });
    return { docOverflow, small: small.slice(0, 12), smallCount: small.length };
  });
  return { label, ...r };
};

const step = async (name, fn) => {
  try { await fn(); steps.push({ name, ok: true }); } catch (e) { steps.push({ name, ok: false, error: String(e).slice(0, 200) }); notes.push(`STEP FAIL ${name}: ${String(e).slice(0, 180)}`); }
};

async function guestSignIn() {
  for (let i = 0; i < 12; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1700); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(800);
  }
}

const diag = [];
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 12000 });
  await guestSignIn();
  await page.getByText('AI 10초 코스').first().waitFor({ timeout: 12000 });
  await shot('01-home');
  diag.push(await measure('home'));

  // ── 1) AI 10초 코스: 생성 → 결과 확인 → 수정(항목 변경) → 적용
  await step('ai-generate', async () => {
    await page.getByRole('button', { name: /AI 10초 코스/ }).first().click();
    await page.getByRole('dialog').waitFor({ timeout: 6000 });
    await shot('02-ai-sheet');
    diag.push(await measure('ai-sheet'));
    await page.locator('textarea').first().fill('부산 2박 3일, 해운대·광안리 중심으로 먹거리 위주');
    await page.getByTestId('ai-run').click();
    await page.getByText('AI가 만든 코스').waitFor({ timeout: 25000 });
    await page.waitForTimeout(600);
    await shot('03-ai-result');
    diag.push(await measure('ai-result'));
    const rows = await page.getByTestId('ai-item-row').count();
    notes.push(`AI 결과 항목 ${rows}건`);
    // 결과에서 Day 지정·항목 수정 UI 확인
    const dayTargets = await page.getByTestId('ai-day-target').count();
    notes.push(`AI 결과 Day 지정 칩 ${dayTargets}개`);
    const freeLimit = await page.getByTestId('ai-free-limit').first().textContent().catch(() => null);
    notes.push(`무료 한도 문구: ${freeLimit ?? '(없음)'}`);
  });

  await step('ai-apply-and-edit', async () => {
    await page.getByTestId('ai-apply').click();
    await page.getByText(/Day 1/).first().waitFor({ timeout: 12000 });
    await page.waitForTimeout(900);
    await shot('04-ai-applied-timeline');
    diag.push(await measure('ai-applied'));
    // 첫 장소 카드 수정 시트
    const edit = page.getByTestId('item-edit').first();
    if (await edit.count()) { await edit.click(); await page.waitForTimeout(700); await shot('05-item-edit'); diag.push(await measure('item-edit')); await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    // ⋯ 메뉴(대안·코멘트·바우처) 확인
    const more = page.getByTestId('item-more').first();
    if (await more.count()) { await more.click(); await page.waitForTimeout(500); await shot('06-item-more'); diag.push(await measure('item-more')); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  });

  // ── 2) 준비물 + 공동보관함
  await step('checklist', async () => {
    await page.getByRole('button', { name: /준비물/ }).last().click();
    await page.waitForTimeout(900);
    await shot('07-checklist-top');
    diag.push(await measure('checklist'));
    const packs = page.getByTestId('checklist-packs');
    if (await packs.count()) { await packs.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await shot('08-checklist-packs'); diag.push(await measure('checklist-packs')); }
    const weather = page.getByTestId('checklist-weather');
    if (await weather.count()) { await weather.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await shot('09-checklist-weather'); }
  });

  await step('stash', async () => {
    await page.getByRole('button', { name: /일정$/ }).first().click().catch(() => undefined);
    await page.waitForTimeout(600);
    const pick = page.getByRole('button', { name: /공동보관함에서 장소 담기/ }).first();
    if (await pick.count()) {
      await pick.click(); await page.waitForTimeout(1200); await shot('10-stash-pick'); diag.push(await measure('stash-pick'));
      const add = page.getByTestId('stash-add-direct').first();
      if (await add.count()) { await add.click(); await page.waitForTimeout(700); await shot('11-stash-add'); diag.push(await measure('stash-add')); await page.keyboard.press('Escape'); }
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    } else { notes.push('공동보관함 진입 버튼을 찾지 못함'); }
  });

  // ── 3) 비회원 공유 #/s/...
  let shareLink = '';
  await step('share-sheet', async () => {
    await page.getByTestId('plan-share').first().click();
    await page.waitForTimeout(1000);
    await shot('12-share-sheet');
    diag.push(await measure('share-sheet'));
    shareLink = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
    if (!shareLink) shareLink = ((await page.getByText(/\/s\//).first().textContent().catch(() => '')) ?? '').trim();
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  });

  await step('public-share-view', async () => {
    if (!shareLink) { notes.push('공유 링크 텍스트를 얻지 못함'); return; }
    const guestCtx = await newCtx();
    const gp = await guestCtx.newPage();
    await gp.goto(shareLink.startsWith('http') ? shareLink : `${BASE}/#/s/${shareLink.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(1200);
    await gp.screenshot({ path: path.join(OUT, '13-share-public-top.png') });
    await gp.getByTestId('share-route-map').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await gp.waitForTimeout(800);
    await gp.screenshot({ path: path.join(OUT, '14-share-public-map.png') });
    const txt = await gp.evaluate(() => document.body.innerText.slice(0, 1200));
    writeFileSync(path.join(OUT, 'share-public-text.txt'), txt);
    const overflow = await gp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    notes.push(`비회원 공유 화면 가로 넘침 ${overflow}`);
    await guestCtx.close();
  });

  // ── 4) 마이페이지·백업
  await step('mypage', async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: /^마이/ }).last().click();
    await page.waitForTimeout(900);
    await shot('15-mypage');
    diag.push(await measure('mypage'));
    const adv = page.getByTestId('me-advanced-toggle');
    if (await adv.count()) {
      await adv.click(); await page.waitForTimeout(600); await shot('16-mypage-advanced'); diag.push(await measure('mypage-advanced'));
      const body = await page.getByTestId('me-advanced-body').first().textContent().catch(() => '');
      notes.push(`고급 설정 항목: ${String(body).replace(/\s+/g, ' ').slice(0, 300)}`);
    }
  });
} catch (e) {
  notes.push(`FATAL ${String(e).slice(0, 300)}`);
  await shot('99-fatal').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'walk.json'), JSON.stringify({ at: new Date().toISOString(), steps, diag, notes, consoleErrors: consoleErrors.slice(0, 20), pageErrors: pageErrors.slice(0, 10) }, null, 1));
console.log('steps', steps.map((s) => `${s.ok ? 'OK' : 'NG'} ${s.name}`).join(' · '));
console.log('notes', notes.join(' | '));
console.log('pageErrors', pageErrors);
for (const d of diag) console.log('DIAG', d.label, 'overflow', d.docOverflow, 'small', d.smallCount, JSON.stringify(d.small.slice(0, 6)));
await browser.close();
if (server) await server.close();
