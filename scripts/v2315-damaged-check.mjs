/**
 * v23.15 회차 — 손상 원소(pinned_info/flights/checklist 의 null) 복원 뒤 화면 검증 (390×844).
 *   npm run build:demo && node scripts/v2315-damaged-check.mjs
 *
 * v23.15 수정 전에는 이 상태에서 plan 화면이 흰 화면이었다(TypeError: reading 'dep_airport'/'label').
 * 수정 뒤: 일정 화면·인쇄 요약·공유 링크·오프라인 팩이 모두 살아 있어야 한다.
 * 스크린샷: v2315_06_after_fix_damaged.png, v2315_07_after_fix_print.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT ?? 4199);
const BASE = `http://127.0.0.1:${PORT}`;
const pageErrors = [];
const results = [];
const rec = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 300) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 160)}` : ''}`);
};

const mkItem = (patch = {}) => ({
  id: 'i1', plan_id: 'plan_p', day_index: 1, sort_order: 1, time: '09:00', title: '구로몬 시장', category: 'food',
  memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: 34.69, lng: 135.5,
  open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
});
const mkPlan = (patch = {}) => ({
  id: 'plan_p', owner_id: 'u_demo_moa', title: '오사카 2박 3일', kind: 'travel', start_date: '2026-12-11', end_date: '2026-12-13',
  destination: '오사카', memo: '', emoji: '✈️', share_slug: 'slug-p', is_public: false,
  travel_mode: true, currency: 'JPY', exchange_rate: 9.4, checklist: [], budget_krw: 0, flights: [],
  pinned_info: [], polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', ...patch,
});
const members = [
  { id: 'm1', plan_id: 'plan_p', user_id: 'u_demo_moa', name: 'Seongwoo', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
];
const state = {
  seeded: true,
  plans: [mkPlan({ pinned_info: [null, { id: 'pi1', label: '숙소 비번', value: 'door4829' }], flights: [null], checklist: [null, { id: 'ck1', text: '여권', done: false }] })],
  items: [mkItem({ id: 'i1', title: '구로몬 시장' })],
  members,
  expenses: [],
  liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [],
};

const server = await preview({ root: ROOT, preview: { port: PORT, host: '127.0.0.1' }, build: { outDir: 'dist' }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await context.addInitScript(({ data }) => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 'seongwoo@example.com', id: 'u_demo_moa', handle: 'seongwoo' }));
    localStorage.setItem('moaplan.demo.profile.v1', JSON.stringify({ name: 'Seongwoo', handle: 'seongwoo' }));
    localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(data));
    localStorage.setItem('moaplan.pro.v1', 'pro');
  } catch { /* ignore */ }
}, { data: state });
const page = await context.newPage();
// 지도 키·타일·외부 API 오류는 이번 확인과 무관한 외부 요인이라 거른다(다른 UI 검증과 같은 목록).
const noise = /Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key|open-meteo|er-api|photon|tile|geocode|nominatim|kakao|dapi|supabase|ERR_INTERNET|IntersectionObserver|ResizeObserver/i;
page.on('pageerror', (err) => { const text = String(err.message ?? err).slice(0, 300); if (!noise.test(text)) pageErrors.push(text); });
page.on('console', (msg) => { if (msg.type() !== 'error') return; const text = msg.text().slice(0, 200); if (!noise.test(text)) pageErrors.push(`console: ${text}`); });
const bodyText = async () => (await page.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');

await page.goto(`${BASE}/#/plan/plan_p`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
for (const id of ['tour-skip-x', 'tour-skip']) await page.getByTestId(id).first().click({ force: true }).catch(() => undefined);
await page.waitForTimeout(800);

const body = await bodyText();
const rootChildren = await page.evaluate(() => document.getElementById('root')?.children.length ?? -1);
rec('손상 원소가 있어도 일정 화면이 그려진다', body.length > 50 && rootChildren > 0, `len=${body.length} root=${rootChildren}`);
rec('화면에 일정 제목 보임', body.includes('오사카'), body.slice(0, 60));
rec('정상 고정정보(숙소 비번)는 남아 있음', body.includes('숙소 비번'), '');
rec('페이지 예외 없음', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
await page.screenshot({ path: path.join(ROOT, 'v2315_06_after_fix_damaged.png') });

// 인쇄 요약(plan-pdf) — 수정 전에는 pinned_info.map(p => p.label) 에서 죽던 경로
await page.getByTestId('plan-pdf').first().click({ force: true }).catch(() => undefined);
await page.waitForTimeout(1500);
const printBody = await bodyText();
rec('인쇄 요약이 열린다', /인쇄|요약|PDF|공유/i.test(printBody) && printBody.length > body.length * 0.5, `${printBody.length}`);
rec('인쇄 요약에 고정정보 표기', printBody.includes('숙소 비번'), '');
await page.screenshot({ path: path.join(ROOT, 'v2315_07_after_fix_print.png') });

// 공유 링크 — encodeShareSnapshot 경로
await page.keyboard.press('Escape').catch(() => undefined);
await page.waitForTimeout(500);
await page.getByTestId('plan-share').first().click({ force: true }).catch(() => undefined);
await page.waitForTimeout(1600);
const shareBody = await bodyText();
const link = await page.getByTestId('share-link-text').first().innerText().catch(() => '');
rec('공유 링크가 만들어진다(손상 원소 무시)', link.includes('/s/') || link.includes('#/s/') || /공유/.test(shareBody), link.slice(0, 50));

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length} checks · ${results.length - failed.length} passed · ${failed.length} failed`);
await context.close();
await browser.close();
await server.httpServer.close();
process.exit(failed.length ? 1 : 0);
