/**
 * v23.49 화면 검증 (데모, 390×844)
 *   ① 홈 위계 — 새 일정 주 행동 카드(home-start-primary)가 AI 보조 줄(home-quick-ai)보다 위
 *   ② 홈 AI 무료 한도 숫자 — 배지가 '무료 2/2회'(계정당 2회)
 *   ③ 홈 히어로 초대 버튼에 라벨('일행 초대') — 32px 아이콘만 아님
 *   ④ 구간 칩 툴팁·지도 안내에 '도보 시속 4km·직선거리' 근거
 *   ⑤ 정산 탭 — 영수증 버튼에 '무료 3/3장 남음', 빈 상태 예시 카드(시드 없음)
 *   ⑥ 게스트 공유 직전 — 저장·백업 시트(data-nudge=share)가 먼저, 닫으면 공유 시트, 본 뒤엔 바로 공유
 *   ⑦ 마이 버전 0.8.49 (v23.49) · ⑧ pageerror 0
 *
 *   npm run verify:v2349
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2349');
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
  await p.waitForTimeout(280);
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

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      /* 게스트 저장·백업 유도는 '본 적 없음'에서 시작한다 */
      localStorage.removeItem('moaplan.guestSaveNudge.v1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));

  await enterGuest(p);
  await p.waitForTimeout(1200);

  /* 이 계정에 일정이 있으면(샘플) 새 일정 카드는 뜨지 않는다 — 그때는 'AI 코스가 목록 아래 보조'만 본다. */
  const homeInfo = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { y: Math.round(r.top + window.scrollY), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const start = document.querySelector('[data-testid="home-start-primary"]');
    const ai = document.querySelector('[data-testid="home-quick-ai"]');
    const badge = document.querySelector('[data-testid="home-ai-free-badge"]');
    const invite = document.querySelector('[data-testid="plan-share-quick"]');
    return {
      start: box(start),
      ai: box(ai),
      aiFont: ai ? getComputedStyle(ai).fontSize : '',
      badge: badge ? badge.textContent?.trim() : '',
      invite: box(invite),
      inviteText: invite ? invite.textContent?.trim() : '',
      hasStart: Boolean(start),
      hero: Boolean(document.querySelector('[data-testid="home-hero"]')),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  console.log('home:', JSON.stringify(homeInfo));
  await shot(p, '01-home');

  record(
    '① 홈 — 새 일정 주 행동 카드가 AI 보조 줄보다 위',
    homeInfo.hasStart ? Boolean(homeInfo.start && homeInfo.ai && homeInfo.start.y < homeInfo.ai.y) : Boolean(homeInfo.ai),
    homeInfo.hasStart ? `start y=${homeInfo.start?.y} · ai y=${homeInfo.ai?.y}` : '일정이 이미 있어 주 행동 카드 없음(AI 는 목록 아래 보조)',
  );
  record(
    '② 홈 AI 무료 한도 숫자',
    /무료 \d\/2회|무제한/.test(homeInfo.badge),
    `badge="${homeInfo.badge}"`,
  );
  record(
    '③ 히어로 초대 버튼 라벨',
    homeInfo.hero ? /일행 초대|Invite/.test(homeInfo.inviteText) : true,
    homeInfo.hero ? `"${homeInfo.inviteText}" ${homeInfo.invite?.w}×${homeInfo.invite?.h}` : '히어로 없음(건너뜀)',
  );
  record('④-0 홈 가로 넘침 0', homeInfo.overflow <= 1, `overflow=${homeInfo.overflow}px`);

  /* 일정 열기 → 구간 툴팁·지도 안내 → 정산 탭 */
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 15000 }).catch(() => undefined);
  await p.waitForTimeout(1200);

  /* v23.58 ② 계약 갱신 — 하단 설명문은 한 줄 + '자세히'로 접혔다. 한계 고지는 '자세히' 한 번으로
     같은 자리에서 읽히는지로 확인한다(툴팁 아님 · 화면 안). */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const gapInfo = await p.evaluate(() => {
    const a = document.querySelector('[data-testid="route-go"]');
    const mapNote = [
      [...document.querySelectorAll('p')].map((el) => el.textContent ?? '').find((t) => t.includes('번호 핀을 누르면')) ?? '',
      document.querySelector('[data-testid="map-note-detail"]')?.textContent ?? '',
      document.querySelector('[data-testid="map-note-estimate"]')?.textContent ?? '',
    ].join(' ');
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    return {
      hasGap: Boolean(a),
      title: a?.getAttribute('title') ?? '',
      mapNote: mapNote ?? '',
      segTitle: seg?.getAttribute('title') ?? '',
    };
  });
  console.log('gap:', JSON.stringify(gapInfo));
  record(
    '④ 구간 툴팁에 도보 시속 4km 근거',
    /도보 시속 4km/.test(gapInfo.title) && /추정값/.test(gapInfo.title),
    gapInfo.title || '구간 칩 없음',
  );
  record(
    "④-1 지도 안내 줄('자세히' 포함)에 같은 근거",
    /시속 4km 기준 어림값/.test(gapInfo.mapNote) && /구간 탭 시 길찾기/.test(gapInfo.mapNote),
    gapInfo.mapNote || '지도 안내 없음',
  );
  record(
    '④-2 지도 구간 칩 툴팁에도 같은 근거',
    gapInfo.segTitle === '' || /도보 시속 4km/.test(gapInfo.segTitle),
    gapInfo.segTitle || '구간 목록 접힘/없음',
  );
  await shot(p, '02-gap');

  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const splitInfo = await p.evaluate(() => {
    const left = document.querySelector('[data-testid="receipt-free-left"]');
    const example = document.querySelector('[data-testid="split-empty-example"]');
    const banner = document.querySelector('[data-testid="split-empty-banner"]');
    return {
      left: left?.textContent?.trim() ?? '',
      example: example?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      hasExample: Boolean(example),
      hasBanner: Boolean(banner),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  console.log('split:', JSON.stringify(splitInfo));
  record('⑤ 영수증 무료 잔여 숫자', /무료 \d\/3장 남음|무제한/.test(splitInfo.left), `"${splitInfo.left}"`);
  record(
    '⑤-1 빈 상태 예시(3명·45,000원 → 15,000원씩)',
    !splitInfo.hasBanner || (splitInfo.hasExample && /45,000원/.test(splitInfo.example) && /15,000원씩/.test(splitInfo.example)),
    splitInfo.hasExample ? splitInfo.example : '지출이 이미 있어 빈 상태 아님(건너뜀)',
  );
  record('⑤-2 정산 탭 가로 넘침 0', splitInfo.overflow <= 1, `overflow=${splitInfo.overflow}px`);
  await shot(p, '03-split');

  /* ⑥ 게스트 공유 직전 — 안내 시트가 먼저, 닫으면 공유 시트 */
  await p.getByTestId('plan-share').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const nudge = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
    return { has: Boolean(sheet), reason: sheet?.getAttribute('data-nudge') ?? '', heading: sheet?.querySelector('h2')?.textContent?.trim() ?? '' };
  });
  await shot(p, '04-guest-nudge');
  record('⑥ 공유 직전 저장·백업 안내 1회', nudge.has && nudge.reason === 'share', `${nudge.reason} · "${nudge.heading}"`);

  const closeBtn = p.getByRole('button', { name: /^닫기$/ }).first();
  if (await closeBtn.count()) await closeBtn.click().catch(() => undefined);
  await p.waitForTimeout(900);
  const shareSheet = await p.evaluate(() => ({
    share: Boolean(document.querySelector('[data-testid="share-demo-note"]')),
    title: [...document.querySelectorAll('h2,h3')].map((el) => el.textContent ?? '').find((t) => t.includes('일정 공유')) ?? '',
    nudge: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
  }));
  record('⑥-1 닫으면 공유 시트가 이어진다', shareSheet.share || /일정 공유/.test(shareSheet.title), shareSheet.title || '공유 시트 미검출');

  /* 본 뒤에는 다시 뜨지 않는다 — 공유 시트를 닫고 다시 눌러 바로 공유가 열리는지 */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(600);
  await p.getByTestId('plan-share').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const again = await p.evaluate(() => ({
    nudge: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
    share: Boolean(document.querySelector('[data-testid="share-demo-note"]')),
    seen: localStorage.getItem('moaplan.guestSaveNudge.v1'),
  }));
  record('⑥-2 본 뒤 재노출 없음 + 바로 공유', !again.nudge && again.seen === 'done', `nudge=${again.nudge} · seen=${again.seen}`);
  await shot(p, '05-share-after');

  /* ⑦ 마이 버전 — 고급 안에 접혀 있으므로 펼쳐서 읽는다 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const pkgVersion = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const expectLabel = `${pkgVersion} (v23.${String(pkgVersion).split('.')[2]})`;
  /*
   * v23.56 ⑤ — 예전에는 1.5초 고정 대기 뒤 한 번만 읽었다. 시트 닫힘(`history.back`)과 `#/me` 이동이
   * 겹치는 회차에 마이 화면이 아직 안 그려져 ⑦ 이 일시 플레이크로 떨어졌다(재실행 19/19).
   * 화면이 실제로 그려질 때까지(최대 12초) 기다리고, 비어 있으면 `#/me` 로 한 번 더 들어가 본다.
   */
  let verText = '';
  for (let attempt = 0; attempt < 24; attempt += 1) {
    verText = await p.evaluate(() => document.body.innerText).catch(() => '');
    if (verText.includes(expectLabel)) break;
    if (attempt === 7) await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const adv = p.getByTestId('me-advanced-toggle');
    if (attempt % 4 === 3 && (await adv.count())) {
      await adv.scrollIntoViewIfNeeded().catch(() => undefined);
      await adv.click().catch(() => undefined);
    }
    await p.waitForTimeout(500);
  }
  record(`⑦ 마이 버전 ${expectLabel}`, verText.includes(expectLabel), (verText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['없음'])[0]);
  await shot(p, '06-me-version');

  record('⑧ pageerror 0', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : '0');

  /* ─────────── 두 번째 화면: 일정이 없는 첫 상태 · 빈 정산 ─────────── */
  const emptyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await emptyCtx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      localStorage.removeItem('moaplan.guestSaveNudge.v1');
      /* 샘플 없이 '일정 0건' 첫 화면 — 새 일정이 주 행동인지 본다(데모 상태를 빈 배열로 심는다). */
      localStorage.setItem(
        'moaplan.demo.state.v2',
        JSON.stringify({
          seeded: true,
          plans: [],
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
  const e2 = await emptyCtx.newPage();
  e2.on('pageerror', (e) => errors.push(`empty:${String(e?.message ?? e).slice(0, 160)}`));
  await enterGuest(e2);
  await e2.waitForTimeout(1200);
  const emptyHome = await e2.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { y: Math.round(r.top + window.scrollY), h: Math.round(r.height) };
    };
    return {
      start: box(document.querySelector('[data-testid="home-start-primary"]')),
      startBtn: box(document.querySelector('[data-testid="home-start-new"]')),
      ai: box(document.querySelector('[data-testid="home-quick-ai"]')),
      aiH: document.querySelector('[data-testid="home-quick-ai"]')?.getBoundingClientRect().height ?? 0,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  console.log('emptyHome:', JSON.stringify(emptyHome));
  await shot(e2, '07-home-empty');
  record(
    '①-1 일정 0건 첫 화면 — 새 일정 카드가 주 행동, AI 는 그 아래 보조',
    Boolean(emptyHome.start && emptyHome.startBtn && emptyHome.ai && emptyHome.start.y < emptyHome.ai.y),
    `start y=${emptyHome.start?.y} · newBtn ${emptyHome.startBtn?.h}px · ai y=${emptyHome.ai?.y}(${Math.round(emptyHome.aiH)}px)`,
  );
  record('①-2 첫 화면 가로 넘침 0', emptyHome.overflow <= 1, `overflow=${emptyHome.overflow}px`);

  /* 빈 일정 하나를 **처음부터** 심은 별도 화면에서 정산 빈 상태 예시를 본다 — DB 시드 없는 UI 안내 */
  const emptyPlanCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await emptyPlanCtx.addInitScript(() => {
    try {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', 'done');
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      localStorage.setItem(
        'moaplan.demo.state.v2',
        JSON.stringify({
          seeded: true,
          plans: [
            {
              id: 'plan_empty_v2349',
              owner_id: 'u_demo_moa',
              title: '빈 정산 확인',
              kind: 'daily',
              start_date: today,
              end_date: today,
              destination: '',
              memo: '',
              emoji: '🧾',
              share_slug: 'empty-v2349',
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
  const e3 = await emptyPlanCtx.newPage();
  e3.on('pageerror', (e) => errors.push(`emptyplan:${String(e?.message ?? e).slice(0, 160)}`));
  await enterGuest(e3);
  await e3.waitForTimeout(1400);
  await e3.getByRole('button', { name: /빈 정산 확인/ }).first().click().catch(() => undefined);
  await e3.waitForTimeout(1800);
  await e3.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await e3.waitForTimeout(1200);
  const emptySplit = await e3.evaluate(() => {
    const ex = document.querySelector('[data-testid="split-empty-example"]');
    return {
      has: Boolean(ex),
      text: ex?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      cta: Boolean(document.querySelector('[data-testid="split-empty-example-cta"]')),
      left: document.querySelector('[data-testid="receipt-free-left"]')?.textContent?.trim() ?? '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  console.log('emptySplit:', JSON.stringify(emptySplit));
  await shot(e3, '08-split-empty');
  record(
    '⑤-3 빈 정산 — 예시(3명·45,000원 → 15,000원씩)와 첫 지출 버튼',
    emptySplit.has && /45,000원/.test(emptySplit.text) && /15,000원씩/.test(emptySplit.text) && emptySplit.cta,
    emptySplit.has ? emptySplit.text : '예시 카드 없음',
  );
  record('⑤-4 빈 정산 가로 넘침 0', emptySplit.overflow <= 1, `overflow=${emptySplit.overflow}px`);
  await emptyPlanCtx.close().catch(() => undefined);
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}

writeFileSync(path.join(OUT, 'check.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, shots }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.49 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
process.exitCode = failed.length ? 1 : 0;
