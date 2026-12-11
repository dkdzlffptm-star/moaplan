/**
 * 실작동 끝단 점검 공용 하네스 — 게스트 세션 저장/재사용, 화면 덤프, 팝업·다운로드·네트워크 수집.
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
  process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}

export const ROOT = '/workspace/work/moaplan';
export const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
export const QDIR = path.join(ROOT, 'qa-results');
export const STATE = path.join(QDIR, 'audit-guest-state.json');
export const DL = path.join(QDIR, 'audit-downloads');
mkdirSync(DL, { recursive: true });

export function env() {
  return Object.fromEntries(
    readFileSync(path.join(ROOT, '.env'), 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
}

export const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

export async function openContext({ state = true, geolocation = { latitude: 34.6937, longitude: 135.5023 } } = {}) {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    geolocation,
    permissions: ['geolocation', 'clipboard-read', 'clipboard-write'],
    acceptDownloads: true,
    userAgent: MOBILE_UA,
    ...(state && existsSync(STATE) ? { storageState: STATE } : {}),
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {}
  });
  const log = { console: [], pageerror: [], http: [], popups: [], downloads: [] };
  ctx.on('page', (p) => {
    p.on('console', (m) => {
      if (m.type() === 'error') log.console.push(m.text().slice(0, 300));
    });
    p.on('pageerror', (e) => log.pageerror.push(String(e).slice(0, 300)));
    p.on('response', (r) => {
      if (r.status() >= 400) log.http.push(`${r.status()} ${r.url().slice(0, 180)}`);
    });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') log.console.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => log.pageerror.push(String(e).slice(0, 300)));
  page.on('response', (r) => {
    if (r.status() >= 400) log.http.push(`${r.status()} ${r.url().slice(0, 180)}`);
  });
  page.on('download', async (d) => {
    const name = d.suggestedFilename();
    const target = path.join(DL, name);
    await d.saveAs(target).catch(() => {});
    log.downloads.push({ name, path: target });
    console.log('DOWNLOAD', name, target);
  });
  return { browser, ctx, page, log };
}

export function makeTools(page, log, prefix = 'audit') {
  const body = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\n{2,}/g, '\n');
  const shot = async (name) => {
    const file = path.join(QDIR, `${prefix}_${name}.png`);
    await page.screenshot({ path: file, timeout: 20000 }).catch(() => {});
    return file;
  };
  const dump = async (name) => {
    const file = path.join(QDIR, `${prefix}_${name}.txt`);
    writeFileSync(file, await body());
    await shot(name);
    return file;
  };
  const tap = async (id, { timeout = 12000 } = {}) => {
    const el = page.getByTestId(id).first();
    await el.waitFor({ timeout });
    await el.click({ timeout });
    await page.waitForTimeout(400);
  };
  const tapText = async (re, { timeout = 12000 } = {}) => {
    const el = page.getByText(re).first();
    await el.waitFor({ timeout });
    await el.click({ timeout });
    await page.waitForTimeout(400);
  };
  const has = async (id) => (await page.getByTestId(id).count()) > 0;
  const waitText = async (re, timeout = 8000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (re.test(await body())) return true;
      await page.waitForTimeout(300);
    }
    return false;
  };
  return { body, shot, dump, tap, tapText, has, waitText };
}

export async function guestLogin(page, { waitMs = 45000 } = {}) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  if (await page.getByTestId('home-new-plan').count()) return 'already';
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 }).catch(() => {});
  let deadline = Date.now() + waitMs;
  let reclicks = 0;
  while (Date.now() < deadline) {
    if (!(await page.getByTestId('home-new-plan').count()) && reclicks < 2 && Date.now() > deadline - waitMs + 25000) {
      const b = await page.locator('body').innerText().catch(() => '');
      if (/로그인 없이 둘러보기/.test(b)) {
        await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => {});
        reclicks += 1;
        deadline = Date.now() + 30000;
      }
    }
    if (await page.getByTestId('profile-name').count()) {
      await page.getByTestId('profile-name').fill(`감사${Date.now().toString().slice(-5)}`);
      await page.getByTestId('profile-handle').fill(`audit${Date.now().toString().slice(-6)}`);
      await page.waitForTimeout(1200);
      await page.getByTestId('profile-save').click().catch(() => {});
      await page.waitForTimeout(2500);
      return 'profile';
    }
    if (await page.getByTestId('home-new-plan').count()) return 'home';
    await page.waitForTimeout(900);
  }
  return 'timeout';
}

export async function deleteGuest(page) {
  const token = await accessToken(page);
  if (!token) return 'no-token';
  const e = env();
  const res = await fetch(`${e.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: e.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}

export async function accessToken(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token;
        if (token) return token;
      } catch {}
    }
    return null;
  });
}

export function report(name, results) {
  const file = path.join(QDIR, name);
  writeFileSync(
    file,
    JSON.stringify(
      { at: new Date().toISOString(), base: BASE, total: results.length, results },
      null,
      1,
    ),
  );
  return file;
}
