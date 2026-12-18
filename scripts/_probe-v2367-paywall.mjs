import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const BASE = 'https://moaplan-app.vercel.app';
const envText = readFileSync('.env', 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const SUPABASE_ANON = env('VITE_SUPABASE_ANON_KEY');
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan:tour:optout': '1', 'moaplan.profile.skip': '1', 'moaplan.lang.v1': 'ko', 'moaplan.storeNotice.v1': 'done', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.guide.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
let token = null;
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  if (await p.getByText('로그인 없이 둘러보기').count()) { await p.getByText('로그인 없이 둘러보기').first().click().catch(() => undefined); await p.waitForTimeout(5000); }
  if (await p.getByTestId('nickname-name').count()) { await p.getByTestId('nickname-name').fill('성우').catch(() => undefined); await p.getByTestId('nickname-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (const label of ['나중에', '닫기', '건너뛰기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(400); } }
  token = await p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try { const v = JSON.parse(localStorage.getItem(key) ?? '{}'); const f = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null; if (f) return f; } catch { /* ignore */ }
    }
    return null;
  });
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1100); }
  const pay = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim(), codes: [...(el.innerText ?? '').trim()].filter((c) => c.charCodeAt(0) > 126).map((c) => c.charCodeAt(0)) };
    };
    const dlg = document.querySelector('[role="dialog"]');
    return { cta: box('[data-testid="pro-trial-start"]'), chip2: box('[data-testid="pro-cta-beta-chip"]'), note2: box('[data-testid="pro-beta-note"]'), row: box('[data-testid="pro-cta-note-row"]'), dlg: dlg ? { w: Math.round(dlg.getBoundingClientRect().width), left: Math.round(dlg.getBoundingClientRect().left) } : null, vw: innerWidth };
  });
  console.log(JSON.stringify(pay, null, 1));
  const c = pay.chip2 ?? {};
  console.log('clauses', {
    hasChip: Boolean(pay.chip2),
    chipRe: /베타 · 실결제 없이 30일/.test(c.text ?? ''),
    hasNote: Boolean(pay.note2),
    noteRe: /정식 요금은 출시 때 따로 안내/.test(pay.note2?.text ?? ''),
    noPayInNote: !/결제 없/.test(pay.note2?.text ?? ''),
    noBetaInNote: !/베타/.test(pay.note2?.text ?? ''),
    sameRow: Math.abs((c.top ?? -99) - (pay.note2?.top ?? -1)) <= 4,
    belowCta: (c.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2,
    rightOk: (c.right ?? 999) <= 390,
  });
} finally {
  if (token && SUPABASE_URL) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    console.log('cleanup', res ? res.status : 'err');
  }
  await browser.close();
}
