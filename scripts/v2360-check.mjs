/**
 * v23.60 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 CTA — `실결제 없음` 칩이 고지와 **한 줄**에 있고 고정 CTA 위에서 잘리지 않는다(390·360)
 *      · 고지 문장은 '결제 없이 … 갱신·해지 없음' · 옵션 힌트 가림 0 · 가로 넘침 0
 *   ② 페이월 — 경계 격자 5칸이 끝까지 스크롤해 고정 CTA 위에 보인다(v23.84 ④)(v23.57 ④ 계약, CTA 높이 변동 대응) ·
 *      3,900원 화면 1회 · 경계 카드 4+5 · 장면 예시 줄 유지(v23.58 ①·v23.59 ①)
 *   ③ 지도 — 해외 일정에서 구글맵이 안 뜨면 자동 안내 배지가 **상태 + 이유** 두 줄을 말한다
 *      (구글 스크립트 차단으로 폴백을 결정적으로 만든다) · 잘림 0 · 조작 버튼과 겹침 0 · 폭 가드
 *   ④ 지도 — 하단 안내 간격(map-note 8px · 배지 줄 6px) · 한 줄 + '자세히' 계약 유지
 *   ⑤ 마이 버전(version.ts BUILD_TAG) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2360
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2360');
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
    const foot = dlg?.querySelector('.sticky.-bottom-5');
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
      free: box('[data-testid="pro-pass-free-box"]'),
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

  /* ①② 페이월 — 390 / 360 */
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
    /* v23.62 ② 계약 갱신 — 고지(칩+한 줄)가 CTA **아래**로 내려갔다(자동 결제 오해 제거).
       칩과 고지는 여전히 한 줄이고, 고정 CTA 띠 안에서 잘리지 않으며, 버튼 바로 아래에 붙어 있다. */
    record(
      `① ${w}px — '실결제 없음' 칩이 고지와 한 상자(버튼 바로 아래)에 있고 잘리지 않는다(v23.99 한 문장 고정)`,
      Boolean(pay.chip) && /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') &&
        (pay.chip?.top ?? -99) >= (pay.cta?.top ?? 0) &&
        /* v23.110 ② 계약 갱신 — 고지가 한 줄로 줄어 칩과 같은 줄에 나란히(한 줄) 설 수 있다 */
        ((pay.chip?.bottom ?? 0) <= (pay.note?.top ?? 9999) + 4 || Math.abs((pay.chip?.top ?? 0) - (pay.note?.top ?? 0)) <= 6) &&
        (pay.note?.bottom ?? 9999) <= (pay.footTop ?? 0) + (pay.footH ?? 0) + 1 &&
        (pay.chip?.bottom ?? 9999) <= (pay.footTop ?? 0) + (pay.footH ?? 0) + 1,
      `칩 ${pay.chip?.w}×${pay.chip?.h}@${pay.chip?.top} · 고지@${pay.note?.top} · CTA@${pay.cta?.top} · CTA띠 ${pay.footH}px`,
    );
    record(
      `① ${w}px — 고지는 '정식 요금은 출시 때 따로 안내'(칩과 중복 없이) · 옵션 힌트 가림 0 · 가로 넘침 0`,
      /누르면 바로 켜져요/.test(pay.note?.text ?? '') && !/결제 없/.test(pay.note?.text ?? '') && !/베타/.test(pay.note?.text ?? '') && pay.hintOverlap === 0 && pay.scrollW <= w,
      `고지="${pay.note?.text}" · 힌트겹침=${pay.hintOverlap} scrollW=${pay.scrollW}`,
    );
    await shot(p, w === 390 ? '01-paywall-cta-beta' : '02-paywall-cta-beta-360');

    /* ② 5행 상세 — 펼쳐도 전부 CTA 위 */
    await p.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const five = await p.evaluate(() => {
      const dlg0 = document.querySelector('[role="dialog"]');
      if (dlg0) dlg0.scrollTop = dlg0.scrollHeight;
      const rows = Array.from(document.querySelectorAll('[data-testid="pro-pass-unlocks"] li'));
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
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
    await shot(p, w === 390 ? '03-paywall-5row' : '04-paywall-5row-360');
    record(
      `② ${w}px — 3,900원 화면 1회 · 경계 4+5 · 장면 예시 유지`,
      /* v23.150 ① 계약 갱신 — '계속 무료'는 혜택 격자 아래 한 줄(pro-pass-free-box)로, '마지막 날 정산'은 접이식 상세 안으로. */
      pay.money === 1 && /라이브/.test(pay.free?.text ?? '') && /투표/.test(pay.free?.text ?? '') && /준비물/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? '') &&
        /포토북/.test(pay.unlocks?.text ?? '') && /30장 → 무제한/.test(pay.unlocks?.text ?? '') && /계속 무료/.test(pay.free?.text ?? '') && /마지막 날 정산/.test(pay.example?.text ?? ''),
      `금액 ${pay.money}곳 · 예시 h=${pay.example?.h}`,
    );
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ③ 해외 자동 안내 배지 — 구글 스크립트 차단으로 폴백 고정 */
  await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const osaka = p.getByText(/오사카/).first();
  if (await osaka.count()) {
    await osaka.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  for (let i = 0; i < 14; i += 1) {
    if (await p.getByTestId('map-auto-notice').count()) break;
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1200);
  const auto = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-auto-notice"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    const why = el.querySelector('[data-testid$="-why"]');
    return {
      text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      why: (why?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      auto: el.getAttribute('data-map-auto'),
      h: Math.round(r.height),
      w: Math.round(r.width),
      right: Math.round(r.right),
      lockLeft: lock ? Math.round(lock.left) : null,
      truncated: el.scrollWidth > el.clientWidth + 1,
      aria: el.getAttribute('aria-label') ?? '',
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '③ 해외 기본 지도 배지 — 상태 줄 + 이유 줄(구글맵이 지금 안 떠서예요)을 함께 말한다',
    Boolean(auto) && auto.auto === 'basic' && /기본 지도로 보는 중/.test(auto.text) && /구글맵이 지금 안 떠서예요/.test(auto.why ?? '') && /구글맵이 지금 안 떠서/.test(auto.aria ?? ''),
    auto ? `"${auto.text.slice(0, 60)}" · aria="${auto.aria.slice(0, 50)}"` : '배지 없음',
  );
  record(
    '③ 배지가 잘리지 않고 지도 조작 버튼과 겹치지 않는다(폭 가드 유지)',
    Boolean(auto) && !auto.truncated && auto.right <= (auto.lockLeft ?? 0) && auto.scrollW <= 390,
    auto ? `w=${auto.w} h=${auto.h} right=${auto.right} lock=${auto.lockLeft} 잘림=${auto.truncated}` : '배지 없음',
  );
  await shot(p, '05-overseas-auto-notice');

  /* ④ 지도 하단 안내 간격 */
  await ctx.unroute(/maps\.googleapis\.com/).catch(() => undefined);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1200);
  /* v23.73 ① 계약 갱신 — 배지·기본 줄은 접이식 메타 아코디언 안. 펼쳐서 간격을 잰다. */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const note = await p.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), pt: cs.paddingTop, pb: cs.paddingBottom };
    };
    const badges = rect('[data-testid="map-badges"]');
    const line = rect('[data-testid="map-note-default-line"]');
    const box = rect('[data-testid="map-note"]');
    return {
      badges,
      line,
      box,
      gap: badges && line ? Math.round(line.top - badges.bottom) : null,
      lineText: (document.querySelector('[data-testid="map-note-default-line"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      more: Boolean(document.querySelector('[data-testid="map-note-more"]')),
      detail: Boolean(document.querySelector('[data-testid="map-note-detail"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '④ 지도 하단 — 컨테이너 위아래 2px(v23.143 ② 추가 다이어트) · 배지 줄과 기본 줄 사이 2px 이상(v23.99 펼침 높이 압축)',
    note.box?.pt === '2px' && note.box?.pb === '2px' && (note.gap ?? 0) >= 2 && note.scrollW <= 390,
    `pt=${note.box?.pt} pb=${note.box?.pb} 배지↔줄=${note.gap}px scrollW=${note.scrollW}`,
  );
  record(
    "④ 펼침 한 번에 기본 줄 + 상세 안내(v23.80 ② · '자세히' 별도 버튼 없음)",
    /번호 핀을 누르면 장소 정보/.test(note.lineText) && /배지를 누르면 근거/.test(note.lineText) && !note.more && note.detail,
    note.lineText.slice(0, 60),
  );
  await shot(p, '06-map-note-spacing');

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  let bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const adv = p.getByRole('button', { name: /고급/ });
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  }
  record('⑤ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '07-me-version');

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ version: PKG_VERSION, shots, results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.60 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
