/**
 * v23.48 화면 검증 (데모, 390×844)
 *   ① 구간 칩 = 길찾기 링크 — 칩·'추정' 태그가 링크 안, 보이는 32px·누르는 띠 44px, 외부 지도 href
 *   ② 구간 링크 툴팁이 '추정값 · 눌러서 실제 길찾기'를 말한다
 *   ③ 지도 카드 구간 목록 — 각 칩이 외부 지도 길찾기 링크(추정 태그), 390px 넘침 0
 *   ④ 보관함 '지역·카테고리·메모' 접기/펼치기 — aria-expanded 가 false→true 로 바뀐다
 *   ⑤ 마이 버전 0.8.48 (v23.48) · ⑥ pageerror 0
 *
 *   npm run build:demo && node scripts/v2348-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2348');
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

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', '');
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));

  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }

  /* 샘플 일정 열기 — 오사카(해외)라 구간 링크가 구글맵이어야 한다 */
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 15000 }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const tl = p.getByTestId('plan-subtab-timeline');
  if (await tl.count()) {
    await tl.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }

  /* ① 구간 칩 */
  const gapEl = p.getByTestId('route-go').first();
  const gapCount = await gapEl.count();
  if (gapCount) await gapEl.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(400);
  const gap = gapCount
    ? await p.evaluate(() => {
        const a = document.querySelector('[data-testid="route-go"]');
        const label = document.querySelector('[data-testid="route-gap-km"]');
        const tag = document.querySelector('[data-testid="route-gap-estimate"]');
        if (!a) return null;
        const r = a.getBoundingClientRect();
        const mid = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        const at = (dy) => {
          const hit = document.elementFromPoint(mid.x, mid.y + dy);
          return Boolean(hit && (a === hit || a.contains(hit)));
        };
        return {
          h: Math.round(r.height),
          w: Math.round(r.width),
          bandUp: at(-21),
          bandDown: at(21),
          href: a.getAttribute('href') ?? '',
          title: a.getAttribute('title') ?? '',
          aria: a.getAttribute('aria-label') ?? '',
          labelInLink: Boolean(label && a.contains(label)),
          label: (label?.textContent ?? '').trim(),
          tagInLink: Boolean(tag && a.contains(tag)),
          tag: (tag?.textContent ?? '').trim(),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      })
    : null;
  record('① 구간 칩이 보인다', Boolean(gap), gap ? `${gap.label} · ${gap.w}×${gap.h}` : 'route-go 없음');
  record('① 칩·거리 글자가 한 링크 안에 있다', Boolean(gap?.labelInLink), gap?.label ?? '없음');
  record("① '추정' 태그가 칩 옆에 있다", gap?.tagInLink === true && /추정|est/.test(gap?.tag ?? ''), gap?.tag ?? '없음');
  record('① 보이는 높이 32px · 누르는 띠 위아래 44px 이상', (gap?.h ?? 0) >= 32 && Boolean(gap?.bandUp) && Boolean(gap?.bandDown), `${gap?.h}px · 위 ${gap?.bandUp} · 아래 ${gap?.bandDown}`);
  record('① 칩을 누르면 외부 지도 길찾기가 열린다', /^https:\/\/(www\.google\.com\/maps|map\.kakao\.com)/.test(gap?.href ?? ''), (gap?.href ?? '').slice(0, 90));
  record('① 390px 가로 넘침 없음', gap?.overflow === false, String(gap?.overflow));

  /* ② 툴팁 */
  record('② 툴팁이 추정 근거와 누를 곳을 말한다', /추정값/.test(gap?.title ?? '') && /눌러서 실제 길찾기/.test(gap?.title ?? ''), gap?.title ?? '없음');

  await shot(p, '01-gap-row');

  /* ③ 지도 카드 구간 목록 */
  const openMap = p.locator('[aria-label="지도 열기"]').first();
  if (await openMap.count()) {
    await openMap.scrollIntoViewIfNeeded().catch(() => undefined);
    await openMap.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  const seg = await p.evaluate(() => {
    const list = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
    const first = list[0];
    if (!first) return { n: 0 };
    const r = first.getBoundingClientRect();
    return {
      n: list.length,
      h: Math.round(r.height),
      href: first.getAttribute('href') ?? '',
      aria: first.getAttribute('aria-label') ?? '',
      text: (first.textContent ?? '').replace(/\s+/g, ' ').trim(),
      allLinks: list.every((el) => /^https:\/\//.test(el.getAttribute('href') ?? '')),
      allEst: list.every((el) => /추정|est\.|Estimated/.test(el.getAttribute('aria-label') ?? '')), /* v23.148 ① — 점선 배지 대신 aria 추정 근거 */
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      /* 교차검증 반영: 칩이 여러 줄로 접힐 때 위아래 누르는 띠(±6px)가 겹치지 않는지 */
      rowGap: (() => {
        const rects = list.map((el) => el.getBoundingClientRect());
        const rows = [];
        for (const r of rects) {
          const row = rows.find((x) => Math.abs(x.top - r.top) < 4);
          if (row) row.bottom = Math.max(row.bottom, r.bottom);
          else rows.push({ top: r.top, bottom: r.bottom });
        }
        rows.sort((a, b) => a.top - b.top);
        let min = Infinity;
        for (let i = 1; i < rows.length; i += 1) min = Math.min(min, rows[i].top - rows[i - 1].bottom);
        return rows.length > 1 ? Math.round(min) : null;
      })(),
    };
  });
  record('③ 지도 카드 구간 칩이 2개 이상', (seg?.n ?? 0) >= 2, `n=${seg?.n}`);
  record('③ 줄바꿈된 구간 칩의 누르는 띠가 겹치지 않는다(줄 간격 ≥ 12px)', seg?.rowGap === null || seg?.rowGap >= 12, `줄 간격 ${seg?.rowGap}px · 칩 높이 ${seg?.h}px`);
  record('③ 모든 구간 칩이 외부 지도 링크', seg?.allLinks === true, (seg?.href ?? '').slice(0, 90));
  record("③ 모든 구간 칩에 '추정' 표시(v23.148 ① aria 근거 · 점선 배지 0)", seg?.allEst === true && !/4km\/h 추정/.test(seg?.text ?? ''), seg?.text ?? '없음');
  record('③ 구간 칩 설명이 추정·길찾기를 말한다', /추정/.test(seg?.aria ?? '') && /길찾기/.test(seg?.aria ?? ''), (seg?.aria ?? '').slice(0, 70));
  record('③ 390px 가로 넘침 없음', seg?.overflow === false, String(seg?.overflow));
  const seg0 = p.getByTestId('route-map-seg').first();
  if (await seg0.count()) {
    await seg0.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    await shot(p, '02-map-segments');
  }

  /* ④ 보관함 선택 입력 접기/펼치기 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  const addOpen = p.getByTestId('stash-add-open');
  const hasStash = await addOpen.count();
  if (hasStash) {
    await addOpen.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const toggle = p.getByTestId('stash-add-details-toggle');
  const hasToggle = await toggle.count();
  const beforeState = hasToggle ? await toggle.getAttribute('aria-expanded') : null;
  const controls = hasToggle ? await toggle.getAttribute('aria-controls') : null;
  if (hasToggle) {
    await toggle.scrollIntoViewIfNeeded().catch(() => undefined);
    await toggle.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const after = await p.evaluate(() => {
    const body = document.querySelector('[data-testid="stash-add-details"]');
    if (!body) return null;
    const btn = [...body.querySelectorAll('button')].find((b) => b.getAttribute('aria-expanded') === 'true');
    return { open: true, id: body.id, expandedBtn: Boolean(btn), controls: btn?.getAttribute('aria-controls') ?? null };
  });
  record('④ 보관함 접기 토글 aria-expanded=false', hasStash === 0 || beforeState === 'false', `stash-add-open ${hasStash} · ${beforeState}`);
  record('④ 펼치면 본문 id 와 aria-expanded=true 가 이어진다', Boolean(after?.open) && after?.expandedBtn === true && Boolean(after?.id), JSON.stringify(after));
  record('④ aria-controls 가 본문 id 와 같다', Boolean(after?.controls) && after?.controls === after?.id, `${after?.controls} / ${after?.id}`);
  record('④ 접힌 토글은 없는 id 를 가리키지 않는다', controls === null, `aria-controls ${controls}`);
  await shot(p, '03-stash-details');

  /* ⑤ 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
  /* v23.49 — 버전 리터럴 대신 package.json 과 대조한다(회차마다 이 줄을 고치지 않게). */
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  record('⑤ 마이 버전이 package.json 과 같다', ver === `${pkgVersion} (v23.${String(pkgVersion).split('.')[2]})`, String(ver));

  record('⑥ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0건');
  await ctx.close();
} catch (error) {
  record('실행 예외', false, String(error).slice(0, 300));
}

const failed = results.filter((r) => !r.ok);
writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
console.log(`\n==== v23.48 화면 ${results.length - failed.length}/${results.length} 통과 ====`);
await browser.close();
await server?.close();
if (failed.length > 0) process.exitCode = 1;
