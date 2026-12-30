/** v23.163 미세 측정 — 06a 배너 본문 줄 수/높이 후보 문구별, 페이월 320 타이틀 후보. */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
const warn = p.getByTestId('guest-warning-toggle').first();
if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(400); }
const cands = [
  '브라우저 기록을 지우거나 기기를 바꾸면 사라질 수 있어요. 1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원. 카카오 로그인은 새 계정으로 시작돼요.',
  '임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요. 1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원. 카카오 로그인은 새 계정으로 시작돼요.',
  '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요. 1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원. 카카오 로그인은 새 계정으로 시작돼요.',
  '기록을 지우거나 기기를 바꾸면 사라져요 — 임시 게스트 계정에만 저장돼요. 1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원. 카카오 로그인은 새 계정으로 시작돼요.',
];
const res = await p.evaluate((list) => {
  const el = document.querySelector('[data-testid="guest-warning-body"] p');
  if (!el) return null;
  const out = [];
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
  const w = el.clientWidth;
  for (const t of list) {
    el.textContent = t;
    out.push({ len: t.length, w, lines: Math.round(el.getBoundingClientRect().height / lh), h: Math.round(el.getBoundingClientRect().height) });
  }
  return { w, lh, out };
}, cands);
console.log(JSON.stringify(res, null, 1));
await ctx.close();
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
