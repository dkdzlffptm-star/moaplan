/**
 * v23.28 라이브 — 제3자 AI 평가용 대표 화면 7장 (2026-12-13).
 *   node scripts/_v2328-eval-live-shots.mjs
 * 결과: qa-results/eval-v2328/shots/*.png · shots.json
 * 게스트 1개: 기존 세션(guest-state.json) 재사용, 마지막에 delete_my_account 204로 삭제.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'eval-v2328', 'shots');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON =
  process.env.MOA_ANON ??
  (() => {
    try {
      const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
      return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
    } catch {
      return '';
    }
  })();
const STATE = process.env.MOA_STATE ?? path.join(ROOT, 'qa-results', 'eval-v2328', '_tmp', 'guest-state.json');
const REUSE = existsSync(STATE) && process.env.MOA_FRESH !== '1';
const results = [];
const rec = (step, detail) => {
  results.push({ step, ...(detail === undefined ? {} : { detail }) });
  console.log('·', step, detail === undefined ? '' : JSON.stringify(detail).slice(0, 300));
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mkctx = async (storageState) => {
  const ctx = await browser.newContext({
    ...(storageState ? { storageState } : {}),
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {}
  });
  return ctx;
};
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(280);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
  console.log('shot', name);
};

let guestPage = null;
try {
  // ── 01 첫 진입 (비로그인 상태)
  {
    const ctx = await mkctx(null);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await shot(page, '01-first-entry');
    rec('01 로그인 버튼 상태(라이브)', await page.evaluate(() =>
      [...document.querySelectorAll('[data-provider-ready]')].map((el) => ({ ready: el.getAttribute('data-provider-ready'), bg: getComputedStyle(el).backgroundColor })),
    ));
    await ctx.close();
  }

  // ── 02~07 게스트 세션 (MOA_FRESH=1이면 새 게스트로 시작)
  const ctx = await mkctx(REUSE ? STATE : null);
  const page = await ctx.newPage();
  guestPage = page;
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  if (!REUSE) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
    await page.waitForTimeout(3600);
  }
  await shot(page, '02-home');
  rec('02 홈 헤더 버튼', await page.evaluate(() => [...document.querySelectorAll('header button')].map((b) => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean)));

  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1400);
  await shot(page, '03-timeline-top');
  rec('03 칩 줄', await page.evaluate(() => {
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const el = document.querySelector('[data-testid="travelbar-fade"]');
    return { overflow: row ? row.scrollWidth - row.clientWidth : null, fade: Boolean(el), text: row?.innerText.replace(/\n/g, ' ').slice(0, 140) };
  }));

  // 04 — 장소 카드와 구간 거리 칩이 보이도록 스크롤
  await page.mouse.move(195, 600);
  await page.mouse.wheel(0, 380);
  await page.waitForTimeout(700);
  await shot(page, '04-timeline-distance');
  rec('04 거리 표기', await page.evaluate(() => {
    const t = document.body.innerText;
    return { straight: (t.match(/직선 약/g) ?? []).length, walk: (t.match(/걸어서 약 \d+분|걸어서 바로/g) ?? []).length, old: /도보 약/.test(t), sample: (t.match(/직선 약 [^\n]{0,24}/g) ?? []).slice(0, 3) };
  }));

  // 05 — 정산: 참여자 2명(지민·태호) 추가 후 지출 2건 입력.
  await page.getByTestId('plan-subtab-split').click();
  await page.waitForTimeout(1100);
  for (const nm of ['지민', '태호']) {
    await page.getByTestId('split-member-add').click();
    await page.waitForTimeout(500);
    await page.locator('[role="dialog"] input').first().fill(nm);
    await page.getByTestId('split-member-add-save').click().catch(async () => {
      await page.getByRole('button', { name: /추가|저장/ }).last().click();
    });
    await page.waitForTimeout(1100);
  }
  await page.waitForTimeout(1200);
  const addExpense = async (item, amountJpy, payerLabel, category) => {
    await page.getByRole('button', { name: /지출 추가/ }).first().click();
    await page.waitForTimeout(700);
    const dlg = page.locator('[role="dialog"]').last();
    await dlg.locator('input[placeholder*="숙소"]').first().fill(item);
    await dlg.getByTestId('exp-amount').fill(String(amountJpy));
    await dlg.getByTestId('exp-currency-JPY').click();
    await page.waitForTimeout(300);
    if (category) {
      const cat = dlg.locator('select').nth(1);
      await cat.selectOption({ label: category }).catch(() => undefined);
    }
    if (payerLabel) {
      const payer = dlg.locator('select').nth(2);
      await payer.selectOption({ label: payerLabel }).catch(() => undefined);
    }
    await page.waitForTimeout(300);
    await dlg.getByRole('button', { name: /저장하고 정산하기/ }).click();
    await page.waitForTimeout(1600);
  };
  await addExpense('구로몬 시장 먹거리', 22000, null, '식비');
  await addExpense('난바 호텔 1박', 30000, '지민', '숙박');
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    document.scrollingElement?.scrollTo(0, 0);
    for (const el of document.querySelectorAll('div')) {
      if (el.scrollHeight > el.clientHeight + 20 && el.clientHeight > 400) el.scrollTop = 0;
    }
  });
  await page.waitForTimeout(600);
  await shot(page, '05-split');
  const note = await page.getByTestId('split-rounding-note').innerText().catch(() => '');
  rec('05 정산 반올림 안내', note.slice(0, 90));
  rec('05 정산 본문', (await page.evaluate(() => document.body.innerText)).slice(0, 500));

  // 06·07 팀 패스
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(900);
  await shot(page, '06-team-pass');
  rec('06 팀 패스 문구 점검', await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const t = d ? d.innerText : '';
    return { 추천: /추천|Best/.test(t), play: /Google Play 구독 관리/.test(t), 무료무제한: /무료로 무제한/.test(t), rows: [...(d?.querySelectorAll('section .grid') ?? [])].slice(1).map((r) => r.innerText.replace(/\n/g, ' | ')) };
  }));
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = d?.querySelector('.overflow-y-auto') ?? d;
    if (sc) sc.scrollTop = sc.scrollHeight;
  });
  await page.waitForTimeout(600);
  await shot(page, '07-team-pass-bottom');
  rec('07 팀 패스 하단', await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return (d?.innerText ?? '').split('\n').filter(Boolean).slice(-6).join(' / ');
  }));

  // DB 확인용: 게스트 id
  rec('guest id', await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      if (!k.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k) ?? '{}');
        return v?.user?.id ?? v?.currentSession?.user?.id ?? null;
      } catch { return null; }
    }
    return null;
  }));

  // ── 게스트 삭제 (delete_my_account)
  let del = 'skipped';
  try {
    const token = await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (!key.includes('auth-token')) continue;
        try {
          const value = JSON.parse(localStorage.getItem(key) ?? '{}');
          const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
          if (found) return found;
        } catch {}
      }
      return null;
    });
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      del = `${res.status}`;
    }
  } catch (error) {
    del = String(error).slice(0, 120);
  }
  rec('게스트 삭제', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
  await ctx.close();
} catch (error) {
  console.log('ERROR', String(error).slice(0, 400));
  if (guestPage) await guestPage.screenshot({ path: path.join(OUT, '99-error_390x844.png') }).catch(() => undefined);
  rec('예외', String(error).slice(0, 300));
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
}
await browser.close();
console.log('\n결과:', JSON.stringify(results, null, 1).slice(0, 4000));
