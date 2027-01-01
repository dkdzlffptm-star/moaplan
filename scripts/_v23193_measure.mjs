import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {}
};
try {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  const fam = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  const hb = p.getByTestId('pro-scroll-hint');
  if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
  const res = await p.evaluate((fam) => {
    const mk = (txt, weight, size, boxW) => {
      const el = document.createElement('span');
      el.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${fam};font-weight:${weight};font-size:${size};letter-spacing:normal`;
      el.textContent = txt;
      document.body.appendChild(el);
      const w = Math.round(el.getBoundingClientRect().width * 10) / 10;
      el.remove();
      return { w, fits: boxW ? w <= boxW : null };
    };
    const basisCands = [
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고 참고',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고 참조',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고대로',
      '무료 한도는 이 기기 기준 · 항목별은 위 표 참고',
      '무료 한도는 이 기기 기준 · 항목별 한도 위 표 참고',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고와 같아요',
      '무료 한도는 기기 기준 · 항목별 한도는 위 표와 같아요',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고',
      '무료 한도는 이 기기 기준 · 항목별 한도는 위 비교표 참고',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고 그대로',
      '무료 한도는 이 기기 기준 · 자세한 한도는 위 표 참고',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고에요',
      '무료는 이 기기 기준 · 항목별 한도는 위 표 참고와 같아요',
    ];
    const altCands = [
      '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭',
      '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭',
      '또는 · Google은 백업 없이 1탭으로 이어져요',
      '또는 · Google은 지금 일정 그대로',
      '또는 · Google은 그대로 이어져요 — 백업 없이 1탭',
      '또는 · Google은 이어져요 — 백업 없이 1탭',
      '또는 · Google은 지금 그대로 — 백업 없이 1탭',
      '또는 · Google은 그대로 — 백업 없이 1탭',
      '또는 · Google은 1탭 — 지금 일정 그대로',
    ];
    return {
      fam,
      basis: basisCands.map((t) => ({ t, len: t.length, ...mk(t, 400, '12px', 210) })),
      alt254: altCands.map((t) => ({ t, len: t.length, ...mk(t, 600, '11.5px', 254) })),
      alt298: altCands.map((t) => ({ t, ...mk(t, 600, '11.5px', 298) })),
    };
  }, fam);
  console.log(JSON.stringify(res, null, 1));
} finally { await browser.close().catch(() => undefined); await server.close().catch(() => undefined); }
