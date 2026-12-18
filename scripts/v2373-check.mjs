/**
 * v23.73 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 히어로 카드 정보 계층 — '다가오는 일정 >' 제거 · 상단 배지 줄은 D-day+종류만 · '예시' 배지는 아래 메타 줄
 *   ② 지도 카드 하단 메타 아코디언 — 기본 접힘: 토글 '지도 안내 · 데이터 출처' 한 줄 + 11px 한계 줄만 ·
 *      펼치면 배지 4개 한 줄(h ≤ 24) + 기본 줄 · 배지 근거 열기 · '자세히' → map-note-detail · 다시 접힘
 *   ③ 샘플 견본 모달 CTA — '닫기' 옆 '무료로 써 보기'(v23.74 축약 · 40px · 나란히) · 정산 탭 → 페이월 열림 ·
 *      페이월 샘플 → 체험 시작(토스트 · 팀 패스 30일 켜짐, 실결제 0)
 *   ④ 복원 완료 확인 — 홈 가져오기 카드 '일정 N개를 이 계정에 불러왔어요'(plans·구형 summary 해석) ·
 *      마이 '복원된 일정 N개 — 계정에 저장됨' 알약 · 확인으로 닫힘
 *   ⑤ 버전 0.8.73 (v23.73) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2373
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2373');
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
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
const shotKeep = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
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
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};
const GOOGLE_SESSION = { provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null };
const setSession = async (p, session) => {
  await p.evaluate((s) => {
    if (s === null) localStorage.removeItem('moaplan.demo.session.v1');
    else localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(s));
  }, session);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  const guestSession = await p.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('moaplan.demo.session.v1') ?? 'null');
    } catch {
      return null;
    }
  });

  /* ① 홈 히어로 카드 정보 계층 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const hero = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-hero"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const h3 = el.querySelector('h3')?.getBoundingClientRect();
      const ex = el.querySelector('[data-testid="plan-example-badge"]');
      const exr = ex?.getBoundingClientRect();
      const chips = [...el.querySelectorAll('.chip')].map((c) => (c.innerText ?? '').replace(/\s+/g, ' ').trim());
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        w: Math.round(r.width), h: Math.round(r.height),
        chips,
        upcoming: /다가오는 일정/.test(el.innerText ?? ''),
        hasDday: /D-\d|D-Day|오늘|진행 중/.test(el.innerText ?? ''),
        example: ex ? { text: (ex.innerText ?? '').trim(), top: Math.round(exr.top), h: Math.round(exr.height) } : null,
        titleBottom: h3 ? Math.round(h3.bottom) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 히어로 히어로: '다가오는 일정 >' 없음 · 상단 배지 줄은 D-day·종류만('예시' 는 아래 메타 줄)`,
      Boolean(hero) && hero.upcoming === false && hero.hasDday && Boolean(hero.example) && (hero.titleBottom === null || hero.example.top >= hero.titleBottom) && !hero.chips.includes('예시') && hero.scrollW <= w,
      hero ? `chips=[${hero.chips.join(', ')}] · 예시 top=${hero.example?.top} ≥ 제목 아래 ${hero.titleBottom} · hero ${hero.w}×${hero.h}` : '히어로 없음',
    );
    if (w === 390) await shot(p, '01-home-hero-hierarchy');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 지도 카드 하단 메타 아코디언 */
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
    const readMap = () =>
      p2.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), left: Math.round(r.left), fs: parseFloat(cs.fontSize), expanded: el.getAttribute('aria-expanded') };
        };
        const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => {
          const r = b.getBoundingClientRect();
          return { id: b.getAttribute('data-testid'), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width) };
        });
        return {
          note: one('map-note'),
          toggle: one('map-meta-toggle'),
          more: one('map-note-more'),
          limit: one('map-transit-limit'),
          body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
          badges,
          line: one('map-note-default-line'),
          detail: one('map-note-detail'),
          badgeDetail: one('map-badge-detail'),
          scrollW: document.documentElement.scrollWidth,
        };
      });
    const closed = await readMap();
    record(
      "② 지도 메타 기본 접힘 — 토글 '지도 안내 · 데이터 출처' 한 줄 + 11.5px 한계 줄만 · 배지·기본 줄 숨김",
      Boolean(closed.toggle) && /지도 안내 · 데이터 출처/.test(closed.toggle?.text ?? '') && closed.toggle?.expanded === 'false' && closed.body === false && closed.badges.length === 0 && closed.line === null && Boolean(closed.limit) && closed.limit?.fs === 11.5 && /구간을 누르면 지도 앱 길찾기 · 대중교통·운전 시간은 계산하지 않아요/.test(closed.limit?.text ?? '') && (closed.limit?.h ?? 99) <= 20 && closed.scrollW <= 390,
      closed.toggle ? `토글 "${closed.toggle.text}" h=${closed.toggle.h} · 한계줄 ${closed.limit?.w}×${closed.limit?.h} fs=${closed.limit?.fs} · map-note h=${closed.note?.h}` : '토글 없음',
    );
    record(
      "② '자세히' 토글은 메타 헤더 오른쪽에 늘 보인다(계약 유지)",
      Boolean(closed.more) && /자세히/.test(closed.more?.text ?? '') && closed.more?.expanded === 'false' && closed.more?.top <= (closed.toggle?.bottom ?? 0) && (closed.more?.h ?? 0) >= 24 && closed.scrollW <= 390,
      closed.more ? `"${closed.more.text}" ${closed.more.w}×${closed.more.h}@${closed.more.top} · 토글 ${closed.toggle?.left}~${closed.toggle?.right} · 자세히 ${closed.more?.left}~${closed.more?.right}` : '없음',
    );
    const collapsedNoteH = closed.note?.h ?? 0;
    await shotKeep(p2, '02-map-meta-collapsed');
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(450);
    const opened = await readMap();
    const oneRow = opened.badges.length === 4 && opened.badges.every((b) => Math.abs(b.top - opened.badges[0].top) <= 8);
    record(
      '② 펼침 — 배지 4개(지도·이동시간·장소·대중교통)가 한 줄(h ≤ 24) 안에 나란히',
      opened.body === true && opened.badges.length === 4 && oneRow && (opened.badges.length ? Math.max(...opened.badges.map((b) => b.top)) - Math.min(...opened.badges.map((b) => b.top)) <= 8 : false) && opened.toggle?.expanded === 'true' && /안내 접기/.test(opened.toggle?.text ?? '') && Boolean(opened.line) && /번호 핀을 누르면 장소 정보/.test(opened.line?.text ?? '') && opened.scrollW <= 390,
      opened.badges.length ? `${opened.badges.map((b) => `${(b.id ?? '').replace('map-badge-', '')}@${b.top}`).join(' ')} ·body=${opened.body}` : '배지 없음',
    );
    record(
      '② 펼친 메타 높이 증가 — 배지 줄+기본 줄이 본문에 더해진다',
      (opened.note?.h ?? 0) > collapsedNoteH + 20,
      `map-note ${collapsedNoteH}px(접힘) → ${opened.note?.h}px(펼침)`,
    );
    await shotKeep(p2, '02b-map-meta-open');
    /* 배지 근거 열기 — 기본 줄 감춤 계약 */
    await p2.getByTestId('map-badge-eta').click({ force: true }).catch(() => undefined);
    await p2.waitForTimeout(400);
    const badgeOpen = await readMap();
    record(
      "② 배지 '이동시간 · 추정' → 근거가 메타 본문 안에 열리고 기본 줄은 거둔다(v23.53 계약)",
      Boolean(badgeOpen.badgeDetail) && /도보 시속 4km/.test(badgeOpen.badgeDetail?.text ?? '') && badgeOpen.line === null && badgeOpen.scrollW <= 390,
      badgeOpen.badgeDetail ? `"${badgeOpen.badgeDetail.text.slice(0, 50)}" · 기본줄=${badgeOpen.line ? '있음' : '없음'}` : '근거 없음',
    );
    await shotKeep(p2, '02c-map-badge-detail');
    await p2.getByTestId('map-badge-eta').click({ force: true }).catch(() => undefined);
    await p2.waitForTimeout(350);
    /* '자세히' 계약 */
    await p2.getByTestId('map-note-more').click().catch(() => undefined);
    await p2.waitForTimeout(400);
    const noteOpen = await readMap();
    record(
      "② '자세히' → map-note-detail(4km 기준 문구) 이 그 자리에서 열린다(v23.58 계약)",
      Boolean(noteOpen.detail) && /직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/.test(noteOpen.detail?.text ?? '') && noteOpen.more?.expanded === 'true' && noteOpen.scrollW <= 390,
      noteOpen.detail ? `detail h=${noteOpen.detail.h} · "${noteOpen.detail.text.slice(0, 50)}"` : '없음',
    );
    await p2.getByTestId('map-note-more').click().catch(() => undefined);
    await p2.waitForTimeout(300);
    /* 다시 접기 — 배지·근거 사라지고 토글 한 줄 */
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(400);
    const recollapsed = await readMap();
    record(
      "② '안내 접기' → 배지·기본 줄·근거가 사라지고 토글 한 줄(지도 안내 · 데이터 출처)로 돌아온다",
      recollapsed.body === false && recollapsed.badges.length === 0 && recollapsed.line === null && recollapsed.badgeDetail === null && /지도 안내 · 데이터 출처/.test(recollapsed.toggle?.text ?? '') && recollapsed.toggle?.expanded === 'false' && Boolean(recollapsed.limit),
      `body=${recollapsed.body} · 토글 "${recollapsed.toggle?.text}" · 한계줄=${Boolean(recollapsed.limit)}`,
    );
    await ctx2.close().catch(() => undefined);
  }

  /* ③ 샘플 견본 모달 CTA */
  await setSession(p, guestSession);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await openPlan(p, /성수동/);
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1300);
  }
  const splitBtn = p.getByTestId('report-sample-preview');
  if (await splitBtn.count()) {
    await splitBtn.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    await splitBtn.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const footer = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color };
    };
    return { modal: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), done: one('sample-preview-done'), tryPass: one('sample-preview-try-pass'), scrollW: document.documentElement.scrollWidth };
  });
  record(
    "③ 샘플 모달 하단 — '닫기' 와 '무료로 써 보기' 가 나란히(같은 행 · 40px 이상)",
    footer.modal && Boolean(footer.done && footer.tryPass) && /닫기/.test(footer.done?.text ?? '') && /(팀 패스 )?무료로 써 보기/.test(footer.tryPass?.text ?? '') && Math.abs((footer.done?.top ?? 0) - (footer.tryPass?.top ?? 99)) <= 2 && (footer.done?.h ?? 0) >= 40 && (footer.tryPass?.h ?? 0) >= 40 && (footer.tryPass?.left ?? 0) >= (footer.done?.right ?? 999) - 2 && (footer.tryPass?.right ?? 999) <= 390 && footer.scrollW <= 390,
    footer.tryPass ? `닫기 ${footer.done?.w}×${footer.done?.h} · CTA ${footer.tryPass?.w}×${footer.tryPass?.h} "${footer.tryPass?.text}" bg=${footer.tryPass?.bg}` : 'CTA 없음',
  );
  await shotKeep(p, '03-sample-modal-cta');
  /* CTA → 페이월 열림 */
  await p.getByTestId('sample-preview-try-pass').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const toPaywall = await p.evaluate(() => ({
    sampleGone: !document.querySelector('[data-testid="sample-preview-sheet"]'),
    paywall: Boolean(document.querySelector('[data-testid="pro-positioning"]')),
    cta: Boolean(document.querySelector('[data-testid="pro-trial-start"]')),
  }));
  record(
    '③ 정산 탭 샘플에서 CTA → 샘플 닫히고 페이월(팀 패스) 열림',
    toPaywall.sampleGone && toPaywall.paywall && toPaywall.cta,
    `sampleGone=${toPaywall.sampleGone} · paywall=${toPaywall.paywall} · CTA=${toPaywall.cta}`,
  );
  await shotKeep(p, '03b-paywall-from-sample-cta');
  /* 페이월 샘플 → 체험 시작 */
  const proSample = p.getByTestId('pro-sample-report');
  if (await proSample.count()) {
    await proSample.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const paySample = await p.evaluate(() => ({ modal: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), cta: Boolean(document.querySelector('[data-testid="sample-preview-try-pass"]')) }));
  if (paySample.cta) await p.getByTestId('sample-preview-try-pass').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const trial = await p.evaluate(() => ({
    sampleGone: !document.querySelector('[data-testid="sample-preview-sheet"]'),
    paywallGone: !document.querySelector('[data-testid="pro-positioning"]'),
    pro: localStorage.getItem('moaplan.pro.v1'),
    kind: localStorage.getItem('moaplan.pro.kind.v1'),
    until: localStorage.getItem('moaplan.pro.until.v1'),
    toast: /팀 패스 30일을 켰어요/.test(document.body.innerText),
  }));
  record(
    '③ 페이월 샘플에서 CTA → 샘플·페이월 닫히고 팀 패스 30일 체험 시작(무료 · 토스트)',
    paySample.modal && paySample.cta && trial.sampleGone && trial.paywallGone && trial.pro === 'pro' && trial.kind === 'pass' && Boolean(trial.until) && trial.toast,
    `sampleGone=${trial.sampleGone} paywallGone=${trial.paywallGone} pro=${trial.pro}/${trial.kind} until=${String(trial.until).slice(0, 10)} toast=${trial.toast}`,
  );
  await shotKeep(p, '03c-trial-started');
  /* 체험 상태 초기화(다음 검사에 영향 없도록) */
  await p.evaluate(() => {
    for (const k of ['moaplan.pro.v1', 'moaplan.pro.since.v1', 'moaplan.pro.until.v1', 'moaplan.pro.kind.v1']) localStorage.removeItem(k);
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);

  /* ④ 복원 완료 확인 강화 — 홈·마이에 일정 개수 */
  await setSession(p, GOOGLE_SESSION);
  await p.evaluate(() => {
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
    localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 1개 · 장소 3곳', plans: 1 }));
  });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  await p.waitForTimeout(600);
  const homeRestored = await p.evaluate(() => {
    const steps = document.querySelector('[data-testid="home-guest-import-steps"]');
    const el = document.querySelector('[data-testid="home-guest-import-restored"]');
    if (!el) return { steps: steps ? (steps.innerText ?? '').replace(/\s+/g, ' ').trim() : null, el: false };
    const r = el.getBoundingClientRect();
    return { steps: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(), el: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right) };
  });
  record(
    "④ 홈 가져오기 카드 — '3 복원 완료' 와 함께 '일정 1개를 이 계정에 불러왔어요'",
    /3 복원 완료/.test(homeRestored.steps ?? '') && homeRestored.el === true && /일정 1개를 이 계정에 불러왔어요/.test(homeRestored.text ?? '') && (homeRestored.right ?? 999) <= 390,
    homeRestored.el ? `"${homeRestored.text}" h=${homeRestored.h}` : '표시 없음',
  );
  await shotKeep(p, '04-home-restored-count');
  /* 구형 기억값(plans 없음) — summary 에서 읽어 낸다 */
  await p.evaluate(() => localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5곳' })));
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const legacy = await p.evaluate(() => (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  record(
    "④ 예전 기억값(plans 없음)도 summary 에서 '일정 2개' 를 읽어 보여 준다",
    /일정 2개를 이 계정에 불러왔어요/.test(legacy),
    legacy || '없음',
  );
  /* 마이 배너 */
  await p.evaluate(() => localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 1개 · 장소 3곳', plans: 1 })));
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const meNotice = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-complete-notice"]');
    const cnt = document.querySelector('[data-testid="restore-complete-count"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const c = cnt?.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), count: cnt ? (cnt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, countH: c ? Math.round(c.height) : null, countRight: c ? Math.round(c.right) : null };
  });
  record(
    "④ 마이 배너 — '백업 복원 완료 — 이제 계정에 저장돼요' + '복원된 일정 1개 — 계정에 저장됨' 알약",
    Boolean(meNotice) && /백업 복원 완료/.test(meNotice?.text ?? '') && /이제 계정에 저장돼요/.test(meNotice?.text ?? '') && /복원된 일정 1개 — 계정에 저장됨/.test(meNotice?.count ?? '') && (meNotice?.countH ?? 0) >= 24 && (meNotice?.countRight ?? 999) <= 390 && (meNotice?.w ?? 999) <= 390,
    meNotice ? `"${meNotice.text.slice(0, 80)}" · count="${meNotice.count}" ${meNotice.countH}px` : '없음',
  );
  await shotKeep(p, '04b-me-restore-count');
  const dismiss = p.getByTestId('restore-complete-dismiss');
  if (await dismiss.count()) {
    await dismiss.first().click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const afterDismiss = await p.evaluate(() => ({ gone: !document.querySelector('[data-testid="restore-complete-notice"]'), flag: localStorage.getItem('moaplan.restoreComplete.v1') }));
  record('④ 확인을 누르면 복원 완료 배너가 사라진다', afterDismiss.gone && afterDismiss.flag === null, `gone=${afterDismiss.gone} flag=${afterDismiss.flag}`);
  await p.evaluate(() => localStorage.removeItem('moaplan.guestImport.v1'));

  /* ⑤ 버전 */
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
  record(
    `⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`,
    versionText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

  await setSession(p, guestSession);
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.73 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
