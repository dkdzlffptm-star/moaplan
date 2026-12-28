/**
 * v23.157 실측 프로브 — ① 05h 헤더(여행 모드 아이콘 · 다구간 제목 줄바꿈 · 지도 카드 제목) ② 05 페이월(격자 화살표 · 베타 1↔12 문맥 · 접힘/펼침 높이)
 *   ③ 06a 마이 백업 카드 1→2→3 동선(데모 안내 포함) ④ 05 게스트 저장 시트 번호 표식
 *   npm run build:demo 선행 후  node scripts/_v23156_probe.mjs [tag]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'after';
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
const SHOT = path.join(ROOT, 'qa-results', 'v23156-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, header: {}, map: {}, paywall: {}, backup: {}, sheet: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};
try {
  /* ① 헤더 — 오사카 예시(긴 제목 · 다구간) 390/360 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      out.header[`osaka-${w}`] = await p.evaluate(() => {
        const bx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const dest = document.querySelector('[data-testid="plan-destination-open"]');
        const icon = travel?.querySelector('[data-testid="plan-travel-icon"]');
        const swi = travel?.querySelector('[role="switch"]');
        const h1 = document.querySelector('header h1');
        /* h1 줄별 내용(Range) — '여행' 외톨이 줄바꿈 판정 */
        const lines = [];
        if (h1) {
          const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
          let node;
          let cur = { text: '', top: null };
          const boxes = [];
          while ((node = walker.nextNode())) {
            for (let i = 0; i < node.textContent.length; i += 1) {
              const r = document.createRange();
              r.setStart(node, i); r.setEnd(node, i + 1);
              const rect = r.getBoundingClientRect();
              if (!rect.height) continue;
              boxes.push({ ch: node.textContent[i], top: Math.round(rect.top) });
            }
          }
          for (const b of boxes) {
            if (cur.top === null || Math.abs(b.top - cur.top) > 3) { if (cur.text) lines.push(cur.text.trim()); cur = { text: '', top: b.top }; }
            cur.text += b.ch;
          }
          if (cur.text) lines.push(cur.text.trim());
        }
        return {
          live: bx(live), travel: bx(travel), dest: bx(dest), destText: (dest?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          travelBg: travel ? getComputedStyle(travel).backgroundColor : null, travelOn: travel?.getAttribute('data-on') ?? null,
          iconColor: icon ? getComputedStyle(icon).color : null, iconClass: icon ? String(icon.getAttribute('class') ?? '') : null, iconTag: icon?.tagName ?? null,
          swAria: swi?.getAttribute('aria-label') ?? null, swChecked: swi?.getAttribute('aria-checked') ?? null,
          h1: h1 ? { text: h1.innerText, lines, h: Math.round(h1.getBoundingClientRect().height), cw: h1.clientWidth, sw: h1.scrollWidth, wrap: getComputedStyle(h1).textWrap, ws: getComputedStyle(h1).whiteSpace } : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await p.screenshot({ path: path.join(SHOT, `header-osaka-${TAG}-${w}.png`), clip: { x: 0, y: 0, width: w, height: 180 } });
    }
    /* 지도 탭 다구간 카드 제목 390/360 */
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      out.map[`multi-${w}`] = await p.evaluate(() => {
        const el = (id) => document.querySelector(`[data-testid="${id}"]`);
        const bx = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) }; };
        const title = el('route-map-title'); const stat = el('route-map-stat');
        return { title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth, h: Math.round(title.getBoundingClientRect().height), lines: title.getClientRects().length } : null,
          stat: stat ? { text: stat.innerText.trim(), aria: stat.getAttribute('aria-label'), w: Math.round(stat.getBoundingClientRect().width) } : null,
          head: bx(title?.closest('div')?.parentElement), scrollW: document.documentElement.scrollWidth, segs: document.querySelectorAll('[data-testid="route-map-seg"]').length };
      });
      await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
      await p.waitForTimeout(450);
      await p.screenshot({ path: path.join(SHOT, `map-multi-${TAG}-${w}.png`) });
    }
    await ctx.close();
  }

  /* ② 페이월 접힘(390/360) + 펼침 약관 */
  {
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c3.addInitScript(initScript);
    const p3 = await c3.newPage();
    await enterGuest(p3);
    await p3.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p3.waitForTimeout(1500);
    await p3.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p3.waitForTimeout(1400);
    const readPay = () => p3.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const row = li.classList.contains('h-6') ? li : li.querySelector(':scope > span');
        const rr = row?.getBoundingClientRect();
        const spans = [...li.querySelectorAll('span')].filter((s) => !s.classList.contains('truncate'));
        return {
          text: (li.innerText ?? '').replace(/\s+/g, ' ').trim().replace(/\s+/g, ' '),
          uptext: spans.map((s) => (s.innerText ?? '').trim()).join('|'),
          h: Math.round(li.getBoundingClientRect().height), w: rr ? Math.round(rr.width) : null,
          cw: row?.clientWidth, sw: row?.scrollWidth,
        };
      });
      const legend = document.querySelector('[data-testid="pro-unlock-legend"]');
      const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim());
      return {
        dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width), t: Math.round(dr.top), b: Math.round(dr.bottom) } : null,
        visTextLen: visText.length, visText: visText.slice(0, 260),
        legend: legend ? legend.innerText.replace(/\s+/g, ' ').trim() : null,
        cells, lis, liCount: lis.length,
        details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open })),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p3.setViewportSize({ width: w, height: h });
      await p3.waitForTimeout(450);
      await p3.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p3.waitForTimeout(250);
      out.paywall[`folded${w}`] = await readPay();
      await p3.screenshot({ path: path.join(SHOT, `paywall-folded-${TAG}-${w}.png`) });
    }
    await p3.setViewportSize({ width: 390, height: 844 });
    await p3.waitForTimeout(350);
    await p3.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p3.waitForTimeout(500);
    out.paywall.open = await readPay();
    await p3.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390.png`) });
    await p3.keyboard.press('Escape').catch(() => undefined);
    await p3.waitForTimeout(300);
    await c3.close();
  }

  /* ③ 마이 백업 카드(게스트 · 데모) */
  {
    const c4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c4.addInitScript(initScript);
    const p4 = await c4.newPage();
    await enterGuest(p4);
    await p4.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1500);
    const readBackup = () => p4.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 100), aria: el.getAttribute('aria-label') ?? '', svg: el.querySelector('svg') ? [...el.querySelectorAll('svg')].map((s) => s.getAttribute('class') ?? '').join(',') : '' }; };
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const grid = document.querySelector('[data-backup-primary]');
      return {
        primary: grid?.getAttribute('data-backup-primary') ?? null,
        card: card ? { h: Math.round(card.getBoundingClientRect().height), b: Math.round(card.getBoundingClientRect().bottom) } : null,
        save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
        login: bx('[data-testid="me-backup-login"]'), loginNote: bx('[data-testid="me-backup-login-demo-note"]'),
        guestLine: bx('[data-testid="me-backup-guest-line"]'), trial: bx('[data-testid="me-backup-trial-hint"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out.backup.before = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, `backup-before-${TAG}-390.png`) });
    await p4.setViewportSize({ width: 360, height: 800 });
    await p4.waitForTimeout(450);
    out.backup.before360 = await readBackup();
    await c4.close();
  }

  /* ④ 게스트 저장 시트(백업 확인 상태) 번호 표식 */
  {
    const c5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c5.addInitScript(initScript);
    const p5 = await c5.newPage();
    await enterGuest(p5);
    await p5.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p5.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p5.waitForTimeout(1500);
    const warn = p5.getByTestId('guest-warning-toggle').first();
    if (await warn.count()) { await warn.click().catch(() => undefined); await p5.waitForTimeout(500); }
    const info = p5.getByTestId('me-guest-save-info').first();
    if (await info.count()) { await info.click().catch(() => undefined); await p5.waitForTimeout(1000); }
    out.sheet = await p5.evaluate(() => {
      const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
      if (!sheet) return { none: true };
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160), html: (el.innerHTML ?? '').slice(0, 400) }; };
      const modal = sheet.closest('[role="dialog"]') ?? sheet.parentElement;
      const txt = (sheet.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        modalH: Math.round(modal.getBoundingClientRect().height),
        body: txt,
        tokens: { slash: (txt.match(/1\/2|2\/2/g) ?? []).length, single: (txt.match(/(^|\s)[12](\s|$)/g) ?? []).length },
        steps: bx('[data-testid="guest-sheet-steps"]'), path: bx('[data-testid="guest-sheet-backup-path"]'),
        confirmed: bx('[data-testid="guest-sheet-backup-confirmed"]'), backupBtn: bx('[data-testid="guest-sheet-backup"]'),
        loginGoogle: bx('[data-testid="guest-sheet-link-google"]'),
        beforeContent: (() => { const el = document.querySelector('[data-testid="guest-sheet-backup-path"] span'); return el ? getComputedStyle(el, '::before').content : null; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p5.screenshot({ path: path.join(SHOT, `sheet-confirmed-${TAG}-390.png`) });
    await c5.close();
  }
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 800);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23156_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 14000));
