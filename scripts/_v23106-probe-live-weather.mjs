/** v23.108 라이브 날씨 실측 프로브 — Open-Meteo 응답·checklist-weather 유무 (게스트 1 생성 → 정리 204) */
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
process.env.LD_LIBRARY_PATH = [...[sysroot, ...deps].filter((d) => existsSync(d)), String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const ROOT = process.cwd();
const env = Object.fromEntries(readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan.profile.skip', '1'); localStorage.setItem('moaplan.guide.v1', 'done'); localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.storeNotice.v1', 'done'); localStorage.setItem('moaplan.lang.v1', 'ko'); localStorage.setItem('moaplan.guestSaveNudge.v1', 'done'); } catch { /* ignore */ } });
const p = await ctx.newPage();
const om = [];
p.on('response', (r) => { if (/open-meteo/.test(r.url())) om.push(`${r.status()} ${r.url().slice(0, 140)}`); });
let token = null;
p.on('request', (r) => { const h = r.headers(); if (/auth\/v1\/token/.test(r.url()) && r.method() === 'POST') token = token; });
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('home-purpose').count()) break; await p.waitForTimeout(500); }
const hero = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
const heroText = await hero.innerText().catch(() => '');
console.log('hero:', heroText.replace(/\s+/g, ' ').slice(0, 120));
await hero.click().catch(() => undefined);
await p.waitForTimeout(2500);
console.log('heading:', (await p.evaluate(() => (document.querySelector('h1')?.innerText ?? '').replace(/\s+/g, ' '))).slice(0, 80));
console.log('body1:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 240));
console.log('dlg:', await p.evaluate(() => Boolean(document.querySelector('[role="dialog"]'))));
await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
await p.waitForTimeout(2500);
console.log('body2:', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 300));
console.log('tabs:', await p.evaluate(() => [...document.querySelectorAll('[data-testid^="plan-tab-"]')].map((e) => `${e.getAttribute('data-testid')}=${(e.innerText ?? '').trim()}|${e.getAttribute('aria-selected') ?? e.getAttribute('data-active') ?? ''}`).join(' · ')));
for (let i = 0; i < 12; i += 1) {
  const st = await p.evaluate(() => ({ card: Boolean(document.querySelector('[data-testid="checklist-weather"]')), fb: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')), txt: (document.body.innerText.match(/날씨[^\n]{0,60}/) ?? []).slice(0, 3) }));
  if (st.card || st.fb || i === 11) { console.log('state', i, JSON.stringify(st)); break; }
  await p.waitForTimeout(500);
}
console.log('open-meteo responses:', om.slice(0, 10));
/* 정리: 현재 세션 토큰으로 delete_my_account */
const storage = await p.evaluate(() => { const out = {}; for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); out[k] = localStorage.getItem(k)?.slice(0, 200); } return out; });
const sesKey = Object.keys(storage).find((k) => /auth-token/.test(k));
if (sesKey) {
  const raw = await p.evaluate((k) => localStorage.getItem(k), sesKey);
  try { const s = JSON.parse(raw); const tok = s?.access_token ?? s?.currentSession?.access_token ?? s?.session?.access_token; if (tok) { const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: '{}' }); console.log('cleanup', res.status); } } catch (e) { console.log('cleanup err', String(e)); }
} else console.log('no session key found', Object.keys(storage).slice(0, 10));
await browser.close();
