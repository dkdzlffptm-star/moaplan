/**
 * v23.86 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 카드 메타 줄 간격 정돈 — 목록 gap-y-1(4px) · line-height 16px · 아이콘 gap-1 / 히어로 leading-4 · 카드 h ≤ 150 · 넘침 0
 *   ② 게스트 저장 시트 슬림 — 핵심 경고 한 블록(guest-save-summary 13px) + '자세히 보기'(details, 닫힘) ·
 *      펼치면 어디에/사라질 때/안전해요 12px · 경로·단계·확인 유지 · 내부 스크롤 0 · h ≤ 743
 *   ③ 페이월 수식어 감축 — 소개 한 줄 축약 · 상태 두 줄 · 2열 5칸 · 3,900원 1회 · 이용 안내 아코디언 문구 유지
 *   ④ 지도 배지 근거 4종 축약 — 출처/이동시간/장소/대중교통 사실 유지 · map-note ≤ 210 · 첫 구간 칩이 하단 탭 위 · 넘침 0
 *   ⑤ 빈 일정 추천 랜드마크 칩 → 'Day 1에 추가했어요 · 장소' 토스트(3초) · 항목 담김
 *   ⑥ 해외 준비물 기본팩 — 오사카(해외) 일정에 노출·1탭 담기(여권·유심·eSIM·로밍·돼지코 어댑터) · 국내 일정엔 없음 ·
 *      해외 새 일정 빈 목록에서 1탭 CTA
 *   ⑦ 버전 0.8.86 (v23.86) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2386
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2386');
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
  await p.waitForTimeout(200);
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
const openPlan = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  /* v23.99 — 내 일정이 생기면 예시 일정은 기본 접힘이라, 예시 일정을 찾을 때는 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const card = p.getByRole('button', { name: re }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(200);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  /* v23.110 — 구글맵 데모 키가 회복된 시간대에도 OSM 폴백 각주(높이 ≥140)를 결정적으로 검증하도록 구글 지도 요청을 끊는다(v2375·v2380 과 같은 방식). */
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ① 홈 카드 메타 줄 간격 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      const list = cards[0] ?? null;
      const hero = document.querySelector('[data-testid="home-hero"]');
      const meta = list ? [...list.querySelectorAll('div')].find((d) => /pr-\[48px\]/.test(d.className ?? '')) ?? null : null;
      const metaCs = meta ? getComputedStyle(meta) : null;
      const spans = meta ? [...meta.children].map((el) => ({ text: (el.innerText ?? '').trim(), gap: getComputedStyle(el).columnGap, fs: getComputedStyle(el).fontSize })) : [];
      /* v23.181 ④ — 히어로 하단도 목록 카드와 같은 평문 메타 줄(mr-[100px] · leading-4). */
      const heroMeta = hero ? [...hero.querySelectorAll('span')].find((s) => /mr-\[100px\]/.test(s.className ?? '') && /곳|items|places/.test(s.innerText ?? '')) ?? null : null;
      const heroCs = heroMeta ? getComputedStyle(heroMeta) : null;
      const ex = list?.querySelector('[data-testid="plan-example-badge"]');
      const er = ex?.getBoundingClientRect();
      return {
        cards: cards.length,
        metaText: meta ? (meta.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        rowGap: metaCs ? parseFloat(metaCs.rowGap) : null,
        lineHeight: metaCs ? parseFloat(metaCs.lineHeight) : null,
        metaFs: metaCs ? parseFloat(metaCs.fontSize) : null,
        spans,
        heroLineHeight: heroCs ? parseFloat(heroCs.lineHeight) : null,
        heroFs: heroCs ? parseFloat(heroCs.fontSize) : null,
        exH: er ? Math.round(er.height) : null,
        cardH: list ? Math.round(list.getBoundingClientRect().height) : null,
        overflow: meta ? Math.round(meta.scrollWidth - meta.clientWidth) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const okHome =
      home.cards > 0 && Boolean(home.metaText) &&
      home.rowGap === 4 && home.lineHeight === 16 && home.metaFs === 12 &&
      home.spans.length >= 2 && home.spans.some((s) => s.gap === '4px') &&
      home.heroLineHeight === 16 && home.heroFs === 12 &&
      (home.overflow ?? 1) <= 1 && (home.cardH ?? 999) <= 150 && home.scrollW <= w;
    record(
      `① ${w}px — 홈 카드 메타 줄 간격(목록 gap-y 4px · line-height 16px · 아이콘 gap 4px / 히어로 line-height 16px) · 카드 h ≤ 150 · 넘침 0`,
      okHome,
      home.metaText ? `meta "${home.metaText}" rowGap=${home.rowGap} lh=${home.lineHeight} fs=${home.metaFs} spans=${home.spans.map((s) => s.gap).join('/')} · hero lh=${home.heroLineHeight} fs=${home.heroFs} · card h=${home.cardH} overflow=${home.overflow} · scrollW=${home.scrollW}` : '메타 줄 없음',
    );
    if (w === 390) await shot(p, '01-home-meta');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 게스트 저장 시트 슬림 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    };
    const more = document.querySelector('[data-testid="guest-sheet-more"]');
    const sumTitle = document.querySelector('[data-testid="guest-save-summary"] p');
    const whereBody = document.querySelector('[data-testid="guest-save-where"] p:last-child');
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      bodyText: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
      summary: box('[data-testid="guest-save-summary"]'),
      summaryTitleFs: sumTitle ? parseFloat(getComputedStyle(sumTitle).fontSize) : null,
      whereFs: whereBody ? parseFloat(getComputedStyle(whereBody).fontSize) : null,
      moreOpen: more ? more.hasAttribute('open') : null,
      where: box('[data-testid="guest-save-where"]'),
      stepsNote: box('[data-testid="guest-sheet-steps-note"]'),
      path: box('[data-testid="guest-sheet-backup-path"]'),
      next: box('[data-testid="guest-sheet-next-step"]'),
      steps: box('[data-testid="guest-sheet-steps"]'),
      backup: box('[data-testid="guest-sheet-backup"]'),
      safeCard: box('[data-testid="guest-sheet-safe-card"]'),
      restoreNoteCount: (dlg.innerText.match(/복원하면 계정에 남아요/g) ?? []).length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const closed = await readSheet();
    const okClosed =
      Boolean(closed) &&
      closed.summaryTitleFs === 13 && /임시 게스트 계정에만 저장돼요/.test(closed.summary?.text ?? '') && /사라져요/.test(closed.summary?.text ?? '') &&
      closed.moreOpen === false &&
      /자세히 보기/.test(closed.bodyText) &&
      !/어디에 저장되나요/.test(closed.bodyText) && !/이럴 때 사라져요/.test(closed.bodyText) &&
      closed.restoreNoteCount === 1 &&
      /다운로드/.test(closed.path?.text ?? '') && /마이 › '백업 파일에서 복원'/.test(closed.path?.text ?? '') &&
      closed.next === null && Boolean(closed.steps) && Boolean(closed.backup) &&
      (closed.scrollH ?? 9999) <= (closed.clientH ?? 0) + 1 && (closed.h ?? 9999) <= 743 && closed.scrollW <= w;
    record(
      `② ${w}px — 게스트 시트(닫힘): 핵심 경고 13px + '자세히 보기' 접힘(3단 설명 숨김) · 경로·단계 칩 한 줄(v23.144 · 다음 할 일 줄 0) 유지 · h ≤ 743 · 스크롤 0 · 넘침 0`,
      okClosed,
      closed ? `h=${closed.h} scroll=${closed.scrollH}/${closed.clientH} · summaryTitle fs=${closed.summaryTitleFs} "${(closed.summary?.text ?? '').slice(0, 40)}" · moreOpen=${closed.moreOpen} · 본문 포함(어디에)=${/어디에 저장되나요/.test(closed.bodyText)} · 복원문장 ${closed.restoreNoteCount}` : '시트 없음',
    );
    if (w === 390) await shot(p, '02-guest-sheet-slim');
    /* 자세히 보기 펼침 */
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const opened = await readSheet();
    const okOpen =
      Boolean(opened) && opened.moreOpen === true &&
      /어디에 저장되나요/.test(opened.bodyText) && /이럴 때 사라져요/.test(opened.bodyText) && /지금 해 두면 안전해요/.test(opened.bodyText) &&
      /임시 게스트 계정에 저장돼요/.test(opened.bodyText) && /브라우저 기록·사이트 데이터/.test(opened.bodyText) && /백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(opened.bodyText) &&
      opened.whereFs === 12 &&
      (opened.h ?? 9999) <= 743 && opened.scrollW <= w &&
      (w === 390 ? (opened.scrollH ?? 9999) <= (opened.clientH ?? 0) + 1 : true);
    record(
      `②-2 ${w}px — 게스트 시트(펼침): 자세히 보기 → 어디에/사라질 때/안전해요 12px · ①→②→③ 사실 유지 · h ≤ 743 · 넘침 0`,
      okOpen,
      opened ? `h=${opened.h} scroll=${opened.scrollH}/${opened.clientH} · where fs=${opened.whereFs} h=${opened.where?.h} · bodyLen=${opened.bodyText.length}` : '시트 없음',
    );
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(300);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ③ 페이월 수식어 감축 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1100);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; }).catch(() => undefined);
    await p.waitForTimeout(150);
    const pay = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
      const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => Math.round(li.getBoundingClientRect().height));
      return {
        pos: one('pro-positioning'),
        card: one('pro-compare-glance'),
        baseline: one('pro-free-baseline'),
        statusNow: one('pro-status-now'),
        statusLaunch: one('pro-status-launch'),
        unlocks: one('pro-pass-unlocks'),
        chip: one('pro-cta-beta-chip'),
        note: one('pro-beta-note'),
        lis,
        termsOpen: document.querySelector('[data-testid="pro-terms-accordion"]')?.hasAttribute('open') ?? null,
        ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
        money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const okPay =
      Boolean(pay.pos && pay.card && pay.baseline && pay.unlocks) &&
      pay.pos?.text === '링크 하나로 일행과 함께 — 팀 패스는 한도 없이' &&
      /* v23.95 ④ 계약 갱신 */ pay.statusNow?.text === '지금 베타 · 이 기기만' && pay.statusLaunch?.text === '출시 후 1명 결제 · 최대 10명' &&
      Math.abs((pay.statusLaunch?.top ?? 0) - (pay.statusNow?.top ?? 0)) <= 2 &&
      pay.money === 1 && (pay.card?.h ?? 999) <= 260 && pay.termsOpen === false &&
      pay.lis.length === 5 && pay.lis.slice(0, 4).every((x) => x === pay.lis[0]) && pay.lis[4] >= 18 &&
      /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') && /누르면 바로 켜져요/.test(pay.note?.text ?? '') &&
      (w === 390 ? (pay.card?.bottom ?? 9999) <= (pay.ctaTop ?? 0) : Boolean(pay.unlocks) && (pay.unlocks?.top ?? 9999) < (pay.ctaTop ?? 0)) &&
      pay.scrollW <= w;
    record(
      `③ ${w}px — 페이월: 소개 한 줄 축약(일정이에요 제거) · 상태 두 줄 · 2열 5칸 · 3,900원 1회 · 이용 안내 접힘 · 카드 ≤ 260 · 넘침 0`,
      okPay,
      pay.pos ? `"${pay.pos.text.slice(0, 46)}…" · 상태 ${pay.statusNow?.text}/${pay.statusLaunch?.text} · card h=${pay.card?.h} bottom=${pay.card?.bottom} ≤ CTA ${pay.ctaTop} · 금액 ${pay.money}회 · lis ${pay.lis.join('/')} · scrollW=${pay.scrollW}` : '페이월 없음',
    );
    if (w === 390) await shot(p, '03-paywall-trim');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  /* 이용 안내 펼침 — 약관 문구 유지 */
  const termsToggle = p.locator('[data-testid="pro-terms-accordion"] summary').first();
  if (await termsToggle.count()) {
    await termsToggle.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  const terms = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-terms-accordion"]');
    return el ? { open: el.hasAttribute('open'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() } : null;
  });
  record(
    '③-b 이용 안내 펼침 — 가격·결제·환불·청약철회·아이폰·패스 복원 문구 유지',
    Boolean(terms?.open) && /Google Play에서, 아이폰 앱은 App Store에서 결제와 환불/.test(terms?.text ?? '') && /청약철회/.test(terms?.text ?? '') && /아이폰\(사파리 홈 화면 앱\)/.test(terms?.text ?? '') && /패스 복원/.test(terms?.text ?? '') && /VAT가 포함된 금액/.test(terms?.text ?? ''),
    terms ? `open=${terms.open} · ${terms.text.length}자 · VAT=${/VAT가 포함된 금액/.test(terms.text)}` : '아코디언 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 지도 안내 배지 근거 축약 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  if (!(await p.getByTestId('map-meta-body').count())) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const readBadge = async (id) => {
    await p.getByTestId(id).click().catch(() => undefined);
    await p.waitForTimeout(350);
    return p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-badge-detail"]');
      return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(el).fontSize), h: Math.round(el.getBoundingClientRect().height) } : null;
    });
  };
  const srcDetail = await readBadge('map-badge-source');
  const etaDetail = await readBadge('map-badge-eta');
  const placeDetail = await readBadge('map-badge-place');
  const transitDetail = await readBadge('map-badge-transit');
  const mapOpen = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="map-note"]');
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    if (!note) return null;
    const nr = note.getBoundingClientRect();
    const sr = seg?.getBoundingClientRect();
    const nv = nav?.getBoundingClientRect();
    return { noteH: Math.round(nr.height), segGap: sr ? Math.round(sr.top - nr.bottom) : null, segBottom: sr ? Math.round(sr.bottom) : null, navTop: nv ? Math.round(nv.top) : null, scrollW: document.documentElement.scrollWidth };
  });
  record(
    '④ 지도 배지 근거 4종 축약 — 출처(OpenStreetMap(오픈스트리트맵)·영업시간·평점) · 이동시간(도보 시속 4km) · 장소(순서·카테고리·직선거리) · 대중교통(길안내) 사실 유지',
    srcDetail?.fs === 12 && /^(OpenStreetMap\(오픈스트리트맵\)|Google Maps\(구글맵\))/.test(srcDetail?.text ?? '') /* v23.91: 그려진 지도 제공자에 따라 OSM·Google */ && /영업시간·평점은 담기지 않아요/.test(srcDetail?.text ?? '') &&
      /도보 시속 4km/.test(etaDetail?.text ?? '') && /실제 경로와 다를 수 있어요/.test(etaDetail?.text ?? '') &&
      /방문 순서·카테고리·직선거리/.test(placeDetail?.text ?? '') && /영업시간·평점·사진은 담기지 않아요/.test(placeDetail?.text ?? '') &&
      /대중교통 경로는 계산하지 않아요/.test(transitDetail?.text ?? '') && /대중교통 길안내/.test(transitDetail?.text ?? ''),
    `출처 "${(srcDetail?.text ?? '').slice(0, 46)}…" (${srcDetail?.text?.length}자) · 이동 "${(etaDetail?.text ?? '').slice(0, 34)}" · 장소 ${placeDetail?.text?.length}자 · 대중교통 ${transitDetail?.text?.length}자`,
  );
  record(
    '④-b 지도 안내 펼침 높이 — map-note ≤ 235 · 구간 줄 바로 아래(간격 ≤ 10) · 첫 구간 칩이 하단 탭 위 · 넘침 0',
    Boolean(mapOpen) && (mapOpen?.noteH ?? 999) <= 235 && (mapOpen?.noteH ?? 0) >= 125 && (mapOpen?.segGap ?? 999) <= 10 && (mapOpen?.segGap ?? -1) >= 0 && (mapOpen?.segBottom ?? 9999) <= (mapOpen?.navTop ?? 0) && mapOpen?.scrollW <= 390,
    mapOpen ? `map-note h=${mapOpen.noteH}px · segGap=${mapOpen.segGap} · segBottom=${mapOpen.segBottom} ≤ navTop=${mapOpen.navTop} · scrollW=${mapOpen.scrollW}` : '측정 없음',
  );
  if (!inUse) await shot(p, '04-map-badges');

  /* ⑤ 빈 일정 추천 랜드마크 칩 → 토스트 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(250);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  const chipName = (await chip.innerText().catch(() => '')).replace(/^\+\s*/, '').trim();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
  const toast1 = await p.evaluate(() => {
    const nav = document.querySelector('nav.fixed');
    const nv = nav?.getBoundingClientRect();
    const els = [...document.querySelectorAll('[role="status"]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    }).filter((x) => /추가했어요/.test(x.text));
    return { toasts: els, navTop: nv ? Math.round(nv.top) : null, vh: window.innerHeight, cards: document.querySelectorAll('[data-testid="timeline-item-card"]').length, stillEmpty: Boolean(document.querySelector('[data-testid="timeline-add-first"]')) };
  }).catch(() => null);
  await shot(p, '05-landmark-toast');
  await p.waitForTimeout(3900);
  const toastGone = await p.evaluate(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  const t0 = toast1?.toasts?.[0];
  record(
    '⑤ 빈 일정 추천 랜드마크 칩 → \'Day 1에 추가했어요 · 장소\' 토스트가 헤더 아래(104px)에 보이고 3.8초 뒤 사라짐 · 항목 담김',
    Boolean(chipName) && Boolean(t0) && t0?.text === `Day 1에 추가했어요 · ${chipName}` && (t0?.top ?? -1) >= 0 && (t0?.bottom ?? 9999) <= (toast1?.navTop ?? 0) && toast1?.stillEmpty === false && toastGone === true,
    `칩 "${chipName}" · 토스트 ${t0 ? `"${t0.text}" @${t0.top}~${t0.bottom} ≤ 탭 ${toast1?.navTop}` : '없음'} · 3.8s+ 뒤 사라짐=${toastGone} · 빈 화면 사라짐=${toast1?.stillEmpty === false}`,
  );

  /* ⑥ 해외 준비물 기본팩 */
  await openPlan(p, /오사카/);
  const ckTab = p.getByTestId('plan-subtab-checklist');
  if (await ckTab.count()) {
    await ckTab.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const packBefore = await p.evaluate(() => ({
    hasPack: Boolean(document.querySelector('[data-testid="checklist-pack-overseas"]')),
    packText: (document.querySelector('[data-testid="checklist-pack-overseas"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    placeholder: document.querySelector('input[placeholder*="여권"]') ? '여권' : document.querySelector('input[placeholder*="우산"]') ? '우산' : null,
  }));
  if (await p.getByTestId('checklist-pack-overseas').count()) {
    await p.getByTestId('checklist-pack-overseas').click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const packAfter = await p.evaluate(() => ({
    toast: [...document.querySelectorAll('[role="status"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()).find((t) => /해외여행 기본팩/.test(t)) ?? null,
    items: [...document.querySelectorAll('span.min-w-0.flex-1.truncate')].map((e) => e.textContent ?? ''),
    body: document.body.innerText,
  }));
  record(
    '⑥ 해외 일정(오사카) 준비물 — 해외여행 기본팩 노출 · 1탭 담기로 여권·유심·eSIM·로밍·돼지코 어댑터가 붙는다 · 여권 예시 placeholder',
    packBefore.hasPack && /해외여행 기본팩/.test(packBefore.packText) && packBefore.placeholder === '여권' &&
      /해외여행 기본팩 \d+개를 담았어요/.test(packAfter.toast ?? '') &&
      packAfter.items.includes('여권') && packAfter.items.includes('유심·eSIM·로밍') && packAfter.items.includes('돼지코 어댑터'),
    `pack "${packBefore.packText}" · placeholder=${packBefore.placeholder} · toast "${packAfter.toast}" · items=${packAfter.items.slice(0, 10).join('/')}`,
  );
  await shot(p, '06-checklist-overseas');
  /* 국내 일정에는 없음 */
  await openPlan(p, /성수동/);
  const ckTab2 = p.getByTestId('plan-subtab-checklist');
  if (await ckTab2.count()) {
    await ckTab2.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const daily = await p.evaluate(() => ({
    hasPack: Boolean(document.querySelector('[data-testid="checklist-pack-overseas"]')),
    placeholder: document.querySelector('input[placeholder*="우산"]') ? '우산' : null,
    bodyHasYeogon: /여권/.test(document.body.innerText),
  }));
  record(
    '⑥-b 국내 일정(성수동) 준비물 — 해외여행 기본팩 없음 · 우산 예시 placeholder · 여권 문구 0',
    daily.hasPack === false && daily.placeholder === '우산' && daily.bodyHasYeogon === false,
    `hasPack=${daily.hasPack} · placeholder=${daily.placeholder} · 여권=${daily.bodyHasYeogon}`,
  );

  /* ⑥-c 해외 새 일정 빈 목록 — 기본팩 1탭 CTA */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew2 = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew2.count()) {
    await startNew2.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const osakaChip = p.getByTestId('newplan-dest-osaka');
    if (await osakaChip.count()) await osakaChip.click().catch(() => undefined);
    await p.waitForTimeout(500);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
  const ckTab3 = p.getByTestId('plan-subtab-checklist');
  if (await ckTab3.count()) {
    await ckTab3.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const emptyCta = await p.evaluate(() => ({
    empty: Boolean(document.querySelector('[data-testid="checklist-empty"]')),
    cta: Boolean(document.querySelector('[data-testid="checklist-empty-overseas-pack"]')),
    placeholder: document.querySelector('input[placeholder*="여권"]') ? '여권' : document.querySelector('input[placeholder*="우산"]') ? '우산' : null,
  }));
  if (await p.getByTestId('checklist-empty-overseas-pack').count()) {
    await p.getByTestId('checklist-empty-overseas-pack').click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const emptyAfter = await p.evaluate(() => ({
    toast: [...document.querySelectorAll('[role="status"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()).find((t) => /해외여행 기본팩/.test(t)) ?? null,
    items: [...document.querySelectorAll('span.min-w-0.flex-1.truncate')].map((e) => e.textContent ?? ''),
    empty: Boolean(document.querySelector('[data-testid="checklist-empty"]')),
  }));
  record(
    '⑥-c 해외 새 일정(오사카) 빈 준비물 — 1탭 CTA로 해외여행 기본팩 7개가 담긴다(여권·유심·eSIM·로밍·돼지코 어댑터)',
    emptyCta.empty && emptyCta.cta && emptyCta.placeholder === '여권' &&
      /해외여행 기본팩 7개를 담았어요/.test(emptyAfter.toast ?? '') && emptyAfter.items.length === 7 &&
      emptyAfter.items.includes('유심·eSIM·로밍') && emptyAfter.items.includes('돼지코 어댑터') && emptyAfter.empty === false,
    `empty=${emptyCta.empty} cta=${emptyCta.cta} placeholder=${emptyCta.placeholder} · toast "${emptyAfter.toast}" · items=${emptyAfter.items.join('/')}`,
  );
  await shot(p, '06b-checklist-empty-cta');

  /* ⑦ 버전 */
  await p.evaluate(() => { try { sessionStorage.setItem('moaplan.me.openAdvanced', '1'); } catch { /* ignore */ } }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      bodyText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

  /* ⑧ pageerror */
  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.86 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
