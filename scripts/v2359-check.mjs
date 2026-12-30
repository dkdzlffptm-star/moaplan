/**
 * v23.59 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 — 팀 패스가 실제로 편해지는 장면 한 줄('이럴 때 써요')이 접히지 않고 보인다(390·360) ·
 *      가로 넘침 0 · 옵션 힌트가 고정 CTA에 가리지 않는다
 *   ② 페이월 — 금액 3,900원 1회 · 5행 상세는 기본 접힘 · '계속 무료'(4)/'패스에서 열려요'(5) 유지(v23.58 ① 계약)
 *   ③ 지도 카드 — 기본은 배지 2개(지도·이동시간) + '근거 더 보기' · 펼치면 장소 정보·대중교통 · 다시 접으면 사라진다
 *   ④ 지도 카드 — 배지 근거 클릭 계약(v23.52 ①) · 하단 한 줄 + 자세히(v23.58 ②) 유지
 *   ⑤ 마이 버전(v23.59) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2359
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2359');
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
      example: box('[data-testid="pro-pass-example"]'),
      free: box('[data-testid="pro-pass-free-box"]'),
      unlocks: box('[data-testid="pro-pass-unlocks"]'),
      baseline: box('[data-testid="pro-free-baseline"]'),
      hint: hint ? { bottom: Math.round(hint.getBoundingClientRect().bottom), text: (hint.textContent ?? '').replace(/\s+/g, ' ').trim() } : null,
      hintOverlap: hint && fb ? Math.max(0, Math.round(hint.getBoundingClientRect().bottom - fb.top)) : null,
      money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
      compareOpen: det?.hasAttribute('open') ?? null,
      exampleInDetails: Boolean(det?.querySelector('[data-testid="pro-pass-example"]')),
      scrollW: document.documentElement.scrollWidth,
      bodyText: (dlg?.innerText ?? '').replace(/\s+/g, ' '),
    };
  });

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ①·② 페이월 — 390 / 360 */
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
      `① ${w}px — 팀 패스 효용 한 줄(무료로 충분 / 정산에 필요)이 경계 카드 위에 보인다`,
      /* v23.150 ① 계약 갱신 — '계속 무료'는 혜택 격자 아래 한 줄(pro-pass-free-box, 보임), '마지막 날 정산'은 접이식 상세 안으로. */
      Boolean(pay.free) && (pay.free?.h ?? 0) > 0 && /계속 무료/.test(pay.free?.text ?? '') && /라이브/.test(pay.free?.text ?? '') && /투표/.test(pay.free?.text ?? '') && /준비물/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? '') && /마지막 날 정산/.test(pay.example?.text ?? '') && /총무/.test(pay.example?.text ?? '') && (pay.free?.bottom ?? 9999) <= (pay.unlocks?.bottom ?? 0) + 1 && pay.money === 1,
      pay.example ? `h=${pay.example.h} fs=${pay.example.fs} · ${pay.example.text.slice(0, 80)}` : '없음',
    );
    record(
      `① ${w}px — 옵션 카드 힌트가 고정 CTA에 가리지 않고 가로 넘침 0`,
      pay.hintOverlap === 0 && pay.scrollW <= w,
      `힌트겹침=${pay.hintOverlap} scrollW=${pay.scrollW}`,
    );
    record(
      `② ${w}px — 3,900원 1회 · 중복 비교표 없음(v23.84 ④) · 경계 4+5 유지`,
      pay.money === 1 && pay.compareOpen === null && /라이브/.test(pay.free?.text ?? '') && /투표/.test(pay.free?.text ?? '') && /준비물/.test(pay.free?.text ?? '') && /N빵 정산/.test(pay.free?.text ?? '') && /포토북/.test(pay.unlocks?.text ?? '') && /30장 → 무제한/.test(pay.unlocks?.text ?? ''),
      `금액 ${pay.money}곳 · 접힘 open=${pay.compareOpen}`,
    );
    await shot(p, w === 390 ? '01-paywall-example' : '02-paywall-example-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ③·④ 지도 카드 배지 묶음 */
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
  await p.waitForTimeout(1000);
  const readBadges = () =>
    p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        return el ? { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width), expanded: el.getAttribute('aria-expanded') } : null;
      };
      const wrap = document.querySelector('[data-testid="map-badges"]');
      return {
        source: one('map-badge-source'),
        eta: one('map-badge-eta'),
        toggle: one('map-meta-toggle'),
        place: one('map-badge-place'),
        transit: one('map-badge-transit'),
        wrapH: Math.round(wrap?.getBoundingClientRect().height ?? 0),
        wrapText: (wrap?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        noteLine: (document.querySelector('[data-testid="map-note-default-line"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        limit: Boolean(document.querySelector('[data-testid="map-transit-limit"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  const closed = await readBadges();
  /* v23.73 ① 계약 갱신 — 배지·기본 줄·근거는 하나의 접이식 메타 아코디언 안으로. 기본은 접힘. */
  record(
    "③ 기본 — 메타는 접힘: 토글 '지도 안내' 한 줄 + 11px 한계 줄만 보이고 배지·기본 줄은 숨는다",
    Boolean(closed.toggle) && /지도 안내/.test(closed.toggle?.text ?? '') && closed.toggle?.expanded === 'false' && !closed.source && !closed.eta && !closed.place && closed.metaBody === false && closed.limit === true && closed.noteLine === '',
    `토글="${closed.toggle?.text}" · 배지=${closed.source ? '있음' : '없음'} · metaBody=${closed.metaBody} · 한계줄=${closed.limit}`,
  );
  record('③ 기본 — 토글 한 줄이 카드에 들어가고 390px 넘침 0', (closed.toggle?.h ?? 0) > 0 && (closed.toggle?.h ?? 99) <= 30 && closed.scrollW <= 390, `토글 h=${closed.toggle?.h} scrollW=${closed.scrollW}`);
  await shot(p, '03-map-badges-collapsed');
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(420);
  const opened = await readBadges();
  record(
    "③ '지도 안내'를 누르면 배지 4개(지도·이동시간·장소·대중교통)가 한 줄에 나온다",
    Boolean(opened.source) && Boolean(opened.eta) && Boolean(opened.place) && Boolean(opened.transit) && /안내 접기/.test(opened.toggle?.text ?? '') && opened.toggle?.expanded === 'true' && /이름·좌표/.test(opened.place?.text ?? '') && /대중교통/.test(opened.transit?.text ?? '') && opened.wrapH <= 24 && opened.scrollW <= 390,
    `펼침=${opened.toggle?.expanded} · 배지줄 h=${opened.wrapH} · ${opened.wrapText.slice(0, 100)}`,
  );
  record('④ 하단 한 줄 + 자세히 계약 유지(v23.58 ②)', /번호 핀을 누르면 장소 정보/.test(opened.noteLine) && /배지를 누르면 근거/.test(opened.noteLine), opened.noteLine.slice(0, 70));
  await shot(p, '04-map-badges-open');
  await p.getByTestId('map-badge-place').click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(380);
  const placeDetail = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? { badge: el.getAttribute('data-badge'), text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() } : null;
  });
  record('④ 묶인 배지도 눌러 근거가 열린다(v23.52 ① 계약 유지)', placeDetail?.badge === 'place' && /영업시간/.test(placeDetail?.text ?? ''), placeDetail?.text ?? '없음');
  await shot(p, '05-map-badge-place-detail');
  await p.getByTestId('map-meta-toggle').click({ force: true }).catch(() => undefined);
  await p.waitForTimeout(380);
  const recollapsed = await readBadges();
  record(
    '③ 다시 접으면 배지와 근거가 사라지고 토글 한 줄(지도 안내 · 데이터 출처)로 돌아온다',
    !recollapsed.source && !recollapsed.place && !recollapsed.transit && recollapsed.metaBody === false && recollapsed.toggle?.expanded === 'false' && /지도 안내/.test(recollapsed.toggle?.text ?? ''),
    `장소=${recollapsed.place ? '있음' : '없음'} · 토글="${recollapsed.toggle?.text}"`,
  );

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
  record('⑤ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.60)`);
  await shot(p, '06-me-version');

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ version: PKG_VERSION, shots, results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.59 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
