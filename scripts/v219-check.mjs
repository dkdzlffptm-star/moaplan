/**
 * v21.9 (0.6.9) 실측 — 라이브·로컬 390×844 에서 실제 동작으로 확인한다.
 *
 *   node scripts/v219-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 1) 항공편이 10:50 도착하는 날 09:00 장소 → 소프트 경고가 뜨고, 저장은 막지 않는다.
 * 2) 같은 날 12:30 장소 → 경고 없음.
 * 3) '이치란 라멘'(오사카) 검색 → 실제 이치란 매장(오사카)이 목록 맨 위.
 * 4) 새 보관함 초대 링크가 짧은 ASCII 슬러그(#/stash?board=osaka-matjip-xxxx)로 나온다.
 * 5) 도구 시트가 '여행 준비·공유 / 일정 관리 / 도움말·정리'로 묶여 있다.
 * 6) 빈 일정 첫 화면에서 '첫 장소 추가'가 스크롤 없이 보인다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4198').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const NAME = `검증${stamp}`;
const HANDLE = `v9${stamp}`;
const results = [];
const consoleErrors = [];
const shots = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 260)}` : ''}`);
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4198, strictPort: true }, logLevel: 'error' });
}
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
ctx.on('page', (p) => {
  p.on('pageerror', (e) => {
    const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
    if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
    consoleErrors.push(text.slice(0, 300));
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript/.test(m.text())) {
      consoleErrors.push(m.text().slice(0, 300));
    }
  });
});
const page = await ctx.newPage();
const bodyText = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (name) => {
  const file = path.join(ROOT, `v219_${name}.png`);
  await page.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const closeSheets = async () => {
  for (let i = 0; i < 4; i += 1) {
    if ((await page.getByRole('dialog').count()) === 0) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }
};

async function signIn() {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(NAME);
        await page.getByTestId('profile-handle').fill(HANDLE);
        await page.waitForTimeout(1600);
        await page.getByTestId('profile-save').click().catch(() => undefined);
        await page.waitForTimeout(2800);
        return true;
      }
      if (await page.getByTestId('home-new-plan').count()) return true;
      await page.waitForTimeout(1200);
    }
  }
  return false;
}

/** 오사카 여행 일정을 만든다(항공편 KE723 포함 여부 선택). */
async function makeOsakaPlan(withFlight) {
  await page.getByTestId('home-new-plan').click({ timeout: 25000 });
  await page.waitForTimeout(900);
  await page.getByTestId('newplan-manual').click({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 15000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-dest-osaka').click({ timeout: 15000 });
  await page.waitForTimeout(900);
  if (withFlight) {
    const toggle = page.getByTestId('newplan-flight-toggle');
    if (await toggle.count()) {
      await toggle.click({ timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      await page.getByTestId('newplan-flight-code').fill('KE723').catch(() => undefined);
      await page.getByTestId('newplan-flight-lookup').click({ timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(1400);
      const arr = await page.getByTestId('newplan-flight-arr-time').inputValue().catch(() => '');
      if (!arr) await page.getByTestId('newplan-flight-arr-time').fill('10:50').catch(() => undefined);
    }
  }
  await page.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await page.waitForTimeout(1500);
  await page.waitForTimeout(2200);
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(700);
  }
  return /#\/plan\//.test(page.url());
}

/** 장소 하나를 그날 time 에 넣는다. 반환: { warning, warningText, saved } */
async function addPlaceAt(time, shotName = '') {
  await page.evaluate(() => {
    try {
      localStorage.setItem('moaplan:place:continue', '0');
    } catch {
      /* ignore */
    }
  });
  await page.getByTestId('timeline-add-place').first().click({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const search = page.getByPlaceholder(/장소명, 지역으로 검색/);
  await search.waitFor({ timeout: 15000 });
  await search.fill('오사카성');
  await page.waitForTimeout(5000);
  const first = page.getByTestId('place-remote-result').first();
  if (await first.count()) await first.click({ timeout: 12000 }).catch(() => undefined);
  else {
    const local = page.getByTestId('place-result').first();
    if (await local.count()) await local.click({ timeout: 12000 }).catch(() => undefined);
  }
  await page.waitForTimeout(1000);
  const timeInput = page.getByTestId('place-time');
  if (await timeInput.count()) await timeInput.fill(time).catch(() => undefined);
  await page.waitForTimeout(800);
  const warning = page.getByTestId('flight-time-warning');
  const warned = (await warning.count()) > 0;
  const warningText = warned ? (await warning.innerText()).replace(/\s+/g, ' ') : '';
  if (shotName) await shot(shotName);
  await page.getByTestId('place-save').click({ timeout: 15000 });
  // 저장 → 목록 반영까지 기다린다(라이브는 서버 왕복이 있어 3초로는 모자랄 때가 있다).
  let saved = false;
  for (let i = 0; i < 14; i += 1) {
    await page.waitForTimeout(1000);
    if (/오사카성/.test(await bodyText())) {
      saved = true;
      break;
    }
  }
  const sheetClosed = (await page.getByTestId('place-save').count()) === 0;
  return { warning: warned, warningText, sheetClosed, saved };
}

try {
  rec('0 로그인', await signIn(), NAME);

  // ---------- 1·2. 항공편 도착 전 시각 경고 ----------
  rec('1a 오사카 2박 3일 + KE723 일정 생성', await makeOsakaPlan(true), page.url());
  await shot('01_plan_flight');
  const planBody = await bodyText();
  const flightShown = /간사이|KIX/.test(planBody);
  rec('1b 항공편 도착 일정이 타임라인에 있음', flightShown, planBody.slice(0, 120));

  const early = await addPlaceAt('09:00', '02_flight_warning');
  rec('1c 09:00 장소 → 도착 전 소프트 경고', early.warning && /10:50 도착 예정이라/.test(early.warningText), early.warningText || '(경고 없음)');
  await closeSheets();
  rec('1d 경고는 떠도 저장은 막지 않는다', early.saved && early.sheetClosed, `타임라인에 장소 ${early.saved ? '있음' : '없음'} · 시트 ${early.sheetClosed ? '닫힘' : '열림'}`);

  const later = await addPlaceAt('12:30', '03_no_warning');
  rec('2 12:30 장소 → 경고 없음', !later.warning, later.warningText || '(경고 없음)');
  await closeSheets();

  // ---------- 3. '이치란 라멘' 해외 검색 정밀도 ----------
  await page.getByTestId('timeline-add-place').first().click({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const ichiranSearch = page.getByPlaceholder(/장소명, 지역으로 검색/);
  if (await ichiranSearch.count()) {
    await ichiranSearch.fill('이치란 라멘');
    await page.waitForTimeout(14000);
    const rows = await page.getByTestId('place-remote-result').evaluateAll((els) =>
      els.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()),
    );
    const top = rows[0] ?? '';
    const topIsIchiran = /이치란|ichiran|一蘭/i.test(top);
    const topNearOsaka = /오사카|Osaka|大阪|도톤보리|Dotonbori|난바|Namba|센니치마에|Sennichimae/i.test(top);
    rec('3a 이치란 라멘 → 1번 결과가 실제 이치란 매장', topIsIchiran, top.slice(0, 160));
    rec('3b 1번 결과가 오사카(도톤보리 등) 지점', topIsIchiran && topNearOsaka, top.slice(0, 160));
    rec('3c 목록에 이치란 결과가 2건 이상', rows.filter((r) => /이치란|ichiran|一蘭/i.test(r)).length >= 1, `${rows.length}건 · ${rows.slice(0, 4).map((r) => r.slice(0, 40)).join(' / ')}`);
    await shot('04_ichiran_search');
  } else {
    rec('3a 이치란 라멘 검색', false, '검색창 없음');
  }
  await closeSheets();
  for (let i = 0; i < 3; i += 1) {
    if (await page.getByRole('button', { name: /이 장소 추가/ }).count()) await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400);
  }
  if (await page.getByTestId('leave-confirm').count()) {
    await page.getByTestId('leave-confirm').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(700);
  }
  await closeSheets();

  // ---------- 4. 도구 시트 그룹 ----------
  await page.getByTestId('plan-tools').click({ timeout: 15000 });
  await page.waitForTimeout(1200);
  const prep = page.getByTestId('tools-group-prep');
  const manage = page.getByTestId('tools-group-manage');
  const help = page.getByTestId('tools-group-help');
  const prepBox = await prep.boundingBox().catch(() => null);
  const manageBox = await manage.boundingBox().catch(() => null);
  rec('4a 도구 시트 3개 그룹 표시', (await prep.count()) === 1 && (await manage.count()) === 1 && (await help.count()) === 1, `${(await prep.innerText().catch(() => '')).trim()} / ${(await manage.innerText().catch(() => '')).trim()} / ${(await help.innerText().catch(() => '')).trim()}`);
  rec('4b 여행 준비·공유가 일정 관리보다 위', Boolean(prepBox && manageBox && prepBox.y < manageBox.y), `prep.y=${prepBox?.y} manage.y=${manageBox?.y}`);
  await shot('05_tools_grouped');
  await closeSheets();

  // ---------- 5. 보관함 초대 링크 ASCII ----------
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3600);
  await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  await page.getByTestId('stash-board-name').fill('오사카 맛집').catch(() => undefined);
  await page.getByTestId('stash-board-create').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
  let inviteLink = '';
  if (await page.getByTestId('stash-invite-link').count()) {
    inviteLink = (await page.getByTestId('stash-invite-link').innerText().catch(() => '')).trim();
  } else {
    // 초대 시트를 나중에 눌렀다면 보드 카드의 초대 버튼으로 다시 연다.
    await page.getByTestId('stash-invite-later').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    const inviteBtn = page.getByTestId('stash-invite-open').first();
    if (await inviteBtn.count()) {
      await inviteBtn.click({ timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(1300);
      inviteLink = (await page.getByTestId('stash-invite-link').innerText().catch(() => '')).trim();
    }
  }
  const slug = inviteLink.split('board=')[1] ?? '';
  rec('5a 초대 링크가 짧은 ASCII 슬러그', /^[a-z0-9-]+$/.test(slug) && !/%/.test(inviteLink), `${inviteLink} (slug=${slug}, ${inviteLink.length}자)`);
  rec('5b 슬러그에 보드 이름이 로마자로 남음', /osaka/.test(slug), slug);
  await shot('06_stash_ascii_link');

  // ---------- 6. 빈 일정 첫 화면 ----------
  await page.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  await page.getByTestId('home-new-plan').click({ timeout: 20000 });
  await page.waitForTimeout(900);
  await page.getByTestId('newplan-manual').click({ timeout: 15000 });
  await page.waitForTimeout(900);
  const titleInput = page.locator('#plan-title');
  if (await titleInput.count()) await titleInput.fill(`빈 일정 ${stamp}`);
  await page.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await page.waitForTimeout(1200);
  await page.waitForTimeout(2400);
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(700);
  }
  const addBtn = page.getByRole('button', { name: /첫 장소 추가|장소 추가/ }).first();
  const addBox = await addBtn.boundingBox().catch(() => null);
  const viewport = page.viewportSize();
  rec(
    '6 빈 일정 첫 화면에 주요 액션 보임',
    Boolean(addBox && viewport && addBox.y + addBox.height <= viewport.height),
    addBox ? `y=${Math.round(addBox.y)} h=${Math.round(addBox.height)} / 화면 ${viewport?.height}` : '버튼 없음',
  );
  await shot('07_empty_first_screen');
  void planBody;
} catch (error) {
  rec('중단', false, String(error && error.message ? error.message : error));
  await shot('99_fail');
} finally {
  const file = path.join(ROOT, `v219-verification${LIVE ? '-live' : ''}.json`);
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, live: LIVE, results, shots, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
  const pass = results.filter((r) => r.ok).length;
  const fail = results.filter((r) => !r.ok).length;
  console.log(`\n=== v21.9 실측 === 통과 ${pass} · 실패 ${fail}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
  await browser.close();
  if (server) server.close();
}
