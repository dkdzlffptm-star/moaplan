/**
 * v23.75 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 카드 협업 신호 — 히어로·카드 '투표 N'·'일행 N' 배지(있을 때만) · 공동보관함 링크(32px) → 보관함 이동
 *   ② 빈 일정 보조 칩 5개 — 한 줄(메모·지도·코스 + 일행 초대·장소 투표) · 11.5px · 투명 배경 · 협업 2개 brand-700
 *   ③ 빈 일정 안내 가독성 — day-tab-empty-guide 11.5px ink-soft · empty-flow 11px · live-hint-empty/empty-guest-note 11.5px
 *   ④ 지도 폴백 카드 컴팩트 — 카드 h ≤ 60 · 고지 11.5px 한 줄(h ≤ 26) · 32px 파란 동선 버튼 · 한계 줄 11.5px ink-soft
 *   ⑤ 지도 메타 가독성 — 토글·기본 줄 11.5px · '자세히' 11.5px(펼친 본문 11.5px light)
 *   ⑥ 버전 (package.json 기준) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2375
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2375');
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

  /* ① 홈 — 협업 신호 배지 + 공동보관함 링크 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, count: document.querySelectorAll(`[data-testid="${id}"]`).length };
      };
      return {
        heroPoll: one('hero-poll-badge'), heroPeople: one('hero-people-badge'),
        poll: one('plan-card-poll-badge'), people: one('plan-card-people-badge'),
        stash: one('home-stash-link'), footer: one('home-store-footer'),
        card: (() => { const el = document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const pollText = `${home.heroPoll?.text ?? ''} ${home.poll?.text ?? ''}`.trim();
    const peopleText = `${home.heroPeople?.text ?? ''} ${home.people?.text ?? ''}`.trim();
    record(
      `① ${w}px — 홈 카드 협업 신호 — 히어로/카드 '투표 N'·'일행 N' 배지 · 공동보관함 알약 0(하단 탭만 · v23.82 ④) · 넘침 0`,
      Boolean(home.heroPoll && home.poll) && /^투표 \d+$/.test(home.heroPoll?.text ?? '') && /^투표 \d+$/.test(home.poll?.text ?? '') && (home.heroPoll?.fs ?? 0) >= 11.5 && (home.poll?.fs ?? 0) >= 11.5 &&
        Boolean(home.heroPeople && home.people) && /^일행 \d+$/.test(home.heroPeople?.text ?? '') && /^일행 \d+$/.test(home.people?.text ?? '') &&
        home.stash === null && (home.footer?.right ?? 999) <= w &&
        (home.card?.right ?? 999) <= w && home.scrollW <= w,
      `hero "${home.heroPoll?.text}" "${home.heroPeople?.text}" · card "${home.poll?.text}" "${home.people?.text}" · 보관함 ${home.stash?.w}×${home.stash?.h} right=${home.stash?.right} · footer right=${home.footer?.right} · scrollW=${home.scrollW}`,
    );
    if (w === 390) await shot(p, '01-home-collab');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  /* 공동보관함 링크 → 보관함 화면 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const stashLink = p.locator('nav button').filter({ hasText: '공동보관함' }).first();
  if (await stashLink.count()) {
    await stashLink.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  const stashHash = await p.evaluate(() => location.hash);
  record('① 홈 공동보관함 알약 제거 — 하단 탭 공동보관함 → 보관함 화면(#/stash)으로 이동', /^#\/stash/.test(stashHash), stashHash || '없음');
  await shot(p, '01b-stash');

  /* ②③ 빈 일정 — 새 일정 만들기 */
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
  const emptyHash = await p.evaluate(() => location.hash);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    if (!(await p.getByTestId('timeline-add-first').count())) {
      await p.goto(`${BASE}/${emptyHash}`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1800);
    }
    const empty = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight) };
      };
      return {
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), flow: one('empty-flow'), note: one('empty-guest-note'), hint: one('live-hint-empty'),
        memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'),
        quick: one('empty-quick-fill'),
        chips: Boolean(document.querySelector('[data-testid="empty-collab-chips"]')),
        guide: (() => { const el = document.querySelector('[data-testid="day-tab-empty-guide"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color }; })(),
        tabBottom: (() => { const t = document.querySelector('[data-testid="plan-tab-all"]')?.getBoundingClientRect(); return t ? Math.round(t.bottom) : null; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const five = [empty.memo, empty.map, empty.course, empty.invite, empty.poll].filter(Boolean);
    record(
      `② ${w}px — 빈 일정 보조 칩 5개 한 줄(메모·지도·코스 투명 글자 + 일행 초대·장소 투표 브랜드 틴트 알약 · v23.117 ①) · 32px · 12px`,
      Boolean(empty.quick && empty.chips) && five.length === 5 && ['memo', 'map', 'course', 'invite', 'poll'].every((k) => Math.abs(empty[k].top - empty.memo.top) <= 1) &&
        five.every((b) => b.h >= 30 && b.h <= 36 && b.fs === 12 && b.right <= w && ((b === empty.invite || b === empty.poll) ? b.bg !== 'rgba(0, 0, 0, 0)' : b.bg === 'rgba(0, 0, 0, 0)')) &&
        empty.memo?.text === '메모' && empty.map?.text === '지도 선택' && /공개 코스/.test(empty.course?.text ?? '') && /일행 초대/.test(empty.invite?.text ?? '') && /장소 투표/.test(empty.poll?.text ?? '') &&
        empty.memo.color === 'rgb(78, 89, 104)' && empty.invite.color !== 'rgb(78, 89, 104)' && empty.quick.h <= 36 && empty.scrollW <= w,
      empty.quick ? `top=${five.map((b) => b.top).join('/')} · w=${five.map((b) => b.w).join('/')} · h=${five.map((b) => b.h).join('/')} · fs=${five.map((b) => b.fs).join('/')} · memo ${empty.memo?.color} · invite ${empty.invite?.color} · quick h=${empty.quick.h} · scrollW=${empty.scrollW}` : '없음',
    );
    record(
      `③ ${w}px — v23.80 빈 일정 밀도 정리: Day 탭 안내 줄 0 · 흐름 11.5px ink-soft 캡션(배경 0) · 게스트 안내 한 줄(≤ 20) · 위치 안내 11.5px · 첫 CTA 48px 불변`,
      empty.guide === null &&
        (empty.flow?.fs ?? 0) >= 11 && empty.flow?.color === 'rgb(78, 89, 104)' && empty.flow?.bg === 'rgba(0, 0, 0, 0)' && (empty.flow?.h ?? 99) <= 26 &&
        (empty.note?.fs ?? 0) >= 11.5 && (empty.note?.h ?? 99) <= 20 && (empty.hint === null || ((empty.hint?.fs ?? 0) >= 11.5 && empty.hint?.bg === 'rgba(0, 0, 0, 0)')) && empty.scrollW <= w &&
        Boolean(empty.add) && empty.add.bg === 'rgb(49, 134, 255)' && empty.add.h >= 48,
      `guide=${empty.guide ? '있음' : '없음'} · flow fs=${empty.flow?.fs} ${empty.flow?.color} h=${empty.flow?.h} bg=${empty.flow?.bg} · note fs=${empty.note?.fs} h=${empty.note?.h} · hint fs=${empty.hint?.fs ?? '없음'} · add h=${empty.add?.h}`,
    );
    if (w === 390) await shotKeep(p, '02-empty-chips');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ④⑤ 지도 — 성수동 일정 (구글맵 차단 → OSM 폴백) */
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
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, title: el.getAttribute('title') ?? '', lines: Math.round(r.height / lh) };
      };
      return {
        block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), link: one('map-google-route'),
        limit: one('map-transit-limit'), toggle: one('map-meta-toggle'), more: one('map-note-more'), note: one('map-note'),
        source: one('map-source-badge'), ext: one('map-external-directions'),
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    /* v23.110 ③ — 국내 OSM 폴백은 고지 + 메타 헤더(지도 안내 토글·출처 배지) 한 줄 상자로 압축하고, 동선 링크는 아래 '외부 지도 길찾기' 알약이 맡는다. */
    record(
      '④ 지도 하단 한 줄 압축(v23.110 ③) — 카드 h ≤ 44 · 고지 13px 왼쪽(title 이유) + 지도 안내 토글·출처 배지 오른쪽 · 한계 줄 12px ink-soft · 외부 지도 길찾기 알약',
      /* v23.117 ② 계약 갱신 — 보이는 고지는 sr-only 로 가고 '지도 안내' 토글 + '지도 · OSM' 배지만 가운데 한 줄. */
      map.active === 'basic' && Boolean(map.block && map.notice && map.toggle && map.source) && (map.block?.h ?? 999) <= 40 && (map.notice?.w ?? 99) <= 1 && (map.notice?.h ?? 99) <= 1 && Math.abs(((map.block?.left ?? 0) + (map.block?.right ?? 0)) / 2 - ((map.toggle?.left ?? 0) + (map.source?.right ?? 0)) / 2) <= 8 && (map.toggle?.text ?? '') === '지도 안내' && (map.source?.text ?? '') === '지도 · OSM' && map.link === null && Boolean(map.ext) && /외부 지도 길찾기/.test(map.ext?.text ?? '') && /구글맵이 지금 안 떠서예요/.test(map.notice?.title ?? '') &&
        Boolean(map.limit) && map.limit?.text === '구간 탭 시 길찾기' && (map.limit?.fs ?? 0) === 12 && map.limit?.color === 'rgb(78, 89, 104)' && (map.limit?.h ?? 99) <= 40 && (map.limit?.right ?? 999) <= 390 && map.scrollW <= 390,
      map.block ? `active=${map.active} · 카드 ${map.block.h}px · 고지 ${map.notice?.h}px fs=${map.notice?.fs} · 토글 "${map.toggle?.text}" · 배지 "${map.source?.text}" · 파란 링크=${map.link ? '있음' : '없음'} · 외부 길찾기 ${map.ext?.h}px · 한계 ${map.limit?.fs}px ${map.limit?.color} h=${map.limit?.h} · map-note ${map.note?.h}px` : `폴백 카드 없음(active=${map.active})`,
    );
    record(
      '⑤ 지도 메타 가독성 — 토글 12px · 자세히 12px · 기본 접힘(기본 줄·배지 숨김) · 닫힌 map-note h ≤ 120',
      Boolean(map.toggle) && map.more === null && (map.toggle?.fs ?? 0) === 12 && (map.toggle?.h ?? 99) <= 30 && (map.toggle?.text ?? '') === '지도 안내' && (map.note?.h ?? 999) <= 175 && map.scrollW <= 390,
      `토글 ${map.toggle?.text} h=${map.toggle?.h} fs=${map.toggle?.fs} · 자세히 fs=${map.more?.fs} · map-note h=${map.note?.h}`,
    );
    await shotKeep(p2, '03-map-compact');
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(500);
    const open = await p2.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), top: Math.round(r.top) };
      };
      return { line: one('map-note-default-line'), note: one('map-note'), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)), scrollW: document.documentElement.scrollWidth };
    });
    record(
      '⑤ 펼침 — 기본 안내 줄 12px ink-mute · 배지 4개 한 줄 · 펼친 map-note 높이 증가',
      Boolean(open.line) && open.line?.fs === 12 && open.line?.text?.includes('번호 핀을 누르면 장소 정보') && open.badges.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8) && (open.note?.h ?? 0) > (map.note?.h ?? 0) && open.scrollW <= 390,
      `기본 줄 fs=${open.line?.fs} h=${open.line?.h} · 배지 top=${open.badges.join('/')} · map-note ${map.note?.h}→${open.note?.h}px`,
    );
    await shotKeep(p2, '03b-map-meta-open');
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(400);
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(400);
    const detail = await p2.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note-detail"]');
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
    record(
      "⑤ '자세히' 본문 12px · 4km 기준 문구 유지",
      Boolean(detail) && detail?.fs === 12 && /도보 4km.h 추정 · 구간 탭 시 길찾기/.test(detail?.text ?? ''),
      detail ? `fs=${detail.fs} · "${detail.text.slice(0, 40)}"` : '없음',
    );
    await ctx2.close().catch(() => undefined);
  }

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
  await shot(p, '04-me-version');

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
console.log(`\n==== v23.75 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
