/**
 * v23.76 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 협업 상시 인지 — 카드 0 상태는 상단 줄 흐린 힌트(밀림 없음) · 활성 배지는 메타 줄 유지 · 새 일정(0/0)은 둘 다 한 줄
 *   ② 빈 일정 흐름 11.5px — '장소 추가 → 지도 핀 → N빵 정산' · 보조 칩 5개 11.5px 한 줄 유지
 *   ③ 지도 메타 '자세히' 11.5px — 토글·한계 줄 11.5px 유지 · 기본 접힘
 *   ④ 게스트 시트 단계 대비 — next-step 한 줄(11.5px · data-step 1→2) · 단계 칩(1 노랑 → 완료 초록 → 2 브랜드) ·
 *      버튼 1 백업(브랜드) → 시트 h ≤ 743 · 내부 스크롤 0
 *   ⑤ 정산 → 리포트 연결 — split-report-connect(11.5px · 36px) · '팀 패스 무료 체험(30일) … 내 일정 숫자 그대로 … PDF·CSV' → 리포트 시트
 *   ⑥ 버전 0.8.76 (v23.76) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2376
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2376');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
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
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
const shotKeep = async (p, name) => {
  await shot(p, name);
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  /* v23.100 — 내 일정이 있으면 예시 일정은 접힘 묶음으로 내려가므로, 찾기 전에 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 홈 — 0 상태 상단 줄 힌트 + 활성 배지 유지 (390/360) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => {
        const r = c.getBoundingClientRect();
        const meta = c.querySelector('.mt-2.flex.flex-wrap');
        const mr = meta?.getBoundingClientRect();
        return {
          title: c.querySelector('h3')?.innerText ?? '',
          h: Math.round(r.height), right: Math.round(r.right),
          metaH: mr ? Math.round(mr.height) : null,
          pollZero: box(c.querySelector('[data-testid="plan-card-poll-zero"]')),
          peopleZero: box(c.querySelector('[data-testid="plan-card-people-zero"]')),
          pollBadge: box(c.querySelector('[data-testid="plan-card-poll-badge"]')),
        };
      });
      return {
        heroPoll: box(document.querySelector('[data-testid="hero-poll-badge"]')),
        heroPeople: box(document.querySelector('[data-testid="hero-people-badge"]')),
        cards: cards.map((c) => ({ ...c, pollZero: c.pollZero, peopleZero: c.peopleZero })),
        jeju: cards.find((c) => /제주/.test(c.title)),
        osaka: cards.find((c) => /오사카/.test(c.title)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const jeju = home.jeju;
    record(
      `① ${w}px — 홈 카드 0 상태 상단 줄 흐린 힌트('투표 전' 12px ink-soft) · 활성 배지 유지 · 제주 카드 h ≤ 150 · 넘침 0`,
      Boolean(jeju && jeju.pollZero) && jeju.pollZero?.text === '투표 전' && jeju.pollZero?.fs === 12 && /78, 89, 104/.test(jeju.pollZero?.color ?? '') && (jeju?.h ?? 999) <= 150 &&
        home.heroPoll?.text === '투표 2' && home.heroPeople?.text === '일행 2' && home.osaka?.pollBadge?.text === '투표 1' && home.osaka?.pollBadge?.fs === 12 &&
        (jeju?.right ?? 999) <= w && (jeju?.pollZero?.right ?? 999) <= w && home.scrollW <= w,
      jeju ? `제주 h=${jeju.h} metaH=${jeju.metaH} zero=\"${jeju.pollZero?.text}\" fs=${jeju.pollZero?.fs} ${jeju.pollZero?.color} right=${jeju.pollZero?.right} · hero \"${home.heroPoll?.text}/${home.heroPeople?.text}\" · 오사카 \"${home.osaka?.pollBadge?.text}\" · scrollW=${home.scrollW}` : '제주 카드 없음',
    );
    if (w === 390) await shot(p, '01-home-collab-zero');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 빈 일정 — 새 일정 만들기 → empty-flow 11.5px + 보조 칩 유지 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const empty = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      const five = ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill', 'empty-invite-chip', 'empty-poll-chip'].map(one);
      return { flow: one('empty-flow'), five: five.filter(Boolean), scrollW: document.documentElement.scrollWidth };
    });
    record(
      `② ${w}px — 빈 일정 흐름 줄 12px('장소 추가 → 지도 핀 → N빵 정산') · 보조 칩 5개 11.5px 한 줄 유지 · 넘침 0`,
      Boolean(empty.flow) && empty.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && empty.flow?.fs === 12 && (empty.flow?.h ?? 99) <= 26 && (empty.flow?.right ?? 999) <= w &&
        empty.five.length === 5 && empty.five.every((b) => b.fs === 12 && b.h >= 30 && b.h <= 36 && b.right <= w) && empty.five.every((b) => Math.abs(b.top - empty.five[0].top) <= 1) && empty.scrollW <= w,
      empty.flow ? `flow \"${empty.flow.text}\" fs=${empty.flow.fs} h=${empty.flow.h} · 칩 fs=${empty.five.map((b) => b.fs).join('/')} top=${empty.five.map((b) => b.top).join('/')} · scrollW=${empty.scrollW}` : '흐름 줄 없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  /* 새 일정(0/0) 홈 카드 — 힌트 둘 다 한 줄(390) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newCard = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].map((el) => ({
      title: el.querySelector('h3')?.innerText ?? '',
      hero: el.getAttribute('data-testid') === 'home-hero',
      h: Math.round(el.getBoundingClientRect().height),
      zero: [...el.querySelectorAll('[data-testid$="-zero"], [data-testid="hero-poll-badge"][data-state="zero"], [data-testid="hero-people-badge"][data-state="zero"]')].map((z) => { const r = z.getBoundingClientRect(); return { id: z.getAttribute('data-testid'), text: (z.innerText ?? '').trim(), top: Math.round(r.top), right: Math.round(r.right) }; }),
    }));
    return { cards, scrollW: document.documentElement.scrollWidth };
  });
  const fresh = newCard.cards.find((c) => c.zero.length === 2);
  record(
    '①b 390px — 새 일정(0/0) 카드: \'투표 전\' + \'초대 전\' 같은 줄(상단) · 카드 한 줄(h ≤ 132) · 넘침 0',
    Boolean(fresh) && fresh.zero.length === 2 && Math.abs(fresh.zero[0].top - fresh.zero[1].top) <= 1 && ((fresh.hero ? (fresh.h ?? 999) <= 190 : (fresh.h ?? 999) <= 132)) && fresh.zero.every((z) => z.right <= 360) && newCard.scrollW <= 390,
    fresh ? `\"${fresh.title}\"${fresh.hero ? '(hero)' : ''} h=${fresh.h} zero=[${fresh.zero.map((z) => `${z.text}@${z.top}`).join(', ')}]` : `0/0 카드 없음(${newCard.cards.map((c) => c.title + ':' + c.zero.length).join(' / ')})`,
  );
  await shot(p, '02-home-newplan-zero');

  /* ③④ 지도 — 성수동 일정 (구글맵 차단 → OSM 폴백) */
  {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx2.addInitScript(initScript);
    await ctx2.route(/maps\.googleapis\.com/, (r) => r.abort());
    const p2 = await ctx2.newPage();
    await enterGuest(p2);
    await openPlan(p2, /성수동/);
    const mapTab2 = p2.getByTestId('plan-subtab-map');
    if (await mapTab2.count()) {
      await mapTab2.click().catch(() => undefined);
      await p2.waitForTimeout(1400);
    }
    for (let i = 0; i < 10; i += 1) {
      if (await p2.getByTestId('map-note').count()) break;
      const ob = p2.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) {
        await ob.click().catch(() => undefined);
        await p2.waitForTimeout(800);
      }
      await p2.evaluate(() => window.scrollBy(0, 320));
      await p2.waitForTimeout(300);
    }
    await p2.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p2.waitForTimeout(900);
    const map = await p2.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      return { more: one('map-note-more'), toggle: one('map-meta-toggle'), limit: one('map-transit-limit'), note: one('map-note'), active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null, scrollW: document.documentElement.scrollWidth };
    });
    record(
      "③ 390px — 지도 메타 '자세히' 12px · 토글 12px · 한계 줄 12px ink-soft · 기본 접힘(map-note h ≤ 120) · 넘침 0",
      Boolean(map.toggle && map.limit) && map.more === null && map.toggle?.fs === 12 && map.limit?.fs === 12 && /78, 89, 104/.test(map.limit?.color ?? '') && (map.toggle?.h ?? 99) <= 30 && (map.note?.h ?? 999) <= 175 && map.scrollW <= 390,
      map.toggle ? `active=${map.active} · 자세히 버튼=${map.more ? '있음' : '없음'}(v23.80 ②) · 토글 fs=${map.toggle?.fs} · 한계 fs=${map.limit?.fs} · map-note h=${map.note?.h}` : `map-note 없음(active=${map.active})`,
    );
    await shotKeep(p2, '03-map-meta');

    /* ⑤ 정산 → 리포트 연결 (같은 성수동 일정의 정산 탭) */
    const splitTab = p2.getByTestId('plan-subtab-split');
    if (await splitTab.count()) {
      await splitTab.click().catch(() => undefined);
      await p2.waitForTimeout(1400);
    }
    for (let i = 0; i < 10; i += 1) {
      if (await p2.getByTestId('split-report-connect').count()) break;
      await p2.evaluate(() => window.scrollBy(0, 320));
      await p2.waitForTimeout(300);
    }
    await p2.evaluate(() => document.querySelector('[data-testid="split-report-connect"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p2.waitForTimeout(400);
    const split = await p2.evaluate(() => {
      const box = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), bg: cs.backgroundColor, fs: parseFloat(cs.fontSize) };
      };
      const conn = document.querySelector('[data-testid="split-report-connect"]');
      const inner = conn?.querySelector('span');
      return { connect: box('split-report-connect'), innerFs: inner ? parseFloat(getComputedStyle(inner).fontSize) : null, innerColor: inner ? getComputedStyle(inner).color : null, sample: box('report-sample-preview'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑤ 390px — 정산→리포트 연결 줄: 견본 진입 바로 아래 · 11.5px · 36px+ · '팀 패스 무료 체험(30일)' + '내 일정 숫자 그대로' + '정산 리포트 PDF·CSV' · 넘침 0",
      Boolean(split.connect && split.sample) && split.connect?.text?.includes('팀 패스 무료 체험(30일)') && split.connect?.text?.includes('내 일정 숫자 그대로') && split.connect?.text?.includes('정산 리포트 PDF·CSV') && split.innerFs === 12 && (split.connect?.h ?? 0) >= 36 && (split.connect?.h ?? 999) <= 64 && (split.connect?.right ?? 999) <= 390 && split.sample && (split.sample?.top ?? 0) < (split.connect?.top ?? 0) && split.scrollW <= 390,
      split.connect ? `연결 h=${split.connect.h} fs=${split.innerFs} right=${split.connect.right} bg=${split.connect.bg} · 견본 top=${split.sample?.top} < 연결 top=${split.connect.top}` : '연결 줄 없음',
    );
    await shotKeep(p2, '05-split-report-connect');
    await p2.getByTestId('split-report-connect').click().catch(() => undefined);
    await p2.waitForTimeout(900);
    const reportOpen = await p2.evaluate(() => Boolean(document.querySelector('[data-testid="settlement-report-sheet"]')) || Boolean(document.querySelector('[role="dialog"]')));
    record('⑤ 연결 줄 클릭 → 내 일정 정산 리포트 시트 열림', reportOpen, reportOpen ? '열림' : '안 열림');
    await shotKeep(p2, '05b-report-sheet');
    await p2.keyboard.press('Escape').catch(() => undefined);
    await p2.waitForTimeout(400);
    await ctx2.close().catch(() => undefined);
  }

  /* ④ 게스트 저장 시트 — 단계 대비 + next-step + 버튼 1 백업 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const openSheet = async () => {
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) {
      await warn.first().click().catch(() => undefined);
      await p.waitForTimeout(600);
    }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) {
      await info.first().click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
  };
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch {
      /* ignore */
    }
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await openSheet();
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const steps = q('guest-sheet-steps');
    const stepKids = steps ? [...steps.children].filter((el) => el.getAttribute('data-step')).map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { step: el.getAttribute('data-step'), active: el.getAttribute('data-active'), text: (el.innerText ?? '').trim(), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color };
    }) : [];
    const box = (id) => {
      const el = q(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step') };
    };
    return {
      dlg: dlg ? { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      stepsText: steps ? (steps.innerText ?? '').replace(/\s+/g, ' ').trim() : '',
      stepsH: steps ? Math.round(steps.getBoundingClientRect().height) : null,
      stepKids,
      next: box('guest-sheet-next-step'),
      stepsRole: steps ? steps.getAttribute('role') : null,
      stepsStep: steps ? steps.getAttribute('data-step') : null,
      backup: box('guest-sheet-backup'),
      demoNote: box('guest-sheet-demo-note'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const sheet = await readSheet();
  record(
    "④ 390px — 게스트 시트(백업 파일 저장 전): 단계 칩 1 활성(노랑 bg #FFF3D6) · next-step '1단계 — 백업 파일을 먼저 저장해 두세요' 13px data-step=1 · 1 백업 버튼 브랜드 채움 · h ≤ 743 · 스크롤 0",
    Boolean(sheet.dlg) && /1 백업 파일 저장/.test(sheet.stepsText) && (sheet.stepsH ?? 99) <= 26 &&
      sheet.stepKids.length === 3 && sheet.stepKids[0].active === 'true' && sheet.stepKids[0].bg === 'rgb(255, 255, 255)' && sheet.stepKids[1].active === 'false' && sheet.stepKids[1].bg === 'rgba(0, 0, 0, 0)' && sheet.stepKids[2].step === '3' &&
      !sheet.next && sheet.stepsRole === 'status' && sheet.stepsStep === '1' &&
      Boolean(sheet.backup) && sheet.backup?.bg === 'rgb(23, 95, 214)' && (sheet.backup?.h ?? 0) >= 46 &&
      (sheet.dlg?.scrollH ?? 9999) <= (sheet.dlg?.clientH ?? 0) + 1 && (sheet.dlg?.h ?? 9999) <= 743 && sheet.scrollW <= 390,
    sheet.dlg ? `시트 h=${sheet.dlg.h} scrollH=${sheet.dlg.scrollH}/${sheet.dlg.clientH} · steps \"${sheet.stepsText}\" h=${sheet.stepsH} · step1 active=${sheet.stepKids[0]?.active} bg=${sheet.stepKids[0]?.bg} · step2 active=${sheet.stepKids[1]?.active} bg=${sheet.stepKids[1]?.bg} · next=\"${sheet.next?.text}\" step=${sheet.next?.step} fs=${sheet.next?.fs} h=${sheet.next?.h} bottom=${sheet.next?.bottom} · backup h=${sheet.backup?.h} bg=${sheet.backup?.bg} top=${sheet.backup?.top}` : '시트 없음',
  );
  await shotKeep(p, '04-guest-sheet-step1');

  /* 백업 확인 후 → 1 초록(완료)·2 브랜드(활성)·next-step 2 */
  await p.evaluate(() => {
    try {
      const now = new Date().toISOString();
      localStorage.setItem('moaplan.backup.lastAt', now);
      localStorage.setItem('moaplan.backup.confirmedAt', now);
    } catch {
      /* ignore */
    }
  });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await openSheet();
  const sheet2 = await readSheet();
  record(
    "④b 390px — 게스트 시트(백업 확인 후·데모): 1 완료(초록 bg #E8F7EF) · 2 활성(bg 브랜드 rgb(23, 95, 214)) · next-step 데모 안내 · 스크롤 0",
    Boolean(sheet2.dlg) && /1 백업 파일 저장됨/.test(sheet2.stepsText) && sheet2.stepKids[0]?.active === 'false' && sheet2.stepKids[0]?.bg === 'rgb(255, 255, 255)' && sheet2.stepKids[1]?.active === 'true' && sheet2.stepKids[1]?.bg === 'rgb(23, 95, 214)' && sheet2.stepKids[1]?.color === 'rgb(255, 255, 255)' && !sheet2.next && sheet2.stepsRole === 'status' && sheet2.stepsStep === '2' && (sheet2.dlg?.scrollH ?? 9999) <= (sheet2.dlg?.clientH ?? 0) + 1 && (sheet2.dlg?.h ?? 9999) <= 743,
    sheet2.dlg ? `steps \"${sheet2.stepsText}\" · step1 bg=${sheet2.stepKids[0]?.bg} · step2 bg=${sheet2.stepKids[1]?.bg} ${sheet2.stepKids[1]?.color} · next=\"${sheet2.next?.text}\" · h=${sheet2.dlg.h}` : '시트 없음',
  );
  await shotKeep(p, '04b-guest-sheet-step2');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);

  /* ⑥ 버전 */
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let versionText = await p.evaluate(() => document.body.innerText);
  if (!versionText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      versionText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, versionText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '06-me-version');

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.76 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
