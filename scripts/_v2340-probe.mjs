/**
 * v23.40 탐침 — notes/외부 평가 UX 후보 4건을 390×844 실화면에서 잰다(데모).
 *   ① 마이페이지 게스트 배너 CTA vs 로그인 화면 공급자 표기
 *   ② 첫 진입 토스트 vs 홈 FAB 겹침
 *   ③ 페이월 '베타' 안내 문구 반복
 *   ④ 일정 상단 밀집 · 홈 협업 유도 동선
 *
 *   npm run build:demo && node scripts/_v2340-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2340', 'probe');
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
const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const report = { at: new Date().toISOString(), base: BASE };

async function shot(p, name) {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
}

/* ── ① 로그인 화면 공급자 표기 ─────────────────────────────── */
{
  const ctx = await newCtx();
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  report.login = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.dataset.providerReady !== undefined);
    return btns.map((b) => ({
      text: (b.textContent ?? '').trim(),
      ready: b.dataset.providerReady,
      soon: /출시 예정/.test(b.textContent ?? ''),
      rect: (({ x, y, width, height }) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(width), h: Math.round(height) }))(b.getBoundingClientRect()),
    }));
  });
  await shot(p, '01-login');
  await ctx.close();
}

/* ── ② 첫 진입 토스트 vs FAB ──────────────────────────────── */
{
  const ctx = await newCtx();
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  await enter.click().catch(() => undefined);
  /* 토스트·FAB 를 250ms 간격으로 8초 관찰 */
  const series = [];
  const t0 = Date.now();
  for (let i = 0; i < 32; i += 1) {
    const snap = await p.evaluate(() => {
      const toast = document.querySelector('[role="status"]');
      const fab = document.querySelector('[data-testid="home-new-plan"]');
      const r = (el) => (el ? (({ top, bottom, left, right, width, height }) => ({ top: Math.round(top), bottom: Math.round(bottom), left: Math.round(left), right: Math.round(right), w: Math.round(width), h: Math.round(height) }))(el.getBoundingClientRect()) : null);
      const prof = document.querySelector('[data-testid="profile-save"]');
      return {
        toast: r(toast),
        toastText: toast ? (toast.textContent ?? '').trim().slice(0, 60) : null,
        fab: r(fab),
        profile: Boolean(prof),
        screen: prof ? 'profile' : fab ? 'home' : 'other',
      };
    });
    series.push({ t: Date.now() - t0, ...snap });
    if (snap.profile) {
      await p.getByTestId('profile-save').click().catch(() => undefined);
    }
    await p.waitForTimeout(250);
  }
  const overlap = (a, b) => (a && b ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
  report.firstEntry = {
    errors,
    series,
    maxOverlap: Math.max(...series.map((s) => overlap(s.toast, s.fab))),
    toastTexts: [...new Set(series.map((s) => s.toastText).filter(Boolean))],
    samplesWithBoth: series.filter((s) => s.toast && s.fab).map((s) => ({ t: s.t, overlap: overlap(s.toast, s.fab) })),
  };
  await shot(p, '02-home-after-entry');
  /* 홈 구조 — 협업 유도 동선 */
  report.home = await p.evaluate(() => {
    const fab = document.querySelector('[data-testid="home-new-plan"]');
    const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
    const texts = [...document.querySelectorAll('main *')]
      .filter((el) => el.children.length === 0 && /초대|함께|공유/.test(el.textContent ?? ''))
      .map((el) => ({ tag: el.tagName, text: (el.textContent ?? '').trim().slice(0, 50), top: Math.round(el.getBoundingClientRect().top) }))
      .slice(0, 12);
    return {
      fab: fab ? (({ top, bottom, left, right, height }) => ({ top: Math.round(top), bottom: Math.round(bottom), left: Math.round(left), right: Math.round(right), h: Math.round(height) }))(fab.getBoundingClientRect()) : null,
      planCards: cards.length,
      inviteTexts: texts,
    };
  });
  await p.getByTestId('plan-card').first().click().catch(() => undefined);
  await p.waitForTimeout(2200);
  await shot(p, '03-plan-top');
  /* ④ 일정 상단 밀집 */
  report.planTop = await p.evaluate(() => {
    const header = document.querySelector('header');
    const main = document.querySelector('main');
    const dayTabs = [...document.querySelectorAll('main button')].filter((b) => /^(전체|Day \d)/.test((b.textContent ?? '').trim()));
    const first = main?.children?.[0]?.children ?? [];
    const blocks = [...first].slice(0, 6).map((el) => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName, cls: String(el.className).slice(0, 40), h: Math.round(r.height), top: Math.round(r.top), text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 70) };
    });
    const scroller = main ? { scrollH: main.scrollHeight, clientH: main.clientHeight } : null;
    return {
      headerH: header ? Math.round(header.getBoundingClientRect().height) : null,
      dayTabs: dayTabs.map((b) => ({ t: (b.textContent ?? '').trim(), h: Math.round(b.getBoundingClientRect().height), top: Math.round(b.getBoundingClientRect().top) })),
      blocks,
      scroller,
      /* 타임라인 첫 항목이 화면 어디서 시작하는가 */
      firstItemTop: (() => {
        const el = document.querySelector('[data-tour="timeline"]');
        return el ? Math.round(el.getBoundingClientRect().top) : null;
      })(),
    };
  });
  await ctx.close();
}

/* ── ③ 페이월 베타 문구 ───────────────────────────────────── */
{
  const ctx = await newCtx();
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(900);
  report.paywall = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const hits = [...dlg.querySelectorAll('*')]
      .filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? ''))
      .map((el) => {
        const r = el.getBoundingClientRect();
        const parentTestId = el.closest('[data-testid]')?.dataset.testid ?? null;
        return { text: (el.textContent ?? '').trim().replace(/\s+/g, ' '), testid: parentTestId, top: Math.round(r.top), h: Math.round(r.height), visible: r.top >= 0 && r.bottom <= window.innerHeight };
      });
    const allBetaNodes = [...dlg.querySelectorAll('*')].filter((el) => /베타/.test(el.textContent ?? '') && el.children.length === 0).length;
    return { betaLeaves: allBetaNodes, hits, dlgScrollTop: dlg.scrollTop, dlgScrollH: dlg.scrollHeight };
  });
  await shot(p, '04-paywall');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* 마이페이지 게스트 배너 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  report.mypage = await p.evaluate(() => {
    const banner = document.querySelector('[data-testid="guest-save-warning"]');
    const cta = document.querySelector('[data-testid="guest-link-google"]');
    const txt = (el) => (el ? (el.textContent ?? '').trim().replace(/\s+/g, ' ') : null);
    return {
      banner: txt(banner),
      cta: txt(cta),
      ctaDisabled: cta ? cta.disabled : null,
      ctaH: cta ? Math.round(cta.getBoundingClientRect().height) : null,
      bannerTop: banner ? Math.round(banner.getBoundingClientRect().top) : null,
    };
  });
  await shot(p, '05-mypage');
  await ctx.close();
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ login: report.login, maxOverlap: report.firstEntry.maxOverlap, toastTexts: report.firstEntry.toastTexts, samples: report.firstEntry.samplesWithBoth.slice(0, 12), home: report.home, planTop: { headerH: report.planTop.headerH, dayTabs: report.planTop.dayTabs.slice(0, 3), blocks: report.planTop.blocks, firstItemTop: report.planTop.firstItemTop }, paywall: report.paywall, mypage: report.mypage }, null, 1));
await browser.close();
await server?.close();
