/**
 * v23.50 화면 검증 (데모, 390×844)
 *   ① 마이페이지 헤더 — 스크롤해도 본문이 비치지 않는 **불투명** 배경·테두리·그림자
 *   ② 마이 게스트 배너 → '저장·백업 안내 다시 보기'로 같은 시트 재진입
 *   ③ 이동 시간 — 지도 하단 줄(폰에서 보이는 자리)과 구간 칩 툴팁에 '실제와 다를 수 있음'
 *   ④ 공유 시트 — 게스트 재진입 링크로 저장·백업 시트를 다시 열고, 닫으면 공유 시트가 남는다
 *   ⑤ 빈 정산 '예시로 채워보기' — 결제 방식 전환으로 송금액이 바뀌고, 지우면 원래 빈 상태로
 *   ⑥ 마이 버전 0.8.50 (v23.50) · ⑦ pageerror 0
 *
 *   npm run verify:v2350
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2350');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(260);
  await p.screenshot({ path: file });
  shots.push(file);
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};
const initScript = () => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    /* 자동 1회 유도는 '이미 본' 상태에서 시작 — 재진입 경로만 따로 본다. */
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
  } catch {
    /* ignore */
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 마이 헤더 — 스크롤 뒤 헤더 띠의 실제 색·불투명도 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 520));
  await p.waitForTimeout(400);
  const head = await p.evaluate(() => {
    const h = document.querySelector('header');
    if (!h) return null;
    const cs = getComputedStyle(h);
    const r = h.getBoundingClientRect();
    /* 헤더 띠에 걸치는 본문 요소 수(구조상 sticky 는 겹친다) — 배경이 불투명한지가 핵심. */
    let crossing = 0;
    document.querySelectorAll('main *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.height > 6 && b.top < r.bottom - 1 && b.bottom > r.top + 1) crossing += 1;
    });
    return {
      bg: cs.backgroundColor,
      backdrop: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
      border: cs.borderBottomColor,
      shadow: cs.boxShadow,
      h: Math.round(r.height),
      crossing,
    };
  });
  console.log('header:', JSON.stringify(head));
  const opaque = (value) => /^rgb\(/.test(value);
  record('① 마이 헤더 배경이 불투명', Boolean(head) && opaque(head.bg), head?.bg ?? '헤더 없음');
  record('①-1 반투명·블러 없음', Boolean(head) && head.backdrop === 'none', `backdrop=${head?.backdrop}`);
  record('①-2 테두리·그림자로 경계가 보인다', Boolean(head) && head.border !== 'rgba(238, 241, 245, 0.7)' && head.shadow !== 'none', `${head?.border} · ${head?.shadow}`);
  {
    const box = await p.evaluate(() => {
      const r = document.querySelector('header')?.getBoundingClientRect();
      return r ? { x: 0, y: Math.round(r.top), width: 390, height: Math.round(r.height) } : null;
    });
    if (box) await p.screenshot({ path: path.join(OUT, '01-me-header-band.png'), clip: box });
  }
  await shot(p, '02-me-header');

  /* ② 마이 → 저장·백업 안내 재진입 */
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const infoBtn = p.getByTestId('me-guest-save-info');
  const hasInfo = await infoBtn.count();
  if (hasInfo) {
    await infoBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await infoBtn.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const meSheet = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
    return {
      has: Boolean(sheet),
      where: Boolean(sheet?.querySelector('[data-testid="guest-save-where"]')),
      risk: Boolean(sheet?.querySelector('[data-testid="guest-save-risk"]')),
      backup: Boolean(sheet?.querySelector('[data-testid="guest-sheet-backup"]')),
      heading: sheet?.querySelector('h2')?.textContent?.trim() ?? '',
    };
  });
  await shot(p, '03-me-save-sheet');
  record('② 마이에서 저장·백업 안내 시트를 다시 연다', Boolean(hasInfo) && meSheet.has && meSheet.where && meSheet.risk && meSheet.backup, `"${meSheet.heading}"`);
  if (meSheet.has) {
    await p.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const meClosed = await p.evaluate(() => !document.querySelector('[data-testid="guest-save-sheet"]'));
  record('②-1 닫으면 마이로 돌아온다', meClosed, meClosed ? '시트 닫힘' : '시트가 남아 있음');

  /* ③ 일정 열기 → 이동 시간 한계 고지 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 15000 }).catch(() => undefined);
  await p.waitForTimeout(1200);
  /* v23.58 ② 계약 갱신 — 하단 설명문은 한 줄 + '자세히'. 한계 고지는 '자세히'를 눌렀을 때
     같은 카드 안에서 보이는지로 확인한다(툴팁만 있는 상태가 아니다). */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const gap = await p.evaluate(() => {
    const a = document.querySelector('[data-testid="route-go"]');
    const note = [
      [...document.querySelectorAll('p')].map((el) => el.textContent ?? '').find((t) => t.includes('번호 핀을 누르면')) ?? '',
      document.querySelector('[data-testid="map-note-detail"]')?.textContent ?? '',
      document.querySelector('[data-testid="map-note-estimate"]')?.textContent ?? '',
    ].join(' ');
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    return {
      title: a?.getAttribute('title') ?? '',
      note,
      segTitle: seg?.getAttribute('title') ?? '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      noteH: (() => {
        const el = [...document.querySelectorAll('p')].find((x) => (x.textContent ?? '').includes('번호 핀을 누르면'));
        return el ? Math.round(el.getBoundingClientRect().height) : 0;
      })(),
    };
  });
  console.log('gap:', JSON.stringify(gap));
  record('③ 구간 칩 툴팁 — 실제와 다를 수 있어요', /실제와 다를 수 있어요/.test(gap.title) && /도보 시속 4km/.test(gap.title), gap.title || '칩 없음');
  record("③-1 지도 안내 줄('지도 안내' 펼침 포함)에 한계 고지(v23.148 ①)", /시속 4km 기준 어림값/.test(gap.note) && /구간 탭 시 길찾기/.test(gap.note), gap.note ? `${gap.note.slice(0, 60)}…` : '지도 안내 없음');
  record('③-2 지도 구간 칩 툴팁도 같은 말', gap.segTitle === '' || /실제와 다를 수 있음/.test(gap.segTitle), gap.segTitle || '구간 목록 없음');
  record('③-3 지도 안내 줄이 390px에서 넘치지 않는다', gap.overflow <= 1 && gap.noteH < 120, `overflow=${gap.overflow}px · 높이 ${gap.noteH}px`);
  await shot(p, '04-gap-notice');
  /* 지도 하단 줄이 실제로 보이는 자리까지 내려 한 장 더 — 390px 줄바꿈 확인용 */
  await p.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find((x) => (x.textContent ?? '').includes('번호 핀을 누르면'));
    el?.scrollIntoView({ block: 'center' });
  });
  await p.waitForTimeout(400);
  await shot(p, '04b-gap-notice-visible');

  /* ④ 공유 시트 재진입 */
  await p.getByTestId('plan-share').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const shareState = await p.evaluate(() => ({
    nudge: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
    reopen: Boolean(document.querySelector('[data-testid="share-store-reopen"]')),
    note: document.querySelector('[data-testid="share-store-note"]')?.textContent?.trim().slice(0, 40) ?? '',
  }));
  record('④ 공유 시트에 게스트 재진입 링크', shareState.reopen && shareState.note !== '', `nudge=${shareState.nudge} · note="${shareState.note}"`);
  if (shareState.reopen) {
    await p.getByTestId('share-store-reopen').click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const reopen = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
    return { has: Boolean(sheet), nudge: sheet?.getAttribute('data-nudge') ?? '', heading: sheet?.querySelector('h2')?.textContent?.trim() ?? '' };
  });
  await shot(p, '05-share-reopen');
  record('④-1 누르면 저장·백업 시트가 열린다', reopen.has, `data-nudge="${reopen.nudge}" · "${reopen.heading}"`);
  if (reopen.has) {
    await p.getByRole('button', { name: /^닫기$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const backToShare = await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-store-reopen"]') || document.querySelector('[data-testid="share-demo-note"]')));
  record('④-2 닫으면 공유 시트로 돌아온다', backToShare, backToShare ? '공유 시트 유지' : '공유 시트가 닫혔다');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 빈 정산 — 예시로 채워보기 */
  const emptyPlanCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await emptyPlanCtx.addInitScript(() => {
    try {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
      localStorage.setItem(
        'moaplan.demo.state.v2',
        JSON.stringify({
          seeded: true,
          plans: [
            {
              id: 'plan_empty_v2350',
              owner_id: 'u_demo_moa',
              title: '빈 정산 확인',
              kind: 'daily',
              start_date: today,
              end_date: today,
              destination: '',
              memo: '',
              emoji: '🧾',
              share_slug: 'empty-v2350',
              is_public: false,
              travel_mode: false,
              currency: 'KRW',
              exchange_rate: 1,
              checklist: [],
              budget_krw: 0,
              flights: [],
              pinned_info: [],
              polls: [],
              photos: [],
              live_status: {},
              share_guests: [],
            },
          ],
          items: [],
          members: [],
          expenses: [],
          liked: [],
          boards: [],
          stashes: [],
          savedPlaces: [],
          templates: [],
          notices: [],
          noticeChecks: [],
          invites: [],
        }),
      );
    } catch {
      /* ignore */
    }
  });
  const e2 = await emptyPlanCtx.newPage();
  e2.on('pageerror', (e) => errors.push(`empty:${String(e?.message ?? e).slice(0, 160)}`));
  await enterGuest(e2);
  await e2.waitForTimeout(1400);
  await e2.getByRole('button', { name: /빈 정산 확인/ }).first().click().catch(() => undefined);
  await e2.waitForTimeout(1800);
  await e2.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await e2.waitForTimeout(1200);
  const beforeDemo = await e2.evaluate(() => ({
    start: Boolean(document.querySelector('[data-testid="split-demo-start"]')),
    demo: Boolean(document.querySelector('[data-testid="split-demo"]')),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  record('⑤ 빈 정산에 "예시로 채워보기" 입구', beforeDemo.start && !beforeDemo.demo, `start=${beforeDemo.start} · panel=${beforeDemo.demo}`);
  await e2.getByTestId('split-demo-start').click().catch(() => undefined);
  await e2.waitForTimeout(600);
  const treasurer = await e2.evaluate(() => {
    const panel = document.querySelector('[data-testid="split-demo"]');
    return {
      has: Boolean(panel),
      mode: panel?.getAttribute('data-demo-mode') ?? '',
      text: panel?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
      badge: document.querySelector('[data-testid="split-demo-badge"]')?.textContent?.trim() ?? '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      expenses: document.querySelectorAll('[data-testid="expense-row"]').length,
    };
  });
  console.log('demo treasurer:', JSON.stringify(treasurer));
  await shot(e2, '06-split-demo');
  record('⑤-1 한 명이 먼저 결제 — 66,000원 · 두 명이 22,000원씩', treasurer.has && /66,000원/.test(treasurer.text) && treasurer.transfers.length === 2 && treasurer.transfers.every((t) => /22,000원/.test(t) && /→/.test(t)), treasurer.transfers.join(' / ') || treasurer.text.slice(0, 60));
  record('⑤-2 "저장 안 됨" 표시 · 실제 지출 0건', /저장 안 됨/.test(treasurer.badge) && treasurer.expenses === 0, `badge="${treasurer.badge}" · expense rows=${treasurer.expenses}`);
  record('⑤-3 390px 가로 넘침 0', treasurer.overflow <= 1 && beforeDemo.overflow <= 1, `overflow=${treasurer.overflow}px`);

  await e2.getByTestId('split-demo-mode-each').click().catch(() => undefined);
  await e2.waitForTimeout(500);
  const each = await e2.evaluate(() => {
    const panel = document.querySelector('[data-testid="split-demo"]');
    return {
      mode: panel?.getAttribute('data-demo-mode') ?? '',
      transfers: [...document.querySelectorAll('[data-testid="split-demo-transfer"]')].map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
    };
  });
  console.log('demo each:', JSON.stringify(each));
  await shot(e2, '07-split-demo-each');
  record(
    '⑤-4 각자 결제 — 13,000원·10,000원으로 바뀐다',
    each.mode === 'each' && each.transfers.length === 2 && each.transfers.some((t) => /13,000원/.test(t)) && each.transfers.some((t) => /10,000원/.test(t)),
    each.transfers.join(' / '),
  );

  await e2.getByTestId('split-demo-reset').click().catch(() => undefined);
  await e2.waitForTimeout(500);
  const reset = await e2.evaluate(() => ({
    panel: Boolean(document.querySelector('[data-testid="split-demo"]')),
    start: Boolean(document.querySelector('[data-testid="split-demo-start"]')),
    example: Boolean(document.querySelector('[data-testid="split-empty-example"]')),
    expenses: document.querySelectorAll('[data-testid="expense-row"]').length,
    stored: (() => {
      try {
        const raw = localStorage.getItem('moaplan.demo.state.v2');
        return raw ? (JSON.parse(raw).expenses ?? []).length : -1;
      } catch {
        return -2;
      }
    })(),
  }));
  record('⑤-5 예시 지우기 — 빈 상태로 되돌아간다(저장된 지출 0)', !reset.panel && reset.start && reset.example && reset.expenses === 0 && reset.stored === 0, `panel=${reset.panel} · stored=${reset.stored}`);

  /* ⑥ 마이 버전 */
  await e2.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await e2.waitForTimeout(1400);
  const adv = e2.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await e2.waitForTimeout(600);
  }
  const verText = await e2.evaluate(() => document.body.innerText);
  /* v23.51 — 버전 리터럴 대신 package.json 과 대조한다(회차마다 이 줄을 고치지 않게, v2349 계약과 같게). */
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const pkgTag = `v23.${String(pkgVersion).split('.')[2]}`;
  const verRe = new RegExp(`${String(pkgVersion).replace(/\./g, '\\.')} \\(${pkgTag}\\)`);
  record(`⑥ 마이 버전 ${pkgVersion} (${pkgTag})`, verRe.test(verText), (verText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['없음'])[0]);
  await shot(e2, '08-me-version');
  await emptyPlanCtx.close().catch(() => undefined);

  record('⑦ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.50 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
process.exitCode = failed.length ? 1 : 0;
