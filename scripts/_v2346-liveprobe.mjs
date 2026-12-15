/** v23.46 라이브 탐침 — 페이월 힌트/CTA 선택자와 화면 이동 스크롤 타이밍. */
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'https://moaplan-app.vercel.app';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON = (() => {
  try {
    const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
    return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
  } catch {
    return '';
  }
})();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan:tour:optout', '1');
  localStorage.setItem('moaplan.lang.v1', 'ko');
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.storeNotice.v1', 'done');
});
const page = await ctx.newPage();
const tokens = [];
const readToken = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch {}
    }
    return null;
  });
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => {});
    await page.waitForTimeout(1600);
  }
  if (await page.getByTestId('profile-save').count()) {
    await page.getByTestId('profile-save').click().catch(() => {});
    await page.waitForTimeout(2600);
    break;
  }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(700);
}
const tk = await readToken().catch(() => null);
if (tk) tokens.push(tk);

// 일정 → 정산 탭 → #/me 이동 스크롤 타이밍
const planBtn = page.getByRole('button', { name: /오사카|제주|일정/ }).first();
if (await planBtn.count()) {
  await planBtn.click().catch(() => {});
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1800);
  const splitBtn = page.getByRole('button', { name: /N빵|정산/ }).last();
  if (await splitBtn.count()) {
    await splitBtn.click().catch(() => {});
    await page.waitForTimeout(1500);
  }
}
console.log('before goto scrollY', await page.evaluate(() => Math.round(window.scrollY)));
await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
for (const ms of [0, 80, 300, 800, 1600]) {
  if (ms) await page.waitForTimeout(ms);
  const y = await page.evaluate(() => Math.round(window.scrollY));
  console.log(`t+${ms} scrollY ${y}`);
}
// 페이월 선택자 진단
const proBtn = page.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
if (await proBtn.count()) {
  await proBtn.click().catch(() => {});
  await page.waitForTimeout(1600);
  console.log(JSON.stringify(await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const q = (s) => dlg?.querySelector(s) ?? null;
    const opt = q('[data-testid="pro-option-team"]');
    const hintByClass = q('[data-testid="pro-option-team"] p.text-brand-700');
    const paras = opt ? [...opt.querySelectorAll('p')].map((p) => ({ cls: p.className, text: (p.textContent ?? '').trim().slice(0, 40) })) : null;
    const cta = q('[data-testid="pro-trial-start"]');
    return {
      hasDlg: Boolean(dlg),
      hasOption: Boolean(opt),
      hintByClass: hintByClass ? (hintByClass.textContent ?? '').trim() : null,
      paras,
      ctaParentClass: cta?.parentElement?.className ?? null,
      ctaClosestSticky: Boolean(cta?.closest('div.sticky')),
      stickyCount: dlg ? dlg.querySelectorAll('div.sticky').length : null,
    };
  }), null, 1));
}
for (const token of tokens) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    console.log('delete guest', res.status);
  } catch (e) {
    console.log('delete failed', String(e).slice(0, 80));
  }
}
await browser.close();
