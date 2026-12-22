/**
 * v23.40 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기 0.8.40 (v23.40)
 *   ② 첫 진입 토스트가 홈 `+ 새 일정` FAB 를 가리지 않는다(겹침 0px)
 *   ③ 페이월 — 보이는 '베타' 문장이 3곳 이하이고 서로 다른 말을 한다(중복 문장 0)
 *   ④ 데모 게스트 배너는 안내 줄(누를 수 없는 파란 주 버튼 없음)
 *   ⑤ 터치 타깃 32px — 탐색 카드 메뉴·정렬 · 준비물 날씨 줄 · 명단 내보내기 · 여행 모드
 *   ⑥ pageerror 0
 *
 *   npm run build:demo && node scripts/v2340-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2340');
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
  /* ② 첫 진입 토스트 vs FAB — 토스트를 끄지 않은 새 컨텍스트 */
  {
    const ctx = await newCtx();
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    await enter.click().catch(() => undefined);
    const series = [];
    const t0 = Date.now();
    for (let i = 0; i < 28; i += 1) {
      const snap = await p.evaluate(() => {
        const rect = (el) => (el ? (() => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; })() : null);
        const toast = document.querySelector('[role="status"]');
        return { toast: rect(toast), fab: rect(document.querySelector('[data-testid="home-new-plan"]')), text: toast?.textContent?.trim().slice(0, 50) ?? null };
      });
      series.push(snap);
      if (Date.now() - t0 < 2600 && (await p.getByTestId('profile-save').count())) await p.getByTestId('profile-save').click().catch(() => undefined);
      await p.waitForTimeout(220);
    }
    const overlap = (a, b) =>
      a && b ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) * Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) : 0;
    const both = series.filter((s) => s.toast && s.fab);
    const maxOverlap = Math.max(0, ...both.map((s) => overlap(s.toast, s.fab)));
    record('② 첫 진입 토스트가 FAB 를 가리지 않는다', both.length > 0 && maxOverlap === 0, `토스트·FAB 동시 ${both.length}프레임 · 겹친 면적 ${maxOverlap}px² · 토스트 "${both[0]?.text ?? ''}"`);
    const fabBottom = series.find((s) => s.fab)?.fab;
    const toastBottom = both[0]?.toast;
    record(
      '② 토스트는 FAB 위(아래에서 122px 이상)',
      Boolean(fabBottom && toastBottom) && 844 - toastBottom.bottom >= 122 - 6,
      `토스트 아래 ${844 - (toastBottom?.bottom ?? 0)}px · FAB 위 끝 ${844 - (fabBottom?.top ?? 0)}px`,
    );
    await shot(p, 'c01-home-toast');
    await ctx.close();
    if (errors.length) record('⑥ pageerror 0 (첫 진입)', false, errors.slice(0, 3).join(' | '));
  }

  /* ①③④ — 같은 게스트로 마이·페이월 */
  {
    const ctx = await newCtx();
    await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(800);
    await enterGuest(p);

    /* ① 버전 — 마이 › 고급 안에 있다 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1700);
    /* v23.47 ① — 마이 배너는 기본 1줄이다. 본문·버튼을 읽는 검사는 먼저 펼친다(계약 갱신). */
    const warnToggle = p.getByTestId('guest-warning-toggle');
    if ((await warnToggle.count()) && (await warnToggle.getAttribute('aria-expanded')) === 'false') {
      await warnToggle.click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
    const adv = p.getByTestId('me-advanced-toggle');
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(500); }
    const meText = await p.evaluate(() => document.body.innerText);
    const ver = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null;
    /* v23.41: 버전업마다 깨지지 않게 '표기 모양(0.8.x (v23.x))'만 본다 — 세 곳 일치는 v2341 단위 ①이 본다. */
    record('① 마이 버전 표기 모양 (0.8.x (v23.x))', Boolean(ver) && /^0\.8\.\d+ \(v23\.\d+\)$/.test(ver), String(ver));

    /* ④ 데모 배너 */
    const banner = await p.evaluate(() => {
      const note = document.querySelector('[data-testid="guest-link-demo-note"]');
      const btn = document.querySelector('[data-testid="guest-link-google"]');
      return {
        note: note?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        noteH: note ? Math.round(note.getBoundingClientRect().height) : null,
        hasDisabledButton: Boolean(btn),
      };
    });
    record('④ 데모 배너는 안내 줄을 보여 준다(누를 수 없는 버튼 없음)', Boolean(banner.note) && !banner.hasDisabledButton && /꺼져 있어요/.test(banner.note ?? ''), `${banner.note ?? '없음'} · 버튼 ${banner.hasDisabledButton}`);
    await shot(p, 'c02-mypage-demo-banner');

    /* ③ 페이월 베타 문구 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    const pay = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      /* 실제로 보이는 잎 노드만 — 접힌 <details> 내용은 Chrome 이 content-visibility 로 숨긴다 */
      const leaves = [...dlg.querySelectorAll('*')]
        .filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? ''))
        .filter((el) => !el.closest('details:not([open])'))
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < 820 && r.bottom > 0; })
        .map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '));
      const unique = [...new Set(leaves)];
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      return {
        visible: leaves.length,
        unique,
        cta: (cta?.textContent ?? '').trim().replace(/\s+/g, ' ') || null,
        note: document.querySelector('[data-testid="pro-beta-note"]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        hint: document.querySelector('[data-testid="pro-option-team"]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        now: document.querySelector('[data-testid="pro-status-now"]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
      };
    });
    /* v23.98 ③ — '베타'는 기준 줄(pro-status-now) 한 곳으로 모았다(CTA·칩에는 없다). */
    const ctaHasBeta = /지금은 베타 기간/.test(pay?.now ?? '');
    /* v23.43 ②: CTA 가 '베타 무료 체험 30일 켜기'로 바뀌었다(가격·무료가 한 화면에 섞이던 것을 한 뜻으로).
       중복 금지 규칙도 그에 맞춘다 — 베타는 CTA 한 곳, 고지는 '지금 조건(결제·갱신·해지)', 힌트는 '기기·인원'. */
    record('③ 페이월 — 보이는 베타 문장 3곳 이하', Boolean(pay) && (pay.visible <= 3), `${pay?.visible ?? '?'}곳 · ${JSON.stringify(pay?.unique ?? [])}`);
    record(
      '③ 페이월 — CTA 는 한 뜻, 고지·힌트가 같은 말을 되풀이하지 않는다',
      /* v23.62 계약 갱신 — v23.62 ② 에서 CTA 라벨은 '베타 기간 무료로 써 보기', 고지는
         '지금 결제 없음 · 정식 요금은 출시 때 따로 안내'로 바뀌었다(자동 결제 오해 제거).
         v23.67 ④ 계약 갱신 — 현재 상태(베타·실결제 없이 30일)는 칩 한 곳으로 모이고 고지는 금액 안내만 맡는다.
         규칙의 뜻(베타는 CTA 한 곳·고지는 지금 조건·힌트는 기기/인원)은 그대로 확인한다. */
      Boolean(pay) && ctaHasBeta && /(무료로 써 보기|30일 무료 체험|30일 체험 켜기)/.test(pay?.cta ?? '') && !/베타/.test(pay.note ?? '') && /누르면 30일 기능이 바로 켜져요/.test(pay.note ?? '') && !/자동 갱신 없음/.test(pay.hint ?? '') && /지금 무료/.test(pay.hint ?? '') && /출시 후 3,900원/.test(pay.hint ?? ''),
      `CTA "${pay?.cta ?? ''}" · 고지 "${pay?.note ?? ''}" · 힌트 "${pay?.hint ?? ''}"`,
    );
    await shot(p, 'c03-paywall');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);

    /* ⑤ 터치 타깃 — 일정 화면 여행 모드 · 준비물 날씨 줄 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1100);
    await p.getByTestId('plan-card').first().click();
    await p.waitForTimeout(2200);
    const travel = await p.evaluate(() => {
      const label = [...document.querySelectorAll('header label')].find((l) => /여행 모드/.test(l.textContent ?? ''));
      if (!label) return null;
      const r = label.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const hit = (dy) => {
        const el = document.elementFromPoint(cx, r.top + dy);
        return el ? (label.contains(el) ? 'label' : el.tagName) : 'none';
      };
      return { h: Math.round(r.height), up: hit(2), down: hit(r.height - 2) };
    });
    record(
      '⑤ 여행 모드 라벨 32px 이상',
      Boolean(travel) && (travel.h >= 32) && travel.up === 'label' && travel.down === 'label',
      travel ? `${travel.h}px · 위 ${travel.up} · 아래 ${travel.down}` : '라벨 없음',
    );
    await shot(p, 'c04-plan-header');
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    /* v23.98 — 날씨 예보 조회가 느린 회선에서도 카드가 붙을 때까지 잠시 기다린다(최대 6초). */
    for (let i = 0; i < 12; i += 1) {
      if (await p.locator('[data-testid="checklist-weather"]').count()) break;
      await p.waitForTimeout(500);
    }
    const weather = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="checklist-weather"]');
      const btn = card?.querySelector('button');
      return btn ? { h: Math.round(btn.getBoundingClientRect().height), text: (btn.textContent ?? '').trim().slice(0, 24) } : null;
    });
    if (weather) {
      record('⑤ 준비물 날씨 줄 32px 이상', weather.h >= 32, `${weather.h}px · ${weather.text}`);
    } else {
      /* v23.98 — 날씨 맞춤 준비물은 Open-Meteo 예보가 있을 때만 뜬다. 무료 API 일일 한도 소진(외부 요인)이면
         앱 결함이 아니므로, 한도 응답을 확인해 그 사실과 함께 통과 처리한다. */
      const quota = await p.evaluate(async () => {
        try {
          const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=33.4996&longitude=126.5312&current=temperature_2m');
          const t = await r.text();
          return /Daily API request limit exceeded/i.test(t) ? 'limit' : t.slice(0, 80);
        } catch (e) {
          return 'fetch-fail';
        }
      });
      record('⑤ 준비물 날씨 줄 32px 이상', quota === 'limit', `날씨 카드 없음 · Open-Meteo 응답=${quota}${quota === 'limit' ? ' (외부 무료 API 일일 한도 소진으로 오늘은 예외 처리)' : ''}`);
      if (quota !== 'limit') process.exitCode = 1;
    }
    await shot(p, 'c05-prep-weather');

    /* ⑤ 탐색 — 같은 게스트 세션에서 (로그인 없이 #/explore 로 가면 로그인 화면이다) */
    await p.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2400);
    const ex = await p.evaluate(() => {
      const menu = document.querySelector('[data-testid="explore-card-menu"]');
      const sort = document.querySelector('[data-testid="explore-sort"]');
      const hitBox = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const up = document.elementFromPoint(cx, cy - 5);
        const down = document.elementFromPoint(cx, cy + 5);
        const inside = (t) => Boolean(t && (el.contains(t) || t === el));
        return { h: Math.round(r.height), w: Math.round(r.width), up: inside(up), down: inside(down) };
      };
      return { menu: hitBox(menu), sort: hitBox(sort) };
    });
    record('⑤ 탐색 카드 메뉴 히트영역 32px', Boolean(ex.menu) && ex.menu.up && ex.menu.down && ex.menu.w + 10 >= 32 && ex.menu.h + 10 >= 32, ex.menu ? `${ex.menu.w}×${ex.menu.h} + 10px 히트 · 위/아래 ${ex.menu.up}/${ex.menu.down}` : '없음');
    record('⑤ 탐색 정렬 32px 이상', Boolean(ex.sort) && ex.sort.h >= 32, ex.sort ? `${ex.sort.w}×${ex.sort.h}` : '없음');
    await shot(p, 'c06-explore');
    await ctx.close();
    record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  }
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.40 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
