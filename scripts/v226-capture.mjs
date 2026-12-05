/**
 * v22.6 준비 — 라이브 0.7.5(v22.5) 사용자 흐름 스크린샷 캡처(제미나이 교차검증 입력용).
 *
 *   node scripts/v226-capture.mjs                                  # 라이브
 *   node scripts/v226-capture.mjs --base=http://127.0.0.1:4226      # 로컬 dist
 *
 * 390×844 · 해외(레이캬비크) 일정 생성 → 장소 추가(지도 선택·검색) → 타임라인/동선 →
 * N빵 정산 → 준비물 → 보관함 → 목적지 변경 → 공유 시트 → 비로그인 게스트 미리보기.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LOCAL = process.argv.includes('--local');
let BASE = (argBase ? argBase.slice('--base='.length) : LOCAL ? 'http://127.0.0.1:4226' : 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
let server = null;
const tag = process.argv.find((a) => a.startsWith('--tag='))?.slice('--tag='.length) ?? 'g';
const stamp = Date.now().toString().slice(-6);
const wait = (t, ms) => t.waitForTimeout(ms);
const shots = [];
const log = (...a) => console.log(...a);

async function shot(target, name) {
  const file = path.join(ROOT, `v226${tag}_${name}.png`);
  await target.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  log('shot', path.basename(file));
}

async function closeSheets(target) {
  for (let i = 0; i < 6; i += 1) {
    if ((await target.getByRole('dialog').count()) === 0) break;
    await target.keyboard.press('Escape').catch(() => undefined);
    await wait(target, 350);
  }
}

async function ensureProfile(target, name, handle) {
  if (!(await target.getByTestId('profile-name').count())) return true;
  await target.getByTestId('profile-name').fill(name).catch(() => undefined);
  await target.getByTestId('profile-handle').fill(handle).catch(() => undefined);
  await wait(target, 1800);
  await target.getByTestId('profile-save').click().catch(() => undefined);
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (!(await target.getByTestId('profile-name').count())) return true;
    await wait(target, 700);
  }
  return false;
}

async function signIn(target, name, handle) {
  await target.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(target, 2400);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await target
      .getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ })
      .first()
      .click({ timeout: 45000 })
      .catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await target.getByTestId('profile-name').count()) {
        await ensureProfile(target, name, handle);
        await wait(target, 2200);
        if (await target.getByTestId('home-new-plan').count()) return true;
      }
      if ((await target.getByTestId('home-new-plan').count()) && !(await target.getByTestId('profile-name').count())) return true;
      await wait(target, 1200);
    }
  }
  return false;
}

async function waitPlan(target) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 900);
  await wait(target, 2600);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 600);
  }
  return /#\/plan\//.test(target.url());
}

async function main() {
  if (LOCAL && !argBase) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4226, strictPort: true }, logLevel: 'error' });
  }
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const page = await ctx.newPage();
  const NAME = `검증${stamp}`;
  const HANDLE = `v226${stamp}`;
  log('signIn', await signIn(page, NAME, HANDLE));
  await wait(page, 1200);
  await shot(page, '01_home');

  // ── 새 일정: 해외(레이캬비크) ─────────────────────────────
  try {
    await page.getByTestId('home-new-plan').click({ timeout: 20000 });
    await wait(page, 900);
    await shot(page, '02_newplan_start');
    await page.getByTestId('newplan-manual').click({ timeout: 15000 });
    await wait(page, 800);
    await page.locator('#plan-title').fill(`레이캬비크 ${stamp}`);
    await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
    await wait(page, 500);
    await page.getByTestId('newplan-dest-input').fill('레이캬비크');
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline) {
      const text = (await page.locator('[data-testid="newplan-dest-suggest"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (/레이캬비크/.test(text) && /전 세계/.test(text)) break;
      await wait(page, 800);
    }
    await shot(page, '03_newplan_reykjavik_search');
    const globalRows = page.locator('[data-testid^="newplan-dest-global-"]');
    if (await globalRows.count()) {
      await globalRows.first().click({ timeout: 15000 });
      await wait(page, 1800);
    }
    await shot(page, '04_newplan_reykjavik_selected');
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    log('plan created', await waitPlan(page));
    await shot(page, '05_plan_reykjavik_top');

    // ── 장소 추가: 지도에서 선택(추천 스팟) ─────────────────
    await page.getByTestId('map-add-place-empty').click({ timeout: 15000 }).catch(async () => {
      await page.getByTestId('timeline-add-place').click({ timeout: 15000 }).catch(() => undefined);
    });
    await wait(page, 3200);
    await shot(page, '06_mappicker_top');
    await page.getByTestId('map-picker-nearby').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(page, 600);
    await shot(page, '07_mappicker_nearby');
    const nearbyText = (await page.getByTestId('map-picker-nearby').innerText().catch(() => '')).replace(/\s+/g, ' ');
    log('nearby:', nearbyText);
    // 지도 가운데 선택 → 이름 → 저장
    await page.getByTestId('map-picker-center').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2200);
    await page.getByTestId('map-picker-name').fill('할그림스키르카 교회').catch(() => undefined);
    await wait(page, 400);
    await shot(page, '08_mappicker_filled');
    const saveBtn = page.getByRole('button', { name: /일정에 추가|추가하기|저장/ }).last();
    await saveBtn.click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2600);
    await closeSheets(page);
    await wait(page, 1200);
    await shot(page, '09_timeline_one_item');

    // ── 두 번째 장소: 검색으로 추가 ─────────────────────────
    await page.getByTestId('timeline-add-place').click({ timeout: 15000 }).catch(() => undefined);
    await wait(page, 2600);
    const search = page.locator('#map-picker-search, [data-testid="map-picker-search"]').first();
    await search.fill('블루 라군').catch(() => undefined);
    await wait(page, 4200);
    await shot(page, '10_mappicker_search');
    await closeSheets(page);
    await wait(page, 900);

    // ── 타임라인·도구·정산·준비물 ──────────────────────────
    await shot(page, '11_timeline');
    await page.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1200);
    await shot(page, '12_tools');
    await closeSheets(page);
    await wait(page, 700);
    await page.getByTestId('plan-subtab-split').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1400);
    await shot(page, '13_split_empty');
    await page.getByTestId('split-empty-add').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1500);
    await shot(page, '14_add_expense');
    await closeSheets(page);
    await wait(page, 700);
    await page.getByTestId('plan-subtab-checklist').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1200);
    await shot(page, '15_checklist');
    await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1000);

    // ── 목적지 변경 시트 ──────────────────────────────────
    await page.getByTestId('plan-destination-open').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1300);
    await shot(page, '16_destpicker');
    await closeSheets(page);
    await wait(page, 800);

    // ── 공유 시트 → 링크 복사 ─────────────────────────────
    await page.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1600);
    await shot(page, '17_share_sheet');
    const linkText = (await page.getByTestId('share-link-text').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    log('share link:', linkText.slice(0, 160));
    await closeSheets(page);
    await wait(page, 800);

    // ── 보관함 ───────────────────────────────────────────
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(page, 2600);
    await shot(page, '18_stash');
    await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await wait(page, 2200);
    await shot(page, '19_home_with_plan');

    // ── 비로그인 공유 미리보기 ────────────────────────────
    if (/https?:\/\//.test(linkText)) {
      const guest = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: 'ko-KR',
        timezoneId: 'Asia/Seoul',
      });
      const gp = await guest.newPage();
      await gp.goto(linkText, { waitUntil: 'domcontentloaded' });
      await wait(gp, 3600);
      await shot(gp, '20_share_guest_top');
      await gp.mouse.wheel(0, 700);
      await wait(gp, 900);
      await shot(gp, '21_share_guest_scrolled');
      await gp.mouse.wheel(0, 1400);
      await wait(gp, 900);
      await shot(gp, '22_share_guest_bottom');
      log('guest body:', (await gp.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 900));
      await guest.close();
    }
  } catch (error) {
    log('ERROR', String(error).slice(0, 400));
    await shot(page, '99_error');
  }

  log('shots:', shots.length);

  // 테스트 계정 정리(생성한 게스트만)
  try {
    const envText = await import('node:fs').then((fs) => fs.readFileSync(path.join(ROOT, '.env'), 'utf8'));
    const env = Object.fromEntries(
      envText
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const token = await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (t) return t;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
    if (token && env.VITE_SUPABASE_URL) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      log('cleanup account:', res.status);
    }
  } catch (error) {
    log('cleanup failed', String(error).slice(0, 200));
  }

  await browser.close();
  if (server) await server.close();
}

main();
