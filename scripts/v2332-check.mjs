/**
 * v23.32 데모(390×844) 화면 검증 — 한국어 줄바꿈 · 정산 CTA 위치 · 터치 타깃.
 *   node scripts/v2332-check.mjs
 * 결과: qa-results/v2332/probe.json
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2332');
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
  const t = [...(el?.childNodes ?? [])].filter((n) => n.nodeType === 3).pop();
  if (!t) return el ? [el.innerText ?? ''] : [];
  const text = t.textContent; const out = []; let cur = ''; let lastTop = null;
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
await wait(900);
record('T0 첫 화면 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));

await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => undefined);
await wait(1600);
record('T1 홈 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));

// 페이월 — 헤드라인이 음절 중간에서 갈리지 않는다
await page.getByRole('button', { name: /팀 패스/ }).first().click().catch(() => undefined);
await wait(1000);
const headLines = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const h = [...document.querySelectorAll('h2')].find((e) => e.innerText.includes('3,900원으로'));
  return h ? linesOf(h) : null;
})()`);
record(
  'T2 페이월 헤드라인에서 제품명 ‘팀 패스’ 가 갈라지지 않는다',
  Boolean(headLines) && headLines.some((l) => l.replace(/\u00A0/g, ' ').includes('팀 패스')),
  JSON.stringify(headLines),
);
const benefitLines = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const host = [...document.querySelectorAll('li,span,p,div')]
    .filter((e) => e.tagName === 'LI' && e.innerText.includes('비행기'))
    .pop();
  return host ? linesOf(host) : null;
})()`);
record(
  'T3 페이월 혜택 줄이 단어 중간에서 갈리지 않는다(비번·동선 한 덩어리)',
  Boolean(benefitLines) && benefitLines.join('|').includes('비번·동선'),
  JSON.stringify(benefitLines),
);
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 타임라인 — 약속 라이브 칩 30px, 항공편 삭제 히트영역
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(800);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click().catch(() => undefined);
await wait(1600);
const liveBox = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('button')].filter((b) => /^[-+]/.test(b.innerText.trim()));
  return btns.slice(0, 3).map((b) => { const r = b.getBoundingClientRect(); return { label: b.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height) }; });
});
record('T4 약속 라이브 ±15/+30분 칩 30px 이상', liveBox.length === 3 && liveBox.every((b) => b.h >= 30), JSON.stringify(liveBox));
const flightDel = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') ?? '').includes('항공편 카드 삭제'));
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height) };
});
record('T5 항공편 카드 삭제 히트영역 28px 이상', Boolean(flightDel) && flightDel.w >= 28 && flightDel.h >= 28, JSON.stringify(flightDel));

// 정산 — CTA 가 스크롤 위치와 무관하게 하단 내비 위에 머문다
await page.getByTestId('plan-subtab-split').click().catch(() => undefined);
await wait(1200);
const barAt = async (y) => {
  await page.evaluate((v) => window.scrollTo(0, v), y);
  await wait(450);
  return page.evaluate(() => {
    const bar = document.querySelector('[data-testid="split-action-bar"]');
    if (!bar) return null;
    const r = bar.getBoundingClientRect();
    const nav = document.querySelector('nav')?.getBoundingClientRect();
    return { scrollY: Math.round(scrollY), top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: nav ? Math.round(nav.top) : null, maxScroll: Math.round(document.documentElement.scrollHeight - innerHeight) };
  });
};
const s0 = await barAt(0);
record('T6 정산 CTA 가 첫 화면에서 하단 내비 바로 위', Boolean(s0) && s0.top > 600 && s0.bottom <= s0.navTop + 6, JSON.stringify(s0));
const maxScroll = s0?.maxScroll ?? 0;
const sMax = await barAt(99999);
record('T7 정산 CTA 가 스크롤 끝에서 화면 가운데로 뜨지 않는다', Boolean(sMax) && sMax.top > 600, JSON.stringify(sMax));
const del = await page.evaluate(() => {
  const b = [...document.querySelectorAll('[aria-label$="삭제"]')].pop();
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height) };
});
record('T8 지출 삭제 타깃 30px', Boolean(del) && del.w >= 30 && del.h >= 30, JSON.stringify(del));
const fx = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const p = document.querySelector('[data-testid="expense-fx-now"]');
  return p ? { text: p.innerText, lines: linesOf(p), color: getComputedStyle(p).color } : null;
})()`);
record('T9 환율 줄이 숫자 중간에서 갈리지 않는다', Boolean(fx) && fx.lines.join('|').includes('821.89원') && fx.color === 'rgb(78, 89, 104)', JSON.stringify(fx));

// 공유 — 부제가 '있어요.' 로 떨어지고, 링크 박스는 truncate
await page.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
await wait(700);
await page.getByRole('button', { name: /공유/ }).first().click().catch(() => undefined);
await wait(900);
const shareLines = await page.evaluate(`(() => {
  const linesOf = ${LINES};
  const p = [...document.querySelectorAll('p')].find((e) => e.innerText.includes('링크를 아는 사람은'));
  return p ? linesOf(p) : null;
})()`);
record('T10 공유 부제 어절 단위(있 / 어요 로 안 갈림)', Boolean(shareLines) && shareLines[shareLines.length - 1].trim() === '있어요.', JSON.stringify(shareLines));
await page.keyboard.press('Escape').catch(() => undefined);
await wait(500);

// 공동보관함 — 보드 초대 버튼 높이
await page.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1400);
const invite = await page.evaluate(() => {
  const b = document.querySelector('[data-testid="stash-invite-open"]');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height) };
});
record('T11 보관함 초대 타깃 22px 이상', Boolean(invite) && invite.h >= 22, JSON.stringify(invite));
record('T12 보관함 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
if (server) await server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.32 화면 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
