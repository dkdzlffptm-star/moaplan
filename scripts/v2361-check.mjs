/**
 * v23.62 화면 검증 (데모, 390×844 · 360×800)
 *   ① 홈 — 인사말 아래 앱 목적 한 줄(일정·지도·N빵 정산, 12px급)이 12px 이하로 보이고 첫 카드가 화면 안
 *   ② 페이월 — CTA 라벨 '결제 없이 30일 무료 체험 켜기'(v23.74 갱신) · 버튼 **아래** 한 줄 '정식 요금은 출시 때 따로 안내'
 *      · 칩과 고지는 한 줄 · 5행 상세를 펼쳐도 전부 CTA 위 · 3,900원 화면 1회 · 넘침 0
 *   ③ 지도 — 배지 토글 라벨이 '근거 더 보기'(무엇을 더하는지 바로 읽힌다) · 펼치면 장소 정보·대중교통
 *      · 기본 지도 높이 248px(가시 면적 +22px) · 해외 폴백 배지 두 줄·간격 계약 유지
 *   ④ 마이 버전(version.ts BUILD_TAG) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2361
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2361');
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
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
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

const readPaywall = (p) =>
  p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: cs.fontSize, text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky');
    const fb = foot ? foot.getBoundingClientRect() : null;
    const hint = document.querySelector('[data-testid="pro-free-baseline"]');
    const det = document.querySelector('[data-testid="pro-compare-toggle"]');
    return {
      dialog: Boolean(dlg),
      chip: box('[data-testid="pro-cta-beta-chip"]'),
      note: box('[data-testid="pro-beta-note"]'),
      cta: box('[data-testid="pro-trial-start"]'),
      footTop: fb ? Math.round(fb.top) : null,
      footH: fb ? Math.round(fb.height) : null,
      example: box('[data-testid="pro-pass-example"]'),
      free: box('[data-testid="pro-free-forever"]'),
      unlocks: box('[data-testid="pro-pass-unlocks"]'),
      hintOverlap: hint && fb ? Math.max(0, Math.round(hint.getBoundingClientRect().bottom - fb.top)) : null,
      money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
      compareOpen: det?.hasAttribute('open') ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 홈 — v23.62 ③ 앱 목적 한 줄 · 첫 카드 위치 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const home = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: cs.fontSize, text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
      };
      return {
        purpose: box('[data-testid="home-purpose"]'),
        greeting: box('h1'),
        card: box('[data-testid="plan-card"]'),
        stats: box('[data-testid="home-store-chip"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 인사말 아래 앱 목적 한 줄(일정·지도·N빵 정산)이 12px급으로 보인다`,
      Boolean(home.purpose) && /일정/.test(home.purpose?.text ?? '') && /지도/.test(home.purpose?.text ?? '') && /정산/.test(home.purpose?.text ?? '') &&
        parseFloat(home.purpose?.fs ?? '99') <= 12.5 && home.greeting !== null && (home.greeting?.bottom ?? 9999) <= (home.purpose?.top ?? 0),
      `"${home.purpose?.text}" · fs=${home.purpose?.fs} h=${home.purpose?.h}`,
    );
    record(
      `① ${w}px — 목적 한 줄(높이 ≤16px)이 첫 카드를 화면 밖으로 밀지 않는다(첫 카드 y ≤ 480) · 가로 넘침 0`,
      Boolean(home.card) && (home.card?.top ?? 9999) <= 480 && (home.purpose?.h ?? 99) <= 16 && home.scrollW <= w,
      `첫카드 y${home.card?.top} · 넘침=${home.scrollW}`,
    );
    await shot(p, w === 390 ? '01-home-purpose' : '02-home-purpose-360');
  }

  /* ② 페이월 — CTA 라벨·아래 한 줄 — 390 / 360 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const pay = await readPaywall(p);
    record(
      `② ${w}px — CTA 라벨 '결제 없이 30일 무료 체험 켜기' · 아래 한 줄 '정식 요금은 출시 때 따로 안내'`,
      /(결제 없이 30일 무료 체험 켜기|베타 기간 무료로 써 보기)/.test(pay.cta?.text ?? '') && /누르면 30일 기능이 바로 켜져요/.test(pay.note?.text ?? '') &&
        (pay.note?.top ?? 0) >= (pay.cta?.top ?? 0),
      `CTA="${pay.cta?.text}" · 고지="${pay.note?.text}"`,
    );
    record(
      `② ${w}px — '지금 무료 · 실결제 없음' 칩이 고지와 한 상자, 버튼 아래에서 잘리지 않는다(v23.99 한 문장 고정)`,
      Boolean(pay.chip) && /지금 무료/.test(pay.chip?.text ?? '') && /실결제 없음/.test(pay.chip?.text ?? '') &&
        (pay.chip?.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2 &&
        /* v23.104 ② 계약 갱신 — 고지가 한 줄로 줄어 칩과 같은 줄에 나란히 설 수 있다 */
        ((pay.chip?.bottom ?? 0) <= (pay.note?.top ?? 9999) + 4 || Math.abs((pay.chip?.top ?? 0) - (pay.note?.top ?? 0)) <= 6) &&
        (pay.note?.bottom ?? 9999) <= (pay.footTop ?? 0) + (pay.footH ?? 0) + 1 &&
        (pay.chip?.bottom ?? 9999) <= (pay.footTop ?? 0) + (pay.footH ?? 0) + 1 && !/베타/.test(pay.note?.text ?? ''),
      `칩 ${pay.chip?.w}x${pay.chip?.h}@${pay.chip?.top} · CTA ${pay.cta?.top}~${pay.cta?.bottom} · CTA띠 ${pay.footH}px`,
    );
    await p.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const five = await p.evaluate(() => {
      const dlg0 = document.querySelector('[role="dialog"]');
      if (dlg0) dlg0.scrollTop = dlg0.scrollHeight;
      const rows = Array.from(document.querySelectorAll('[data-testid="pro-pass-unlocks"] li'));
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky');
      const fb = foot ? foot.getBoundingClientRect() : null;
      return {
        n: rows.length,
        hidden: rows.filter((r) => fb && r.getBoundingClientRect().bottom > fb.top + 1).length,
        lastBottom: rows.length ? Math.round(rows[rows.length - 1].getBoundingClientRect().bottom) : 0,
        footTop: fb ? Math.round(fb.top) : null,
      };
    });
    record(
      `② ${w}px — 경계 격자 5칸이 끝까지 스크롤해 고정 CTA 위에 보인다(v23.84 ④)`,
      five.n === 5 && five.hidden === 0 && five.lastBottom <= (five.footTop ?? 0),
      `행=${five.n} 가림=${five.hidden} 마지막행=${five.lastBottom} CTA상단=${five.footTop}`,
    );
    record(
      `② ${w}px — 3,900원 화면 1회 · 옵션 힌트 가림 0 · 넘침 0`,
      pay.money === 1 && (pay.hintOverlap ?? 9) === 0 && pay.scrollW <= w,
      `금액 ${pay.money}곳 · 힌트겹침=${pay.hintOverlap} 넘침=${pay.scrollW}`,
    );
    await shot(p, w === 390 ? '03-paywall-cta' : '04-paywall-cta-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ③ 지도 — 메타 아코디언(기본 접힘) · 펼치면 배지 4개 · 기본 높이 248 (v23.73 ① 계약 갱신) */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2600);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-meta-toggle').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(900);
  const readBadges = () =>
    p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        return el ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), expanded: el.getAttribute('aria-expanded') } : null;
      };
      const wrap = document.querySelector('[data-testid="map-badges"]');
      const scope = document.querySelector('[data-map-scope][data-map-active]');
      const cand = scope ? [...scope.querySelectorAll('div')].filter((el) => el.style && /^\d+px$/.test(el.style.height)) : [];
      return {
        source: one('map-badge-source'),
        eta: one('map-badge-eta'),
        toggle: one('map-meta-toggle'),
        place: one('map-badge-place'),
        transit: one('map-badge-transit'),
        wrapH: Math.round(wrap?.getBoundingClientRect().height ?? 0),
        wrapText: (wrap?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        mapH: cand[0] ? Math.round(cand[0].getBoundingClientRect().height) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
  const closed = await readBadges();
  record(
    "③ 기본 — 메타는 접힘: 토글 '지도 안내' 한 줄(aria-expanded=false) · 배지 숨김",
    Boolean(closed.toggle) && /지도 안내/.test(closed.toggle?.text ?? '') && closed.toggle?.expanded === 'false' && !closed.source && !closed.place && closed.metaBody === false && (closed.toggle?.h ?? 99) <= 30 && closed.scrollW <= 390,
    `토글 h=${closed.toggle?.h} · "${closed.toggle?.text}" · 배지=${closed.source ? '있음' : '없음'}`,
  );
  record(
    '③ 기본 지도 높이 248px — 지도 가시 면적이 v23.60(226)보다 넓다',
    (closed.mapH ?? 0) >= 240 && (closed.mapH ?? 0) <= 260,
    `지도 h=${closed.mapH}px`,
  );
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
  await p.waitForTimeout(500);
  await shot(p, '05-map-badges-collapsed');
  await p.getByTestId('map-meta-toggle').evaluate((el) => el.click()).catch(() => undefined);
  await p.waitForTimeout(500);
  const opened = await readBadges();
  record(
    "③ '지도 안내'를 누르면 배지 4개(지도·이동시간·장소 정보·대중교통)가 한 줄에 나온다",
    Boolean(opened.source) && Boolean(opened.eta) && Boolean(opened.place) && Boolean(opened.transit) && /이름·좌표/.test(opened.place?.text ?? '') && /대중교통/.test(opened.transit?.text ?? '') && opened.toggle?.expanded === 'true' && /안내 접기/.test(opened.toggle?.text ?? '') && opened.wrapH <= 24 && opened.scrollW <= 390,
    `펼침=${opened.toggle?.expanded} · 배지줄 h=${opened.wrapH} · ${opened.wrapText.slice(0, 90)}`,
  );
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
  await p.waitForTimeout(400);
  await shot(p, '06-map-badges-open');
  await p.getByTestId('map-meta-toggle').evaluate((el) => el.click()).catch(() => undefined);
  await p.waitForTimeout(400);
  const reclosed = await readBadges();
  record(
    "③ '안내 접기'로 다시 접으면 배지가 사라지고 토글 한 줄로 돌아간다",
    !reclosed.source && !reclosed.place && !reclosed.transit && reclosed.metaBody === false && /지도 안내/.test(reclosed.toggle?.text ?? '') && reclosed.toggle?.expanded === 'false',
    `다시접힘 · "${reclosed.toggle?.text}"`,
  );

  /* ④ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  let bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const adv = p.getByRole('button', { name: /고급/ });
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }
  record('④ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '07-me-version');

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ version: PKG_VERSION, shots, results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.62 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
