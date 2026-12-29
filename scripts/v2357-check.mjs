/**
 * v23.57 화면 검증 (데모, 390×844 · 360×800)
 *   ① 지도 전환 탭 ↔ 실제 지도 일치 — 성수동 동선 지도에서 탭 3개, 활성은 **기본 지도**,
 *      data-map-drawn="basic" · data-map-substituted="1" · 구글맵 탭은 data-map-tab-state="fallback" + '대체' 표시
 *      (데모도 구글맵 키가 리퍼러 제한으로 실패해 라이브의 한도 소진과 같은 폴백 상태가 된다)
 *   ② 지도 선택 시트(map-picker)도 같은 규칙 — active={activeMap}
 *   ③ 빈 일정 화면 — 헤더 말풍선이 떠 있는 동안 live-hint-empty 없음, 닫으면 다시 보인다
 *   ④ 페이월 5행 상세표 — 펼친 직후 어느 행도 고정 CTA 띠에 가리지 않고, 줄바꿈·넘침이 어색하지 않다
 *   ⑤ 마이 버전(v23.57) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2357
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2357');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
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
const readSwitch = (p, prefix = 'map-provider') =>
  p.evaluate((pref) => {
    const sw = document.querySelector(`[data-testid="${pref}-switch"]`);
    if (!sw) return null;
    const host = sw.closest('[data-map-scope][data-map-active]') ?? document.querySelector('[data-map-scope][data-map-active]');
    return {
      drawn: sw.getAttribute('data-map-drawn'),
      substituted: sw.getAttribute('data-map-substituted'),
      mapActive: host?.getAttribute('data-map-active') ?? null,
      tabs: [...sw.querySelectorAll('button')].map((b) => ({
        label: (b.textContent ?? '').replace(/\s+/g, ' ').trim(),
        pressed: b.getAttribute('aria-pressed'),
        state: b.getAttribute('data-map-tab-state'),
        aria: b.getAttribute('aria-label'),
        w: Math.round(b.getBoundingClientRect().width),
        h: Math.round(b.getBoundingClientRect().height),
      })),
      switchW: Math.round(sw.getBoundingClientRect().width),
      fallbackNotice: document.querySelectorAll(`[data-testid="${pref === 'map-provider' ? 'map-route-fallback-notice' : 'map-picker-fallback-notice'}"]`).length,
      scrollW: document.documentElement.scrollWidth,
    };
  }, prefix);

const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 성수동 동선 지도 — 지도 전환 탭이 실제 지도(OSM 폴백)를 가리킨다 */
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2600);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-provider-switch').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1600);
  const sw = await readSwitch(p);
  record(
    '① 동선 지도 — 탭 3개(기본·구글·카카오) · 32px 이상',
    (sw?.tabs?.length ?? 0) === 3 && (sw?.tabs?.[0]?.h ?? 0) >= 32,
    sw ? sw.tabs.map((t) => `${t.label}[${t.state}]`).join(' · ') : '없음',
  );
  const basicTab = sw?.tabs?.find((t) => t.label === '기본 지도');
  const googleTab = sw?.tabs?.find((t) => t.label.startsWith('구글맵'));
  /* v23.60 계약 갱신 — 구글맵 데모 키 일일 한도가 회복된 날에는 폴백이 일어나지 않는다(2026-12-17 17:00 KST 리셋).
     폴백 화면 계약은 폴백이 실제로 일어난 경우에만 보고, 구글맵이 뜬 날은 탭이 실제 지도(구글)를 가리키는지만 본다. */
  if (sw?.drawn === 'basic') {
    record(
      "① 실제 지도가 OSM 폴백이면 활성 탭도 '기본 지도'(구글맵 파란 활성 잔존 0)",
      sw?.mapActive === 'basic' && basicTab?.pressed === 'true' && basicTab?.state === 'active' && googleTab?.pressed === 'false',
      `mapActive=${sw?.mapActive} drawn=${sw?.drawn} 기본=${basicTab?.pressed}/${basicTab?.state} 구글=${googleTab?.pressed}/${googleTab?.state}`,
    );
    record(
      "① 고른 지도(구글맵) 탭은 '대체'로 남고 읽기 이름이 이유를 말한다",
      sw?.substituted === '1' && googleTab?.state === 'fallback' && /대체/.test(googleTab?.label ?? '') && /지금은 기본 지도로 보여 주고 있어요/.test(googleTab?.aria ?? ''),
      `substituted=${sw?.substituted} label="${googleTab?.label}" aria="${googleTab?.aria}"`,
    );
    record('① 폴백 배지가 함께 남는다(지도 위 안내)', (sw?.fallbackNotice ?? 0) === 1, `폴백배지=${sw?.fallbackNotice}`);
  } else {
    record(
      '① 구글맵이 실제로 떠서 폴백 계약 해당 없음 — 탭이 그려진 지도(구글맵)를 가리킨다',
      sw?.drawn === 'google' && googleTab?.pressed === 'true' && sw?.substituted === '0',
      `drawn=${sw?.drawn} substituted=${sw?.substituted} 구글=${googleTab?.pressed}/${googleTab?.state}`,
    );
  }
  record('① 390 가로 넘침 0', (sw?.scrollW ?? 999) <= 390, `scrollWidth ${sw?.scrollW} · switchW ${sw?.switchW}`);
  if (await p.getByTestId('map-provider-switch').count()) {
    await p.getByTestId('map-provider-switch').scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
  }
  await shot(p, '01-map-tab-match');

  /* ② 지도 선택 시트 — 같은 규칙 */
  if (await p.getByTestId('map-add-place').count()) {
    await p.getByTestId('map-add-place').first().click().catch(() => undefined);
    await p.getByTestId('map-picker').waitFor({ timeout: 10000 }).catch(() => undefined);
    await p.waitForTimeout(2600);
    const pick = await readSwitch(p, 'map-picker-provider');
    record(
      pick?.drawn === 'basic'
        ? "② 지도 선택 시트도 실제 지도(기본)에 맞춰 탭을 되돌리고 '대체'를 남긴다"
        : '② 구글맵이 실제로 떠서 폴백 계약 해당 없음 — 시트 탭도 실제 지도(구글맵)를 가리킨다',
      pick?.drawn === 'basic'
        ? pick?.substituted === '1' && pick?.tabs?.find((t) => t.label === '기본 지도')?.pressed === 'true' && pick?.tabs?.find((t) => t.label.startsWith('구글맵'))?.state === 'fallback'
        : pick?.drawn === 'google' && pick?.tabs?.find((t) => t.label.startsWith('구글맵'))?.pressed === 'true' && pick?.substituted === '0',
      pick ? `drawn=${pick.drawn} substituted=${pick.substituted} · ${pick.tabs.map((t) => `${t.label}[${t.state}]`).join(' · ')}` : '없음',
    );
    await shot(p, '02-map-picker-tab-match');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(700);
  } else {
    record('② 지도 선택 시트도 실제 지도(기본)에 맞춰 탭을 되돌리고 대체를 남긴다', false, '지도에서 추가 버튼 없음');
  }

  /* ③ 빈 일정 — 말풍선이 떠 있는 동안 빈 화면 한 줄 숨김 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(900);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(400);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
    }
  }
  const hintsOpen = await p.evaluate(() => ({
    bubble: document.querySelectorAll('[data-testid="live-hint"]').length,
    empty: document.querySelectorAll('[data-testid="live-hint-empty"]').length,
    emptyText: (document.querySelector('[data-testid="live-hint-empty"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  }));
  record(
    '③ 말풍선이 떠 있는 동안 빈 화면 안내(live-hint-empty)를 겹쳐 그리지 않는다',
    hintsOpen.bubble === 1 && hintsOpen.empty === 0,
    `말풍선 ${hintsOpen.bubble} · 빈화면한줄 ${hintsOpen.empty}`,
  );
  await shot(p, '03-empty-with-bubble');
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const hintsClosed = await p.evaluate(() => ({
    bubble: document.querySelectorAll('[data-testid="live-hint"]').length,
    empty: document.querySelectorAll('[data-testid="live-hint-empty"]').length,
    emptyText: (document.querySelector('[data-testid="live-hint-empty"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  }));
  record(
    "③ 말풍선을 닫으면 빈 화면 안내가 다시 보인다('위치 공유' 낱말 유지)",
    hintsClosed.bubble === 0 && hintsClosed.empty === 1 && /'위치 공유'를 켜면/.test(hintsClosed.emptyText),
    `말풍선 ${hintsClosed.bubble} · 빈화면한줄 ${hintsClosed.empty} · "${hintsClosed.emptyText.slice(0, 40)}"`,
  );
  await shot(p, '04-empty-after-close');

  /* ④ 페이월 5행 상세표 — 펼친 직후 가림·줄바꿈·넘침 */
  const readPaywall = (p) =>
    p.evaluate(() => {
      /* v23.84 ④ — 접힌 비교표는 2열 경계 격자로 통합. 격자 칸(li)이 고정 CTA에 가리지 않는지 본다. */
      const det = document.querySelector('[data-testid="pro-compare-toggle"]');
      const grid = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
      };
      const footer = grid?.closest('[role="dialog"]')?.querySelector('.sticky.-bottom-5') ?? null;
      const footerBox = box(footer);
      const rows = grid ? [...grid.querySelectorAll('li')] : [];
      return {
        open: det?.hasAttribute('open') ?? null,
        footer: footerBox,
        rows: rows.map((g) => {
          const r = g.getBoundingClientRect();
          return {
            covered: footerBox ? r.bottom > footerBox.top + 1 && r.top < footerBox.bottom : false,
            cells: [...g.children].map((c) => {
              const cs = getComputedStyle(c);
              const lh = parseFloat(cs.lineHeight) || 0;
              const h = c.getBoundingClientRect().height;
              return {
                text: (c.textContent ?? '').replace(/\s+/g, ' ').trim(),
                lines: lh ? Math.round(h / lh) : null,
                clipped: c.scrollWidth > c.clientWidth + 1,
              };
            }),
          };
        }),
        scrollW: document.documentElement.scrollWidth,
      };
    });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    /* v23.84 ④ — 격자 5칸이 CTA에 가리지 않는지 끝까지 스크롤해 확인한다. */
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; }).catch(() => undefined);
    await p.waitForTimeout(500);
    const pay = await readPaywall(p);
    record(
      `④ ${w}px — 경계 격자 5칸이 접힘 없이 보이고 어느 칸도 고정 CTA에 가리지 않는다(v23.84 ④)`,
      pay.open === null && pay.rows.length === 5 && pay.rows.every((r) => !r.covered),
      `open=${pay.open} 행=${pay.rows.length} 가림=${pay.rows.map((r) => (r.covered ? 'Y' : 'n')).join('')} CTA위=${pay.footer?.top}`,
    );
    record(
      `④ ${w}px — 항목 이름·값이 잘리지 않고(넘침 0) 줄바꿈이 단어 중간에서 끊기지 않는다`,
      pay.rows.every((r) => r.cells.every((c) => !c.clipped && (c.lines ?? 1) <= 2)) && pay.scrollW <= w,
      `줄수=${pay.rows.map((r) => r.cells.map((c) => c.lines).join('/')).join(' | ')} 넘침=${pay.scrollW}`,
    );
    if (w === 390) await shot(p, '05-paywall-5row-open');
    else await shot(p, '06-paywall-5row-360');
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    if ((await adv.getAttribute('aria-expanded')) !== 'true') {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
  }
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(PKG_TAG) && (await adv.count())) {
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(700);
    bodyText = await p.evaluate(() => document.body.innerText);
  }
  record('⑤ 마이 버전 표기(package.json 대조)', bodyText.includes(PKG_VERSION) && bodyText.includes(PKG_TAG), `${PKG_VERSION} (v23.57)`);
  await shot(p, '07-me-version');

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, results, shots }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.57 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
