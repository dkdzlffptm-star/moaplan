/**
 * v23.28 — 2026-12-13 외부 AI 평가 지적 정리 검증(390×844, 데모 빌드).
 *
 *   ① 첫 진입 카카오·Apple '출시 예정' 톤 다운
 *   ② 홈 우상단 톱니 제거(하단 '마이'와 중복 해소)
 *   ③ 타임라인 환율·날씨 칩 줄 오른쪽 페이드 힌트
 *   ④ 거리 표기 '직선 약 450m · 걸어서 약 7분'
 *   ⑤ 정산 1인당 반올림 안내
 *   ⑥ 팀 패스: 추천 배지·Google Play 구독 관리 링크 제거, 무제한 vs 무제한 행 제거
 *   npm run build:demo && node scripts/v2328-eval-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2328', 'eval');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4178').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4178, strictPort: true }, logLevel: 'warn' });
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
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
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  if (!/IntersectionObserver/.test(String(e))) errors.push(String(e).slice(0, 160));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(220);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

try {
  // ① 첫 진입 — 카카오·Apple 버튼 톤
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(800);
  const social = await page.evaluate(() =>
    [...document.querySelectorAll('[data-provider-ready]')].map((el) => {
      const cs = getComputedStyle(el);
      return { ready: el.getAttribute('data-provider-ready'), text: el.innerText.replace(/\n/g, ' ').trim(), bg: cs.backgroundColor, color: cs.color };
    }),
  );
  record('1 첫 진입 소셜 버튼 3개', social.length === 3, JSON.stringify(social));
  const kakao = social.find((s) => /카카오/.test(s.text));
  const apple = social.find((s) => /Apple/.test(s.text));
  const isMuted = (s) => s && /rgb\(24[0-9], 2[0-5][0-9], 2[0-9][0-9]\)|rgb\(245, 246, 248\)/.test(s.bg.replace(/\s/g, ' '));
  record('2 카카오·Apple 비활성 톤(옅은 회색)', isMuted(kakao) && isMuted(apple) && !/254, 229, 0/.test(kakao.bg) && !/17, 17, 17/.test(apple.bg), `kakao ${kakao?.bg} · apple ${apple?.bg}`);
  await shot('01-first-entry');

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(2400);

  // ② 홈 우상단 톱니 제거
  const headerButtons = await page.evaluate(() => [...document.querySelectorAll('header button')].map((b) => b.getAttribute('aria-label') ?? b.innerText.trim()).filter(Boolean));
  const gearCount = await page.evaluate(() => [...document.querySelectorAll('header button')].filter((b) => /설정|settings/i.test(b.getAttribute('aria-label') ?? '')).length);
  record('3 홈 헤더에 설정 톱니 없음', gearCount === 0, headerButtons.join(' / '));
  const navTabs = await page.locator('nav[aria-label] button').allInnerTexts();
  record('4 하단 마이 탭 유지', navTabs.some((t) => /마이/.test(t)), navTabs.join(' / '));
  await shot('02-home-no-gear');

  // ③④ 타임라인 — 칩 페이드·직선 거리
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(1200);
  const fade = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const el = document.querySelector('[data-testid="travelbar-fade"]');
    if (!row) return null;
    return {
      overflow: row.scrollWidth - row.clientWidth,
      fade: Boolean(el),
      fadeBox: el ? `${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}` : null,
    };
  });
  record('5 칩 줄 오른쪽 페이드 표시', Boolean(fade && fade.fade && fade.overflow > 4), JSON.stringify(fade));
  await shot('03-timeline-chips');

  const distTexts = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="route-gap-km"], [data-testid="map-note"]')].map((el) => el.innerText.replace(/\n/g, ' ').slice(0, 120)),
  );
  const allMapText = await page.evaluate(() => document.body.innerText);
  const straightHits = (allMapText.match(/직선 약/g) ?? []).length;
  const walkHits = (allMapText.match(/걸어서 약 \d+분|걸어서 바로/g) ?? []).length;
  record('6 거리 표기가 직선·걸어서 추정', straightHits > 0 && walkHits > 0 && !/도보 약/.test(allMapText), `직선 약 ${straightHits} · 걸어서 ${walkHits} · ${distTexts[0] ?? ''}`);
  await shot('04-distance-labels');

  // ⑤ 정산 1인당 반올림 안내
  await page.getByTestId('plan-subtab-split').click();
  await wait(900);
  const roundingNote = await page.getByTestId('split-rounding-note').innerText().catch(() => '');
  record('7 정산 1인당 반올림 안내', /반올림|1~2원/.test(roundingNote), roundingNote.slice(0, 80));
  await shot('05-split-note');

  // ⑥ 팀 패스 — 추천·구독관리 링크·중복 행
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(700);
  await page.getByRole('button', { name: /팀 패스|Team Pass/ }).first().click();
  await wait(700);
  const modalText = await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].pop();
    return dialog ? dialog.innerText : '';
  });
  record('8 팀 패스: 추천 배지 없음', !/추천|Best/.test(modalText), '');
  record('9 팀 패스: Google Play 구독 관리 없음', !/Google Play 구독 관리|Manage on Google Play/.test(modalText), '');
  const dupRows = await page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"] section .grid')]
      .slice(1)
      .map((r) => r.innerText.replace(/\n/g, ' | '))
      .filter((row) => {
        const cells = row.split('|').map((c) => c.trim());
        return cells.length === 3 && cells[1] === cells[2];
      }),
  );
  record('10 팀 패스: 무제한 vs 무제한 행 없음', dupRows.length === 0, dupRows.join(' // '));
  record('11 팀 패스: 무료 무제한 안내 한 줄', /무료로 무제한|free and unlimited/.test(modalText), '');
  const compareRows = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] section .grid')].slice(1).map((r) => r.innerText.replace(/\n/g, ' | ')));
  record('12 비교표는 달라지는 혜택만', compareRows.length >= 4 && compareRows.length <= 6, compareRows.join(' // ').slice(0, 200));
  await shot('06-team-pass');

  // 스크롤 아래 CTA·안내문
  const footer = await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = dialog?.querySelector('.overflow-y-auto') ?? dialog;
    if (sc) sc.scrollTop = sc.scrollHeight;
    return sc?.innerText.slice(-400) ?? '';
  });
  await wait(500);
  record('13 베타 안내에 Google Play 청구 문구는 "정식 출시 후"로', /정식 출시 후/.test(footer) && !/결제·해지·환불은 Google Play에서 처리되며/.test(footer), footer.split('\n').slice(-3).join(' / ').slice(0, 160));
  await shot('07-team-pass-bottom');
} catch (error) {
  record('예외', false, String(error).slice(0, 300));
  await shot('99-error').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 1));
console.log(`\n==== ${results.filter((r) => r.ok).length}/${results.length} 통과 ====`);
if (errors.length) console.log('오류:', errors.slice(0, 3));
await browser.close();
if (server) await server.close();
