/**
 * v17 검증 — 여행 패스(4,900원) 개편 + 오프라인 팩 + 다통화 정산 리포트.
 *
 *   node scripts/v17-pass-check.mjs                     # 라이브
 *   BASE=http://127.0.0.1:4173 node scripts/v17-pass-check.mjs   # 로컬 preview
 *
 * 무료 사용자(미리보기·잠금) → 베타 체험 → 저장·다운로드 → 오프라인 재진입 순서로 실제 플로우를 돌린다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const LOCAL = BASE.includes('127.0.0.1') || BASE.includes('localhost');
const RUN = String(Date.now()).slice(-5);

let server = null;
if (LOCAL) {
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
  }
}

const env = {};
try {
  for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
} catch {
  /* demo */
}

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const shot = async (page, name) => {
  try {
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    const file = path.join(ROOT, `v17_${name}.png`);
    await page.screenshot({ path: file, timeout: 20000 });
    return file;
  } catch (error) {
    console.warn(`(screenshot skip ${name}: ${error instanceof Error ? error.message.split('\n')[0] : error})`);
    return '';
  }
};
const bodyText = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

const accounts = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  acceptDownloads: true,
});
context.on('page', (p) => {
  p.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  p.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${String(err)}`));
});
// v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await context.addInitScript(() => {
  try { window.localStorage.setItem('moaplan:tour:optout', '1'); } catch { /* ignore */ }
});
const page = await context.newPage();
let token = '';
const tokenOf = async () =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (value.access_token) return value.access_token;
      } catch {
        /* ignore */
      }
    }
    return '';
  });

async function signInGuest() {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 45000 });
  // 하이드레이션 전에 누르면 아무 일도 일어나지 않는다 — 프로필이 뜰 때까지 다시 누른다.
  const deadline = Date.now() + 75000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    if (await page.getByText('AI 10초 코스 생성', { exact: false }).count()) break;
    await page
      .getByRole('button', { name: /로그인 없이 둘러보기/ })
      .first()
      .click({ timeout: 15000 })
      .catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  const input = page.getByTestId('profile-name');
  if (!(await input.count())) {
    // 이미 프로필이 있는 계정 재사용 등으로 홈이 먼저 뜬 경우
    await page.getByText('AI 10초 코스 생성', { exact: false }).first().waitFor({ timeout: 20000 }).catch(() => undefined);
    return;
  }
  await input.fill(`패스${RUN}`);
  await page.getByTestId('profile-handle').fill(`pass${RUN}`);
  await page.waitForTimeout(1500);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(2500);
  await page.getByText('AI 10초 코스 생성', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => undefined);
}

async function createPlan() {
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 20000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
  await page.getByLabel('제목').fill(`오사카 패스 ${RUN}`);
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(3));
  await page.locator('#plan-end').fill(iso(4));
  await page.getByLabel(/목적지/).fill('오사카');
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 45000 });
  await page.waitForTimeout(2800);
  return page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
}


/** 타임라인 '장소 추가'(PlaceSheet) — 해외 장소는 현지어 주소가 자동으로 채워진다. */
async function addPlaceBySearch(query) {
  await page.getByTestId('timeline-add-place').first().click({ timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.locator('input[placeholder*="장소명"]').first().fill(query);
  await page.waitForTimeout(9000);
  const row = page.getByTestId('place-remote-result').first();
  if (await row.count()) {
    await row.click();
    await page.waitForTimeout(2200);
  }
  await page.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 15000 });
  await page.waitForTimeout(2600);
}

/** 지도 피커에서 검색해 첫 결과를 고른다. 실패하면 지도 가운데 핀 + 이름으로 대체. */
async function addPlace(query, fallbackName) {
  const addBtn = page.getByTestId('map-add-place');
  if (await addBtn.count()) await addBtn.first().click({ timeout: 20000 });
  else await page.getByTestId('map-add-place-empty').first().click({ timeout: 20000 });
  await page.getByTestId('map-picker').waitFor({ timeout: 25000 });
  if (query) {
    await page.getByTestId('map-picker-search').fill(query);
    await page.waitForTimeout(6500);
    if (await page.getByTestId('map-picker-result').count()) {
      await page.getByTestId('map-picker-result').first().click();
      await page.waitForTimeout(1800);
    }
  }
  const nameInput = page.getByTestId('map-picker-name');
  if (!(await nameInput.inputValue().catch(() => ''))) {
    if (!(await page.getByTestId('map-picker-result').count())) {
      await page.getByTestId('map-picker-center').click().catch(() => undefined);
      await page.waitForTimeout(1200);
    }
    await nameInput.fill(fallbackName || query || '지도 핀 장소');
  }
  await page.getByTestId('map-picker-save').click();
  await page.getByTestId('map-picker').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
}

try {
  await signInGuest();
  token = await tokenOf();
  accounts.push({ role: 'v17', name: `패스${RUN}`, handle: `pass${RUN}`, token });
  record('게스트 계정·프로필 생성', Boolean(token), token ? 'ok' : 'no-token');

  const planId = await createPlan();
  record('여행 일정 생성(오사카)', Boolean(planId), planId);

  await addPlaceBySearch('도톤보리');
  await addPlace('오사카성', '오사카성');
  const timelineBody = await bodyText(page);
  record('타임라인에 장소 2곳 추가', /도톤보리/.test(timelineBody) && /오사카성/.test(timelineBody), '');

  // 고정 정보(숙소 비번) — 오프라인 팩의 핵심 (v20: 도구 시트 안에 있다)
  await page.getByTestId('plan-tools').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('quick-chip-pinned').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  await page.getByLabel('항목명').fill('숙소 비번');
  await page.getByLabel('내용').fill('1234*');
  await page.getByRole('button', { name: /고정 카드에 추가/ }).click();
  await page.waitForTimeout(1800);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  record('고정 정보(숙소 비번) 저장', /숙소 비번/.test(await bodyText(page)), '');

  await shot(page, '01_plan_top');

  // ── 무료 사용자: 오프라인 팩은 미리보기, 저장은 여행 패스 ──
  await page.getByTestId('plan-tools').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('offline-pack-strip').first().click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  const gateText = await bodyText(page);
  record(
    '무료 · 오프라인 팩 잠금 안내 + 담기는 것',
    (await page.getByTestId('offline-pack-gate').count()) > 0 && /여행 패스/.test(gateText) && /숙소 비번|고정 정보/.test(gateText),
    gateText.slice(0, 120),
  );
  await shot(page, '02_offline_gate');

  await page.getByTestId('offline-pack-preview').first().click({ timeout: 10000 });
  await page.waitForTimeout(1500);
  const previewText = await bodyText(page);
  record(
    '무료 · 오프라인 팩 전체 미리보기',
    (await page.getByTestId('offline-pack-view').count()) > 0 && /도톤보리/.test(previewText) && /1234\*/.test(previewText),
    previewText.slice(0, 100),
  );
  record('미리보기 · 동선 스케치 SVG', (await page.getByTestId('offline-pack-map').count()) > 0, '');
  await shot(page, '03_offline_preview');
  await page.getByRole('button', { name: '닫기' }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(600);

  // ── N빵: 참여자 2명 추가 + 다통화 지출 2건 ──
  await page.getByTestId('plan-subtab-split').click({ timeout: 15000 });
  await page.waitForTimeout(1800);
  for (const name of ['지민', '현우']) {
    await page.getByTestId('split-member-add').click({ timeout: 12000 });
    await page.getByTestId('split-member-name').fill(name);
    await page.getByTestId('split-member-add-save').click({ timeout: 10000 });
    await page.getByTestId('split-member-name').waitFor({ state: 'detached', timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  record('참여자 2명 추가', /지민/.test(await bodyText(page)) && /현우/.test(await bodyText(page)), '');

  const addExpense = async ({ title, amount, currency }) => {
    await page.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 12000 });
    await page.waitForTimeout(1000);
    await page.getByLabel('항목명').fill(title);
    if (currency) {
      await page.getByTestId('exp-currency-select').selectOption(currency);
      await page.waitForTimeout(400);
    }
    await page.getByTestId('exp-amount').fill(String(amount));
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 });
    await page.waitForTimeout(3000);
  };
  await addExpense({ title: '이치란 라멘', amount: 3500, currency: 'JPY' });
  await addExpense({ title: '호텔 2박', amount: 180000, currency: 'KRW' });
  const splitText = await bodyText(page);
  record('다통화 지출 2건 저장(JPY·KRW)', /이치란/.test(splitText) && /호텔 2박/.test(splitText) && /JPY/.test(splitText), '');
  record(
    '무료 · N빵·영수증 스캔·참여자 관리 그대로 사용',
    /영수증 1초 스캔/.test(splitText) && /지출 추가/.test(splitText) && !/여행 패스 전용/.test(splitText),
    '',
  );
  await shot(page, '04_split_multi_currency');

  // ── 무료 사용자: 정산 리포트는 전체 미리보기, 내보내기는 여행 패스 ──
  await page.getByTestId('settlement-report-card').click({ timeout: 12000 });
  await page.waitForTimeout(1500);
  const reportText = await bodyText(page);
  record(
    '무료 · 다통화 리포트 미리보기(통화별 환율)',
    /JPY/.test(reportText) && /1JPY =|1 JPY =|9\.4/.test(reportText) && /이치란/.test(reportText),
    reportText.match(/JPY[^가-힣]{0,40}/)?.[0] ?? '',
  );
  record('무료 · 내보내기 잠금(report-gate)', (await page.getByTestId('report-gate').count()) > 0, '');
  await shot(page, '05_report_preview_free');

  await page.getByTestId('report-csv').click({ timeout: 10000 });
  await page.waitForTimeout(1500);
  const modalText = await bodyText(page);
  record(
    '내보내기 → 여행 패스 모달(4,900원 기본 선택)',
    /여행 패스/.test(modalText) && /4,900원/.test(modalText) && (await page.getByTestId('pro-option-travel').count()) > 0,
    modalText.match(/이번 여행[^]{0,40}/)?.[0] ?? '',
  );
  record(
    '비교표에 오프라인 팩·정산 리포트',
    /오프라인 팩/.test(modalText) && /다통화 정산 리포트/.test(modalText),
    '',
  );
  await shot(page, '06_pro_modal_travel_pass');

  await page.getByTestId('pro-trial-start').click({ timeout: 10000 });
  await page.waitForTimeout(2000);
  record('베타 체험 켜기 → 리포트 내보내기 해제', (await page.getByTestId('report-gate').count()) === 0 && (await page.getByTestId('report-csv').count()) > 0, '');

  // ── 여행 패스: 엑셀 CSV 실제 다운로드(BOM·내용) ──
  const [csvDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByTestId('report-csv').click(),
  ]);
  const csvPath = await csvDownload.path();
  const csvName = csvDownload.suggestedFilename();
  const csvRaw = csvPath ? readFileSync(csvPath) : Buffer.from('');
  const csvText = csvRaw.toString('utf8');
  record(
    'CSV 다운로드 · UTF-8 BOM',
    csvRaw.length > 3 && csvRaw[0] === 0xef && csvRaw[1] === 0xbb && csvRaw[2] === 0xbf,
    `${csvName} · ${csvRaw.length}B`,
  );
  record(
    'CSV 내용 · 통화별 합계·참여자·최소 이체·상세',
    /이치란 라멘/.test(csvText) && /JPY/.test(csvText) && /지민/.test(csvText) && /최소 이체/.test(csvText) && /적용 환율/.test(csvText),
    csvText.split('\n').slice(0, 3).join(' | ').slice(0, 120),
  );

  const [popup] = await Promise.all([page.waitForEvent('popup', { timeout: 20000 }), page.getByTestId('report-print').click()]);
  await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
  await popup.waitForTimeout(1800);
  const printText = (await popup.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  record(
    'PDF/인쇄 리포트 · 한 장 구성',
    /정산 리포트/.test(printText) && /통화별 합계/.test(printText) && /최소 이체/.test(printText) && /참여자별 정산/.test(printText),
    printText.slice(0, 100),
  );
  await popup.screenshot({ path: path.join(ROOT, 'v17_07_report_pdf.png'), fullPage: true }).catch(() => undefined);
  await popup.close().catch(() => undefined);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);

  // ── 여행 패스: 오프라인 팩 저장 + HTML 다운로드 ──
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 });
  await page.waitForTimeout(1500);
  await page.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('offline-pack-strip').first().click({ timeout: 12000 });
  await page.waitForTimeout(1200);
  await page.getByTestId('offline-pack-save').click({ timeout: 12000 });
  await page.waitForTimeout(2000);
  const savedText = await bodyText(page);
  record('여행 패스 · 원클릭 저장 완료', (await page.getByTestId('offline-pack-saved').count()) > 0 && /저장돼 있어요/.test(savedText), savedText.slice(0, 100));
  const stored = await page.evaluate((id) => Boolean(localStorage.getItem(`moaplan.offlinepack.v1.${id}`)), planId);
  record('localStorage에 오프라인 팩 존재', stored, `key=moaplan.offlinepack.v1.${planId}`);
  await shot(page, '08_offline_saved');

  const [htmlDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 20000 }),
    page.getByTestId('offline-pack-html').click(),
  ]);
  const htmlPath = await htmlDownload.path();
  const htmlText = htmlPath ? readFileSync(htmlPath, 'utf8') : '';
  record(
    'HTML 뷰어 다운로드 · 외부 요청 없는 단독 파일',
    /<html/.test(htmlText) && /도톤보리/.test(htmlText) && /1234\*/.test(htmlText) && !/<script[^>]+src=/.test(htmlText) && !/<link[^>]+href=/.test(htmlText),
    `${htmlDownload.suggestedFilename()} · ${htmlText.length}자`,
  );

  await page.getByTestId('offline-pack-open').click({ timeout: 10000 });
  await page.waitForTimeout(1600);
  record('오프라인 팩 화면 · 일정·비번·현지어 주소', /도톤보리/.test(await bodyText(page)) && /1234\*/.test(await bodyText(page)), '');
  const localAddrShown = (await page.getByTestId('offline-pack-local-address').count()) > 0;
  record('오프라인 팩 · 현지어 주소 표시', localAddrShown, '');
  await shot(page, '09_offline_pack_view');
  await page.getByRole('button', { name: '닫기' }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);

  // ── 홈: 서버에 못 붙어도 들어갈 수 있는 '오프라인 저장한 일정' 카드 ──
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  record('홈 · 오프라인 저장한 일정 카드', (await page.getByTestId('home-offline-packs').count()) > 0 && /오프라인 저장한 일정/.test(await bodyText(page)), '');
  await shot(page, '11_home_offline');
  await page.getByTestId('home-offline-pack').first().click({ timeout: 12000 });
  await page.waitForTimeout(3200);
  record('홈 카드 → 일정 화면', /도톤보리/.test(await bodyText(page)), '');

  // ── 진짜 오프라인: 서비스 워커 캐시 + 저장된 팩으로 앱 재진입 ──
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)).catch(() => undefined);
  await page.waitForTimeout(1200);
  await context.setOffline(true);
  await page.waitForTimeout(500);
  let offlineReload = false;
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3500);
    offlineReload = (await page.getByTestId('offline-pack-view').count()) > 0;
  } catch (error) {
    record('오프라인 새로고침 예외', false, String(error).slice(0, 120));
  }
  const offlineText = await bodyText(page);
  record(
    '오프라인 재진입 · 저장된 팩으로 일정 열람',
    offlineReload && /도톤보리/.test(offlineText) && /1234\*/.test(offlineText) && /오프라인/.test(offlineText),
    offlineText.slice(0, 120),
  );
  record('오프라인 · 동선 스케치 표시', (await page.getByTestId('offline-pack-map').count()) > 0, '');
  await shot(page, '10_offline_reload');
  await context.setOffline(false);
  await page.waitForTimeout(800);
} catch (error) {
  const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
  record('v17 검증 예외', false, message.slice(0, 220));
  await shot(page, '99_error').catch(() => undefined);
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', 'v17-accounts.json'), JSON.stringify(accounts, null, 1));
  writeFileSync(
    path.join(ROOT, 'qa-results', 'v17-pass.json'),
    JSON.stringify({ at: new Date().toISOString(), base: BASE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 30) }, null, 1),
  );

  // 이번 실행이 만든 게스트 계정만 지운다(보호 계정 3개는 건드리지 않음).
  for (const account of accounts) {
    if (!account.token || !env.VITE_SUPABASE_URL) continue;
    try {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: {
          apikey: env.VITE_SUPABASE_ANON_KEY ?? '',
          Authorization: `Bearer ${account.token}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      console.log(`cleanup ${account.name}: HTTP ${res.status}`);
    } catch (error) {
      console.log(`cleanup ${account.name} failed: ${String(error)}`);
    }
  }

  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v17 요약 === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${new Set(consoleErrors).size}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
  await browser.close().catch(() => undefined);
  if (server) await server.close();
  process.exit(fail > 0 ? 1 : 0);
}
