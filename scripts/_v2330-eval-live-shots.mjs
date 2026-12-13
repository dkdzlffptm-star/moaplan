/**
 * v23.30 라이브 — 제3자 AI 재평가용 대표 화면 (2026-12-13 저녁).
 *   node scripts/_v2330-eval-live-shots.mjs
 * 결과: qa-results/eval-v2330/shots/*.png · shots.json
 *
 * - 게스트 1개를 새로 만들고 마지막에 delete_my_account(204)로 삭제한다.
 * - 정산 화면은 참여자 1명으로는 대표성이 없어 지민·태호를 추가하고 JPY 지출 2건을 넣는다
 *   (v23.28 평가와 같은 조건, 게스트 계정 안에서만).
 * - 사진 보관함·라이트박스는 라이브 UI에 사진 업로드 경로가 없어(v23.25 포토북 탭 제거),
 *   이 게스트 일정의 photos 칸에만 샘플 사진 2장(위키미디어 CC0/CC BY-SA)을 REST로 넣어 화면을 확인한다.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'eval-v2330', 'shots');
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
const PHOTO_URLS = JSON.parse(readFileSync('/workspace/tmp/photos/dataurls.json', 'utf8'));
const results = [];
const rec = (step, detail) => {
  results.push({ step, ...(detail === undefined ? {} : { detail }) });
  console.log('·', step, detail === undefined ? '' : JSON.stringify(detail).slice(0, 300));
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mkctx = async () => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  // 첫 실행 투어·언어 시트가 화면을 덮지 않게(캡처 전용 사전 설정)
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
  });
  return ctx;
};
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
  console.log('shot', name);
};

let guestPage = null;
let token = null;
try {
  // ── 01 첫 진입
  {
    const ctx = await mkctx();
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await shot(page, '01-first-entry');
    rec(
      '01 로그인 버튼 상태',
      await page.evaluate(() =>
        [...document.querySelectorAll('[data-provider-ready]')].map((el) => ({
          ready: el.getAttribute('data-provider-ready'),
          label: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 30),
          bg: getComputedStyle(el).backgroundColor,
        })),
      ),
    );
    await ctx.close();
  }

  // ── 게스트 세션
  const ctx = await mkctx();
  const page = await ctx.newPage();
  guestPage = page;
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await page.getByText('오늘도 가볍게 모아볼까요?').first().waitFor({ timeout: 20000 });
  // 이 게스트의 토큰은 흐름이 중간에 실패해도 마지막에 계정을 지울 수 있게 먼저 잡아 둔다.
  const readToken = () =>
    page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (!key.includes('auth-token')) continue;
        try {
          const value = JSON.parse(localStorage.getItem(key) ?? '{}');
          const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
          if (found) return found;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
  token = await readToken();
  // 둘러보기 토스트가 사라진 뒤에 찍는다(첫 화면 가림 방지)
  await page.getByText(/둘러보기 모드로 시작합니다/).first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await shot(page, '02-home');
  rec('02 홈 헤더 버튼', await page.evaluate(() => [...document.querySelectorAll('header button')].map((b) => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean)));

  // ── 03·04 여행 일정
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1800);
  await shot(page, '03-timeline-walk');
  rec(
    '03 거리·환율 표기',
    await page.evaluate(() => {
      const t = document.body.innerText;
      const rate = document.querySelector('[data-testid="travelbar-rate"]');
      return {
        rate: rate ? rate.innerText.replace(/\n/g, ' ').trim() : null,
        straight: (t.match(/직선 약/g) ?? []).length,
        walk: (t.match(/도심 도보 약 [^·\n]{0,12}|걸어서 약 \d+분/g) ?? []).slice(0, 4),
        old: /도보 약/.test(t),
        cityMentionsTop: (t.slice(0, 400).match(/오사카/g) ?? []).length,
      };
    }),
  );

  // 동선 지도까지 스크롤
  const mapTitle = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button, div')].find((n) => /이동 동선 지도/.test((n.textContent ?? '').slice(0, 60)));
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    return el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
  });
  await page.waitForTimeout(1600);
  await shot(page, '04-route-map');
  rec('04 동선 지도', mapTitle);

  // ── 05·06 N빵 정산
  await page.getByTestId('plan-subtab-split').click();
  await page.waitForTimeout(1200);
  for (const nm of ['지민', '태호']) {
    const add = page.getByTestId('split-member-add');
    if (!(await add.count())) break;
    await add.first().click();
    await page.waitForTimeout(500);
    await page.locator('[role="dialog"] input').first().fill(nm);
    await page.getByTestId('split-member-add-save').click().catch(async () => {
      await page.getByRole('button', { name: /추가|저장/ }).last().click();
    });
    await page.waitForTimeout(1200);
  }
  const addExpense = async (title, amountJpy, payerLabel, category) => {
    await page.getByRole('button', { name: /지출 추가/ }).first().click();
    await page.waitForTimeout(700);
    const dlg = page.locator('[role="dialog"]').last();
    await dlg.locator('input[placeholder*="숙소"]').first().fill(title);
    await dlg.getByTestId('exp-amount').fill(String(amountJpy));
    await dlg.getByTestId('exp-currency-JPY').click().catch(() => undefined);
    await page.waitForTimeout(300);
    if (category) await dlg.locator('select').nth(1).selectOption({ label: category }).catch(() => undefined);
    if (payerLabel) await dlg.locator('select').nth(2).selectOption({ label: payerLabel }).catch(() => undefined);
    await page.waitForTimeout(300);
    await dlg.getByRole('button', { name: /저장하고 정산하기/ }).click();
    await page.waitForTimeout(2200);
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
  await page.waitForTimeout(700);
  await shot(page, '05-split');
  rec('05 정산', await page.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 420)));
  // 환율 스냅샷 줄이 보이도록 지출 목록으로 스크롤
  const fx = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="expense-fx"]');
    if (row) row.scrollIntoView({ block: 'center' });
    return row ? row.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  await page.waitForTimeout(900);
  await shot(page, '06-split-fx');
  rec('06 환율 스냅샷', fx);
  rec('06 정산 반올림 안내', await page.getByTestId('split-rounding-note').innerText().catch(() => ''));

  // ── 07 사진 보관함 라이트박스 (이 게스트 일정에만 샘플 2장 주입)
  token = token ?? (await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (found) return found;
      } catch {
        /* ignore */
      }
    }
    return null;
  }));
  const plans = await page.evaluate(async () => {
    const { data } = await window.__moa?.supa?.from?.('plans')?.select?.('id,title') ?? {};
    return data ?? null;
  }).catch(() => null);
  let planId = Array.isArray(plans) ? plans.find((p) => /오사카/.test(p.title ?? ''))?.id ?? null : null;
  if (!planId && token && SUPABASE_ANON) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/plans?select=id,title&order=created_at.desc`, {
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}` },
    });
    const rows = await res.json().catch(() => []);
    rec('07 plans 조회', { status: res.status, rows: Array.isArray(rows) ? rows.map((r) => r.title) : rows });
    planId = Array.isArray(rows) ? rows.find((r) => /오사카/.test(r.title ?? ''))?.id ?? rows[0]?.id ?? null : null;
  }
  rec('07 plan id', planId);
  if (planId && token && SUPABASE_ANON) {
    const now = Date.now();
    const photos = [
      {
        id: 'seedphoto1',
        item_id: null,
        place_name: '도톤보리',
        day_index: 1,
        uploader: '나',
        caption: '저녁 먹고 도톤보리 한 바퀴',
        orig_kb: 3400,
        comp_kb: 133,
        saved_pct: 96,
        width: 640,
        height: 800,
        data_url: PHOTO_URLS.dotonbori,
        created_at: new Date(now - 7200_000).toISOString(),
      },
      {
        id: 'seedphoto2',
        item_id: null,
        place_name: '구로몬 시장',
        day_index: 1,
        uploader: '지민',
        caption: '타코야키 8개 500엔',
        orig_kb: 2900,
        comp_kb: 112,
        saved_pct: 96,
        width: 640,
        height: 800,
        data_url: PHOTO_URLS.takoyaki,
        created_at: new Date(now - 3600_000).toISOString(),
      },
    ];
    const res = await fetch(`${SUPABASE_URL}/rest/v1/plans?id=eq.${planId}`, {
      method: 'PATCH',
      headers: {
        apikey: SUPABASE_ANON,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ photos }),
    });
    const body = res.status === 204 ? null : await res.text().catch(() => null);
    rec('07 photos PATCH', { status: res.status, body: body ? body.slice(0, 160) : null });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(900);
  const hasArchive = await page.getByTestId('more-photo-archive').count();
  rec('07 사진 보관함 진입점', { hasArchive });
  if (hasArchive) {
    await page.getByTestId('more-photo-archive').click();
    await page.waitForTimeout(1000);
    await page.getByTestId('photo-archive-open').first().click();
    await page.waitForTimeout(1200);
    await shot(page, '07-photo-lightbox');
    rec('07 라이트박스', await page.evaluate(() => {
      const l = document.querySelector('[data-testid="photo-lightbox"]');
      if (!l) return null;
      return {
        count: document.querySelector('[data-testid="photo-lightbox-count"]')?.textContent?.trim(),
        hint: document.querySelector('[data-testid="photo-lightbox-hint"]')?.textContent?.trim(),
        caption: document.querySelector('[data-testid="photo-lightbox-caption"]')?.textContent?.trim(),
        imgBox: (() => {
          const img = document.querySelector('[data-testid="photo-lightbox-img"]');
          if (!img) return null;
          const r = img.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height) };
        })(),
      };
    }));
    // 터치 스와이프 제스처(v23.30) — CDP 실제 터치 이벤트로 2번째 사진으로
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: 420 }] });
    for (const x of [300, 260, 220, 180, 140, 100]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 420 }] });
      await page.waitForTimeout(40);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(800);
    rec('07 스와이프 후', await page.evaluate(() => document.querySelector('[data-testid="photo-lightbox-count"]')?.textContent?.trim()));
    await shot(page, '08-photo-lightbox-swipe');
  }

  // ── 09·10 팀 패스
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(1100);
  await shot(page, '09-team-pass');
  rec('09 팀 패스 상단', await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return (d?.innerText ?? '').replace(/\n+/g, ' | ').slice(0, 500);
  }));
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = d?.querySelector('.overflow-y-auto') ?? d;
    if (sc) sc.scrollTop = sc.scrollHeight;
  });
  await page.waitForTimeout(800);
  await shot(page, '10-team-pass-bottom');
  rec('10 팀 패스 하단', await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return (d?.innerText ?? '').split('\n').filter(Boolean).slice(-8).join(' / ');
  }));

  rec('guest id', await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      if (!k.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k) ?? '{}');
        return v?.user?.id ?? v?.currentSession?.user?.id ?? null;
      } catch {
        return null;
      }
    }
    return null;
  }));
} catch (error) {
  rec('예외', String(error).slice(0, 400));
} finally {
  let del = 'skipped';
  try {
    if (!token && guestPage) {
      token = await guestPage
        .evaluate(() => {
          for (const key of Object.keys(localStorage)) {
            if (!key.includes('auth-token')) continue;
            try {
              const value = JSON.parse(localStorage.getItem(key) ?? '{}');
              const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
              if (found) return found;
            } catch {
              /* ignore */
            }
          }
          return null;
        })
        .catch(() => null);
    }
    if (guestPage && token && SUPABASE_ANON) {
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
  rec('guest delete', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
  console.log(JSON.stringify(results, null, 1));
  await browser.close();
}
