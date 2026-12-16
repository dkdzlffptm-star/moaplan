/**
 * v23.56 ② 실측 프로브 — 상단 '도착' 라벨을 3~4자 기능어로 바꿀 때
 * 목적지 폭(≥240px 계약)과 390/360 넘침이 유지되는지 **빌드 없이 DOM 글자만 바꿔** 잰다.
 *
 *   npm run build:demo && node scripts/_v2356-probe-header.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2356-probe');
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

const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.liveHint.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};

const variants = ['도착', '위치 공유', '도착 공유', '실시간', '도착 현황'];
const rows = [];
for (const width of [390, 360]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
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
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  for (let i = 0; i < n; i += 1) {
    const text = (await cards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카/.test(text)) {
      await cards.nth(i).click().catch(() => undefined);
      await p.waitForTimeout(2600);
      break;
    }
  }
  for (const label of variants) {
    const m = await p.evaluate((text) => {
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      if (!live) return null;
      const dot = live.querySelector('span');
      const walk = [...live.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      const target = walk ?? null;
      const before = (target?.textContent ?? '').trim();
      if (target) target.textContent = text;
      const r = (el) => {
        const b = el?.getBoundingClientRect();
        return b ? { w: Math.round(b.width), h: Math.round(b.height) } : null;
      };
      const out = {
        dest: r(document.querySelector('[data-testid="plan-destination-open"]')),
        live: r(live),
        controls: r(document.querySelector('[data-testid="plan-top-controls"]')),
        dot: r(dot),
        scrollW: document.documentElement.scrollWidth,
        toggleOverflow: live ? live.scrollWidth - live.clientWidth : null,
      };
      if (target) target.textContent = before;
      return out;
    }, label);
    rows.push({ width, label, ...m });
    console.log(`${width}px · '${label}' → dest=${m?.dest?.w}px live=${m?.live?.w}px controls=${m?.controls?.w}px scrollW=${m?.scrollW} 내부넘침=${m?.toggleOverflow}`);
  }
  await ctx.close();
}
writeFileSync(path.join(OUT, 'header.json'), JSON.stringify(rows, null, 1));
await browser.close();
if (server) await server.close();
