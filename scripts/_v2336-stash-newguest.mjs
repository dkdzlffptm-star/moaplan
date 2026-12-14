/** 라이브 새 게스트: 공동보관함에 보드가 없을 때 '장소 담기'가 어떻게 동작하는지 (v23.36 후속 확인) */
import { chromium } from 'playwright';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2336-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const ANON = readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY=')).split('=').slice(1).join('=').trim();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const log = [];
let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 });
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /공동보관함/ }).first().click();
  await page.waitForTimeout(1800);
  log.push(`보드 수: ${await page.locator('[data-testid="stash-active-board"]').count()}`);
  await page.getByTestId('stash-add-open').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, '09-stash-add-newguest_390x844.png') });
  const dialogs = await page.getByRole('dialog').count();
  const text = (await page.getByRole('dialog').last().innerText().catch(() => '')) || (await page.evaluate(() => document.body.innerText.slice(0, 400)));
  log.push(`dialog ${dialogs} · ${text.replace(/\s+/g, ' ').slice(0, 260)}`);
  token = await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try { const v = JSON.parse(localStorage.getItem(key) ?? '{}'); const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null; if (t) return t; } catch { /* ignore */ }
    }
    return null;
  });
} catch (e) {
  log.push(`ERR ${String(e).slice(0, 200)}`);
} finally {
  if (token) {
    const r = await fetch('https://bjoecnlkgytzybbjbfaj.supabase.co/rest/v1/rpc/delete_my_account', { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    log.push(`게스트 정리 ${r?.status}`);
  }
  console.log(log.join('\n'));
  writeFileSync(path.join(OUT, 'stash-newguest.json'), JSON.stringify({ at: new Date().toISOString(), log }, null, 1));
  await browser.close();
}
