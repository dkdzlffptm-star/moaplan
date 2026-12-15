/**
 * v23.41 탐침 — notes UX 후보 3건 + 이번 여정에서 보인 작은 불편을 390×844 실화면(데모)에서 잰다.
 *   ① 일정 상단 밀집 — 헤더·칩 줄·Day 탭·예산 요약·약속 라이브가 타임라인 첫 항목을 어디까지 밀어내나
 *   ② 지도 번호 핀 — 크기·번호 대비(흰 글자 vs 핀 바탕)·최소 간격
 *   ③ 홈 카드별 초대 진입 — 카드 안에 협업으로 가는 버튼이 있나
 *   + 공유 시트 멤버 내보내기 터치 타깃, 여행 모드 라벨 히트영역, 탐색 카드 ⋯ 히트영역
 *
 *   npm run build:demo && node scripts/_v2341-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2341', 'probe');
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

/** 대비 계산 — 두 색의 WCAG 대비비 */
const CONTRAST = `
  (function(fg, bg){
    const lum = (c) => {
      const v = c.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const a = lum(fg), b = lum(bg);
    const hi = Math.max(a, b), lo = Math.min(a, b);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  })
`;

/* ── 홈 · 일정 상단 · 지도 핀 ───────────────────────────────── */
{
  const ctx = await newCtx();
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 200)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(2000); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2600); }
  await p.waitForTimeout(900);

  report.home = await p.evaluate(() => {
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].filter(vis);
    return {
      cards: cards.length,
      cardBoxes: cards.map((c) => {
        const r = c.getBoundingClientRect();
        const inner = [...c.querySelectorAll('button, a, [role="button"]')].map((b) => {
          const br = b.getBoundingClientRect();
          return { name: (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24), w: Math.round(br.width), h: Math.round(br.height) };
        });
        return {
          title: (c.querySelector('h3')?.textContent ?? '').trim(),
          w: Math.round(r.width), h: Math.round(r.height),
          innerButtons: inner,
          tag: c.tagName,
        };
      }),
      hintCard: (() => {
        const txt = [...document.querySelectorAll('p, div')].find((el) => el.children.length === 0 && /일행과 함께 쓰려면/.test(el.textContent ?? ''));
        if (!txt) return null;
        const box = txt.closest('div.rounded-2xl') ?? txt.closest('div');
        const r = (box ?? txt).getBoundingClientRect();
        return { h: Math.round(r.height), text: (txt.textContent ?? '').replace(/\s+/g, ' ').slice(0, 80) };
      })(),
      collabLinks: [...document.querySelectorAll('button, a')].filter(vis).filter((b) => /초대|공유|함께/.test((b.textContent ?? '') + (b.getAttribute('aria-label') ?? ''))).map((b) => {
        const r = b.getBoundingClientRect();
        return { name: (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top) };
      }),
    };
  });
  await shot(p, '01-home');

  await p.getByTestId('plan-card').first().click();
  await p.waitForTimeout(2600);
  report.planTop = await p.evaluate(() => {
    const header = document.querySelector('header');
    const main = document.querySelector('main');
    const rect = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; };
    /* 일정 화면의 세로 블록: header 안쪽 줄들 + Day 탭 줄 + 요약 카드 + 약속 라이브 카드 */
    const blocks = [];
    const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const headerRows = header ? [...header.children].map((el) => ({ name: 'header>' + label(el).slice(0, 24), ...rect(el) })) : [];
    const dayTabs = [...document.querySelectorAll('main *')].filter((el) => /^(전체|Day \d)$/.test((el.textContent ?? '').trim()) && el.children.length === 0).map((el) => ({ name: (el.textContent ?? '').trim(), ...rect(el) }));
    const summary = [...document.querySelectorAll('main div')].find((el) => /예상 지출/.test(el.textContent ?? '') && el.className.includes('rounded'));
    const live = document.querySelector('[aria-label="약속 라이브"]');
    const firstItem = document.querySelector('[data-testid="item-number"]') ?? document.querySelector('[data-testid="item-time"]');
    return {
      viewport: window.innerHeight,
      scrollY: Math.round(window.scrollY),
      header: header ? rect(header) : null,
      headerRows,
      dayTabs: dayTabs.slice(0, 4),
      summaryCard: summary ? { ...rect(summary), text: (summary.textContent ?? '').replace(/\s+/g, ' ').slice(0, 60) } : null,
      liveCard: live ? { ...rect(live), text: (live.textContent ?? '').replace(/\s+/g, ' ').slice(0, 60) } : null,
      firstTimelineTop: firstItem ? Math.round(firstItem.getBoundingClientRect().top) : null,
      blocks,
    };
  });
  await shot(p, '02-plan-top');

  /* ② 지도 핀 — 크기·번호 색·핀 바탕색·최소 간격 */
  report.pins = await p.evaluate(() => {
    const pins = [...document.querySelectorAll('.mp-pin')];
    const rows = pins.map((pin) => {
      const r = pin.getBoundingClientRect();
      const cs = getComputedStyle(pin);
      const span = pin.querySelector('span');
      const scs = span ? getComputedStyle(span) : null;
      return {
        text: (pin.textContent ?? '').trim(),
        w: Math.round(r.width), h: Math.round(r.height),
        x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2),
        bg: cs.backgroundColor, border: cs.borderTopWidth, color: scs ? scs.color : null,
        fontSize: scs ? scs.fontSize : null, fontWeight: scs ? scs.fontWeight : null,
        wrapW: pin.parentElement ? Math.round(pin.parentElement.getBoundingClientRect().width) : null,
      };
    });
    let minGap = null;
    for (let i = 0; i < rows.length; i += 1) for (let j = i + 1; j < rows.length; j += 1) {
      const d = Math.hypot(rows[i].x - rows[j].x, rows[i].y - rows[j].y);
      if (minGap === null || d < minGap) minGap = d;
    }
    const parse = (c) => (String(c).match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number);
    const contrast = rows.length
      ? (() => {
          const lum = (c) => {
            const v = parse(c).map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
            return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
          };
          const a = lum(rows[0].color), b = lum(rows[0].bg);
          const hi = Math.max(a, b), lo = Math.min(a, b);
          return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
        })()
      : null;
    return { count: rows.length, rows, minGap: minGap === null ? null : Math.round(minGap * 10) / 10, contrast };
  });

  /* 여행 모드 라벨 히트영역 — 라벨 위/아래 3px 지점이 그 라벨(또는 스위치)인가 */
  report.travelLabel = await p.evaluate(() => {
    const label = [...document.querySelectorAll('label')].find((el) => /여행 모드|Travel mode/.test(el.textContent ?? ''));
    if (!label) return null;
    const r = label.getBoundingClientRect();
    const at = (y) => { const el = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(y)); return el ? (el.closest('label') === label) : false; };
    return { w: Math.round(r.width), h: Math.round(r.height), top3: at(r.top - 2), bottom3: at(r.bottom + 2) };
  });
  await shot(p, '03-plan-map');

  /* 공유 시트 — 멤버 내보내기 버튼 크기 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  const shareBtn = p.getByTestId('plan-share').first();
  if (await shareBtn.count()) {
    await shareBtn.click();
    await p.waitForTimeout(1600);
    report.shareSheet = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="share-remove-member"]')].map((b) => {
        const r = b.getBoundingClientRect();
        return { name: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height) };
      });
      const sheet = document.querySelector('[data-testid="plan-share"]');
      return { removeButtons: rows, sheetVisible: Boolean(sheet) };
    });
    await shot(p, '04-share-sheet');
  }
  report.errors = errors;
  await ctx.close();
}

/* ── 탐색 카드 ⋯ 히트영역 ─────────────────────────────────── */
{
  const ctx = await newCtx();
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1600); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
  await p.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  report.explore = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /신고·숨기기/.test(b.getAttribute('aria-label') ?? b.textContent ?? ''));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    const hit = (dx, dy) => { const el = document.elementFromPoint(Math.round(r.x + dx), Math.round(r.y + dy)); return el ? el.closest('button') === btn : false; };
    return {
      w: Math.round(r.width), h: Math.round(r.height),
      left3: hit(-3, r.height / 2), right3: hit(r.width + 3, r.height / 2),
      top3: hit(r.width / 2, -3), bottom3: hit(r.width / 2, r.height + 3),
    };
  });
  await shot(p, '05-explore');
  await ctx.close();
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 6000));
await browser.close();
await server?.close();
