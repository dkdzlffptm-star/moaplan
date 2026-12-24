/**
 * v23.41 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기(0.8.x / v23.x — package.json 과 같은 값)
 *   ② 일정 상단 — 약속 라이브 카드 176px 이하(v23.119 ⑥ 제약 한 줄 포함) · 타임라인 첫 항목이 첫 화면 위쪽 절반(y ≤ 480)
 *      · 내 상태 칩이 멤버 줄(live-guests) 안에 있다
 *   ③ 지도 번호 핀 — 보이는 원 30px · 터치 상자 36px · 흰 번호 대비 4.5:1 이상 · 번호 간격 26px 이상
 *   ④ 홈 카드별 초대 — 카드·히어로마다 32×32 초대 버튼, 누르면 일정+공유 시트, 카드 본문은 시트 없이 열린다
 *   ⑤ 공유 시트 멤버 내보내기 32px
 *   ⑥ pageerror 0
 *
 *   npm run build:demo && node scripts/v2341-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
/** 회귀 검사는 회차마다 버전이 올라간다 — package.json 값을 읽어 '표기 모양 + 현재 버전 일치'로 본다(v23.42). */
const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const OUT = path.join(ROOT, 'qa-results', 'v2341');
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

try {
  {
    const ctx = await newCtx();
    await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); localStorage.setItem('moaplan.guestSaveNudge.v1', 'done'); } catch { /* ignore */ } });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await enterGuest(p);

    /* ④ 홈 — 카드·히어로 초대 버튼 */
    const home = await p.evaluate(() => {
      const quick = [...document.querySelectorAll('[data-testid="plan-share-quick"]')].map((b) => {
        const r = b.getBoundingClientRect();
        const card = b.parentElement?.querySelector('button');
        const cr = card?.getBoundingClientRect();
        return {
          label: b.getAttribute('aria-label'),
          w: Math.round(r.width),
          h: Math.round(r.height),
          inside: Boolean(cr && r.top >= cr.top && r.bottom <= cr.bottom + 0.5 && r.right <= cr.right + 0.5),
        };
      });
      return { quick, cards: document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]').length };
    });
    record(
      '④ 홈 카드마다 32px 이상 초대 버튼(카드 안) — 히어로는 v23.49 라벨 버튼(≥32)',
      home.quick.length === home.cards && home.quick.length >= 2 && home.quick.every((q) => q.w >= 32 && q.h >= 32 && q.inside),
      `${home.quick.length}개 / 카드 ${home.cards} · ${home.quick.map((q) => `${q.w}×${q.h}${q.inside ? '' : ' 바깥'}`).join(', ')}`,
    );
    await shot(p, 'c01-home-invite');

    /* ④ 초대 버튼 → 일정 + 공유 시트 */
    await p.getByTestId('plan-share-quick').nth(1).click();
    await p.waitForTimeout(1800);
    const quick = await p.evaluate(() => ({
      url: location.hash,
      sheet: Boolean(document.querySelector('[data-testid="share-handle-invite"]')),
    }));
    record('④ 초대 버튼이 공유 시트를 연다', quick.sheet && /#\/plan\//.test(quick.url), `${quick.url} · 시트 ${quick.sheet}`);
    await shot(p, 'c02-quick-invite');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);

    /* ② 일정 상단 밀집 — 같은 일정을 본문 클릭으로 다시 연다 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await p.getByTestId('plan-card').first().click();
    await p.waitForTimeout(2400);
    const top = await p.evaluate(() => {
      const live = document.querySelector('[aria-label="약속 라이브"]');
      const first = document.querySelector('[data-testid="item-number"]');
      const guests = document.querySelector('[data-testid="live-guests"]');
      const selfChip = document.querySelector('[data-testid="live-self-chip"]');
      return {
        liveH: live ? Math.round(live.getBoundingClientRect().height) : null,
        firstTop: first ? Math.round(first.getBoundingClientRect().top) : null,
        selfInsideMembers: Boolean(guests && selfChip && guests.contains(selfChip)),
        headerH: document.querySelector('header') ? Math.round(document.querySelector('header').getBoundingClientRect().height) : null,
        viewport: window.innerHeight,
      };
    });
    /* v23.119 ⑥ — 약속 라이브 카드에 '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' 제약 한 줄(12px · +23px)을 더해 160→176px 로 여유를 맞춘다(실측 173). */
    record('② 약속 라이브 카드 176px 이하(v23.119 ⑥ 제약 한 줄 포함)', Boolean(top.liveH) && top.liveH <= 176, `카드 ${top.liveH}px`);
    record('② 타임라인 첫 항목이 첫 화면 위쪽 절반(y ≤ 480)', Boolean(top.firstTop) && top.firstTop <= 480, `첫 항목 y${top.firstTop} / 화면 ${top.viewport}`);
    record('② 내 상태 칩이 멤버 줄 안에 있다', top.selfInsideMembers, top.selfInsideMembers ? 'live-guests 안' : '밖');
    await shot(p, 'c03-plan-top');

    /* ③ 지도 번호 핀 — 번호 핀(.mp-pin)은 **기본 지도(Leaflet)** 가 그린다.
       v23.43: 구글 데모 키 한도가 살아 있는 동안 국내 일정은 구글맵으로 떠 핀이 캔버스에 그려진다
       (앱 결함 아님 · 지도 제공자 차이). 기본 지도 탭으로 바꿔 같은 규칙을 잰다. */
    await p.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(1200);
    const basicTab = p.getByTestId('map-provider-basic');
    if (await basicTab.count()) { await basicTab.click().catch(() => undefined); await p.waitForTimeout(2800); }
    const pins = await p.evaluate(() => {
      const list = [...document.querySelectorAll('.mp-pin')].map((pin) => {
        const r = pin.getBoundingClientRect();
        const wrap = pin.parentElement.getBoundingClientRect();
        const cs = getComputedStyle(pin);
        const scs = getComputedStyle(pin.querySelector('span'));
        return {
          w: Math.round(r.width),
          wrapW: Math.round(wrap.width),
          x: r.x + r.width / 2,
          y: r.y + r.height / 2,
          bg: cs.backgroundColor,
          color: scs.color,
        };
      });
      let minGap = null;
      for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) {
        const d = Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y);
        if (minGap === null || d < minGap) minGap = d;
      }
      const lum = (c) => {
        const v = (c.match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number).map((x) => {
          const s = x / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
      };
      const ratio = list.length
        ? (() => { const a = lum(list[0].color); const b = lum(list[0].bg); const hi = Math.max(a, b); const lo = Math.min(a, b); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; })()
        : null;
      return { count: list.length, first: list[0] ?? null, minGap: minGap === null ? null : Math.round(minGap * 10) / 10, ratio };
    });
    record('③ 번호 핀 — 보이는 원 30px · 터치 상자 36px', Boolean(pins.first) && pins.first.w === 30 && pins.first.wrapW === 36, pins.first ? `원 ${pins.first.w} · 상자 ${pins.first.wrapW}` : '핀 없음');
    record('③ 번호 흰 글자 대비 4.5:1 이상', (pins.ratio ?? 0) >= 4.5, `${pins.ratio}:1`);
    record('③ 번호 핀 간격 26px 이상', pins.minGap !== null && pins.minGap >= 26, `최소 ${pins.minGap}px · ${pins.count}개`);

    /* ⑤ 공유 시트 멤버 내보내기 */
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await p.getByTestId('plan-share').first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    const remove = await p.evaluate(() => [...document.querySelectorAll('[data-testid="share-remove-member"]')].map((b) => {
      const r = b.getBoundingClientRect();
      return { h: Math.round(r.height), label: b.getAttribute('aria-label') };
    }));
    record('⑤ 공유 시트 멤버 내보내기 32px 이상', remove.length > 0 && remove.every((b) => b.h >= 32), remove.map((b) => `${b.label} ${b.h}px`).join(' · ') || '없음');
    await shot(p, 'c04-share-sheet');

    /* ④ 카드 본문 클릭은 공유 시트 없이 연다 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await p.getByTestId('plan-card').first().click();
    await p.waitForTimeout(2200);
    const plain = await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-handle-invite"]')));
    record('④ 카드 본문 클릭은 공유 시트를 열지 않는다', plain === false, `시트 ${plain}`);

    /* ① 버전 — 마이 › 고급 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1700);
    const adv = p.getByTestId('me-advanced-toggle');
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(500); }
    const meText = await p.evaluate(() => document.body.innerText);
    const ver = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null;
    record('① 마이 버전 표기가 package.json 과 같다', ver === `${pkgVersion} (v23.${pkgVersion.split('.')[2]})`, String(ver));
    await shot(p, 'c05-mypage');

    record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
    await ctx.close();
  }
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.41 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
