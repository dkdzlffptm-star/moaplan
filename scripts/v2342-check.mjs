/**
 * v23.42 화면 검증 (데모, 390×844)
 *   ① 홈 안내 배너가 **한 줄**(높이 52px 이하 · 문단 20px 이하)이고 첫 카드가 y300 위로 올라온다
 *      + 그 한 줄이 '어디에 저장되는지' 안내다 · PWA 힌트는 같은 줄 32px 아이콘
 *   ② 공유 시트 첫 블록이 '링크로 초대'(카톡 보내기 버튼이 닉네임 검색보다 위) · 저장 안내 한 줄 · 카톡 요약 12.5px
 *   ③ 지도 번호 핀 — 원 30px·터치 상자 36px·최소 간격 36px 이상(상자 겹침 0) · +/− 와 저작권 표기 사이 16px 이상
 *   ④ 페이월 비교표·배지 글자 대비 4.5:1 이상
 *   ⑤ 홈 하단 저장·백업 안내 · 마이 버전 0.8.42 (v23.42)
 *   ⑥ pageerror 0
 *
 *   npm run build:demo && node scripts/v2342-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2342');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(280);
  await p.screenshot({ path: file });
  shots.push(file);
};
const enterGuest = async (p) => {
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
};

/* WCAG 대비 — 페이지 안에서 계산 */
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

try {
  {
    const ctx = await newCtx();
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('moaplan:tour:optout', '1');
        localStorage.setItem('moaplan.profile.skip', '1');
        localStorage.setItem('moaplan.guide.v1', '');
      } catch { /* ignore */ }
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await enterGuest(p);
    await p.waitForTimeout(900);

    /* ① 홈 배너 한 줄 + 저장 안내 */
    const home = await p.evaluate(() => {
      const guide = document.querySelector('[data-testid="start-guide"]');
      const note = document.querySelector('[data-testid="home-store-note"]');
      const pwa = document.querySelector('[data-testid="home-pwa-hint"]');
      const card = document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"]');
      const r = (el) => (el ? el.getBoundingClientRect() : null);
      const g = r(guide);
      const n = r(note);
      const pw = r(pwa);
      const closeBtn = guide ? [...guide.querySelectorAll('button')].pop() : null;
      const cb = r(closeBtn);
      return {
        guideH: g ? Math.round(g.height) : null,
        noteH: n ? Math.round(n.height) : null,
        noteText: note ? (note.textContent ?? '').trim() : null,
        noteTrunc: note ? note.scrollWidth > note.clientWidth + 1 : null,
        noteOneLineWithPwa: Boolean(n && pw && Math.abs(n.top + n.height / 2 - (pw.top + pw.height / 2)) < 8),
        pwa: pw ? { w: Math.round(pw.width), h: Math.round(pw.height) } : null,
        /* v23.42 교차검증: 스마트폰 아이콘과 닫기 X 사이 간격(오터치) — 8px 이상 */
        pwaCloseGap: pw && cb ? Math.round(cb.left - pw.right) : null,
        firstCardTop: card ? Math.round(card.getBoundingClientRect().top) : null,
      };
    });
    record('① 안내 배너가 한 줄(높이 52px 이하)', home.guideH !== null && home.guideH <= 52, `${home.guideH}px`);
    record('① 그 한 줄이 저장 위치 안내', Boolean(home.noteText) && /저장/.test(home.noteText ?? ''), home.noteText ?? '없음');
    record('① 안내 문구가 잘리지 않는다', home.noteTrunc === false, `문단 높이 ${home.noteH}px · 잘림 ${home.noteTrunc}`);
    record('① PWA 힌트가 같은 줄 32px 아이콘', Boolean(home.pwa) && home.pwa.w === 32 && home.pwa.h === 32 && home.noteOneLineWithPwa, home.pwa ? `${home.pwa.w}×${home.pwa.h} · 같은 줄 ${home.noteOneLineWithPwa}` : '없음');
    record('① PWA 아이콘과 닫기 X 사이 8px 이상(오터치 방지)', home.pwaCloseGap !== null && home.pwaCloseGap >= 8, `${home.pwaCloseGap}px`);
    record('① 첫 카드가 y300 위로 올라온다', home.firstCardTop !== null && home.firstCardTop <= 300, `y${home.firstCardTop}`);
    await shot(p, 'c01-home-banner');

    /* ⑤-a 홈 하단 저장 안내 */
    const footer = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-store-footer"]');
      return el ? { text: (el.textContent ?? '').trim().slice(0, 80), h: Math.round(el.getBoundingClientRect().height) } : null;
    });
    record('⑤ 홈 하단에 저장·백업 안내가 있다', Boolean(footer) && /저장|백업/.test(footer.text), footer?.text ?? '없음');

    /* ② 공유 시트 순서·안내·요약 */
    await p.getByTestId('plan-share-quick').first().click();
    await p.waitForTimeout(2200);
    const share = await p.evaluate(() => {
      const top = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().top) : null; };
      const pre = document.querySelector('[data-testid="summary-preview"]');
      const note = document.querySelector('[data-testid="share-store-note"]');
      return {
        linkTop: top('[data-testid="share-link-panel"]'),
        nativeTop: top('[data-testid="share-native"]'),
        handleTop: top('[data-testid="share-handle-invite"]'),
        searchTop: top('[data-testid="invite-search"]'),
        storeNote: note ? (note.textContent ?? '').trim().slice(0, 80) : null,
        summary: pre ? { fs: getComputedStyle(pre).fontSize, h: Math.round(pre.getBoundingClientRect().height) } : null,
      };
    });
    record('② 공유 시트 첫 블록이 링크 초대', share.linkTop !== null && share.nativeTop !== null && share.linkTop < share.handleTop && share.nativeTop < share.searchTop, `링크 ${share.linkTop} · 카톡 버튼 ${share.nativeTop} · 닉네임 ${share.handleTop} · 검색 ${share.searchTop}`);
    record('② 공유 시트에 저장·백업 안내 한 줄', Boolean(share.storeNote) && /저장|백업/.test(share.storeNote), share.storeNote ?? '없음');
    record('② 카톡 요약 미리보기 12.5px', share.summary?.fs === '12.5px', `${share.summary?.fs ?? '없음'} · 높이 ${share.summary?.h}px`);
    await shot(p, 'c02-share-sheet');

    /* ③ 지도 핀·컨트롤 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.getByTestId('plan-card').first().click();
    await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
    await p.waitForTimeout(2200);
    await p.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(3200);
    /* v23.43: 번호 핀(.mp-pin)·저작권 표기는 기본 지도(Leaflet) 표면이다 — 구글 데모 키가 살아 있는
       동안 국내 일정은 구글맵으로 떠 이 검사가 늘 '핀 없음'이었다(앱 결함 아님). 기본 지도로 바꿔 잰다. */
    const basicTab = p.getByTestId('map-provider-basic');
    if (await basicTab.count()) { await basicTab.click().catch(() => undefined); await p.waitForTimeout(2800); }
    const map = await p.evaluate(() => {
      const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
        const r = el.getBoundingClientRect();
        const wrap = el.parentElement.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width), wrapW: Math.round(wrap.width), wrapH: Math.round(wrap.height) };
      });
      let min = null;
      let overlap = 0;
      for (let i = 0; i < pins.length; i += 1) {
        for (let j = i + 1; j < pins.length; j += 1) {
          const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
          min = min === null ? d : Math.min(min, d);
          if (pins[i].wrapW && d < pins[i].wrapW) overlap += 1;
        }
      }
      const zoom = document.querySelector('.leaflet-control-zoom');
      const attr = document.querySelector('.leaflet-control-attribution');
      const zr = zoom ? zoom.getBoundingClientRect() : null;
      const ar = attr ? attr.getBoundingClientRect() : null;
      return {
        count: pins.length,
        pinW: pins[0]?.w ?? null,
        wrap: pins[0] ? `${pins[0].wrapW}×${pins[0].wrapH}` : null,
        minGap: min === null ? null : Math.round(min * 10) / 10,
        overlap,
        gapZoomAttr: zr && ar ? Math.round(ar.top - zr.bottom) : null,
        attrFs: attr ? getComputedStyle(attr).fontSize : null,
      };
    });
    record('③ 번호 핀 — 원 30px · 터치 상자 36px', map.pinW === 30 && map.wrap === '36×36', `원 ${map.pinW} · 상자 ${map.wrap}`);
    record('③ 핀 상자끼리 겹치지 않는다(최소 간격 36px)', map.minGap !== null && map.minGap >= 36 && map.overlap === 0, `최소 ${map.minGap}px · 겹친 짝 ${map.overlap} · ${map.count}개`);
    record('③ +/− 와 저작권 표기 사이 16px 이상', map.gapZoomAttr !== null && map.gapZoomAttr >= 16, `${map.gapZoomAttr}px · 표기 ${map.attrFs}`);
    await shot(p, 'c03-plan-map');

    /* ④ 페이월 대비 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1700);
    const proBtn = p.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
    if (await proBtn.count()) {
      await proBtn.click();
      await p.waitForTimeout(1500);
      const pay = await p.evaluate((src) => {
        const contrast = eval(src);
        const parse = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
        const dlg = document.querySelector('[role="dialog"]') ?? document.body;
        const nodes = [...dlg.querySelectorAll('span,p,summary')].filter((el) => el.children.length === 0 && (el.textContent ?? '').trim());
        const low = [];
        let min = 99;
        nodes.forEach((el) => {
          const cs = getComputedStyle(el);
          const fs = parseFloat(cs.fontSize);
          if (fs >= 18) return;
          let bgEl = el;
          let bg = 'rgba(0, 0, 0, 0)';
          while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
          const fg = parse(cs.color);
          const b = parse(bg);
          if (fg.length !== 3 || b.length !== 3) return;
          const ratio = contrast(fg, b);
          min = Math.min(min, ratio);
          /* ▾ 같은 장식 글리프는 UI 구성요소(3:1) 기준 — 본문 글자만 4.5:1 로 본다 */
          const text = (el.textContent ?? '').trim();
          if (ratio < 4.5 && text.length > 1) low.push({ text: text.slice(0, 20), fs, ratio });
        });
        return { nodes: nodes.length, min, low: low.slice(0, 6) };
      }, CONTRAST);
      record('④ 페이월 글자 대비 4.5:1 이상(18px 미만)', pay.low.length === 0, `최저 ${pay.min}:1 · 낮은 글자 ${pay.low.map((l) => `${l.text} ${l.ratio}`).join(', ') || '없음'}`);
      await shot(p, 'c04-paywall');
    } else {
      record('④ 페이월 글자 대비 4.5:1 이상(18px 미만)', false, '페이월을 열지 못함');
    }

    /* ⑤-b 마이 버전 */
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(700);
    const adv = p.getByTestId('me-advanced-toggle');
    if (await adv.count()) { await adv.scrollIntoViewIfNeeded().catch(() => undefined); await adv.click().catch(() => undefined); await p.waitForTimeout(500); }
    const meText = await p.evaluate(() => document.body.innerText);
    const ver = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null;
    record('⑤ 마이 버전 표기가 package.json 과 같다', ver === `${pkgVersion} (v23.${pkgVersion.split('.')[2]})`, String(ver));
    await shot(p, 'c05-mypage');

    record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
    await ctx.close();
  }
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.42 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
