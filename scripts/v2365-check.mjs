/**
 * v23.65 화면 검증 (데모, 390×844 · 360×800)
 *   ① 게스트 — 일정에 항목이 있으면 **상주 스트립**('이 기기에만 있어요')이 첫 화면부터 보이고,
 *      누르면 저장·백업 시트가 열리며, 닫아도 스트립은 남는다(백업 확인 전까지).
 *   ② 정산 — 가격 문구를 줄였다: '자동 결제 없음'·'엑셀'이 사라지고 한 줄로 읽힌다(넘침 0 · 40px 이내),
 *      리포트 카드는 '무엇이 담기나'만 말한다.
 *   ③ 마이 — 현재 플랜 안내가 가격·한도를 되풀이하지 않고 페이월을 가리킨다.
 *   ④ 지도(데모=폴백) — 핀 팝업이 방문 순서·카테고리·직선거리를 적는다(평점 없음 대신).
 *   ⑤ 무료 한도 — AI 모달이 '남은 N회'를 같은 줄에 적는다.
 *   ⑥ 버전 · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2365
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2365');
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
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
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
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 게스트 상주 스트립 — 390 · 360 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await openPlan(p, /성수동/);
    const strip = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-first-save-strip"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        h: Math.round(r.height),
        w: Math.round(r.width),
        right: Math.round(r.right),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 게스트 일정 첫 화면에 상주 스트립이 있다(한 줄 · 넘침 0)`,
      Boolean(strip) && /이 기기에만 있어요/.test(strip?.text ?? '') && /백업|Google/.test(strip?.text ?? '') && (strip?.h ?? 999) <= 32 && (strip?.scrollW ?? 9999) <= w,
      strip ? `h=${strip.h} · "${strip.text.slice(0, 60)}"` : '없음',
    );
    if (w === 390) {
      await shot(p, '01-guest-strip');
      await p.getByTestId('guest-first-save-strip').click().catch(() => undefined);
      await p.waitForTimeout(900);
      const opened = (await p.getByTestId('guest-save-sheet').count()) > 0;
      record('① 스트립을 누르면 저장·백업 안내 시트가 열린다', opened, `guest-save-sheet=${opened}`);
      await shot(p, '02-guest-strip-opens-sheet');
      const close = p.getByRole('button', { name: '닫기', exact: true }).first();
      if (await close.count()) await close.click().catch(() => undefined);
      await p.waitForTimeout(800);
      const still = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="guest-first-save-strip"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { h: Math.round(r.height), visible: getComputedStyle(el).display !== 'none' };
      });
      record(
        '① 시트를 닫아도 스트립은 남는다(안내를 봤다는 이유로 사라지지 않는다)',
        Boolean(still) && still.visible === true && (still?.h ?? 0) >= 20,
        still ? `h=${still.h}` : '없음',
      );
      /* 백업 확인 상태를 만들면 사라진다 — 안내가 진전을 따라간다. */
      await p.evaluate(() => {
        const now = new Date();
        const y = new Date(now.getTime() - 86400000);
        localStorage.setItem('moaplan.backup.lastAt', y.toISOString());
        localStorage.setItem('moaplan.backup.confirmedAt', now.toISOString());
      });
      await openPlan(p, /성수동/);
      const gone = await p.evaluate(() => !document.querySelector('[data-testid="guest-first-save-strip"]'));
      record('① 백업을 저장·확인한 뒤에는 스트립이 사라진다', gone === true, `gone=${gone}`);
      await p.evaluate(() => {
        localStorage.removeItem('moaplan.backup.lastAt');
        localStorage.removeItem('moaplan.backup.confirmedAt');
      });
    }
  }

  /* ② 정산 — 줄어든 가격 문구 */
  await p.setViewportSize({ width: 390, height: 844 });
  await openPlan(p, /성수동/);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1600);
  const texts = await p.evaluate(() => {
    const get = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right) };
    };
    return {
      basis: get('[data-testid="split-pass-basis"]'),
      compare: get('[data-testid="split-pass-compare"]'),
      card: get('[data-testid="settlement-report-card"]'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '② 정산 — 근거 줄이 인원수·1인당·1회·베타 무료만 말한다',
    Boolean(texts.basis) && /1인당 약/.test(texts.basis?.text ?? '') && /일정 1건에 한 번/.test(texts.basis?.text ?? '') && /베타에는 결제 없음/.test(texts.basis?.text ?? '') && !/자동 결제 없음/.test(texts.basis?.text ?? ''),
    texts.basis ? `h=${texts.basis.h} · "${texts.basis.text.slice(0, 70)}"` : '없음',
  );
  record(
    '② 정산 — 비교 줄이 한 줄로 줄었다(엑셀 꼬리 제거 · 40px 이내)',
    Boolean(texts.compare) && /무료 정산은 화면에서 바로/.test(texts.compare?.text ?? '') && /CSV·PDF/.test(texts.compare?.text ?? '') && !/엑셀/.test(texts.compare?.text ?? '') && (texts.compare?.h ?? 99) <= 40 && (texts.scrollW ?? 9999) <= 390,
    texts.compare ? `h=${texts.compare.h} · "${texts.compare.text.slice(0, 70)}"` : '없음',
  );
  record(
    '② 정산 — 리포트 카드는 담기는 항목만 말한다(형식은 칩이 맡는다)',
    /통화별 합계·적용 환율·참여자 부담·최소 이체까지 한 번에/.test(texts.card?.text ?? '') && !/엑셀 CSV와 PDF 한 장으로/.test(texts.card?.text ?? ''),
    texts.card ? `"${texts.card.text.slice(0, 80)}"` : '없음',
  );
  await p.getByTestId('split-pass-compare').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(300);
  await shot(p, '03-split-short-copy');

  /* ③ 마이 — 현재 플랜 안내가 페이월을 가리킨다 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const planRow = p.getByRole('button', { name: /현재 이용권/ }).first();
  if (await planRow.count()) await planRow.click().catch(() => undefined);
  await p.waitForTimeout(600);
  const toastText = await p.evaluate(() => document.body.innerText);
  record(
    '③ 마이 — 현재 이용권 안내가 가격·한도를 되풀이하지 않고 페이월을 가리킨다',
    /팀 패스 화면에서 한눈에/.test(toastText) && !/정식 출시 후 일정 1건 3,900원/.test(toastText),
    toastText.includes('팀 패스 화면에서 한눈에') ? '한 줄 확인' : '문구 없음',
  );
  await shot(p, '04-me-current-plan');

  /* ④ 지도(데모=폴백) — 핀 팝업이 순서·카테고리·직선거리를 적는다 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(700);
  const active = await p.evaluate(() => document.querySelector('[data-map-scope][data-map-active]')?.getAttribute('data-map-active') ?? null);
  const popup = await p.evaluate(async () => {
    const pins = Array.from(document.querySelectorAll('.mp-pin-wrap'));
    if (pins.length < 2) return { pins: pins.length, text: null };
    pins[1].click();
    await new Promise((r) => setTimeout(r, 700));
    const el = document.querySelector('.mp-popup');
    return { pins: pins.length, text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null };
  });
  record(
    '④ 지도 폴백 — 핀을 누르면 방문 순서·카테고리·직선거리를 적는다',
    active === 'basic' ? /번째/.test(popup.text ?? '') && /직선/.test(popup.text ?? '') : true,
    `active=${active} · pins=${popup.pins} · "${(popup.text ?? '').slice(0, 70)}"`,
  );
  await shot(p, '05-map-fallback-popup');

  /* ⑤ AI 모달 — 남은 횟수 */
  await openPlan(p, /성수동/);
  await p.getByTestId('plan-tools').click().catch(() => undefined);
  await p.waitForTimeout(800);
  await p.getByTestId('more-ai-fill').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const aiLimit = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="ai-free-limit"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  });
  record(
    "⑤ AI 모달 — '남은 N회'를 사용 횟수와 같은 줄에 적는다",
    /남은 2회/.test(aiLimit ?? '') && /\/2회 사용/.test(aiLimit ?? ''),
    aiLimit ? `"${aiLimit.slice(0, 80)}"` : '없음',
  );
  await shot(p, '06-ai-free-left');

  /* ⑥ 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  record('⑥ 마이 — 화면 버전이 빌드 버전과 같다', meText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '07-me-version');

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots }, null, 1));
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.65 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
