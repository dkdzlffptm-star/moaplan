/**
 * v19 사용편의성 실측 — 390×844 한 손 기준으로 "잘림·가림·작은 터치·포커스"를 숫자로 잰다.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v19-usability-check.mjs
 * 로컬 preview(dist)로도 돌릴 수 있다. 라이브 실행은 게스트 계정을 만들고 끝에 지운다.
 */
import { preview } from 'vite';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4193;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'v19_livecheck_' : 'v19_localcheck_');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${detail}` : ''}`);
};
const shot = async (page, name) => {
  const file = path.join(ROOT, `${PREFIX}${name}.png`);
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.waitForTimeout(400);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};
const body = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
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
// v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await ctx.addInitScript(() => {
  try { window.localStorage.setItem('moaplan:tour:optout', '1'); } catch { /* ignore */ }
});
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

const navTop = async () =>
  page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label]');
    return nav ? nav.getBoundingClientRect().top : window.innerHeight;
  });

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2000);
  }
  const stamp = String(Date.now()).slice(-5);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`사용성${stamp}`);
    await page.getByTestId('profile-handle').fill(`us${stamp}`);
    await page.waitForTimeout(800);
    await page.getByTestId('profile-save').click();
    await page.waitForTimeout(4500);
  }
  rec('enter', '게스트 진입', true, BASE);

  // ── 홈: 마지막 콘텐츠가 탭바/FAB에 가리는지
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1200);
  const homeLast = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return null;
    const kids = [...main.querySelectorAll(':scope > *')];
    const last = kids[kids.length - 1];
    const nav = document.querySelector('nav[aria-label]');
    return { lastBottom: Math.round(last.getBoundingClientRect().bottom), navTop: Math.round((nav?.getBoundingClientRect().top ?? innerHeight)) };
  });
  rec('H1', '홈 마지막 콘텐츠가 탭바 위에서 끝남', homeLast ? homeLast.lastBottom <= homeLast.navTop - 8 : null, JSON.stringify(homeLast));
  await shot(page, 'home_bottom');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);

  // ── 여행 일정 열기
  await page.locator('main').getByText(/오사카/).first().click({ timeout: 20000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(4200);
  rec('P0', '여행 일정 열림', /#\/plan\//.test(page.url()), page.url().split('#')[1]?.slice(0, 24));

  // ── 헤더: 여행 모드 스위치가 화면 안에 있는지 / 제목 폭
  const header = await page.evaluate(() => {
    const sw = document.querySelector('header [role="switch"]');
    const h1 = document.querySelector('header h1');
    const pdf = [...document.querySelectorAll('header button')].find((b) => (b.getAttribute('aria-label') || '').includes('PDF') || /요약/.test(b.textContent || ''));
    const r = (el) => (el ? el.getBoundingClientRect() : null);
    const box = (b) => (b ? { left: Math.round(b.left), right: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) } : null);
    return {
      innerWidth: window.innerWidth,
      switchBox: box(r(sw)),
      titleBox: box(r(h1)),
      titleText: h1?.textContent?.trim() ?? '',
      titleClipped: h1 ? h1.scrollWidth > h1.clientWidth + 1 : null,
      pdfBox: box(r(pdf)),
    };
  });
  rec('H2', '여행 모드 스위치가 화면 안(우측 12px 여백)', header.switchBox ? header.switchBox.right <= header.innerWidth - 12 : null, JSON.stringify(header.switchBox));
  // 켜짐/꺼짐을 눈으로 구분하는 흰 노브가 스위치 밖으로 밀려 잘리지 않는지.
  const knob = await page.evaluate(() => {
    const sw = document.querySelector('header [role="switch"]');
    const k = sw?.querySelector('span');
    if (!sw || !k) return null;
    const a = sw.getBoundingClientRect();
    const b = k.getBoundingClientRect();
    return {
      swRight: Math.round(a.right),
      knobLeft: Math.round(b.left),
      knobRight: Math.round(b.right),
      visible: Math.round(Math.min(b.right, a.right) - Math.max(b.left, a.left)),
    };
  });
  rec('H4', '스위치 노브가 스위치 안에 보임(잘림 없음)', knob ? knob.visible >= 16 : null, JSON.stringify(knob));
  rec('H3', '일정 제목이 잘리지 않음', header.titleClipped === false, `${header.titleText} · 폭 ${header.titleBox?.w}px`);
  await shot(page, 'plan_header');

  // ── Day 탭 줄: 마지막 칩이 다 보이는지 / 스크롤 폭
  const dayStrip = await page.evaluate(() => {
    const strip = document.querySelector('[data-testid="plan-tab-all"]')?.parentElement;
    const bulk = [...document.querySelectorAll('button')].find((b) => /일괄|순서·편집/.test(b.getAttribute('aria-label') || ''));
    const r = bulk?.getBoundingClientRect();
    return strip
      ? {
          scrollWidth: strip.scrollWidth,
          clientWidth: strip.clientWidth,
          overflow: strip.scrollWidth > strip.clientWidth + 2,
          hint: !!document.querySelector('[data-testid="day-strip-hint"]'),
          bulkRight: r ? Math.round(r.right) : null,
          innerWidth: window.innerWidth,
        }
      : null;
  });
  // 넘칠 때는 오른쪽 페이드 힌트가 있어야 한다(일괄 버튼은 화면 안).
  rec(
    'D1',
    'Day 탭 줄 넘침 시 스크롤 힌트 표시',
    dayStrip ? (!dayStrip.overflow || dayStrip.hint) && dayStrip.bulkRight <= dayStrip.innerWidth - 8 : null,
    JSON.stringify(dayStrip),
  );

  // ── 타임라인 카드 아이콘 터치 영역
  const iconSizes = await page.evaluate(() => {
    const ids = ['item-like', 'item-more'];
    const out = {};
    for (const id of ids) {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        out[id] = { w: Math.round(r.width), h: Math.round(r.height) };
      }
    }
    const del = document.querySelector('[data-testid="timeline-item-delete"]');
    if (del) {
      const r = del.getBoundingClientRect();
      out.delete = { w: Math.round(r.width), h: Math.round(r.height) };
    }
    const edit = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '').includes('수정'));
    if (edit) {
      const r = edit.getBoundingClientRect();
      out.edit = { w: Math.round(r.width), h: Math.round(r.height) };
    }
    return out;
  });
  const smallIcons = Object.entries(iconSizes).filter(([, v]) => v.w < 40 || v.h < 40);
  rec('T1', '카드 상단 아이콘 터치 영역 ≥ 40px', smallIcons.length === 0, JSON.stringify(iconSizes));

  // ── 준비물 탭: 입력 placeholder 잘림 / 추가 버튼 라벨 / 날씨·Day 바 점유
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  const checklist = await page.evaluate(() => {
    const input = [...document.querySelectorAll('input')].find((i) => (i.placeholder || '').includes('여권'));
    const weather = [...document.querySelectorAll('div,section')].find((d) => /구름 조금|맑음|비|1 JPY/.test(d.textContent || '') && d.getBoundingClientRect().height < 90 && d.getBoundingClientRect().top < 260);
    const dayAll = document.querySelector('[data-testid="plan-tab-all"]');
    return {
      inputPlaceholder: input?.placeholder ?? null,
      inputClipped: input ? input.scrollWidth > input.clientWidth + 1 : null,
      inputBox: input ? { w: Math.round(input.getBoundingClientRect().width), h: Math.round(input.getBoundingClientRect().height) } : null,
      weatherVisible: weather ? Math.round(weather.getBoundingClientRect().height) : 0,
      dayBarVisible: dayAll ? Math.round(dayAll.getBoundingClientRect().height) : 0,
      addBtnLabel: (() => {
        const b = [...document.querySelectorAll('button')].find((x) => /추가/.test(x.textContent || '') && x.closest('form,div') && (x.getBoundingClientRect().top ?? 0) < 500);
        return b ? b.textContent.trim() : null;
      })(),
    };
  });
  rec('C1', '준비물 입력란 placeholder가 잘리지 않음', checklist.inputClipped === false, JSON.stringify(checklist));
  rec('C2', '준비물 탭에서 날씨·Day 바 숨김(본문 공간 확보)', checklist.dayBarVisible === 0, `dayBar ${checklist.dayBarVisible}px · weather ${checklist.weatherVisible}px`);
  await shot(page, 'checklist');

  // ── N빵: 지출 추가 버튼이 하단 탭바에 가리는지
  await page.getByTestId('plan-subtab-split').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  const split = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter((b) => /지출 추가/.test(b.textContent || ''));
    const nav = document.querySelector('nav');
    const b = btns[btns.length - 1];
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const n = nav ? nav.getBoundingClientRect().top : innerHeight;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), navTop: Math.round(n), overlap: Math.round(r.bottom - n) };
  });
  rec('S1', '지출 추가 버튼이 하단 탭바 위에 고정됨(가림 없음)', split ? split.overlap <= 0 : null, JSON.stringify(split));
  await shot(page, 'split_bottom');

  // ── 지출 추가 시트: 금액 자동 포커스
  await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
  const expFocus = await page.evaluate(() => {
    const a = document.activeElement;
    return { tag: a?.tagName, id: a?.id || '', testid: a?.getAttribute?.('data-testid') || '', placeholder: a?.getAttribute?.('placeholder') || '' };
  });
  rec('E1', '지출 시트 열면 금액 입력란 자동 포커스', /exp-amount/.test(expFocus.testid), JSON.stringify(expFocus));
  const expLayout = await page.evaluate(() => {
    const amount = document.querySelector('[data-testid="exp-amount"]');
    const sheet = amount?.closest('[role="dialog"]') || amount?.closest('div[class*="rounded-t"]');
    const rows = [...document.querySelectorAll('[data-testid^="exp-currency"]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.getAttribute('data-testid'), h: Math.round(r.height), top: Math.round(r.top) };
    });
    return { rows, sheetTop: sheet ? Math.round(sheet.getBoundingClientRect().top) : null, innerHeight: window.innerHeight };
  });
  rec('E2', '통화 UI 높이(중복 제거 전 기준)', null, JSON.stringify(expLayout.rows));
  await shot(page, 'expense_sheet');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);

  // ── 장소 추가 시트: 검색 자동 포커스
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByTestId('timeline-add-place').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  const placeFocus = await page.evaluate(() => {
    const a = document.activeElement;
    return { tag: a?.tagName, testid: a?.getAttribute?.('data-testid') || '', placeholder: a?.getAttribute?.('placeholder') || '' };
  });
  rec('A1', '장소 추가 시트 열면 검색란 자동 포커스', /장소명|검색/.test(placeFocus.placeholder), JSON.stringify(placeFocus));
  await shot(page, 'add_place');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);

  // ── 메모 시트: 내용 자동 포커스
  await page.getByTestId('timeline-add-memo').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
  const memoFocus = await page.evaluate(() => {
    const a = document.activeElement;
    return { tag: a?.tagName, testid: a?.getAttribute?.('data-testid') || '', placeholder: a?.getAttribute?.('placeholder') || '' };
  });
  rec('M1', '메모 시트 열면 내용 입력 자동 포커스', memoFocus.testid === 'memo-text', JSON.stringify(memoFocus));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);

  // ── 설정: 마지막 카드가 탭바 위에서 끝나는지
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1200);
  const meLast = await page.evaluate(() => {
    const main = document.querySelector('main');
    const kids = main ? [...main.querySelectorAll(':scope > *')] : [];
    const last = kids[kids.length - 1];
    const nav = document.querySelector('nav[aria-label]');
    return last ? { lastBottom: Math.round(last.getBoundingClientRect().bottom), navTop: Math.round(nav?.getBoundingClientRect().top ?? innerHeight) } : null;
  });
  rec('M2', '마이페이지 마지막 카드가 탭바 위에서 끝남', meLast ? meLast.lastBottom <= meLast.navTop - 8 : null, JSON.stringify(meLast));
  await shot(page, 'settings_bottom');

  // ── 탐색: 필터 칩 높이·열외 잘림
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  const chips = await page.evaluate(() => {
    const els = [...document.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.top > 100 && r.top < 420 && r.width > 20 && r.height > 16 && r.height < 44 && /당일|1박|만원|직접|전체|일상|여행|맛집|카페/.test(b.textContent || '');
    });
    return els.slice(0, 12).map((b) => {
      const r = b.getBoundingClientRect();
      return { text: (b.textContent || '').trim().slice(0, 10), h: Math.round(r.height), right: Math.round(r.right) };
    });
  });
  const smallChips = chips.filter((c) => c.h < 36 || c.right > 390);
  rec('X1', '탐색 필터 칩 높이 ≥ 36px·화면 안', chips.length ? smallChips.length === 0 : null, JSON.stringify(chips));
  await shot(page, 'explore');
} catch (error) {
  rec('run', '스크립트 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}error.png`) }).catch(() => undefined);
} finally {
  if (LIVE) {
    try {
      const env = {};
      for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m) env[m[1]] = m[2].trim();
      }
      const token = await page.evaluate(() => {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (!k || !k.includes('auth-token')) continue;
          try {
            const v = JSON.parse(localStorage.getItem(k) ?? '{}');
            if (v.access_token) return v.access_token;
          } catch { /* ignore */ }
        }
        return '';
      });
      if (token) {
        const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        console.log(`게스트 계정 삭제: HTTP ${res.status}`);
      }
    } catch (error) {
      console.log('게스트 삭제 실패', error instanceof Error ? error.message.split('\n')[0] : error);
    }
  }
  await browser.close();
  if (server) await server.httpServer.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v19 사용편의성 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
  process.exitCode = 1; // 정보 수집용 — 항상 0으로 두려면 호출부에서 무시
}
