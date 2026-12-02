/**
 * 모아플랜 v9.9 다중 페르소나·다계정 라이브 QA 공통 도우미.
 * 실제 라이브(GitHub Pages + Supabase 서울)에 여러 게스트 계정으로 접속해 시나리오를 돌린다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

export const ROOT = '/workspace/work/moaplan';
export const BASE = 'https://dkdzlffptm-star.github.io/moaplan';

export function publicEnv() {
  const env = {};
  for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
  return { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_ANON_KEY };
}

export function makeRecorder(name) {
  const results = [];
  const consoleErrors = [];
  const record = (step, ok, detail = '') => {
    results.push({ step, ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
  };
  const skip = (step, why = '') => {
    results.push({ step, ok: null, detail: `SKIP ${why}` });
    console.log(`SKIP · ${step}${why ? ` — ${why}` : ''}`);
  };
  const save = () => {
    mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
    const file = path.join(ROOT, 'qa-results', `${name}.json`);
    writeFileSync(
      file,
      JSON.stringify({ name, at: new Date().toISOString(), results, consoleErrors: [...new Set(consoleErrors)].slice(0, 40) }, null, 1),
    );
    const pass = results.filter((r) => r.ok === true).length;
    const fail = results.filter((r) => r.ok === false).length;
    const skipped = results.filter((r) => r.ok === null).length;
    console.log(`\n=== ${name} 요약 === 통과 ${pass} · 실패 ${fail} · 건너뜀 ${skipped} · 콘솔에러 ${consoleErrors.length}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 8).join('\n'));
    return file;
  };
  return { results, consoleErrors, record, skip, save };
}

export async function launch() {
  const launchOptions = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
  if (process.env.CHROME_PATH) launchOptions.executablePath = process.env.CHROME_PATH;
  return chromium.launch(launchOptions);
}

export async function newContext(browser, rec = null, viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  context.on('page', (p) => {
    p.on('console', (msg) => {
      if (msg.type() === 'error' && rec) {
        const text = msg.text();
        // 카카오/구글 SDK·타일 서버의 잡음은 별도 표기로 남긴다.
        rec.consoleErrors.push(text);
      }
    });
    p.on('pageerror', (err) => {
      if (rec) rec.consoleErrors.push(`[pageerror] ${String(err)}`);
    });
  });
  return context;
}

export async function shot(page, name) {
  try {
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
    const file = path.join(ROOT, `qa_v99_${name}.png`);
    await page.screenshot({ path: file, timeout: 20000 });
    return file;
  } catch (error) {
    console.warn(`(screenshot skipped: ${name} · ${error instanceof Error ? error.message.split('\n')[0] : error})`);
    return '';
  }
}

export const waitText = async (page, text, timeout = 30000) => {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
};

export const tokenOf = async (page) =>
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

export const planIdOf = (page) => page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';

/**
 * 게스트(익명) 로그인. 서버 계정 모드에서는 곧바로 '닉네임·아이디 정하기' 모달이 뜬다.
 * 모달이 안 뜨고홈이 먼저 뜨는 경우(이미 프로필이 있는 계정 재사용)도 처리한다.
 */
export async function signInGuest(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 45000 });
  const clickBrowse = async () => {
    await page
      .getByRole('button', { name: /로그인 없이 둘러보기/ })
      .first()
      .click({ timeout: 15000 })
      .catch(() => undefined);
  };
  await clickBrowse();
  // 로그인 화면에 머물러 있으면(네트워크 지연) 한 번 더 누른다.
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) return true;
    if (await page.getByText('AI 10초 코스 생성', { exact: false }).count()) return true;
    await page.waitForTimeout(1000);
    if (!/로그인 없이 둘러보기/.test(await page.locator('body').innerText().catch(() => ''))) continue;
  }
  await clickBrowse();
  await page.waitForTimeout(4000);
  return (await page.getByTestId('profile-name').count()) > 0;
}

/** 닉네임·@아이디 설정. 중복 검사 결과를 돌려준다. */
export async function completeProfile(page, name, handle, { expectDuplicate = false } = {}) {
  const input = page.getByTestId('profile-name');
  const shown = await input.waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  if (!shown) return { shown: false, saved: false, nameTaken: false, handleTaken: false, error: '' };
  await input.fill(name);
  if (handle) await page.getByTestId('profile-handle').fill(handle);
  await page.waitForTimeout(1600); // 400ms 디바운스 중복 확인
  // v10: 표시 닉네임은 중복 허용 — '사용 가능' 안내가 보이면 통과로 본다(하위 호환용 nameTaken 은 항상 false).
  const nameTaken = (await page.getByTestId('profile-name-taken').count()) > 0;
  const handleTaken = (await page.getByTestId('profile-handle-taken').count()) > 0;
  if (expectDuplicate) return { shown: true, saved: false, nameTaken, handleTaken, error: '' };
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(1200);
  const errorText = (await page.getByTestId('profile-error').innerText().catch(() => '')) || '';
  const stillOpen = await page.getByTestId('profile-name').waitFor({ state: 'detached', timeout: 25000 }).then(() => false).catch(() => true);
  await page.waitForTimeout(1500);
  return { shown: true, saved: !stillOpen && !errorText, nameTaken, handleTaken, error: errorText };
}

/** 새 브라우저 컨텍스트로 게스트 가입 + 프로필 설정까지. */
export async function persona(browser, rec, { name, handle, viewport }) {
  const ctx = await newContext(browser, rec, viewport);
  const page = await ctx.newPage();
  await signInGuest(page);
  const profile = await completeProfile(page, name, handle);
  await waitText(page, 'AI 10초 코스 생성', 40000).catch(() => undefined);
  const token = await tokenOf(page);
  return { ctx, page, name, handle, token, profile };
}

const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

export async function createPlan(page, { title, days = 2, destination = '', kind = 'travel', startOffset = 1 }) {
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 20000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
  await page.getByLabel('제목').fill(title);
  if (kind === 'travel') {
    await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  }
  await page.locator('#plan-start').fill(iso(startOffset));
  await page.locator('#plan-end').fill(iso(startOffset + days - 1));
  if (destination) await page.getByLabel(/목적지/).fill(destination);
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 40000 });
  await page.waitForTimeout(2600);
  return planIdOf(page);
}

export async function openShare(page) {
  await page
    .locator('header button[aria-label="공유"], header button:has-text("공유")')
    .first()
    .click({ timeout: 15000 });
  await page.getByTestId('share-link-text').waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(600);
}

export async function shareLinkOf(page) {
  await openShare(page);
  const link = (await page.getByTestId('share-link-text').innerText({ timeout: 15000 })).trim();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  return link;
}

/** 닉네임·@아이디로 초대 (주최자 화면). */
export async function inviteByHandle(page, handle) {
  await openShare(page);
  const search = page.getByTestId('invite-search');
  await search.click();
  await search.fill(handle);
  await page.waitForTimeout(1500);
  const hit = page.getByTestId(`invite-hit-${handle}`);
  const visible = await hit.waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
  if (!visible) {
    await page.keyboard.press('Escape');
    return { invited: false, reason: '검색 결과 없음' };
  }
  await page.getByTestId(`invite-send-${handle}`).click();
  await page.waitForTimeout(2200);
  const body = await page.locator('body').innerText();
  const pending = /초대를 보냈어요|초대 보냄|수락을 기다/.test(body);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  return { invited: pending, reason: pending ? '초대 발송' : body.slice(0, 200).replace(/\s+/g, ' ') };
}

/** 홈의 '초대받은 일정' 카드에서 수락 → 일정 화면으로. */
export async function acceptInvite(page) {
  // 홈 초대 목록은 마운트·포커스 때만 다시 읽는다 → 링크 이동이 아니라 새로고침으로 확인한다.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const card = page.getByTestId('invite-card').first();
  let shown = false;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (await card.count()) {
      shown = true;
      break;
    }
    await page.waitForTimeout(1000);
  }
  if (!shown) return { accepted: false, reason: '초대 카드 없음(새로고침 후 20초)' };
  const text = (await card.innerText()).replace(/\s+/g, ' ');
  await page.getByTestId('invite-accept').first().click();
  const landed = await page.waitForURL(/#\/plan\//, { timeout: 30000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(2400);
  return { accepted: landed, card: text, planId: planIdOf(page) };
}

/** 공유 링크(#/s/)로 닉네임 한 줄 참여. */
export async function joinByLink(browser, rec, link, nickname, { keepOpen = false, title = '' } = {}) {
  const ctx = await newContext(browser, rec);
  const page = await ctx.newPage();
  await page.goto(link, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('share-accept-cta').waitFor({ timeout: 40000 });
  if (title) await waitText(page, title, 30000).catch(() => undefined);
  const nick = page.getByTestId('share-nickname');
  if (await nick.count()) {
    await nick.fill(nickname);
    await page.waitForTimeout(400);
  }
  await page.getByTestId('share-accept-cta').click();
  const landed = await page.waitForURL(/#\/plan\//, { timeout: 40000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(1800);
  const token = await tokenOf(page);
  if (!keepOpen) {
    await ctx.close();
    return { joined: landed, token };
  }
  return { joined: landed, token, ctx, page };
}

export async function addPlaceByMap(page, query, { day = 1 } = {}) {
  if (day > 1) {
    await page
      .getByRole('button', { name: new RegExp(`^Day ${day}`) })
      .first()
      .click()
      .catch(() => undefined);
    await page.waitForTimeout(1200);
  }
  const addBtn = page.getByTestId('map-add-place');
  if (await addBtn.count()) {
    await addBtn.first().click({ timeout: 20000 });
  } else {
    // 일정이 비어 있으면 동선 지도 대신 빈 상태의 '지도에서 고르기' 버튼이 뜬다.
    await page.getByTestId('map-add-place-empty').first().click({ timeout: 20000 });
  }
  await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
  let picked = false;
  if (query) {
    await page.getByTestId('map-picker-search').fill(query);
    await page.waitForTimeout(2600);
    if (await page.getByTestId('map-picker-result').count()) {
      await page.getByTestId('map-picker-result').first().click();
      await page.waitForTimeout(1500);
      picked = true;
    }
  }
  if (!picked) {
    // 검색이 비면 지도 가운데 핀으로 좌표만 잡고 이름은 직접 적는다.
    await page.getByTestId('map-picker-center').click().catch(() => undefined);
    await page.waitForTimeout(1000);
    const nameInput = page.getByTestId('map-picker-name');
    if (await nameInput.count()) await nameInput.fill(query || '지도 핀 장소');
  }
  const name = (await page.getByTestId('map-picker-name').inputValue().catch(() => '')) || query;
  await page.getByTestId('map-picker-save').click();
  await page.getByTestId('map-picker').waitFor({ state: 'detached', timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
  return { added: true, picked, name };
}

export const mapTabsOf = async (page, prefix = 'map-provider') => ({
  basic: await page.getByTestId(`${prefix}-basic`).count(),
  google: await page.getByTestId(`${prefix}-google`).count(),
  kakao: await page.getByTestId(`${prefix}-kakao`).count(),
  switch: await page.getByTestId(`${prefix}-switch`).count(),
});

export const mapProviderName = async (page, scope = 'body') =>
  (await page.locator(`${scope === 'body' ? '' : `${scope} `}[data-map-provider]`).first().getAttribute('data-map-provider').catch(() => '')) ?? '';

export async function waitMapSettled(page, scope = 'body', timeoutMs = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const prov = await mapProviderName(page, scope);
    if (prov === 'basic') return prov;
    if (prov === 'google') {
      const gm = await page.locator(`${scope === 'body' ? '' : `${scope} `}.gm-style`).count();
      if (gm > 0) return prov;
    }
    await page.waitForTimeout(600);
  }
  return mapProviderName(page, scope);
}

export const dayButton = (page, n) => page.getByRole('button', { name: new RegExp(`^Day ${n}`) }).first();

export async function apiGet(url, key, token, pathAndQuery) {
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  });
  return res.json().catch(() => null);
}

/** 실행 중 만든 계정을 끝에서 지운다(관리 API 사용, 별도 스크립트에서). */
export function writeAccountLedger(name, rows) {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results', `accounts-${name}.json`), JSON.stringify(rows, null, 1));
}
