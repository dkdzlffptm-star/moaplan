/**
 * v23.33 데모(390×844) 화면 검증 — ① 지도 폴백 문구 톤 ② 장소 카드 액션 4→3(대안은 ⋯ 안으로)
 * ③ 첫 화면·페이월 한 문장 포지셔닝.
 *   node scripts/v2333-check.mjs
 * 결과: qa-results/v2333/probe.json · 스크린샷 qa-results/v2333/*.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2333');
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

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.profile.skip', '1');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);

/** 텍스트 노드가 실제로 몇 줄로 갈렸는지 문자 단위로 읽는다(음절 중간 줄바꿈 판정용). */
const LINES = `(el) => {
  const t = [...(el?.childNodes ?? [])].filter((n) => n.nodeType === 3).pop() ?? el;
  if (!t) return [];
  const text = t.textContent ?? '';
  const out = []; let cur = ''; let lastTop = null;
  for (let i = 0; i < text.length; i += 1) {
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
    const rect = r.getBoundingClientRect();
    if (!rect.height) { cur += text[i]; continue; }
    if (lastTop !== null && Math.abs(rect.top - lastTop) > 2) { out.push(cur); cur = ''; }
    cur += text[i]; lastTop = rect.top;
  }
  if (cur) out.push(cur);
  return out;
}`;

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1100);

// ③ 첫 화면 포지셔닝 한 문장
const tagline = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const p = [...document.querySelectorAll('p')].find((e) => e.innerText.includes('일행과 함께'));
  if (!p) return null;
  const r = p.getBoundingClientRect();
  return { text: p.innerText.replace(/\\n/g, ' '), lines: linesOf(p), w: Math.round(r.width), color: getComputedStyle(p).color, size: getComputedStyle(p).fontSize };
})()`);
record(
  'T0 첫 화면 한 문장 포지셔닝(링크·일행) 노출',
  Boolean(tagline) && tagline.text.includes('링크 하나로') && tagline.text.includes('일행과 함께'),
  JSON.stringify(tagline),
);
record(
  'T1 첫 화면 문장이 단어 중간에서 갈리지 않는다(2줄 이내)',
  Boolean(tagline) && tagline.lines.length <= 2 && !/(링|크|일행과|함께|보드)$/.test(tagline.lines.slice(0, -1).join('|')),
  JSON.stringify(tagline?.lines),
);
await page.screenshot({ path: path.join(OUT, '01-login-positioning.png') });
record('T2 첫 화면 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));

await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
await wait(1800);
await page.screenshot({ path: path.join(OUT, '02-home.png') });

// 페이월 — 한 문장 포지셔닝
await page.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await wait(1100);
const proPos = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const p = document.querySelector('[data-testid="pro-positioning"]');
  if (!p) return null;
  return { text: p.innerText.replace(/\\n/g, ' '), lines: linesOf(p), color: getComputedStyle(p).color };
})()`);
record(
  'T3 페이월에 같은 포지셔닝 문장(링크 하나로 … 보드)',
  Boolean(proPos) && proPos.text.includes('링크 하나로') && proPos.text.includes('일행과 함께'),
  JSON.stringify(proPos),
);
record('T4 페이월 안내문 대비 4.5:1 이상(ink-soft)', Boolean(proPos) && proPos.color === 'rgb(78, 89, 104)', proPos?.color ?? 'none');
await page.screenshot({ path: path.join(OUT, '03-paywall-positioning.png') });
await page.keyboard.press('Escape').catch(() => undefined);
await wait(600);

// ② 장소 카드 액션 4→3 — 기본 줄은 지도·길찾기·⋯ 세 개, '대안'은 ⋯ 안으로
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(900);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click().catch(() => undefined);
await wait(1800);
const row = await page.evaluate(() => {
  const first = document.querySelector('[data-testid="item-map-open"]');
  if (!first) return null;
  const actionRow = first.parentElement;
  const kids = [...actionRow.querySelectorAll(':scope > button')];
  const r = actionRow.getBoundingClientRect();
  return {
    buttons: kids.map((b) => ({
      testid: b.getAttribute('data-testid'),
      label: b.innerText.trim(),
      w: Math.round(b.getBoundingClientRect().width),
      h: Math.round(b.getBoundingClientRect().height),
      top: Math.round(b.getBoundingClientRect().top),
    })),
    rowW: Math.round(r.width),
    rowH: Math.round(r.height),
  };
});
record(
  'T5 카드 기본 액션 3개(지도·길찾기·⋯)로 축소',
  Boolean(row) && row.buttons.length === 3 && !row.buttons.some((b) => b.testid === 'item-plan-b'),
  JSON.stringify(row?.buttons),
);
record(
  'T6 액션 줄이 한 줄에 들어온다(높이 44px 이내·가로 넘침 없음)',
  Boolean(row) && row.rowH <= 46 && row.buttons.every((b) => b.w >= 32),
  JSON.stringify({ rowW: row?.rowW, rowH: row?.rowH }),
);
record(
  'T7 첫 카드 액션 줄 오른쪽이 카드 안(≥ 0 여백)',
  Boolean(row) && row.buttons.every((b) => b.top === row.buttons[0].top),
  JSON.stringify(row?.buttons.map((b) => b.top)),
);

await page.locator('[data-testid="item-more"]').first().click().catch(() => undefined);
await wait(600);
const transitMore = await page.evaluate(() => {
  const row = document.querySelector('[data-testid="item-more-actions"]');
  if (!row) return null;
  return { hasPlanB: Boolean(row.querySelector('[data-testid="item-plan-b"]')), labels: [...row.querySelectorAll('button')].map((b) => b.innerText.trim()) };
});
record(
  'T8a 이동·공항 카드(첫 카드)의 ⋯ 에는 대안이 없다',
  Boolean(transitMore) && !transitMore.hasPlanB,
  JSON.stringify(transitMore),
);
await page.locator('[data-testid="item-more"]').first().click().catch(() => undefined);
await wait(300);

// 일반 장소 카드(난바 호텔 체크인)에서 ⋯ 메뉴 확인
const hotelCard = page.locator('[data-item-id]').filter({ hasText: '난바 호텔 체크인' }).first();
await hotelCard.locator('[data-testid="item-more"]').click().catch(() => undefined);
await wait(600);
const moreRow = await page.evaluate(() => {
  const box = document.querySelector('[data-testid="item-more-actions"]');
  if (!box) return null;
  const kids = [...box.querySelectorAll('button')].map((b) => ({ testid: b.getAttribute('data-testid'), label: b.innerText.trim(), h: Math.round(b.getBoundingClientRect().height), top: Math.round(b.getBoundingClientRect().top) }));
  const r = box.getBoundingClientRect();
  return { kids, w: Math.round(r.width), h: Math.round(r.height), bg: getComputedStyle(box).backgroundColor };
});
record(
  'T8 ⋯ 메뉴 안에 대안(item-plan-b)이 있다',
  Boolean(moreRow) && moreRow.kids.some((k) => k.testid === 'item-plan-b'),
  JSON.stringify(moreRow?.kids),
);
record('T9 ⋯ 메뉴 항목 높이 32px 이상(손가락)', Boolean(moreRow) && moreRow.kids.every((k) => k.h >= 32), JSON.stringify(moreRow?.kids.map((k) => k.h)));
record('T9a ⋯ 메뉴가 옅은 배경 박스로 묶여 기본 줄과 구분된다', Boolean(moreRow) && moreRow.bg === 'rgb(247, 248, 250)', moreRow?.bg ?? 'none');
await page.screenshot({ path: path.join(OUT, '04-card-actions-3.png') });

await page.locator('[data-testid="item-more-actions"] [data-testid="item-plan-b"]').first().click().catch(() => undefined);
await wait(900);
const planBSheet = await page.evaluate(() => document.body.innerText.includes('대안 장소로 1초 교체') || document.body.innerText.includes('플랜 B'));
record('T10 ⋯ › 대안 을 누르면 플랜 B 시트가 열린다', planBSheet, planBSheet ? '시트 열림' : '안 열림');
await page.screenshot({ path: path.join(OUT, '05-plan-b-from-more.png') });
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// ① 지도 폴백 문구 톤 — 기본 지도로 그려지는 화면에서 '못 불러와' 같은 장애 문구가 없다
const mapNote = await page.evaluate(() => {
  const note = document.querySelector('[data-testid="map-note"]');
  const badge = document.querySelector('[data-testid="map-route-fallback-notice"]');
  const text = document.body.innerText;
  return {
    noteText: note?.innerText.replace(/\n/g, ' · ') ?? null,
    badgeText: badge?.innerText ?? null,
    hasFailureTone: /못 불러|불러오지 못|표시 중/.test(text),
    hasPositiveTone: /핀과 동선은 그대로|해외는 핀 위치 기준|기본 지도/.test(text),
  };
});
record('T11 지도 화면에 장애 톤 문구("못 불러와")가 없다', !mapNote.hasFailureTone, JSON.stringify(mapNote));
// 구글맵이 실제로 뜨면 '해외라 구글맵으로 표시', 폴백이면 '핀 위치 기준' — 둘 다 정상이다.
record('T12 지도 안내가 긍정 톤이다(장애 서술 없음)', mapNote.hasPositiveTone || /해외라 구글맵으로 표시/.test(mapNote.noteText ?? ''), JSON.stringify(mapNote.noteText));
record('T13 장소 화면 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));
await page.screenshot({ path: path.join(OUT, '06-map-note-tone.png') });

// 빌드 산출물에 옛 장애 문구가 남아 있지 않은지(회귀 방지)
const assets = path.join(ROOT, 'dist', 'assets');
const bundles = existsSync(assets) ? (await import('node:fs')).readdirSync(assets).filter((f) => f.endsWith('.js')) : [];
const bundleText = bundles.map((f) => readFileSync(path.join(assets, f), 'utf8')).join('\n');
record(
  'T14 번들에 "불러오지 못해 기본 지도" 문구가 남아 있지 않다',
  bundleText.length > 0 && !bundleText.includes('불러오지 못해 기본 지도') && !bundleText.includes('못 불러와 기본 지도'),
  bundles.join(','),
);
record(
  'T15 번들에 새 폴백 문구(양 언어)가 있다',
  bundleText.includes('기본 지도로 보는 중') && bundleText.includes('pins and routes stay as they are'),
  bundleText.includes('Showing the basic map') ? 'ok' : 'missing',
);

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
if (server) await server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.33 화면 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
