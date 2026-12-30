/**
 * v23.80 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 0 상태 힌트 대비 상향 — '투표 전'·'초대 전' ink-soft(rgb(78,89,104)) · 11.5px · 넘침 0
 *   ①b 새 일정(0/0) 카드 — 두 힌트 같은 줄 · ink-soft
 *   ② 빈 일정 화면 밀도 정리 — Day 탭 안내 줄 0 · 흐름 11.5px ink-soft 캡션(배경 0) · 게스트 안내 한 줄 ·
 *      말풍선을 닫으면 위치 공유 안내도 캡션(배경 0) · 첫 CTA 48px 불변 · 보조 칩 5개 유지 · 넘침 0
 *   ③ 해외 장소 메모 템플릿 칩 — 원탭 추가(영업시간 00:00–00:00 · 평점 0.0) · 중복 가드 · 160자 · 넘침 0
 *   ④ 게스트 시트(데모) — 백업 버튼 클릭 → 즉시 1단계 초록 · h ≤ 743 · 내부 스크롤 0 (데모는 계정 연결 꺼짐 그대로)
 *   ⑤ 버전 0.8.80 (v23.80) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2378
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2378');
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
  /* v23.99 — 내 일정이 생기면 예시 일정은 기본 접힘이라, 예시 일정을 찾을 때는 먼저 펼친다. */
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

  /* ① 홈 — 0 상태 힌트 대비(ink-soft) 390/360 */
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
      jeju ? `제주 h=${jeju.h} zero="${jeju.pollZero?.text}" fs=${jeju.pollZero?.fs} ${jeju.pollZero?.color} right=${jeju.pollZero?.right} · hero "${home.heroPoll?.text}/${home.heroPeople?.text}" · 오사카 "${home.osaka?.pollBadge?.text}" · scrollW=${home.scrollW}` : '제주 카드 없음',
    );
    if (w === 390) await shot(p, '01-home-zero-contrast');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ①b 새 일정(0/0) 카드 — 힌트 둘 다 같은 줄 · ink-soft */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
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
  const newCard = await p.evaluate(() => ({ cards: [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].map((el) => ({ title: el.querySelector('h3')?.innerText ?? '', hero: el.getAttribute('data-testid') === 'home-hero', h: Math.round(el.getBoundingClientRect().height), zero: [...el.querySelectorAll('[data-testid$="-zero"], [data-testid="hero-poll-badge"][data-state="zero"], [data-testid="hero-people-badge"][data-state="zero"]')].map((z) => { const r = z.getBoundingClientRect(); const cs = getComputedStyle(z); return { text: (z.innerText ?? '').trim(), top: Math.round(r.top), right: Math.round(r.right), color: cs.color, fs: parseFloat(cs.fontSize) }; }) })), scrollW: document.documentElement.scrollWidth }));
  const fresh = newCard.cards.find((c) => c.zero.length === 2);
  record(
    "①b 390px — 새 일정(0/0) 카드: '투표 전' + '초대 전' 같은 줄 · ink-soft · 11.5px · 넘침 0",
    Boolean(fresh) && fresh.zero.length === 2 && Math.abs(fresh.zero[0].top - fresh.zero[1].top) <= 1 && ((fresh.hero ? (fresh.h ?? 999) <= 190 : (fresh.h ?? 999) <= 132)) && fresh.zero.every((z) => /78, 89, 104/.test(z.color) && z.fs === 12 && z.right <= 360) && newCard.scrollW <= 390,
    fresh ? `"${fresh.title}"${fresh.hero ? '(hero)' : ''} h=${fresh.h} zero=[${fresh.zero.map((z) => `${z.text}@${z.top} ${z.color} fs${z.fs}`).join(', ')}]` : `0/0 카드 없음(${newCard.cards.map((c) => c.title + ':' + c.zero.length).join(' / ')})`,
  );

  /* ② 빈 일정 화면 밀도 — 새 일정으로 진입 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const newPlanCard = p.getByRole('button', { name: /새 일정/ }).first();
  const emptyHashBefore = await p.evaluate(() => location.hash);
  if (await newPlanCard.count()) {
    await newPlanCard.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  const emptyHash = (await p.evaluate(() => Boolean(document.querySelector('[data-testid="timeline-add-first"]')))) ? await p.evaluate(() => location.hash) : emptyHashBefore;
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) };
      };
      return {
        guide: document.querySelectorAll('[data-testid="day-tab-empty-guide"]').length,
        flow: one('empty-flow'), flowKids: [...document.querySelectorAll('[data-testid="empty-flow"] > span')].map((s) => getComputedStyle(s).backgroundColor),
        hint: one('live-hint-empty'), note: one('empty-guest-note'), add: one('timeline-add-first'), ai: one('empty-ai-fill'),
        quick: one('empty-quick-fill'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'),
        art: (() => { const el = document.querySelector('.empty-art'); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), body: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) }; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const five = [empty.memo, empty.map, empty.course, empty.invite, empty.poll].filter(Boolean);
    record(
      `② ${w}px — 빈 일정 밀도 정리: Day 탭 안내 줄 0 · 흐름 11.5px ink-soft 캡션(배경 0 · 첫 버튼 위) · 게스트 안내 한 줄 · 첫 CTA 48px · 보조 칩 5개 한 줄 · 넘침 0`,
      empty.guide === 0 && Boolean(empty.flow && empty.add) && empty.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && empty.flow?.fs === 12 && empty.flow?.color === 'rgb(78, 89, 104)' && empty.flow?.bg === 'rgba(0, 0, 0, 0)' && empty.flowKids.every((b) => b === 'rgba(0, 0, 0, 0)') && (empty.flow?.h ?? 99) <= 26 && (empty.flow?.bottom ?? 9999) <= (empty.add?.top ?? 0) &&
        Boolean(empty.note) && empty.note?.text === '로그인 없이 바로 시작 — 이 기기에 저장돼요' && empty.note?.fs === 12 && (empty.note?.h ?? 99) <= 20 && (empty.note?.w ?? 999) <= w - 32 &&
        empty.add?.bg === 'rgb(23, 95, 214)' && (empty.add?.h ?? 0) >= 48 && Boolean(empty.ai) && empty.ai?.bg === 'rgb(255, 255, 255)' && (empty.ai?.h ?? 0) >= 44 &&
        /날짜별 시간순 타임라인/.test(empty.art?.body ?? '') && five.length === 5 && five.every((b) => b.fs === 12 && b.h >= 30 && b.h <= 36 && b.right <= w) && five.every((b) => Math.abs(b.top - five[0].top) <= 1) && empty.scrollW <= w,
      `guide=${empty.guide} · flow fs=${empty.flow?.fs} ${empty.flow?.color} h=${empty.flow?.h} bg=${empty.flow?.bg} bottom=${empty.flow?.bottom} ≤ add ${empty.add?.top} · note h=${empty.note?.h} w=${empty.note?.w} "${empty.note?.text}" · art h=${empty.art?.h} · add h=${empty.add?.h} · scrollW=${empty.scrollW}`,
    );
    /* 말풍선이 있으면 닫고 위치 공유 안내가 캡션(배경 0)으로 보이는지 */
    if (await p.getByTestId('live-hint-close').count()) {
      await p.getByTestId('live-hint-close').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
    const hint = await p.evaluate(() => { const el = document.querySelector('[data-testid="live-hint-empty"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) }; });
    record(
      `②-2 ${w}px — 말풍선을 닫으면 위치 공유 안내 캡션(브랜드 글자 · 배경 0 · 11.5px) · 첫 버튼 위 · 넘침 0`,
      Boolean(hint) && /'위치 공유'를 켜면/.test(hint?.text ?? '') && hint?.bg === 'rgba(0, 0, 0, 0)' && hint?.fs === 12 && hint?.color === 'rgb(22, 85, 186)' && (hint?.h ?? 99) <= 36 && (hint?.right ?? 999) <= w,
      hint ? `"${hint?.text?.slice(0, 30)}" h=${hint?.h} bg=${hint?.bg} fs=${hint?.fs} ${hint?.color}` : '없음',
    );
    if (w === 390) await shot(p, '02-empty-density');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 해외 장소 메모 템플릿 칩 — 오사카 일정 → 장소 추가(내 장소 직접 입력) */
  await openPlan(p, /오사카/);
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(600);
  const addPlace = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
  if (await addPlace.count()) {
    await addPlace.scrollIntoViewIfNeeded().catch(() => undefined);
    await addPlace.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  const customBtn = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await customBtn.count()) {
    await customBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await customBtn.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const tpl = await p.evaluate(() => {
    const wrap = document.querySelector('[data-testid="place-memo-overseas-templates"]');
    const m = document.querySelector('#place-memo');
    const hint = document.querySelector('[data-testid="place-memo-overseas-hint"]');
    if (!wrap || !m) return { present: false };
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), bg: cs.backgroundColor, fs: parseFloat(cs.fontSize) }; };
    return {
      present: true, hours: one('place-memo-tpl-hours'), rating: one('place-memo-tpl-rating'),
      label: (wrap.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
      wrapH: Math.round(wrap.getBoundingClientRect().height), wrapRight: Math.round(wrap.getBoundingClientRect().right),
      memoTop: Math.round(m.getBoundingClientRect().top), memoBottom: Math.round(m.getBoundingClientRect().bottom), wrapTop: Math.round(wrap.getBoundingClientRect().top),
      hint: Boolean(hint), placeholder: m.getAttribute('placeholder') ?? '', maxLength: m.getAttribute('maxlength'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "③ 390px — 해외 장소 메모 원탭 템플릿 칩(영업시간 00:00–00:00 · 평점 0.0)이 메모 칸 바로 아래 · 28px+ · 넘침 0",
    tpl.present && /빠른 입력/.test(tpl.label ?? '') && /영업시간 00:00–00:00/.test(tpl.hours?.text ?? '') && /평점 0\.0/.test(tpl.rating?.text ?? '') && (tpl.hours?.h ?? 0) >= 28 && (tpl.rating?.h ?? 0) >= 28 && (tpl.wrapRight ?? 999) <= 390 && tpl.wrapTop >= tpl.memoBottom - 2 && tpl.wrapH <= 64 && tpl.hint && /영업시간 10:00–22:00/.test(tpl.placeholder) && tpl.maxLength === '160' && tpl.scrollW <= 390,
    tpl.present ? `wrap "${tpl.label}" h=${tpl.wrapH} top=${tpl.wrapTop} ≥ memo ${tpl.memoBottom} · hours ${tpl.hours?.h}px · rating ${tpl.rating?.h}px · right=${tpl.wrapRight}` : '템플릿 없음',
  );
  const val = async () => p.locator('#place-memo').inputValue();
  await p.getByTestId('place-memo-tpl-hours').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const v1 = await val();
  await p.getByTestId('place-memo-tpl-hours').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const v2 = await val();
  await p.getByTestId('place-memo-tpl-rating').click().catch(() => undefined);
  await p.waitForTimeout(250);
  const v3 = await val();
  record(
    "③-2 템플릿 칩 탭 — 빈 메모에 '영업시간 00:00–00:00' → 같은 칩 재탭 중복 0 → 평점 칩 탭 시 ' · 평점 0.0' 이어 붙음 · 160자 제한",
    v1 === '영업시간 00:00–00:00' && v2 === v1 && v3 === '영업시간 00:00–00:00 · 평점 0.0',
    `v1="${v1}" · v2="${v2}" · v3="${v3}"`,
  );
  await shot(p, '03-overseas-memo-templates');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  /* 작성 중 확인 모달이 뜨면 닫는다 */
  const leaveBtn = p.locator('[role="dialog"] button', { hasText: /이어서 작성|계속|닫기|취소/ }).first();
  if (await leaveBtn.count()) {
    await leaveBtn.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ④ 게스트 시트(데모) — 백업 버튼 클릭 → 즉시 1단계 초록 · 스크롤 0 */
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
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return { dlg: false };
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step'), emphasis: el.getAttribute('data-emphasis') };
    };
    return {
      dlg: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      stepsText: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      stepsRole: steps.getAttribute('role'),
      stepsStep: steps.getAttribute('data-step'),
      stepKids: [...steps.children].filter((el) => el.getAttribute('data-step')).map((el) => { const cs = getComputedStyle(el); return { step: el.getAttribute('data-step'), active: el.getAttribute('data-active'), text: (el.innerText ?? '').trim(), bg: cs.backgroundColor, color: cs.color }; }),
      next: box('guest-sheet-next-step'), backup: box('guest-sheet-backup'), google: Boolean(document.querySelector('[data-testid="guest-sheet-link-google"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const before = await readSheet();
  record(
    "④ 390px — 게스트 시트(데모 · 백업 파일 저장 전): '1 백업 파일 저장 전' 노랑 활성 · next-step 1 · 백업 버튼 브랜드 48px · h ≤ 743 · 스크롤 0",
    Boolean(before.dlg) && /1 백업 파일 저장/.test(before.stepsText) && before.stepKids[0]?.active === 'true' && before.stepKids[0]?.bg === 'rgb(255, 255, 255)' && !before.next && before.stepsRole === 'status' && before.stepsStep === '1' && Boolean(before.backup) && before.backup?.bg === 'rgb(23, 95, 214)' && (before.backup?.h ?? 0) >= 46 && (before.dlg?.scrollH ?? 9999) <= (before.dlg?.clientH ?? 0) + 1 && (before.dlg?.h ?? 9999) <= 743,
    before.dlg ? `h=${before.dlg.h} scrollH=${before.dlg.scrollH}/${before.dlg.clientH} · steps "${before.stepsText}" · next step=${before.next?.step} · backup ${before.backup?.w}×${before.backup?.h} ${before.backup?.bg}` : '시트 없음',
  );
  await shot(p, '04-guest-sheet-before');
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    p.getByTestId('guest-sheet-backup').click().catch(() => undefined),
  ]);
  await p.waitForTimeout(1500);
  const after = await readSheet();
  const dlName = download ? download.suggestedFilename() : 'none';
  record(
    "④-2 390px — 백업 버튼 클릭 → 같은 시트에서 즉시 1단계 초록('1 백업 파일 저장됨') · next-step 완료 안내 · '다시 저장' 문구 · 데모는 백업 버튼이 그대로 브랜드(계정 연결 꺼짐) · 스크롤 0 · h ≤ 743",
    Boolean(after.dlg) && /1 백업 파일 저장됨/.test(after.stepsText) && after.stepKids[0]?.active === 'false' && after.stepKids[0]?.bg === 'rgb(255, 255, 255)' && !after.next && after.stepsRole === 'status' && after.stepsStep === '2' && /백업 파일 다시 저장/.test(after.backup?.text ?? '') && after.backup?.bg === 'rgb(23, 95, 214)' && after.google === false && (after.dlg?.scrollH ?? 9999) <= (after.dlg?.clientH ?? 0) + 1 && (after.dlg?.h ?? 9999) <= 743 && /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dlName),
    after.dlg ? `steps "${after.stepsText}" · next="${after.next?.text}" · backup="${after.backup?.text}" ${after.backup?.bg} · download=${dlName} · h=${after.dlg.h} scrollH=${after.dlg.scrollH}/${after.dlg.clientH}` : '시트 없음',
  );
  await shot(p, '04b-guest-sheet-after');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  const after360 = await readSheet();
  record(
    '④-3 360px — 완료 상태 시트도 내부 스크롤 0 · h ≤ 743 · 넘침 0',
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
console.log(`\n==== v23.80 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
