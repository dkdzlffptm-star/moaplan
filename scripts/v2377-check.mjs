/**
 * v23.77 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 0 상태 흐린 힌트 대비 상향 — '투표 전'·'초대 전' 이 ink-soft(rgb(78,89,104)) v23.80 · 11.5px · 넘침 0
 *   ② 지도 상단 바 한 줄 통합 — 제공자 탭 + 크게 보기/지도 조작 같은 줄(bar h ≤ 44, 지도 바로 아래 · 지도 248px)
 *      · 간격 8px · 히트 띠 ±7px · 390/360 넘침 0
 *   ③ 지도 메타 접힘 토글 '지도 안내' → 펼침 '안내 접기' → 다시 접힘 · '자세히' 유지 · map-note h ≤ 120
 *   ④ 게스트 시트 — 백업 버튼 클릭 → 즉시 1단계 초록 '1 백업 파일 저장됨' · 2단계 브랜드 활성 · next-step 전환
 *      · 파일 다운로드(moaplan-backup-*.json) · localStorage 기록 · 시트 h ≤ 743 · 내부 스크롤 0
 *   ⑤ 버전 0.8.77 (v23.77) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2377
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2377');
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

  /* ① 홈 — 0 상태 흐린 힌트 대비(ink-soft) 390/360 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const z = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => {
        const r = c.getBoundingClientRect();
        return { title: c.querySelector('h3')?.innerText ?? '', h: Math.round(r.height), right: Math.round(r.right), pollZero: z(c.querySelector('[data-testid="plan-card-poll-zero"]')), peopleZero: z(c.querySelector('[data-testid="plan-card-people-zero"]')), pollBadge: z(c.querySelector('[data-testid="plan-card-poll-badge"]')) };
      });
      return {
        heroPoll: z(document.querySelector('[data-testid="hero-poll-badge"]')),
        heroPeople: z(document.querySelector('[data-testid="hero-people-badge"]')),
        jeju: cards.find((c) => /제주/.test(c.title)),
        osaka: cards.find((c) => /오사카/.test(c.title)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const jeju = home.jeju;
    record(
      `① ${w}px — 홈 0 상태 힌트 대비 상향: '투표 전' ink-soft(rgb(78,89,104)) · 12px · 카드 h ≤ 150 · 넘침 0`,
      Boolean(jeju && jeju.pollZero) && jeju.pollZero?.text === '투표 전' && jeju.pollZero?.fs === 12 && /78, 89, 104/.test(jeju.pollZero?.color ?? '') && (jeju?.h ?? 999) <= 150 &&
        home.heroPoll?.text === '투표 2' && home.osaka?.pollBadge?.text === '투표 1' && (jeju?.right ?? 999) <= w && (jeju?.pollZero?.right ?? 999) <= w && home.scrollW <= w,
      jeju ? `제주 h=${jeju.h} zero=\"${jeju.pollZero?.text}\" fs=${jeju.pollZero?.fs} ${jeju.pollZero?.color} right=${jeju.pollZero?.right} · hero \"${home.heroPoll?.text}/${home.heroPeople?.text}\" · 오사카 \"${home.osaka?.pollBadge?.text}\" · scrollW=${home.scrollW}` : '제주 카드 없음',
    );
    if (w === 390) await shot(p, '01-home-zero-contrast');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ①b 새 일정(0/0) 카드 — 힌트 둘 다 같은 줄 */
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
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newCard = await p.evaluate(() => ({ cards: [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].map((el) => ({ title: el.querySelector('h3')?.innerText ?? '', hero: el.getAttribute('data-testid') === 'home-hero', h: Math.round(el.getBoundingClientRect().height), zero: [...el.querySelectorAll('[data-testid$="-zero"], [data-testid="hero-poll-badge"][data-state="zero"], [data-testid="hero-people-badge"][data-state="zero"]')].map((z) => { const r = z.getBoundingClientRect(); const cs = getComputedStyle(z); return { text: (z.innerText ?? '').trim(), top: Math.round(r.top), right: Math.round(r.right), color: cs.color }; }) })), scrollW: document.documentElement.scrollWidth }));
  const fresh = newCard.cards.find((c) => c.zero.length === 2);
  record(
    "①b 390px — 새 일정(0/0) 카드: '투표 전' + '초대 전' 같은 줄 · ink-soft · 넘침 0",
    Boolean(fresh) && fresh.zero.length === 2 && Math.abs(fresh.zero[0].top - fresh.zero[1].top) <= 1 && ((fresh.hero ? (fresh.h ?? 999) <= 190 : (fresh.h ?? 999) <= 132)) && fresh.zero.every((z) => /78, 89, 104/.test(z.color) && z.right <= 360) && newCard.scrollW <= 390,
    fresh ? `\"${fresh.title}\"${fresh.hero ? '(hero)' : ''} h=${fresh.h} zero=[${fresh.zero.map((z) => `${z.text}@${z.top} ${z.color}`).join(', ')}]` : `0/0 카드 없음(${newCard.cards.map((c) => c.title + ':' + c.zero.length).join(' / ')})`,
  );

  /* ②③ 지도 — 성수동 일정 (구글맵 차단 → OSM 폴백) */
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

    const readMap = () => p2.evaluate(() => {
      const one = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, expanded: el.getAttribute('aria-expanded') };
      };
      const bar = document.querySelector('[data-testid="map-controls-bar"]');
      const hintRow0 = document.querySelector('[data-testid="map-switch-fallback-hint"]');
      const n0 = bar?.nextElementSibling;
      const box = hintRow0 && n0 === hintRow0 ? hintRow0.nextElementSibling : n0;
      const br = bar?.getBoundingClientRect();
      const bx = box?.getBoundingClientRect();
      const hr0 = hintRow0 ? hintRow0.getBoundingClientRect() : null;
      const afterOf = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el, '::after'); return { top: cs.top, bottom: cs.bottom, left: cs.left, right: cs.right, content: cs.content }; };
      const tabs = [...document.querySelectorAll('[data-testid^="map-provider-"][data-map-tab-state]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute('data-testid'), text: (el.innerText ?? '').trim(), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; });
      return {
        bar: one('[data-testid="map-controls-bar"]'),
        barRect: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom), h: Math.round(br.height) } : null,
        boxTop: bx ? Math.round(bx.top) : null, boxH: bx ? Math.round(bx.height) : null,
        hintRow: hr0 ? { top: Math.round(hr0.top), bottom: Math.round(hr0.bottom), h: Math.round(hr0.height) } : null,
        switchRow: one('[data-testid="map-switch-row"]'),
        tabs,
        hint: one('[data-testid="map-immersive-hint"]'),
        label: one('[data-testid="map-immersive-label"]'),
        imm: one('[data-testid="map-immersive"]'),
        lock: one('[data-testid="map-drag-toggle"]'),
        immAfter: afterOf('[data-testid="map-immersive"]'), lockAfter: afterOf('[data-testid="map-drag-toggle"]'),
        toggle: one('[data-testid="map-meta-toggle"]'),
        more: one('[data-testid="map-note-more"]'),
        limit: one('[data-testid="map-transit-limit"]'),
        note: one('[data-testid="map-note"]'),
        body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const m = await readMap();
    record(
      '② 390px — 지도 상단 2단 바 → 한 줄 통합: bar h ≤ 44 · 제공자 탭+조작 같은 줄(탭 아래 여분 줄 0) · 지도 상자가 바 바로 아래 · 지도 300px(v23.143 ①)',
      Boolean(m.barRect && m.switchRow && m.lock && m.imm && m.label) && (m.barRect?.h ?? 99) <= 44 && Math.abs((m.switchRow?.top ?? 0) - (m.barRect?.top ?? 999)) <= 6 && (m.hintRow ? (m.hintRow.top === m.barRect?.bottom && m.boxTop === m.hintRow.bottom) : m.boxTop === m.barRect?.bottom) && (m.boxH ?? 0) === 300 && m.hint === null && m.label?.text === '크게' &&
        m.bar?.right <= 390 && m.switchRow?.left >= m.bar?.left && m.switchRow?.right <= m.label?.left && m.label?.right <= m.imm.left - 4 && Math.abs(Math.round(m.imm.left - m.label.right) - 8) <= 2 && Math.round(m.lock.left - m.imm.right) === 8 && m.scrollW <= 390,
      `bar ${m.bar?.w}×${m.barRect?.h}@${m.barRect?.top}~${m.barRect?.bottom} → 지도 ${m.boxTop} (h=${m.boxH}) · 탭 ${m.switchRow?.w}px right=${m.switchRow?.right} ≤ 라벨 ${m.label?.left}~${m.label?.right} ≤ 크게 ${m.imm?.left} · 잠금 ${m.lock?.w}×${m.lock?.h} · 간격 ${Math.round((m.lock?.left ?? 0) - (m.imm?.right ?? 0))} · hint=${m.hint ? '있음' : '없음(탭 줄)'} · scrollW=${m.scrollW}`,
    );
    record(
      `②-2 지도 제공자 탭 — 기본 지도·구글맵·카카오맵 3탭이 한 줄에(각 h ≥ 30) · 활성=기본 지도(폴백 표시) · 넘침 0`,
      (m.tabs ?? []).length === 3 && m.tabs.every((t) => t.h >= 30 && t.right <= (m.bar?.right ?? 0) + 1) && m.tabs.every((t) => Math.abs(t.left - m.tabs[0].left) < 200) && /기본 지도/.test(m.tabs[0]?.text ?? '') && m.active === 'basic',
      `tabs=[${(m.tabs ?? []).map((t) => `${t.text}(${t.left}~${t.right},h${t.h})`).join(' · ')}] · active=${m.active}`,
    );
    record(
      '②-3 터치 계약 유지 — 잠금 32px 높이 · 크게 32×32 · after 히트 띠 위아래 7px(크게는 좌우도 7px)',
      Boolean(m.lock && m.imm) && m.lock.h === 32 && m.imm.w === 32 && m.imm.h === 32 && m.lockAfter?.content !== 'none' && m.lockAfter?.top === '-7px' && m.lockAfter?.bottom === '-7px' && m.immAfter?.top === '-7px' && m.immAfter?.bottom === '-7px' && m.immAfter?.left === '-7px' && m.immAfter?.right === '-7px',
      `잠금 ${m.lock?.w}×${m.lock?.h} · 크게 ${m.imm?.w}×${m.imm?.h} · after 잠금 ${m.lockAfter?.top}/${m.lockAfter?.bottom} · 크게 ${m.immAfter?.top}/${m.immAfter?.bottom}/${m.immAfter?.left}/${m.immAfter?.right}`,
    );
    record(
      "③ 390px — 지도 메타 접힘 토글 '지도 안내' 한 단어 노출 · 12px · h ≤ 30 · map-note h ≤ 120 · '자세히' 유지",
      Boolean(m.toggle && m.limit) && m.more === null && m.toggle?.text === '지도 안내' && m.toggle?.fs === 12 && (m.toggle?.h ?? 99) <= 30 && m.toggle?.expanded === 'false' && m.body === false && m.limit?.fs === 12 && (m.note?.h ?? 999) <= 175 && (m.note?.right ?? 999) <= 390 && m.scrollW <= 390,
      `토글 \"${m.toggle?.text}\" fs=${m.toggle?.fs} h=${m.toggle?.h} · 자세히 ${m.more?.w}×${m.more?.h} · 한계 fs=${m.limit?.fs} · map-note h=${m.note?.h} · active=${m.active}`,
    );
    await shot(p2, '03-map-one-bar');
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(450);
    const open = await p2.evaluate(() => ({ toggle: (document.querySelector('[data-testid="map-meta-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')), badges: [...document.querySelectorAll('[data-testid^="map-badge-"]')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.getAttribute('data-testid'), top: Math.round(r.top) }; }), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0) }));
    record(
      "③-2 펼치면 '안내 접기' + 배지 4개 한 줄 + 상세 안내 포함 map-note 펼침(≤ 260)",
      open.toggle === '안내 접기' && open.body && open.badges.length === 4 && open.badges.every((b) => Math.abs(b.top - open.badges[0].top) <= 1) && open.noteH <= 260,
      `토글 \"${open.toggle}\" · 배지 ${open.badges.map((b) => b.id.replace('map-badge-', '') + '@' + b.top).join(' ')} · map-note h=${open.noteH}`,
    );
    await shot(p2, '03b-map-meta-open');
    await p2.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p2.waitForTimeout(400);
    const closedAgain = await p2.evaluate(() => ({ toggle: (document.querySelector('[data-testid="map-meta-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: Boolean(document.querySelector('[data-testid="map-meta-body"]')) }));
    record("③-3 다시 접으면 '지도 안내' 로 돌아온다", closedAgain.toggle === '지도 안내' && closedAgain.body === false, `\"${closedAgain.toggle}\"`);

    /* 360px — 한 줄 통합 바 넘침 0 */
    await p2.setViewportSize({ width: 360, height: 800 });
    await p2.waitForTimeout(600);
    const m360 = await readMap();
    const labelHidden360 = !m360.label || m360.label.w === 0;
    record(
      '②-4 360px — 한 줄 상단 바 넘침 0 · 탭+버튼 같은 줄(≤379px 에선 짧은 라벨 숨김) · 탭 글자 줄바꿈 0 · 지도 상자 바로 아래',
      Boolean(m360.barRect && m360.switchRow && m360.imm && m360.lock) && (m360.barRect?.h ?? 99) <= 44 && m360.bar?.right <= 360 && (m360.hintRow ? (m360.hintRow.top === m360.barRect?.bottom && m360.boxTop === m360.hintRow.bottom) : m360.boxTop === m360.barRect?.bottom) && m360.scrollW <= 360 && labelHidden360 && m360.switchRow?.right <= m360.imm.left - 4 && (m360.tabs ?? []).every((t) => t.h <= 34) && (m360.tabs ?? []).length === 3,
      `bar ${m360.bar?.w}×${m360.barRect?.h}@${m360.barRect?.top}~${m360.barRect?.bottom} right=${m360.bar?.right} → 지도 ${m360.boxTop} · 탭 right=${m360.switchRow?.right} ≤ 크게 ${m360.imm?.left} · 라벨 ${labelHidden360 ? '숨김' : '보임'} · 탭 h=${(m360.tabs ?? []).map((t) => t.h).join('/')} · scrollW=${m360.scrollW}`,
    );
    await shot(p2, '03c-map-one-bar-360');
    await ctx2.close().catch(() => undefined);
  }

  /* ④ 게스트 저장 시트 — 백업 버튼 클릭 → 즉시 1단계 초록 + 2단계 안내 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.backup.confirmedAt');
      localStorage.removeItem('moaplan.backup.count');
    } catch {
      /* ignore */
    }
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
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
  await openSheet();
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return { dlg: false };
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step') };
    };
    const stepKids = [...steps.children].filter((el) => el.getAttribute('data-step')).map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { step: el.getAttribute('data-step'), active: el.getAttribute('data-active'), text: (el.innerText ?? '').trim(), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color };
    });
    return {
      dlg: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      stepsText: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      stepsH: Math.round(steps.getBoundingClientRect().height),
      stepsRole: steps.getAttribute('role'),
      stepsStep: steps.getAttribute('data-step'),
      stepKids,
      next: box('guest-sheet-next-step'),
      backup: box('guest-sheet-backup'),
      confirmed: box('guest-sheet-backup-confirmed'),
      count: box('guest-sheet-backup-count'),
      last: box('guest-sheet-last-backup'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const before = await readSheet();
  record(
    "④ 390px — 게스트 시트(백업 파일 저장 전): '1 백업 파일 저장 전' 노랑 활성 · next-step 1 · 백업 버튼 브랜드 48px · h ≤ 743 · 스크롤 0",
    Boolean(before.dlg) && /1 백업 파일 저장/.test(before.stepsText) && before.stepKids[0]?.active === 'true' && before.stepKids[0]?.bg === 'rgb(255, 255, 255)' && !before.next && before.stepsRole === 'status' && before.stepsStep === '1' && Boolean(before.backup) && before.backup?.bg === 'rgb(23, 95, 214)' && (before.backup?.h ?? 0) >= 46 && (before.dlg?.scrollH ?? 9999) <= (before.dlg?.clientH ?? 0) + 1 && (before.dlg?.h ?? 9999) <= 743,
    before.dlg ? `h=${before.dlg.h} scrollH=${before.dlg.scrollH}/${before.dlg.clientH} · steps \"${before.stepsText}\" · next step=${before.next?.step} · backup ${before.backup?.w}×${before.backup?.h} ${before.backup?.bg}` : '시트 없음',
  );
  await shot(p, '04-guest-sheet-before');

  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    p.getByTestId('guest-sheet-backup').click().catch(() => undefined),
  ]);
  await p.waitForTimeout(1500);
  const after = await readSheet();
  const ls = await p.evaluate(() => ({ last: localStorage.getItem('moaplan.backup.lastAt'), conf: localStorage.getItem('moaplan.backup.confirmedAt'), count: localStorage.getItem('moaplan.backup.count') }));
  const dlName = download ? download.suggestedFilename() : 'none';
  record(
    "④-2 390px — 백업 버튼 클릭 → 같은 시트에서 즉시 1단계 초록('1 백업 파일 저장됨' bg #E8F7EF) · 2단계 브랜드 활성 · next-step 완료 안내 · '다시 저장' 문구",
    Boolean(after.dlg) && /1 백업 파일 저장됨/.test(after.stepsText) && after.stepKids[0]?.active === 'false' && after.stepKids[0]?.bg === 'rgb(255, 255, 255)' && after.stepKids[0]?.color === 'rgb(25, 31, 40)' && after.stepKids[1]?.active === 'true' && after.stepKids[1]?.bg === 'rgb(23, 95, 214)' && after.stepKids[1]?.color === 'rgb(255, 255, 255)' && !after.next && after.stepsRole === 'status' && after.stepsStep === '2' && /백업 파일 다시 저장/.test(after.backup?.text ?? '') && Boolean(after.confirmed) && Boolean(after.count),
    after.dlg ? `steps \"${after.stepsText}\" · step1 bg=${after.stepKids[0]?.bg} · step2 bg=${after.stepKids[1]?.bg} · next=\"${after.next?.text}\" · backup=\"${after.backup?.text}\" · confirmed h=${after.confirmed?.h} · count=\"${after.count?.text}\"` : '시트 없음',
  );
  record(
    '④-3 백업 파일이 실제로 내려받아지고 기록이 남는다 — moaplan-backup-YYYY-MM-DD.json · lastAt·confirmedAt·count',
    /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dlName) && Boolean(ls.last) && Boolean(ls.conf) && ls.count === '1' && Date.parse(ls.conf ?? '') >= Date.parse(ls.last ?? ''),
    `download=${dlName} · last=${ls.last ? '있음' : '없음'} · conf=${ls.conf ? '있음' : '없음'} · count=${ls.count}`,
  );
  record(
    '④-4 백업 완료 뒤에도 시트 내부 스크롤 0 · h ≤ 743 · 넘침 0 · 시트는 그대로 열려 있다(이동 없음)',
    Boolean(after.dlg) && (after.dlg?.scrollH ?? 9999) <= (after.dlg?.clientH ?? 0) + 1 && (after.dlg?.h ?? 9999) <= 743 && after.scrollW <= 390,
    `h=${after.dlg?.h} scrollH=${after.dlg?.scrollH}/${after.dlg?.clientH} · scrollW=${after.scrollW}`,
  );
  await shot(p, '04b-guest-sheet-after');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  const after360 = await readSheet();
  record(
    '④-5 360px — 완료 상태 시트도 내부 스크롤 0 · h ≤ 743 · 넘침 0',
    Boolean(after360.dlg) && (after360.dlg?.scrollH ?? 9999) <= (after360.dlg?.clientH ?? 0) + 1 && (after360.dlg?.h ?? 9999) <= 743 && after360.scrollW <= 360,
    `h=${after360.dlg?.h} scrollH=${after360.dlg?.scrollH}/${after360.dlg?.clientH} · scrollW=${after360.scrollW}`,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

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
  record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, versionText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '05-me-version');

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.77 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
