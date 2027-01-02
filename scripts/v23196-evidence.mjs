/**
 * v23.204 실증 캡처 — 3모델 공통 병목('핵심 결과물 실제 화면 부재') 돌파용.
 *   데모 빌드(무료·웹)에서 **실제 데이터로 생성·표시되는 결과물 화면 4컷**을 원본 그대로 찍는다(390×844 · 2x).
 *   ① ev5-report-multicurrency-390 — 예시 오사카 2박 3일(지출 4건 · 2통화)의 **다통화 정산 리포트** 실제 결과
 *      (통화별 합계 ₩788,000 · ¥8,000=75,200원 · 최소 이체 3건 · 참여자별 잔액 · 지출 상세)
 *   ② ev6-offline-saved-390 — 베타 무료 체험(30일 · 실결제 없음)으로 **오프라인 팩 저장 완료** 결과 시트
 *      ('이 기기에 저장돼 있어요 · 장소 15곳 · 3일' + 오프라인으로 열기 / HTML 파일)
 *   ③ ev7-offline-view-390 — 저장한 **오프라인 팩 실제 열람 화면**(인터넷 없이 여는 사본 · Day 1~3 · 15곳 · 지도 동선)
 *   ④ ev8-ai-course-390 — **AI 10초 코스 결과**(앱 내 생성기가 만든 Day별 시간·장소 목록 · 담을 항목 선택)
 *
 *   npm run build:demo && node scripts/v23195-evidence.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23196-evidence');
const RAW = path.join(OUT, 'raw');
mkdirSync(RAW, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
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
const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(RAW, `${name}.png`) });
  console.log('shot', name);
};
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
async function openOsaka(p) {
  const card = p.locator('[data-testid="plan-card"]', { hasText: '오사카 2박 3일' }).first();
  await card.scrollIntoViewIfNeeded().catch(() => undefined);
  await card.click().catch(() => undefined);
  for (let i = 0; i < 25; i += 1) { if (/#\/plan\//.test(p.url())) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(2200);
  if (await p.getByTestId('tour-overlay').count()) await p.getByTestId('tour-skip-x').click().catch(() => undefined);
  await p.waitForTimeout(400);
}
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await openOsaka(p);

  /* 무료 베타 체험(30일) 시작 — 실결제·카드 없음. 오프라인 팩 게이트의 [팀 패스로 저장하기 (베타 무료)] → 모달의 [무료 체험 시작] */
  await p.getByTestId('plan-tools').click().catch(() => undefined);
  await p.waitForTimeout(700);
  await p.getByTestId('more-offline-pack').click().catch(() => undefined);
  await p.waitForTimeout(900);
  if (await p.getByTestId('offline-pack-upgrade').count()) {
    await p.getByTestId('offline-pack-upgrade').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    if (await p.getByTestId('pro-trial-start').count()) {
      await p.getByTestId('pro-trial-start').click().catch(() => undefined);
      await p.waitForTimeout(1600);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    if (!(await p.getByTestId('offline-pack-sheet').count())) {
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
      await p.getByTestId('plan-tools').click().catch(() => undefined);
      await p.waitForTimeout(700);
      await p.getByTestId('more-offline-pack').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
  }
  /* ② 오프라인 팩 저장 → 저장 완료 결과 시트 */
  const save = p.getByTestId('offline-pack-save');
  if (await save.count()) { await save.click().catch(() => undefined); await p.waitForTimeout(1600); }
  /* 저장 완료 토스트가 시트 버튼(오프라인으로 열기 · HTML 파일)을 덮으므로 토스트가 사라진 뒤에 찍는다. */
  for (let i = 0; i < 20; i += 1) { if (!(await p.locator('[data-testid="toast"]').count())) break; await p.waitForTimeout(300); }
  await p.waitForTimeout(250);
  const OFF1 = await p.evaluate(() => ({
    saved: Boolean(document.querySelector('[data-testid="offline-pack-saved"]')),
    text: (document.querySelector('[data-testid="offline-pack-saved"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    open: Boolean(document.querySelector('[data-testid="offline-pack-open"]')),
    html: Boolean(document.querySelector('[data-testid="offline-pack-html"]')),
    gate: Boolean(document.querySelector('[data-testid="offline-pack-gate"]')),
  }));
  await shot(p, 'ev6-offline-saved-390');
  rec('② ev6 오프라인 팩 저장 완료 결과 시트 — 저장됨(장소 15곳 · 3일) · 오프라인으로 열기 · HTML 파일 · 게이트 없음', OFF1.saved && /장소 15곳 · 3일/.test(OFF1.text) && OFF1.open && OFF1.html && !OFF1.gate, JSON.stringify(OFF1));

  /* ③ 오프라인으로 열기 → 오프라인 팩 실제 열람 화면 */
  await p.getByTestId('offline-pack-open').click().catch(() => undefined);
  await p.waitForTimeout(2000);
  const OFF2 = await p.evaluate(() => ({
    view: Boolean(document.querySelector('[data-testid="offline-pack-view"]')),
    days: document.querySelectorAll('[data-testid="offline-pack-day"]').length,
    stops: document.querySelectorAll('[data-testid="offline-pack-stop"]').length,
    map: Boolean(document.querySelector('[data-testid="offline-pack-map"]')),
    banner: (document.querySelector('[data-testid="offline-pack-banner"]')?.innerText ?? '').trim(),
    tz: (document.querySelector('[data-testid="offline-pack-timezone"]')?.innerText ?? '').trim(),
    title: (document.querySelector('[data-testid="offline-pack-view"] h1, [data-testid="offline-pack-view"] header')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
  }));
  await shot(p, 'ev7-offline-view-390');
  rec('③ ev7 오프라인 팩 실제 열람 화면 — view · Day 3 · 장소 15곳 · 동선 지도 · 배너 \'인터넷 없이 여는 사본이에요\' · 현지 시각 안내', OFF2.view && OFF2.days === 3 && OFF2.stops === 15 && OFF2.map && /인터넷 없이 여는 사본이에요/.test(OFF2.banner) && /UTC\+9/.test(OFF2.tz), JSON.stringify(OFF2));

  /* 열람 화면 닫기 → ① 정산 리포트(다통화 2종 · 4인 · 3건 이체) */
  const back = p.locator('[data-testid="offline-pack-view"] button').first();
  if (await back.count()) { await back.click().catch(() => undefined); await p.waitForTimeout(900); }
  if (!(await p.getByTestId('plan-subtab-split').count())) {
    await p.keyboard.press('Escape').catch(() => undefined); await p.waitForTimeout(600);
  }
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  await p.getByTestId('settlement-report-card').first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const REP = await p.evaluate(() => ({
    sheet: Boolean(document.querySelector('[data-testid="settlement-report-sheet"]')),
    cur: document.querySelectorAll('[data-testid="report-currency-rows"] > *').length,
    transfers: document.querySelectorAll('[data-testid="report-transfer-rows"] > *').length,
    members: document.querySelectorAll('[data-testid="report-member-rows"] > *').length,
    csv: Boolean(document.querySelector('[data-testid="report-csv"]')),
    print: Boolean(document.querySelector('[data-testid="report-print"]')),
    gate: Boolean(document.querySelector('[data-testid="report-gate"]')),
    text: (document.querySelector('[data-testid="settlement-report-sheet"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 420),
    dueBadges: [...document.querySelectorAll('[data-testid="report-transfer-rows"] > div')].map((row) => {
      const pill = row.querySelector('span:last-child');
      const rr = row.getBoundingClientRect();
      const pr = pill?.getBoundingClientRect();
      return {
        text: (pill?.innerText ?? '').trim(),
        clipped: pill ? pill.scrollWidth > pill.clientWidth + 0.5 : null,
        pillRight: pr ? Math.round(pr.right) : null,
        rowRight: Math.round(rr.right),
        rowW: Math.round(rr.width),
        rowScroll: row.scrollWidth, rowClient: row.clientWidth,
      };
    }),
  }));
  await shot(p, 'ev5-report-multicurrency-390');
  rec('① ev5 다통화 정산 리포트 실제 결과 — 통화 2종(KRW 3건 · JPY 1건 ¥8,000=75,200원) · 참여자 4명 · 최소 이체 3건 · 총 863,200원 · 내보내기(CSV·PDF) 노출 · v23.204 ④ 우측 배지 \'송금 전\' 3개(잘림 0 · 행 넘침 0)', REP.sheet && REP.cur === 2 && REP.transfers === 3 && REP.members === 4 && REP.csv && REP.print && !REP.gate && /2종/.test(REP.text) && /863,200원/.test(REP.text) && REP.dueBadges.length === 3 && REP.dueBadges.every((b) => b.text === '송금 전' && b.clipped === false && b.rowScroll <= b.rowClient + 1 && b.pillRight <= b.rowRight + 1), JSON.stringify({ ...REP, text: REP.text.slice(0, 160), badges: REP.dueBadges }));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(600);

  /* ④ AI 10초 코스 결과 — 도구 → AI 10초 코스로 채우기 → 한 줄 요청 → 결과 목록 */
  await p.getByTestId('plan-tools').click().catch(() => undefined);
  await p.waitForTimeout(700);
  await p.getByTestId('more-ai-fill').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const ta = p.locator('[role="dialog"] textarea').first();
  if (await ta.count()) { await ta.fill('오사카 2박 3일 먹방 & 감성 여행'); await p.waitForTimeout(300); }
  await p.getByTestId('ai-run').click().catch(() => undefined);
  for (let i = 0; i < 40; i += 1) { if (await p.getByTestId('ai-item-row').count()) break; await p.waitForTimeout(500); }
  await p.waitForTimeout(1200);
  const AI = await p.evaluate(() => ({
    rows: document.querySelectorAll('[data-testid="ai-item-row"]').length,
    apply: Boolean(document.querySelector('[data-testid="ai-apply"]')),
    dayToggles: document.querySelectorAll('[data-testid^="ai-day-toggle-"]').length,
    text: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 500),
  }));
  await shot(p, 'ev8-ai-course-390');
  rec('④ ev8 AI 10초 코스 결과 — 앱 내 생성기 결과 항목 행 ≥3 · Day 선택 · [담기] 버튼 · 한 줄 요청 → 결과 흐름 완료', AI.rows >= 3 && AI.apply && AI.dayToggles >= 1, JSON.stringify({ ...AI, text: AI.text.slice(0, 220) }));
  await ctx.close();
  rec('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'evidence.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, raw: RAW, results }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.204 실증 캡처 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exit(1);
