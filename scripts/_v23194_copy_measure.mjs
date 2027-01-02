/* v23.200 06a 부제/설명 문구 후보 폭·줄수 실측 (390·360) — 로컬 preview(4173) */
import { preview } from 'vite';
import { chromium } from 'playwright';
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
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
const GRAY = [
  '백업 파일(JSON)은 카카오·새 계정 이동용이에요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요.',
  '백업 파일(JSON)로 옮겨요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)로 옮겨요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요.',
  '백업 파일(JSON)로 옮기고 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)은 옮길 때 쓰고 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)은 이럴 때 필요해요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)은 이동용 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)로 이동해요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '이동은 백업 파일(JSON)로 해요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON) 하나로 옮겨요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
  '백업 파일(JSON)로 옮긴 뒤 복원해요 — 기기를 바꾸거나 데이터를 지워도 되살릴 수 있어요.',
];
const BLUE = [
  '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요',
  '게스트 일정은 카카오·새 계정으로 아래 1→2→3 순서대로 옮겨요',
  '게스트 일정은 카카오·새 계정으로 옮겨요 — 아래 순서대로',
];
try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
    await p.waitForTimeout(1600);
    const res = await p.evaluate(({ GRAY, BLUE }) => {
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const sub = card?.querySelector('p.text-ink-soft');
      const gl = document.querySelector('[data-testid="me-backup-guest-line"]');
      const cw = sub ? sub.clientWidth : null;
      const measure = (el, txt) => {
        const old = el.textContent;
        el.textContent = txt;
        const rg = document.createRange(); rg.selectNodeContents(el);
        const rects = Array.from(rg.getClientRects()).filter((r) => r.height > 0);
        const lines = rects.length;
        const h = Math.round(el.getBoundingClientRect().height * 10) / 10;
        const out = { txt, cw: el.clientWidth, h, lines, sw: el.scrollWidth, lineW: rects.map((r) => Math.round(r.width)) };
        el.textContent = old;
        return out;
      };
      return { grayCW: cw, gray: sub ? GRAY.map((t) => measure(sub, t)) : [], blueCW: gl ? gl.clientWidth : null, blue: gl ? BLUE.map((t) => measure(gl, t)) : [] };
    }, { GRAY, BLUE });
    console.log('==== ', vp.width, JSON.stringify(res, null, 1));
    await ctx.close();
  }
} finally { await browser.close().catch(() => undefined); await server.close().catch(() => undefined); }
