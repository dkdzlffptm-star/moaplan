/**
 * v22.0 (0.7.0) 실측 — 라이브·로컬 390×844 에서 실제 동작으로 확인한다.
 *
 *   node scripts/v220-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 1) 1순위: 도구 시트의 중복 5줄(공유 링크 복사·지인에게 공유·요약 PDF·일자 추가·동선 지도) 제거,
 *    홈 '장소 보관함' 퀵타일 제거.
 * 2) 2순위: 공유 시트 '공개 범위' 접힘(스위치+발행 한곳), '내 보드로 복제' 제거,
 *    홈 도움말 1줄, 카드 코멘트 ⋯ 이동(코멘트 있는 카드는 배지), AI 10초 코스 명칭 통일.
 * 3) 일정 공유 링크가 짧은 ASCII 슬러그(#/s/osaka-...)로 생성되고, 다른 계정이 열어 참여한다.
 * 4) 보관함 '일정에서 코스 퍼가기', 마이 '고급'(백업·버전) 위치 확인.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4198').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const NAME_A = `검증A${stamp}`;
const HANDLE_A = `va${stamp}`;
const NAME_B = `검증B${stamp}`;
const HANDLE_B = `vb${stamp}`;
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
const newContext = () =>
  browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
const ctxA = await newContext();
const seenErrors = new Set();
const watch = (ctx) => {
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => {
      const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
      if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
      if (!seenErrors.has(text)) {
        seenErrors.add(text);
        consoleErrors.push(text.slice(0, 300));
      }
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript/.test(m.text())) {
        const text = m.text().slice(0, 300);
        if (!seenErrors.has(text)) {
          seenErrors.add(text);
          consoleErrors.push(text);
        }
      }
    });
  });
};
watch(ctxA);
const page = await ctxA.newPage();
const bodyText = async (target = page) => (await target.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (target, name) => {
  const file = path.join(ROOT, `v220_${name}.png`);
  await target.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const closeSheets = async (target = page) => {
  for (let i = 0; i < 5; i += 1) {
    if ((await target.getByRole('dialog').count()) === 0) break;
    await target.keyboard.press('Escape').catch(() => undefined);
    await target.waitForTimeout(450);
  }
};

async function signIn(target, name, handle) {
  await target.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await target.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    const deadline = Date.now() + 35000;
    while (Date.now() < deadline) {
      if (await target.getByTestId('profile-name').count()) {
        await target.getByTestId('profile-name').fill(name);
        await target.getByTestId('profile-handle').fill(handle);
        await target.waitForTimeout(1600);
        await target.getByTestId('profile-save').click().catch(() => undefined);
        await target.waitForTimeout(3200);
        return true;
      }
      if (await target.getByTestId('home-new-plan').count()) return true;
      await target.waitForTimeout(1200);
    }
  }
  return false;
}

async function openHeroPlan(target) {
  const hero = target.getByTestId('home-hero');
  if (await hero.count()) {
    await hero.click({ timeout: 20000 });
  } else {
    const first = target.locator('main button.list-card').first();
    await first.click({ timeout: 20000 });
  }
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await target.waitForTimeout(1200);
  await target.waitForTimeout(2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await target.waitForTimeout(700);
  }
  return /#\/plan\//.test(target.url());
}

async function createKoreanPlan(target, title) {
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await target.waitForTimeout(2200);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await target.waitForTimeout(900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await target.waitForTimeout(900);
  const input = target.locator('#plan-title');
  if (await input.count()) await input.fill(title);
  await target.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await target.waitForTimeout(1200);
  await target.waitForTimeout(2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await target.waitForTimeout(700);
  }
  return /#\/plan\//.test(target.url());
}

/** 테스트 계정 정리 — 로그인 세션의 access token 으로 delete_my_account RPC. */
async function deleteTestAccount(target, label) {
  try {
    const env = Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const url = env.VITE_SUPABASE_URL;
    const key = env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) return 'no-env';
    const token = await target.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (t) return t;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
    if (!token) return 'no-token';
    const res = await fetch(`${url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    console.log(`cleanup ${label}: HTTP ${res.status}`);
    return res.status;
  } catch (error) {
    console.log(`cleanup ${label} failed: ${String(error)}`);
    return 'error';
  }
}

let ctxB = null;
let pageB = null;

try {
  rec('0a 계정 A 로그인', await signIn(page, NAME_A, HANDLE_A), NAME_A);
  await shot(page, 'home');

  // ---------- 1. 홈: 보관함 퀵타일 제거 · 도움말 1줄 ----------
  const homeBody = await bodyText();
  rec('1a 홈 장소 보관함 퀵타일 제거', (await page.getByTestId('home-quick-stash').count()) === 0 && (await page.getByRole('button', { name: /공동보관함/ }).count()) > 0, '퀵타일 0 · 하단 탭 유지');
  rec('1b 홈 도움말 1줄(3단계 펼침 없음)', (await page.getByTestId('start-guide').count()) === 1 && (await page.getByTestId('guide-toggle').count()) === 0, homeBody.match(/일행과 함께[^✕]{0,60}/)?.[0] ?? '');
  rec('1c AI 명칭 통일(AI 10초 코스)', /AI 10초 코스/.test(homeBody) && !/AI 코스 생성|AI 코스\s/.test(homeBody.replace(/AI 10초 코스/g, '')), '');

  // ---------- 2. 코멘트는 ⋯ 안으로, 있는 카드는 배지 ----------
  rec('2a 샘플 일정 열기', await openHeroPlan(page), page.url());
  await shot(page, 'timeline');
  const commentTop = await page.getByTestId('item-comment').count();
  const moreCount = await page.getByTestId('item-more').count();
  rec('2b 카드 상단에 코멘트 아이콘 없음(⋯만)', commentTop === 0 && moreCount > 0, `상단 코멘트 ${commentTop} · ⋯ ${moreCount}`);
  if (moreCount > 0) {
    await page.getByTestId('item-more').first().click({ timeout: 10000 });
    await page.waitForTimeout(500);
    const inMenu = await page.getByTestId('item-more-actions').getByTestId('item-comment').count();
    rec('2c ⋯ 메뉴 안에 코멘트 입구', inMenu === 1, '');
    await page.getByTestId('item-more-actions').getByTestId('item-comment').first().click({ timeout: 10000 });
    await page.waitForTimeout(900);
    if (await page.getByTestId('comment-input').count()) {
      await page.getByTestId('comment-input').fill('v22 코멘트 확인');
      await page.getByTestId('comment-send').click({ timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(1800);
    }
    await closeSheets(page);
    const badge = await page.getByTestId('item-comment-badge').count();
    rec('2d 코멘트 있는 카드에 수 배지', badge > 0, `배지 ${badge}개`);
  } else {
    rec('2c ⋯ 메뉴 안에 코멘트 입구', false, '⋯ 버튼 없음');
    rec('2d 코멘트 있는 카드에 수 배지', false, '⋯ 버튼 없음');
  }
  await closeSheets(page);

  // ---------- 3. 도구 시트 중복 5줄 제거 ----------
  await page.getByTestId('plan-tools').click({ timeout: 15000 });
  await page.waitForTimeout(1000);
  const toolsText = (await page.getByRole('dialog').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const removed = ['공유 링크 복사', '지인에게 공유', '요약 PDF', '일자 추가', '동선 지도'].filter((word) => toolsText.includes(word));
  rec('3a 도구 시트 중복 5줄 제거', removed.length === 0, removed.length ? `남음: ${removed.join(', ')}` : '5줄 모두 없음');
  rec('3b 도구 시트 핵심 기능 유지', /오프라인 팩/.test(toolsText) && /사용법 다시 보기/.test(toolsText) && /일정 정보 수정/.test(toolsText), toolsText.slice(0, 120));
  rec('3c 일정 복제 입구 유지', /이 일정 복제/.test(toolsText) && (await page.getByTestId('more-clone-plan').count()) === 1, '');
  await shot(page, 'tools');
  // 복제가 실제로 새 일정을 만든다.
  const beforeUrl = page.url();
  await page.getByTestId('more-clone-plan').click({ timeout: 12000 });
  {
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline && page.url() === beforeUrl) await page.waitForTimeout(1200);
    await page.waitForTimeout(2200);
    if (await page.getByTestId('tour-overlay').count()) {
      await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(500);
    }
    const clonedBody = await bodyText();
    rec('3d 복제하면 새 일정이 열림', page.url() !== beforeUrl && /(퍼옴|복사)/.test(clonedBody), page.url());
  }
  await closeSheets(page);

  // ---------- 4. 공유 시트: 공개 3종 정리 · 보드 복제 제거 ----------
  await page.getByTestId('plan-share').click({ timeout: 15000 });
  await page.waitForTimeout(1300);
  const shareText = (await page.getByRole('dialog').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('4a 공개 3종이 한 곳(공개 범위)으로', (await page.getByTestId('share-public-scope').count()) === 1 && (await page.getByTestId('publish-preview-open').count()) === 0, '접힌 상태에서는 발행 버튼 없음');
  rec('4b 내 보드로 복제 제거', !/내 보드로 복제/.test(shareText), '');
  await shot(page, 'share_sheet');
  await page.getByTestId('share-scope-toggle').click({ timeout: 10000 });
  await page.waitForTimeout(700);
  const scopeText = (await page.getByRole('dialog').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('4c 펼치면 스위치 + 발행 한 줄', (await page.getByTestId('publish-preview-open').count()) === 1 && /공유 링크 열어 두기/.test(scopeText) && /탐색 탭에 공개 코스로 올리기/.test(scopeText), '');
  rec('4d 링크로 보이는 정보는 접힘', (await page.getByTestId('share-scope').count()) === 0 && (await page.getByTestId('share-info-toggle').count()) === 1, '');
  await shot(page, 'share_scope');
  // 4e: 링크를 끄면 상단에 경고 + 보내기/복사가 잠기고, 한 번에 다시 켤 수 있다.
  await page.getByRole('switch', { name: /공유 링크 열어 두기/ }).click({ timeout: 10000 });
  await page.waitForTimeout(1200);
  const offBanner = await page.getByTestId('share-link-off-banner').count();
  const nativeDisabled = await page.getByTestId('share-native').isDisabled().catch(() => false);
  rec('4e 링크를 끄면 보내기·복사 잠금 + 경고', offBanner === 1 && nativeDisabled, `배너 ${offBanner} · 보내기 잠금 ${nativeDisabled}`);
  await shot(page, 'share_link_off');
  if (offBanner) {
    await page.getByTestId('share-link-on').click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    rec('4f 한 번에 링크 다시 켜기', (await page.getByTestId('share-link-off-banner').count()) === 0 && !(await page.getByTestId('share-native').isDisabled().catch(() => true)), '');
  }
  await closeSheets(page);

  // ---------- 5. 일정 공유 링크 ASCII ----------
  const koreanTitle = '검증 오사카 야경 여행';
  rec('5a 한글 제목 일정 생성', await createKoreanPlan(page, koreanTitle), page.url());
  rec(
    '5a-2 빈 날 하단 고정 바 숨김(중복 액션 제거)',
    (await page.getByTestId('timeline-add-place').count()) === 0 && (await page.getByTestId('empty-ai-fill').count()) === 1,
    `하단 장소추가 ${await page.getByTestId('timeline-add-place').count()} · 빈 상태 AI ${await page.getByTestId('empty-ai-fill').count()}`,
  );
  await page.getByTestId('plan-share').click({ timeout: 15000 });
  await page.waitForTimeout(1300);
  const shareLink = (await page.getByTestId('share-link-text').innerText().catch(() => '')).trim();
  const slug = (shareLink.split('#/s/')[1] ?? '').split('?')[0];
  rec('5b 일정 공유 링크가 짧은 ASCII 슬러그', /^[a-z0-9-]+$/.test(slug) && !/%/.test(shareLink) && slug.length <= 40, `${shareLink} (slug=${slug}, ${shareLink.length}자)`);
  rec('5c 슬러그에 제목이 로마자로 남음', /geomjeung|osaka/.test(slug), slug);
  await shot(page, 'share_ascii');
  await closeSheets(page);

  // ---------- 6. 마이 → 고급 (백업·버전) ----------
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  const advancedClosed = await page.getByTestId('me-advanced-body').count();
  const versionClosed = (await bodyText()).includes('0.7.0 (v22.0)');
  await page.getByTestId('me-advanced-toggle').click({ timeout: 15000 });
  await page.waitForTimeout(700);
  const advancedText = (await page.getByTestId('me-advanced-body').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('6 마이 고급 안에 백업·복원·버전', advancedClosed === 0 && !versionClosed && /일정 백업 파일 저장/.test(advancedText) && /0\.7\.\d \(v22\.\d\)/.test(advancedText), advancedText.slice(0, 150));
  await shot(page, 'settings_advanced');

  // ---------- 7. 보관함 '일정에서 코스 퍼가기' ----------
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  const importBtn = page.getByTestId('stash-course-import');
  const importText = (await importBtn.innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('7a 보관함에 일정 장소 가져오기 입구', (await importBtn.count()) === 1 && /내 일정 장소 가져오기/.test(importText), importText);
  if (await importBtn.count()) {
    await importBtn.click({ timeout: 15000 });
    await page.waitForTimeout(3200);
    const rows = await page.getByTestId('stash-import-plan').count();
    const sheetText = (await page.getByTestId('stash-import-sheet').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('7b 퍼올 일정 목록에 장소 수 표시', rows > 0 && /장소 \d+곳/.test(sheetText), `${rows}개 일정 · ${sheetText.slice(0, 140)}`);
    rec(
      '7b-2 장소 없는 일정은 담기 잠금',
      /장소 없음/.test(sheetText) && (await page.locator('[data-testid="stash-import-plan"][disabled]').count()) > 0,
      `장소 없음 ${/장소 없음/.test(sheetText)} · 잠긴 일정 ${await page.locator('[data-testid="stash-import-plan"][disabled]').count()}`,
    );
    await shot(page, 'stash_import');
    const usable = page.locator('[data-testid="stash-import-plan"]:not([disabled])');
    const usableCount = await usable.count();
    if (usableCount > 0) {
      await usable.last().click({ timeout: 15000 });
      // 여러 장소를 담는 동안 시트가 열려 있으므로 닫힐 때까지(최대 15초) 기다린다.
      for (let i = 0; i < 15; i += 1) {
        await page.waitForTimeout(1000);
        if ((await page.getByTestId('stash-import-plan').count()) === 0) break;
      }
      await page.waitForTimeout(400);
      const after = await bodyText();
      rec(
        '7c 일정 장소를 보관함에 담음',
        /보관함에 담았어요|이미 보관함에 있는 장소/.test(after) && (await page.getByTestId('stash-import-plan').count()) === 0,
        after.match(/[^.]{0,50}보관함에 담았어요/)?.[0] ?? after.match(/[^.]{0,40}이미 보관함에 있는 장소/)?.[0] ?? '',
      );
    } else {
      rec('7c 일정 장소를 보관함에 담음', false, '담을 수 있는 일정 없음');
    }
  } else {
    rec('7b 퍼올 일정 목록에 장소 수 표시', false, '입구 없음');
  }

  // ---------- 8. 다른 계정으로 공유 링크 열기·참여 ----------
  ctxB = await newContext();
  watch(ctxB);
  pageB = await ctxB.newPage();
  if (slug) {
    await pageB.goto(shareLink, { waitUntil: 'domcontentloaded' });
    await pageB.waitForTimeout(4200);
    const shareBody = (await pageB.locator('body').innerText()).replace(/\s+/g, ' ');
    rec('8a 다른 계정에서 공유 일정 열림', new RegExp(koreanTitle).test(shareBody) && (await pageB.getByTestId('share-accept-cta').count()) === 1, shareBody.slice(0, 120));
    if (await pageB.getByTestId('share-nickname').count()) {
      await pageB.getByTestId('share-nickname').fill(NAME_B);
      await pageB.waitForTimeout(800);
    }
    await shot(pageB, 'share_received');
    await pageB.getByTestId('share-accept-cta').click({ timeout: 20000 });
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline && !/#\/plan\//.test(pageB.url())) await pageB.waitForTimeout(1200);
    await pageB.waitForTimeout(2200);
    const joinedBody = (await pageB.locator('body').innerText()).replace(/\s+/g, ' ');
    rec('8b 참여 수락 후 일정 열람', /#\/plan\//.test(pageB.url()) && new RegExp(koreanTitle).test(joinedBody), pageB.url());
  } else {
    rec('8a 다른 계정에서 공유 일정 열림', false, '슬러그 없음');
    rec('8b 참여 수락 후 일정 열람', false, '슬러그 없음');
  }
} catch (error) {
  rec('중단', false, String(error && error.message ? error.message : error));
  await shot(page, '99_fail');
} finally {
  await deleteTestAccount(page, NAME_A);
  if (pageB) await deleteTestAccount(pageB, NAME_B);
  const file = path.join(ROOT, `v220-verification${LIVE ? '-live' : ''}.json`);
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, live: LIVE, accounts: [NAME_A, NAME_B], results, shots, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
  const pass = results.filter((r) => r.ok).length;
  const fail = results.filter((r) => !r.ok).length;
  console.log(`\n=== v22.0 실측 === 통과 ${pass} · 실패 ${fail}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
  await browser.close();
  if (server) server.close();
}
