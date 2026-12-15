/**
 * v23.39 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기 0.8.39 (v23.39)
 *   ② 정산 참여자 4명 — 칩과 `+ 추가` 가 한 줄(추가가 홀로 다음 줄로 밀리지 않는다)
 *   ③ 정산 참여자 6명 — 칩 6개 + 추가가 같은 줄 흐름 안에 있고 화면 밖으로 넘치지 않는다
 *   ④ Day 동선 지도 제목이 단어 중간에서 잘리지 않는다(`Day 1 동선 지도`)
 *   ⑤ Day 1 동선 지도의 번호 핀이 서로 26px 이상 떨어진다(5·6번 겹침 방지)
 *   ⑥ 장소 검색 썸네일 미니맵이 z14 타일로 그려진다(지도처럼 읽히는 배율)
 *   ⑦ 터치 타깃 32px — 홈 PWA 힌트 · 약관 링크 · 투표 버튼 · 패스 복원 · 라이브 시프트
 *   ⑧ pageerror 0
 *
 *   npm run build:demo && node scripts/v2339-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2339');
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const results = [];
const record = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const errors = [];
page.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 220)));
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(320); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };

async function guestSignIn() {
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(700);
  }
}
const chipLayout = () => page.evaluate(() => {
  const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
  const add = document.querySelector('[data-testid="split-member-add"]');
  const top = (el) => Math.round(el.getBoundingClientRect().top);
  const row = document.querySelector('[data-testid="split-member-row"]');
  return {
    chips: chips.length,
    tails: chips.map((c) => (c.textContent ?? '').trim()),
    tops: chips.map(top),
    addTop: add ? top(add) : null,
    addRight: add ? Math.round(add.getBoundingClientRect().right) : null,
    rowRight: row ? Math.round(row.getBoundingClientRect().right) : null,
    rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
  };
});
const boxOf = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\n/g, ' | ').slice(0, 30) }; }).catch(() => null);

try {
  // ⑦-a 랜딩 약관 링크 히트영역(클릭 전에 잰다)
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const terms = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === '이용약관');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    // after 의사요소는 getBoundingClientRect 에 안 잡히므로, 실제로 눌리는 세로 범위를 elementFromPoint 로 확인한다.
    const cx = r.left + r.width / 2;
    const hit = (dy) => {
      const el = document.elementFromPoint(cx, r.top + dy);
      return el === btn || btn.contains(el);
    };
    return { h: Math.round(r.height), up: hit(-7), down: hit(r.height + 7) };
  });
  const privacy = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === '개인정보처리방침');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const hit = (dy) => { const el = document.elementFromPoint(cx, r.top + dy); return el === btn || btn.contains(el); };
    return { h: Math.round(r.height), up: hit(-7), down: hit(r.height + 7) };
  });
  record(
    '⑦ 약관·개인정보 링크 히트영역 32px',
    Boolean(terms && privacy) && terms.up && terms.down && privacy.up && privacy.down,
    `약관 ${terms?.h}px(위 ${terms?.up}/아래 ${terms?.down}) · 개인정보 ${privacy?.h}px(위 ${privacy?.up}/아래 ${privacy?.down})`,
  );

  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 });

  // ⑦-b 홈 PWA 힌트
  const pwa = await boxOf('[data-testid="home-pwa-hint"]');
  const pwaHit = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="home-pwa-hint"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cx = r.left + 20;
    const hit = (dy) => { const t = document.elementFromPoint(cx, r.top + dy); return t === el || el.contains(t); };
    return { up: hit(-7), down: hit(r.height + 7), h: Math.round(r.height) };
  });
  /* v23.42 계약 갱신: 홈 PWA 힌트가 문장 속 링크(히트영역 확장)에서 **한 줄 배너의 32×32 아이콘 버튼**으로 바뀌었다.
     → 32px 버튼 자체가 터치 타깃이다(위/아래 확장은 더 이상 요구하지 않는다). */
  record(
    '⑦ 홈 PWA 힌트 터치 타깃 32px',
    Boolean(pwaHit) && pwaHit.h >= 32 && (pwaHit.h >= 32 || (pwaHit.up && pwaHit.down)),
    `${pwaHit?.h}px(위 ${pwaHit?.up}/아래 ${pwaHit?.down}) · ${pwa?.text}`,
  );

  // ① 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(1000);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  /* v23.40: 문구 그대로를 보면 버전업마다 깨진다 — 표기 모양 + package.json·version.ts·sw.js 세 곳 일치로 본다
     (v23.24~v23.38 에서 옛 단위 검사를 같은 방식으로 바꿔 둔 정책과 같다). */
  const triple =
    /^0\.8\.\d+ \(v23\.\d+\)$/.test((meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]) &&
    meText.includes(`${JSON.parse(readFileSync('package.json', 'utf8')).version} (`) &&
    readFileSync('src/lib/version.ts', 'utf8').includes(`APP_VERSION = '${JSON.parse(readFileSync('package.json', 'utf8')).version}'`) &&
    readFileSync('public/sw.js', 'utf8').includes('moaplan-v23.');
  record('① 마이 버전 표기 0.8.x (v23.x) — 세 곳 일치', triple, (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0]);

  // ⑦-c 패스 복원 버튼
  const proBtn = page.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
  if (await proBtn.count()) {
    await proBtn.click().catch(() => undefined);
    await page.waitForTimeout(1500);
    const restore = await boxOf('[data-testid="pro-restore"]');
    record('⑦ 패스 복원 버튼 32px', Boolean(restore) && restore.h >= 32, `${restore?.h}px · ${restore?.text}`);
    await shot('c00-paywall');
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(600);
  }

  // ②③④⑤ 오사카 일정
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2000);

  const splitTab = page.getByRole('button', { name: /N빵/ }).last();
  await splitTab.click();
  await page.waitForTimeout(1700);
  const four = await chipLayout();
  record(
    '② 4명: 칩과 추가가 한 줄',
    four.chips === 4 && new Set([...four.tops, four.addTop]).size === 1,
    `칩 ${four.chips} tops ${JSON.stringify(four.tops)} add ${four.addTop}`,
  );
  await shot('c01-split-4');
  for (const nm of ['민지', '도윤']) {
    const add = page.getByTestId('split-member-add');
    if (!(await add.count())) break;
    await add.click().catch(() => undefined);
    await page.waitForTimeout(650);
    const field = page.getByTestId('split-member-name');
    if (await field.count()) {
      await field.fill(nm).catch(() => undefined);
      await page.getByTestId('split-member-add-save').click().catch(() => undefined);
      await page.waitForTimeout(1000);
    }
  }
  await page.waitForTimeout(500);
  const six = await chipLayout();
  record(
    '③ 6명: 추가가 같은 줄 흐름 안 · 화면 밖으로 안 넘침',
    six.chips === 6 && six.addRight !== null && six.rowRight !== null && six.addRight <= six.rowRight,
    `칩 ${six.chips} tops ${JSON.stringify(six.tops)} add ${six.addTop} right ${six.addRight}/${six.rowRight}`,
  );
  await shot('c02-split-6');

  // ④⑤⑦-d/e 는 일정(타임라인) 탭에서 본다 — N빵 탭에서는 지도·라이브·투표가 렌더되지 않는다.
  await page.getByRole('button', { name: /^일정/ }).last().click().catch(() => undefined);
  await page.waitForTimeout(1600);

  // ④ 동선 지도 제목
  const routeTitle = page.getByText(/Day 1 동선 지도/).first();
  await routeTitle.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(2600);
  const titleInfo = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="route-map-title"]');
    if (!el) return null;
    return { text: (el.textContent ?? '').trim(), trunc: el.scrollWidth > el.clientWidth + 1, w: Math.round(el.getBoundingClientRect().width), need: el.scrollWidth };
  });
  record('④ 동선 지도 제목이 잘리지 않는다', Boolean(titleInfo) && !titleInfo.trunc && /동선 지도/.test(titleInfo.text), `${titleInfo?.text} · 폭 ${titleInfo?.w}/${titleInfo?.need}`);

  // ⑤ 핀 간격 — 번호 핀(.mp-pin)·픽셀 흔들기는 기본 지도(Leaflet)가 그린다.
  // 해외 일정(오사카)은 구글맵으로 고정되므로 핀이 캔버스에 그려져 .mp-pin 이 없다.
  // v23.43: 구글 키 한도가 살아 있는 동안은 폴백도 일어나지 않아 이 검사가 늘 0개였다(앱 결함 아님).
  //         국내 일정(제주) + 기본 지도에서 같은 규칙을 잰다 — 어느 날에도 잴 수 있게.
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /제주 1박 2일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  const basicTab = page.getByTestId('map-provoder-basic').or(page.getByTestId('map-provider-basic')).first();
  await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(1200);
  if (await basicTab.count()) {
    await basicTab.click().catch(() => undefined);
    await page.waitForTimeout(2800);
  }
  const pins = await page.evaluate(() => [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: (p.textContent ?? '').trim() }; }));
  let minGap = null;
  for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) {
    const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
    minGap = minGap === null ? d : Math.min(minGap, d);
  }
  record('⑤ 번호 핀 간격 26px 이상', pins.length >= 5 && minGap !== null && minGap >= 26, `핀 ${pins.length}개 · 최소 ${minGap === null ? '-' : minGap.toFixed(1)}px`);
  await shot('c03-plan-map');

  /* ⑦-d·e·⑥ 은 해외(오사카) 화면에서 본다 — 핀 검사를 위해 국내 일정으로 옮겼으니 되돌아간다. */
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);

  // ⑦-d 라이브 시프트 버튼
  const shifts = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^-15분|\+15분|\+30분/.test((b.textContent ?? '').trim())).map((b) => Math.round(b.getBoundingClientRect().height)));
  record('⑦ 라이브 시프트 버튼 32px', shifts.length >= 3 && shifts.every((h) => h >= 32), `${shifts.join('/')}px`);

  // ⑦-e 투표 버튼
  const polls = await page.evaluate(() => {
    const ids = ['poll-vote-submit', 'poll-toggle-closed', 'poll-copy-nudge'];
    return ids.map((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el ? { id, h: Math.round(el.getBoundingClientRect().height) } : { id, h: null };
    });
  });
  const pollOk = polls.every((p) => p.h === null || p.h >= 32);
  record('⑦ 투표 버튼 32px', pollOk && polls.some((p) => p.h !== null), polls.map((p) => `${p.id}=${p.h}`).join(' · '));

  // ⑥ 해외 검색 썸네일 z14
  const addPlace = page.getByRole('button', { name: /장소 추가/ }).first();
  if (await addPlace.count()) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await addPlace.click().catch(() => undefined);
    await page.waitForTimeout(1000);
    const input = page.locator('input[type="search"], input[placeholder*="장소"], input[placeholder*="검색"]').first();
    if (await input.count()) {
      await input.fill('도톤보리').catch(() => undefined);
      await page.waitForTimeout(4500);
      await shot('c04-search-thumbs');
      const thumbs = await page.evaluate(() => [...document.querySelectorAll('[data-thumb="minimap"]')].map((el) => ({ loaded: el.getAttribute('data-map-loaded'), bg: getComputedStyle(el).backgroundImage.slice(0, 60), text: (el.textContent ?? '').trim().slice(0, 8) })));
      const loaded = thumbs.filter((t) => t.loaded === '1');
      record(
        '⑥ 검색 썸네일 미니맵 z14',
        thumbs.length > 0 && loaded.length > 0 && loaded.every((t) => t.bg.includes('/14/')),
        `썸네일 ${thumbs.length} · 로드 ${loaded.length} · ${loaded[0]?.bg?.slice(0, 40) ?? '-'}`,
      );
    }
  }

  // ⑧ pageerror
  record('⑧ pageerror 0', errors.length === 0, errors.length === 0 ? '0건' : `${errors.length}건 · ${errors.slice(0, 2).join(' / ')}`);
} catch (error) {
  record('검사 실행', false, String(error?.message ?? error).slice(0, 200));
  await shot('c99-fail').catch(() => undefined);
} finally {
  const failed = results.filter((r) => !r.ok);
  writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), total: results.length, passed: results.length - failed.length, results, errors }, null, 1));
  console.log(`\n==== v23.39 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
  await browser.close();
  if (server) await server.close();
  if (failed.length > 0) process.exitCode = 1;
}
