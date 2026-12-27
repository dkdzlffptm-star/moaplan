/**
 * v23.143 실측 프로브 — 데모 빌드(dist · 4173 preview).
 *  ① 페이월(05) 중첩 박스 다이어트: 대화상자 높이 · 경계 카드(pro-compare-glance) · 예시 2열 · 기준 줄 · 격자 · 견본 줄
 *  ② 게스트 저장 시트(09): 대화상자 높이 · 헤더 진행 알약 · 안전 카드 · 단계 칩
 *  ③ 색 대비: 브랜드 기본색 rgb(23,95,214) · 다크 text-brand — 홈·마이·페이월
 *
 *   node scripts/_v23144_probe.mjs [suffix]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const suffix = process.argv[2] ?? 'after';
const OUT = path.join(ROOT, 'qa-results', `_v23144_probe_${suffix}`);
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(900);
};

const payMeasure = (p) => p.evaluate(() => {
  const box = (id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, border: cs.borderTopWidth, radius: parseFloat(cs.borderTopLeftRadius), shadow: cs.boxShadow.slice(0, 40) };
  };
  const dlg = document.querySelector('[role="dialog"]');
  const dr = dlg?.getBoundingClientRect();
  const scroll = dlg ? { sh: dlg.scrollHeight, ch: dlg.clientHeight } : null;
  const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); const cs = getComputedStyle(li); const sp = li.querySelector('span') ?? li; const scs = getComputedStyle(sp); return { h: Math.round(r.height), bg: scs.backgroundColor, shadow: scs.boxShadow.slice(0, 30), radius: parseFloat(scs.borderTopLeftRadius) }; });
  const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
  return {
    dlg: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), w: Math.round(dr.width) } : null,
    scroll,
    example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'),
    glance: box('pro-compare-glance'), baseline: box('pro-free-baseline'), baselineRow: box('pro-status-now-row'),
    unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'),
    ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
    cta: box('pro-trial-start'), noteRow: box('pro-cta-note-row'),
    lis, scrollW: document.documentElement.scrollWidth,
  };
});
const guestMeasure = (p) => p.evaluate(() => {
  const box = (id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, ring: cs.boxShadow.slice(0, 30) };
  };
  const dlg = document.querySelector('[role="dialog"]');
  const dr = dlg?.getBoundingClientRect();
  return {
    dlg: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height) } : null,
    scroll: dlg ? { sh: dlg.scrollHeight, ch: dlg.clientHeight } : null,
    progress: box('guest-sheet-progress'), summary: box('guest-save-summary'), safe: box('guest-sheet-safe-card'),
    steps: box('guest-sheet-steps'), note: box('guest-sheet-steps-note'), next: box('guest-sheet-next-step'), path: box('guest-sheet-backup-path'),
    backup: box('guest-sheet-backup'), fold: box('guest-sheet-login-fold'), more: box('guest-sheet-more'),
    scrollW: document.documentElement.scrollWidth,
  };
});

const out = { at: new Date().toISOString(), suffix, paywall: {}, guest: {}, colors: {} };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await enterGuest(p);
  out.colors.home = await p.evaluate(() => {
    const g = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return { color: cs.color, bg: cs.backgroundColor }; };
    const scope = document.querySelector('[data-testid="home-plan-count"]') ?? null;
    return { newPlan: g('[data-testid="home-new-plan"]'), aiBadge: g('[data-testid="home-ai-free-badge"]'), tabActive: g('nav button[aria-current="page"], nav button[class*="bg-brand-50"]'), scope: Boolean(scope) };
  });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  out.colors.me = await p.evaluate(() => {
    const g = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return { color: cs.color, bg: cs.backgroundColor, grad: cs.backgroundImage.slice(0, 80) }; };
    return { header: g('[data-testid="me-profile-card"] > div'), statNum: g('[data-testid="me-profile-card"] p.text-brand'), backupBtn: g('[data-testid="me-backup-export"]') };
  });
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  out.paywall = await payMeasure(p);
  await p.screenshot({ path: path.join(OUT, 'paywall-390.png') });
  out.colors.payBadgeGrad = await p.evaluate(() => {
    const el = [...document.querySelectorAll('[role="dialog"] span')].find((s) => /MOAPLAN TEAM PASS/.test(s.textContent ?? ''));
    if (!el) return null; const cs = getComputedStyle(el); return { color: cs.color, bg: cs.backgroundColor, grad: cs.backgroundImage.slice(0, 90) };
  });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const wToggle = p.getByTestId('guest-warning-toggle');
  if (await wToggle.count()) { await wToggle.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  out.guest = await guestMeasure(p);
  await p.screenshot({ path: path.join(OUT, 'guest-sheet-390.png') });
  out.errors = errors;
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const brief = { paywall: out.paywall, guest: out.guest, colors: out.colors };
console.log(JSON.stringify(brief, null, 1));
