/** v23.163 23탄 평가 보조 컷(데모 빌드) — 페이월 펼침·약관 하단(12번 문맥) + 06a 데모 1→2→3 흐름 + 게스트 저장 시트(데모) + 03-map-bottom(1곳 도크). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23163-live', 'raw');
mkdirSync(OUT, { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => existsSync(d) && !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(220); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('shot', name); };
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(700);
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await enterGuest(p);

/* (1) 페이월 데모 펼침 → 약관 하단(12번 불릿 문맥 문장) */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1500);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1400);
await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
await p.waitForTimeout(600);
await shot(p, 'demo-01-paywall-open-390');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(400);

/* (2) 06a 마이(데모) — 1 저장 → (안내) → 2 복원 두 단계 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(250);
await shot(p, 'demo-02-me-backup-flow-123-390');

/* (3) 05 게스트 저장 시트(데모) — 경로 줄 1/2·2/2 통일 확인용 */
await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1600);
const warn = p.getByTestId('guest-warning-toggle');
if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
const info = p.getByTestId('me-guest-save-info');
if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
await shot(p, 'demo-03-guest-save-sheet-390');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(400);

/* (4) 해외 상세 1곳(랜드마크 1탭) — 지도 카드 하단 도크(구간 길찾기는 2곳부터 · 구글맵에서 보기 ↗) 390 */
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1200);
const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
if (await newBtn.count()) {
  await newBtn.click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 8000 }).catch(() => undefined);
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 15000 }).catch(() => undefined);
  await p.waitForTimeout(1200);
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(300);
  }
}
for (let i = 0; i < 24; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
await p.waitForTimeout(500);
if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
  await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
  for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(500);
}
await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
await p.waitForTimeout(650);
await shot(p, '03-map-bottom-390');

/* (5) 06b 게스트 삭제 확인 모달(데모) — v23.163 ① 중립 회색 비활성 + 체크 전 안내 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
await p.waitForTimeout(300);
const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(600); }
await shot(p, '06b-me-guest-delete-390');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(400);

/* (6) 05b 페이월 320px 초소형 폭(데모) — 비교표 1열 · 상태 줄 두 줄 */
await p.setViewportSize({ width: 320, height: 568 });
await p.waitForTimeout(400);
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1200);
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(200);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1300);
await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
await p.waitForTimeout(300);
await shot(p, '05b-paywall-320-demo');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(300);
await ctx.close();
console.log('extra shots done');
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
