/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 8탄(무료·웹).
 *   ① 04b 홈 '종료된 일정' 펼침 — '+ 새 일정' FAB ↔ 하단 링크 줄(백업 파일 저장·홈 화면에 추가) 겹침 0 (맨 위·스크롤 끝) · 링크 줄 우 104px 비움 · 390 가운데 / 360 좌측
 *   ② 접근성 — 키보드 Tab 으로 닿은 버튼에 :focus-visible 2px 브랜드 테두리(outline solid 2px rgb(27,107,232))
 *   ③ 접근성 — 홈 하단 링크 44px 누름 띠(after h-11 · 보이는 32px 유지) · 위아래 6px 지점이 그 버튼
 *   ④ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23140
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23140');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: file });
  shots.push(file);
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
/** 데모 시드의 성수동 예시를 과거 날짜로 옮겨 '종료된 일정'을 만든다. */
const makeEnded = async (p) => p.evaluate(() => {
  const raw = localStorage.getItem('moaplan.demo.state.v2');
  if (!raw) return 'no-state';
  const st = JSON.parse(raw);
  let n = 0;
  for (const pl of st.plans ?? []) {
    if (pl.id === 'plan_seongsu' || /성수동/.test(pl.title ?? '')) { pl.start_date = '2026-12-20'; pl.end_date = '2026-12-20'; n += 1; }
  }
  localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
  return `patched ${n}`;
});
const readBoxes = (p) => p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
  const fab = box('[data-testid="home-new-plan"]');
  const ft = box('[data-testid="home-store-footer"]');
  const rowEl = document.querySelector('[data-testid="home-footer-row"]');
  const rcs = rowEl ? getComputedStyle(rowEl) : null;
  return { fab, ft, row: box('[data-testid="home-footer-row"]'), pr: rcs?.paddingRight ?? null, jc: rcs?.justifyContent ?? null, near: rowEl?.getAttribute('data-footer-near-fab') ?? null, scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth, endedOpen: document.querySelector('[data-testid="home-ended-toggle"]')?.getAttribute('aria-expanded') ?? null, ovFt: ov(fab, ft) };
});

try {
  /* ① 04b 홈 '종료된 일정' 펼침 — FAB ↔ 하단 링크 줄 겹침 0 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const patched = await makeEnded(p);
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1800);
    const tg = p.getByTestId('home-ended-toggle').first();
    if (await tg.count()) { await tg.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const top = await readBoxes(p);
    /* 데모에는 '홈 화면에 추가' 링크가 없다(게스트 라이브 전용) — 같은 스타일의 링크를 하나 더 붙여 두 링크 폭(약 202px)을 재현한다. */
    const pwaSim = await p.evaluate(() => {
      const ft = document.querySelector('[data-testid="home-store-footer"]');
      const row = document.querySelector('[data-testid="home-footer-row"]');
      if (!ft || !row) return null;
      const clone = ft.cloneNode(true);
      clone.setAttribute('data-testid', 'home-pwa-hint');
      clone.setAttribute('aria-label', '홈 화면에 추가 (모의)');
      clone.innerText = '홈 화면에 추가';
      row.appendChild(clone);
      const fab = document.querySelector('[data-testid="home-new-plan"]')?.getBoundingClientRect();
      const pr = clone.getBoundingClientRect();
      const ov = fab ? Math.max(0, Math.min(fab.right, pr.right) - Math.max(fab.left, pr.left)) * Math.max(0, Math.min(fab.bottom, pr.bottom) - Math.max(fab.top, pr.top)) : 0;
      return { l: Math.round(pr.left), r: Math.round(pr.right), t: Math.round(pr.top), b: Math.round(pr.bottom), fabL: Math.round(fab?.left ?? 0), ov: Math.round(ov) };
    });
    await shot(p, `04c-home-ended-fab-${w}`);
    /* v23.143 ② — 스크롤 중 링크 줄이 FAB 세로 띠를 지나는 위치: 그 순간에만 pr 104px 로 링크를 FAB 앞으로 옮긴다. */
    await p.evaluate(() => {
      const row = document.querySelector('[data-testid="home-footer-row"]');
      const fab = document.querySelector('[data-testid="home-new-plan"]');
      if (!row || !fab) return;
      const r = row.getBoundingClientRect(); const f = fab.getBoundingClientRect();
      window.scrollTo(0, Math.max(0, Math.round(window.scrollY + r.top - (f.top + 4))));
    });
    await p.waitForTimeout(400);
    const mid = await readBoxes(p);
    const midSim = await p.evaluate(() => {
      const fab = document.querySelector('[data-testid="home-new-plan"]')?.getBoundingClientRect();
      const pr = document.querySelector('[data-testid="home-pwa-hint"]')?.getBoundingClientRect();
      const row = document.querySelector('[data-testid="home-footer-row"]')?.getBoundingClientRect();
      const ov = fab && pr ? Math.max(0, Math.min(fab.right, pr.right) - Math.max(fab.left, pr.left)) * Math.max(0, Math.min(fab.bottom, pr.bottom) - Math.max(fab.top, pr.top)) : 0;
      const vertical = Boolean(fab && row && row.top < fab.bottom && row.bottom > fab.top);
      return { r: Math.round(pr?.right ?? 0), ov: Math.round(ov), vertical, rowT: Math.round(row?.top ?? 0), rowB: Math.round(row?.bottom ?? 0), fabT: Math.round(fab?.top ?? 0), fabB: Math.round(fab?.bottom ?? 0) };
    });
    await shot(p, `04c-home-ended-fab-mid-${w}`);
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(450);
    const bot = await readBoxes(p);
    const botSim = await p.evaluate(() => {
      const fab = document.querySelector('[data-testid="home-new-plan"]')?.getBoundingClientRect();
      const pr = document.querySelector('[data-testid="home-pwa-hint"]')?.getBoundingClientRect();
      const ov = fab && pr ? Math.max(0, Math.min(fab.right, pr.right) - Math.max(fab.left, pr.left)) * Math.max(0, Math.min(fab.bottom, pr.bottom) - Math.max(fab.top, pr.top)) : 0;
      return { r: Math.round(pr?.right ?? 0), ov: Math.round(ov) };
    });
    const nearOk = w === 390
      ? top.pr === '0px' && top.jc === 'center' && top.near === 'false' && mid.near === 'true' && mid.pr === '104px' && mid.jc === 'center' && midSim.r <= (mid.fab?.l ?? 0) && bot.near === 'false' && bot.pr === '0px' && bot.jc === 'center'
      : top.pr === '104px' && /^(flex|flow)-start$/.test(top.jc ?? '') && mid.near === 'true' && mid.pr === '104px' && midSim.r <= (mid.fab?.l ?? 0) && bot.near === 'false' && bot.pr === '104px' && /^(flex|flow)-start$/.test(bot.jc ?? '');
    record(
      `①-${w} 04b 홈 '종료된 일정' 펼침 — '+ 새 일정' FAB ↔ 하단 링크 줄 겹침 0(맨 위·스크롤 중 FAB 띠·스크롤 끝 · 두 링크 폭 모의 포함) · v23.143 ②: FAB 띠 밖은 가운데 정렬(pr 0px) / FAB 띠를 지날 때만 pr 104px · ${w === 390 ? '390 가운데 · FAB 띠 밖 pr 0px' : '360 좌측 정렬 · pr 104px'} · pwa 오른쪽 ≤ FAB 왼쪽`,
      patched === 'patched 1' && Boolean(top.fab && top.ft && pwaSim && midSim) && top.endedOpen === 'true' &&
        top.ovFt === 0 && bot.ovFt === 0 && pwaSim.ov === 0 && botSim.ov === 0 && midSim.ov === 0 && midSim.vertical && midSim.r <= (mid.fab?.l ?? 0) && nearOk && top.scrollW <= w,
      `patched=${patched} ended=${top.endedOpen} · 맨위 pr=${top.pr} jc=${top.jc} near=${top.near} · 중간(FAB 띠 ${midSim?.vertical}) row ${midSim?.rowT}~${midSim?.rowB} ↔ fab ${midSim?.fabT}~${midSim?.fabB} pr=${mid.pr} jc=${mid.jc} near=${mid.near} 모의 pwa r=${midSim?.r} ≤ fab.l ${mid.fab?.l} 겹침 ${midSim?.ov} · 끝(scrollY ${bot.scrollY}) pr=${bot.pr} jc=${bot.jc} near=${bot.near} 겹침 ${bot.ovFt} 모의 ${botSim.ov} · 모의 pwa ${pwaSim?.l}~${pwaSim?.r}@${pwaSim?.t} 겹침 ${pwaSim?.ov} · scrollW=${top.scrollW}`,
    );
    await ctx.close();
  }

  /* ② 키보드 :focus-visible — Tab 으로 닿은 버튼에 2px 브랜드 테두리 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    let focused = null;
    for (let i = 0; i < 8; i += 1) {
      await p.keyboard.press('Tab');
      await p.waitForTimeout(120);
      focused = await p.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        return { tag: el.tagName, id: el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? (el.innerText ?? '').trim().slice(0, 20), outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset };
      });
      if (focused && focused.outlineStyle === 'solid') break;
    }
    record(
      '② 키보드 :focus-visible — Tab 으로 닿은 버튼에 2px 브랜드 테두리(outline solid 2px · rgb(27,107,232) · offset 2px)',
      Boolean(focused) && focused?.outlineStyle === 'solid' && focused?.outlineWidth === '2px' && /27,\s*107,\s*232/.test(focused?.outlineColor ?? '') && focused?.outlineOffset === '2px',
      focused ? `focus=${focused.tag}[${focused.id}] outline ${focused.outlineStyle} ${focused.outlineWidth} ${focused.outlineColor} offset ${focused.outlineOffset}` : '포커스 없음',
    );
    await shot(p, 'focus-visible-390');
    await ctx.close();
  }

  /* ③ 홈 하단 링크 44px 누름 띠 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(500);
    const hit = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-store-footer"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cx = Math.round((r.left + r.right) / 2);
      const at = (y) => { const t = document.elementFromPoint(cx, y); return t ? Boolean(t.closest('[data-testid="home-store-footer"]')) : false; };
      const topY = Math.round(r.top) - 5;
      const botY = Math.round(r.bottom) + 5;
      let lo = null; let hi = null;
      for (let y = Math.floor(r.top) - 12; y <= Math.ceil(r.bottom) + 12; y += 1) { if (at(y)) { if (lo === null) lo = y; hi = y; } }
      return { h: Math.round(r.height), topY, botY, topHit: at(topY), botHit: at(botY), midHit: at(Math.round((r.top + r.bottom) / 2)), band: lo === null ? 0 : hi - lo + 1, lo, hi };
    });
    record(
      '③ 홈 하단 링크 44px 누름 띠 — 보이는 높이 32px 유지 · 위 5px·아래 5px 지점이 그 링크(누름 띠 44px)',
      Boolean(hit) && hit.h === 32 && hit.topHit === true && hit.botHit === true && hit.midHit === true && hit.band >= 44,
      hit ? `h=${hit.h} · 위 ${hit.topY} hit=${hit.topHit} · 아래 ${hit.botY} hit=${hit.botHit} · 가운데 hit=${hit.midHit} · 띠 ${hit.band}px(${hit.lo}~${hit.hi})` : '링크 없음',
    );
    await ctx.close();
  }

  /* ④ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
