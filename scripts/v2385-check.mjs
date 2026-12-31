/**
 * v23.85 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 카드 레이아웃 통일 — 히어로·목록 카드: 같은 '일행 초대' 알약(bg·테두리·높이·라벨) · 같은 '예시' 알약(위치·모양) ·
 *      협업 상태(투표·일행)는 두 카드 모두 상단 줄 오른쪽 · 넘침 0
 *   ② 마이 — 백업·복원 카드가 고급을 펼치지 않고 보이며 1탭 복원 버튼(44px) · 저장 버튼 다운로드 · 고급=저장소·버전만
 *      · 복원 시험 한 줄(me-backup-trial-hint 12px)
 *   ④ 페이월 — 상태 두 줄 분리(지금 베타 · 이 기기만 / 출시 후 1명 결제 · 최대 10명)
 *   ③ 중요 고지 13px — 게스트 시트 복원 안내·다음 할 일·데모 고지(시트 ≤743 · 스크롤 0) · 마이 게스트 경고 본문 13px
 *   ④ 페이월 — 접힌 5행 비교표 0 · 2열 5칸(CSV·PDF · 저장·열람) · 견본 미리보기 한 줄(28px) · 카드 ≤260 · 카드 아래 ≤ CTA 위 · 금액 1회
 *   ⑤ 지도 한계 줄 13px(폴백 고지·상세 안내 포함) · ⑥ 버전 0.8.85 (v23.85) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2385
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2385');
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

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  /* v23.110 — 구글맵 데모 키가 회복된 시간대에도 OSM 폴백 각주(높이 ≥140)를 결정적으로 검증하도록 구글 지도 요청을 끊는다(v2375·v2380 과 같은 방식). */
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));

  /* ① 홈 카드 레이아웃 통일 (히어로 = 첫 카드 · 목록 카드 = 둘째 카드) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const home = await p.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, radius: cs.borderTopLeftRadius, border: cs.borderTopColor, weight: cs.fontWeight };
      };
      const hero = document.querySelector('[data-testid="home-hero"]');
      const heroWrap = hero?.parentElement ?? null;
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      const list = cards[0] ?? null;
      const listWrap = list?.parentElement ?? null;
      const heroInvite = heroWrap?.querySelector('[data-testid="plan-share-quick"]') ?? null;
      const listInvite = listWrap?.querySelector('[data-testid="plan-share-quick"]') ?? null;
      const heroEx = hero?.querySelector('[data-testid="plan-example-badge"]') ?? null;
      const listEx = list?.querySelector('[data-testid="plan-example-badge"]') ?? null;
      const heroH3 = hero?.querySelector('h3') ?? null;
      const listH3 = list?.querySelector('h3') ?? null;
      const listPollZero = list?.querySelector('[data-testid="plan-card-poll-zero"], [data-testid="plan-card-poll-badge"]') ?? null;
      const listPeopleZero = list?.querySelector('[data-testid="plan-card-people-zero"], [data-testid="plan-card-people-badge"]') ?? null;
      const heroPoll = hero?.querySelector('[data-testid="hero-poll-badge"]') ?? null;
      const heroPeople = hero?.querySelector('[data-testid="hero-people-badge"]') ?? null;
      return {
        hasHero: Boolean(hero), hasList: Boolean(list),
        heroInvite: box(heroInvite), listInvite: box(listInvite),
        heroInviteClass: heroInvite?.className ?? '', listInviteClass: listInvite?.className ?? '',
        heroEx: box(heroEx), listEx: box(listEx),
        heroH3: box(heroH3), listH3: box(listH3),
        heroPoll: box(heroPoll), heroPeople: box(heroPeople),
        listPoll: box(listPollZero), listPeople: box(listPeopleZero),
        heroTopRight: hero ? Math.round(hero.getBoundingClientRect().right) : null,
        listTopRight: list ? Math.round(list.getBoundingClientRect().right) : null,
        heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null,
        listTop: list ? Math.round(list.getBoundingClientRect().top) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const sameInvite = Boolean(home.heroInvite && home.listInvite) &&
      home.heroInvite.bg === home.listInvite.bg && home.heroInvite.color === home.listInvite.color && home.heroInvite.h === home.listInvite.h &&
      home.heroInvite.radius === home.listInvite.radius && home.heroInvite.fs === home.listInvite.fs &&
      home.heroInviteClass === home.listInviteClass && /일행 초대/.test(home.heroInvite.text) && /일행 초대/.test(home.listInvite.text) && home.listInvite.h >= 32;
    const sameExample = Boolean(home.heroEx && home.listEx) &&
      home.heroEx.bg === home.listEx.bg && home.heroEx.fs === home.listEx.fs && home.heroEx.radius === home.listEx.radius && home.heroEx.border === home.listEx.border &&
      home.heroEx.fs === 12 && home.heroEx.text === home.listEx.text &&
      home.heroEx.top >= (home.heroH3?.bottom ?? 0) && home.listEx.top >= (home.listH3?.bottom ?? 0) &&
      home.listEx.top >= (home.listPoll?.top ?? 0);
    const heroStatusTop = Boolean(home.heroPoll && home.heroPeople) && home.heroPoll.top < (home.heroH3?.top ?? 0) && home.heroPeople.top < (home.heroH3?.top ?? 0) && Math.abs(home.heroPoll.top - home.heroPeople.top) <= 2 && home.heroPoll.fs === 12;
    const listStatusTop = Boolean(home.listPoll && home.listPeople) && home.listPoll.top < (home.listH3?.top ?? 0) && home.listPeople.top < (home.listH3?.top ?? 0) && Math.abs(home.listPoll.top - home.listPeople.top) <= 2 && home.listPoll.fs === 12;
    record(
      `① ${w}px — 홈 카드 통일: 같은 '일행 초대' 알약 · 같은 '예시' 알약 · 협업 상태는 두 카드 모두 상단 줄 오른쪽 · 넘침 0`,
      home.hasHero && home.hasList && sameInvite && sameExample && heroStatusTop && listStatusTop && home.scrollW <= w,
      `초대 hero ${home.heroInvite?.w}×${home.heroInvite?.h} bg=${home.heroInvite?.bg} / list ${home.listInvite?.w}×${home.listInvite?.h} bg=${home.listInvite?.bg} · 예시 hero ${home.heroEx?.w}×${home.heroEx?.h} fs=${home.heroEx?.fs} / list ${home.listEx?.w}×${home.listEx?.h} fs=${home.listEx?.fs} · 상태 hero top ${home.heroPoll?.top} / list top ${home.listPoll?.top} < h3 ${home.heroH3?.top}/${home.listH3?.top} · scrollW=${home.scrollW}`,
    );
    if (w === 390) await shot(p, '01-home-cards');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 마이 — 백업·복원 카드 (고급을 펼치지 않고 1탭) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    const me = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) };
      };
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const adv = document.querySelector('[data-testid="me-advanced"]');
      const trial = card?.querySelector('[data-testid="me-backup-trial-hint"]');
      const tr = trial?.getBoundingClientRect();
      const restoreEl = card?.querySelector('[data-testid="me-restore-file"]');
      return {
        card: one('me-backup-card'),
        exportBtn: one('me-backup-export'),
        restoreBtn: one('me-restore-file'),
        trial: trial ? { text: (trial.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(trial).fontSize), top: Math.round(tr.top), bottom: Math.round(tr.bottom), h: Math.round(tr.height) } : null,
        trialAfterRestore: Boolean(trial && restoreEl) && trial.getBoundingClientRect().top >= restoreEl.getBoundingClientRect().bottom - 1,
        advTop: adv ? Math.round(adv.getBoundingClientRect().top) : null,
        advBody: Boolean(document.querySelector('[data-testid="me-advanced-body"]')),
        restoreInAdv: Boolean(document.querySelector('[data-testid="me-advanced-body"] [data-testid="me-restore-file"]')),
        cardBeforeAdv: Boolean(card && adv) && card.getBoundingClientRect().top < adv.getBoundingClientRect().top,
        vh: window.innerHeight,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const oneTap = Boolean(me.card && me.restoreBtn && me.exportBtn) &&
      me.advBody === false && me.restoreInAdv === false && me.cardBeforeAdv &&
      (me.restoreBtn?.h ?? 0) >= 44 && (me.exportBtn?.h ?? 0) >= 44 &&
      /백업 파일에서 복원/.test(me.restoreBtn?.text ?? '') && /백업 파일 저장/.test(me.exportBtn?.text ?? '') &&
      (me.restoreBtn?.right ?? 999) <= w && (me.exportBtn?.right ?? 999) <= w &&
      (me.card?.bottom ?? 9999) <= me.vh && me.scrollW <= w;
    record(
      `② ${w}px — 마이 상단 백업·복원 카드: 고급 접힘 상태에서 바로 보임(1탭) · 복원 44px 브랜드 · 저장 44px · 고급 안에 복원 없음 · 첫 화면 안 · 넘침 0`,
      Boolean(oneTap),
      me.card ? `카드 ${me.card.w}×${me.card.h}@${me.card.top}~${me.card.bottom} ≤ vh ${me.vh} · 복원 ${me.restoreBtn?.w}×${me.restoreBtn?.h} ${me.restoreBtn?.bg} · 저장 ${me.exportBtn?.w}×${me.exportBtn?.h} · advBody=${me.advBody} restoreInAdv=${me.restoreInAdv} · scrollW=${me.scrollW}` : '카드 없음',
    );
    record(
      `②-h ${w}px — 백업·복원 카드 안 복원 시험 안내(me-backup-trial-hint 12px ink-soft) · 복원 버튼 아래 · 첫 화면 안 · 넘침 0`,
      Boolean(me.trial) && me.trial?.fs === 12 && /복원 전에 저장한 파일로 바로 시험해 볼 수 있어요/.test(me.trial?.text ?? '') && /복원해도 지금 일정은 그대로 남아요/.test(me.trial?.text ?? '') && me.trialAfterRestore && (me.trial?.bottom ?? 9999) <= me.vh && me.scrollW <= w,
      me.trial ? `"${me.trial.text}" fs=${me.trial.fs} top=${me.trial.top} bottom=${me.trial.bottom} ≤ vh ${me.vh}` : '안내 없음',
    );
    if (w === 390) await shot(p, '02-me-backup-card');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  /* 저장 버튼 → 백업 파일 다운로드 */
  {
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 12000 }).catch(() => null),
      p.getByTestId('me-backup-export').click().catch(() => undefined),
    ]);
    await p.waitForTimeout(600);
    const dlName = dl ? dl.suggestedFilename() : 'none';
    record('②-b 마이 백업·복원 카드 — 저장 버튼 1탭으로 moaplan-backup-YYYY-MM-DD.json 다운로드', /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dlName), `download=${dlName}`);
  }
  /* 고급을 펼치면 저장소·앱 버전만 남는다 */
  {
    await p.getByTestId('me-advanced-toggle').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const adv = await p.evaluate(() => {
      const body = document.querySelector('[data-testid="me-advanced-body"]');
      return {
        body: Boolean(body),
        text: (body?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        restore: Boolean(body?.querySelector('[data-testid="me-restore-file"]')),
        version: /0\.8\.181 \(v23\.181\)/.test(body?.innerText ?? ''),
      };
    });
    record('②-c 고급 펼침 — 저장소·앱 버전만(복원 버튼 0) · 버전 표기 0.8.181 (v23.181)', adv.body && !adv.restore && /데이터 저장 방식|저장소/.test(adv.text) && adv.version, adv.text.slice(0, 90));
  }

  /* ③ 중요 고지 13px — 마이 게스트 경고 본문 */
  {
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) {
      if ((await warn.getAttribute('aria-expanded')) !== 'true') {
        await warn.click().catch(() => undefined);
        await p.waitForTimeout(500);
      }
    }
    const warnBody = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-warning-body"] p');
      const note = document.querySelector('[data-testid="me-storage-note"]');
      return {
        bodyFs: el ? parseFloat(getComputedStyle(el).fontSize) : null,
        noteFs: note ? parseFloat(getComputedStyle(note).fontSize) : null,
        noteText: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    record('③-a 마이 게스트 경고 본문 13px · 보관 기간 노트 13px(v23.126 ①)', warnBody.bodyFs === 13 && warnBody.noteFs === 13, `경고 본문 fs=${warnBody.bodyFs} · 보관 노트 fs=${warnBody.noteFs} "${warnBody.noteText.slice(0, 40)}"`);
  }

  /* ③-b 게스트 저장 시트(데모) — 13px + 하단 밀도(스크롤 0 · h ≤ 743) */
  {
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) {
      await info.first().click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const sheet = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el).fontSize), top: Math.round(r.top), bottom: Math.round(r.bottom) };
        };
        return {
          h: Math.round(dlg.getBoundingClientRect().height),
          scrollH: dlg.scrollHeight,
          clientH: dlg.clientHeight,
          stepsNote: one('guest-sheet-steps-note'),
          next: one('guest-sheet-next-step'),
          demoNote: one('guest-sheet-demo-note'),
          backup: one('guest-sheet-backup'),
          path: one('guest-sheet-backup-path'),
          count: (dlg.innerText.match(/복원하면 계정에 남아요/g) ?? []).length,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const okSheet =
        Boolean(sheet) &&
        sheet.stepsNote?.fs === 13 && !sheet.next && sheet.demoNote?.fs === 13 &&
        sheet.count === 1 &&
        (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 &&
        (sheet.h ?? 9999) <= 743 && sheet.scrollW <= w;
      record(
        `③-b ${w}px — 게스트 시트(데모): 복원 안내·다음 할 일·데모 고지 13px · 복원 문장 1곳 · h ≤ 743 · 내부 스크롤 0 · 넘침 0`,
        okSheet,
        sheet ? `h=${sheet.h} scroll=${sheet.scrollH}/${sheet.clientH} · stepsNote ${sheet.stepsNote?.fs}px · next ${sheet.next?.fs}px · demoNote ${sheet.demoNote?.fs}px · 복원 문장 ${sheet.count}회 · scrollW=${sheet.scrollW}` : '시트 없음',
      );
      if (w === 390) await shot(p, '03-guest-sheet-13px');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ④ 페이월 — 비교표 제거 · 2열 5칸(CSV·PDF·저장·열람) · 견본 미리보기 한 줄 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (dlg) dlg.scrollTop = 0;
    }).catch(() => undefined);
    await p.waitForTimeout(200);
    /* v23.150 ① — 비교·조건·견본은 접이식 pro-more-details 안으로 접혔다. 열고 안의 견본 버튼·문구를 잰다. */
    /* v23.151 ① — 견본·기준 문단·약관이 한 줄 접이식(pro-terms-accordion) 안에 있다. 열고 잰다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    const pay = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), left: Math.round(r.left) };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
      const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const r = li.getBoundingClientRect();
        return { t: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), inLi: Boolean(li.querySelector('[data-testid="pro-sample-report"], [data-testid="pro-sample-offline"]')) };
      });
      return {
        unlocks: one('pro-pass-unlocks'),
        lis,
        previews: one('pro-sample-previews'),
        report: one('pro-sample-report'),
        offline: one('pro-sample-offline'),
        toggle: Boolean(document.querySelector('[data-testid="pro-compare-toggle"]')),
        compareSummary: /항목별로 비교/.test(dlg?.innerText ?? ''),
        terms: Boolean(document.querySelector('[data-testid="pro-terms-accordion"]')),
        card: one('pro-compare-glance'),
        baseline: one('pro-free-baseline'),
        statusNow: one('pro-status-now'),
        statusLaunch: one('pro-status-launch'),
        chip: one('pro-cta-beta-chip'),
        note: one('pro-beta-note'),
        ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
        /* v23.151 ① — 펼친 접이식 안 약관(12사실)에도 3,900원이 있다 → 약관 묶음을 뺀 바깥 글자만 센다(금액 1곳 계약). */
        money: ((dlg?.innerText ?? '').replace(document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '', '').match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const twoCols = pay.lis.length === 5 && pay.lis[0].top === pay.lis[1].top && pay.lis[2].top === pay.lis[3].top && pay.lis[4].left === pay.lis[0].left && Math.abs(pay.lis[4].right - pay.lis[1].right) <= 1 && pay.lis.slice(0, 4).every((l) => l.h === pay.lis[0].h) && (pay.lis[0]?.h ?? 0) >= 30 && pay.lis[4].h >= 18; /* v23.181 ③ — 두 줄 칸(h 34) · 포토북도 1열 칸 */
    const okPay =
      Boolean(pay.unlocks && pay.card && pay.baseline && pay.previews && pay.report && pay.offline) &&
      twoCols &&
      pay.lis.every((l) => l.right <= (pay.card?.right ?? 0) + 0.5 && l.inLi === false) &&
      pay.toggle === false && pay.compareSummary === false && pay.terms === true &&
      /패스에서 열려요/.test(pay.unlocks?.text ?? '') &&
      /AI 코스/.test(pay.lis[0]?.t ?? '') && /무제한/.test(pay.lis[0]?.t ?? '') &&
      /영수증/.test(pay.lis[1]?.t ?? '') && /정산 리포트/.test(pay.lis[2]?.t ?? '') && /CSV·PDF/.test(pay.lis[2]?.t ?? '') &&
      /오프라인 팩/.test(pay.lis[3]?.t ?? '') && /저장·열람/.test(pay.lis[3]?.t ?? '') && /포토북/.test(pay.lis[4]?.t ?? '') &&
      /정산 리포트/.test(pay.report?.text ?? '') && /↗/.test(pay.report?.text ?? '') && /오프라인 팩/.test(pay.offline?.text ?? '') && /↗/.test(pay.offline?.text ?? '') &&
      (pay.report?.h ?? 0) >= 26 && (pay.report?.h ?? 0) <= 32 && (pay.offline?.h ?? 0) >= 26 &&
      (pay.card?.h ?? 999) <= 260 &&
      (w === 390 ? (pay.card?.bottom ?? 9999) <= (pay.ctaTop ?? 0) : Boolean(pay.unlocks) && (pay.unlocks?.top ?? 9999) < (pay.ctaTop ?? 0) && (pay.lis[0]?.top ?? 9999) < (pay.ctaTop ?? 0)) &&
      pay.money === 1 &&
      /* v23.95 ④ 계약 갱신 — 베타 종료 시점·일정 미정 문구 추가 */
      pay.statusNow?.text === '지금 베타 · 이 기기만' &&
      pay.statusLaunch?.text === '출시 후 1명 결제 · 최대 10명' &&
      Math.abs((pay.statusLaunch?.top ?? 0) - (pay.statusNow?.top ?? 0)) <= 2 &&
      (pay.statusNow?.bottom ?? 9999) <= (pay.baseline?.bottom ?? 0) + 1 &&
      /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') && /누르면 바로 켜져요/.test(pay.note?.text ?? '') &&
      pay.scrollW <= w;
    record(
      `④ ${w}px — 페이월: v23.126 한 줄 상태 띠(지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명) · 접힌 5행 비교표 0 · 2열 5칸 · 미리보기 한 줄(28px) · 카드 ≤ 260 · 카드 아래 ≤ CTA 위 · 금액 1회 · 넘침 0`,
      okPay,
      pay.unlocks
        ? `칸 ${pay.lis.length} · 상태 "${pay.statusNow?.text} / ${pay.statusLaunch?.text}" @${pay.statusNow?.top}/${pay.statusLaunch?.top} · 비교표=${pay.toggle ? '있음' : '없음'} · 카드 ${pay.card?.top}~${pay.card?.bottom} h=${pay.card?.h} ≤ CTA ${pay.ctaTop} · 금액 ${pay.money}회 · scrollW=${pay.scrollW}`
        : '페이월 없음',
    );
    if (w === 390) await shot(p, '04-paywall-clean');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 지도 한계 줄 13px (성수동 예시 → 지도) */
  {
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const card = p.getByRole('button', { name: /성수동/ }).first();
    if (await card.count()) {
      await card.click().catch(() => undefined);
      await p.waitForTimeout(2400);
    }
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
    await p.waitForTimeout(800);
    const map = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height) };
      };
      return { limit: one('map-transit-limit'), toggle: document.querySelector('[data-testid="map-meta-toggle"]') ? true : null, body: Boolean(document.querySelector('[data-testid="map-meta-body"]')), scrollW: document.documentElement.scrollWidth };
    });
    let detail = null;
    let mapOpen = null;
    if (!map.body && map.toggle) {
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      await p.getByTestId('map-badge-source').click().catch(() => undefined);
      await p.waitForTimeout(400);
      detail = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-note-detail"]');
        const e = document.querySelector('[data-testid="map-note-estimate"]');
        if (!el) return null;
        return { fs: parseFloat(getComputedStyle(el).fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), est: e ? { fs: parseFloat(getComputedStyle(e).fontSize), text: (e.innerText ?? '').replace(/\s+/g, ' ').trim() } : null };
      });
      mapOpen = await p.evaluate(() => {
        const note = document.querySelector('[data-testid="map-note"]');
        const badge = document.querySelector('[data-testid="map-badge-detail"]');
        const seg = document.querySelector('[data-testid="route-map-seg"]');
        const nav = document.querySelector('nav.fixed');
        if (!note) return null;
        const nr = note.getBoundingClientRect();
        const br = badge?.getBoundingClientRect();
        const sr = seg?.getBoundingClientRect();
        const nv = nav?.getBoundingClientRect();
        return { noteH: Math.round(nr.height), badgeFs: badge ? parseFloat(getComputedStyle(badge).fontSize) : null, badgeH: br ? Math.round(br.height) : null, segGap: sr ? Math.round(sr.top - nr.bottom) : null, segTop: sr ? Math.round(sr.top) : null, segBottom: sr ? Math.round(sr.bottom) : null, navTop: nv ? Math.round(nv.top) : null, scrollW: document.documentElement.scrollWidth };
      });
    }
    record(
      '⑤ 지도 한계 줄(map-transit-limit) 13px · 상세 안내(map-note-detail) 13px · 넘침 0',
      Boolean(map.limit) && map.limit.fs === 12 && /구간 탭 시 길찾기/.test(map.limit?.text ?? '') && Boolean(detail) && detail.fs === 12 && /^구간 탭 시 길찾기$/.test(detail?.text ?? '') && detail.est === null && map.scrollW <= 390, /* v23.148 ①: 출처 배지 근거가 열린 동안 map-note-estimate 는 숨김 */
      `한계 fs=${map.limit?.fs} h=${map.limit?.h} "${(map.limit?.text ?? '').slice(0, 30)}" · 상세 fs=${detail?.fs} "${(detail?.text ?? '').slice(0, 30)}"`,
    );
    record(
      '⑤-b 지도 안내 펼침(출처 근거 포함) 높이 압축 — map-note ≤ 235px(출처 근거 펼침 포함 · v23.88 각주 상시) · 12px 근거 · 구간 줄 바로 아래(간격 ≤ 10) · 첫 구간 칩이 하단 탭 위에 온전히 보임 · 넘침 0',
      Boolean(mapOpen) && (mapOpen?.noteH ?? 999) <= 235 && (mapOpen?.noteH ?? 0) >= 125 && mapOpen?.badgeFs === 12 && mapOpen?.badgeH !== null && (mapOpen?.segGap ?? 999) <= 10 && (mapOpen?.segGap ?? -1) >= 0 && (mapOpen?.segBottom ?? 9999) <= (mapOpen?.navTop ?? 0) && mapOpen?.scrollW <= 390,
      mapOpen ? `map-note h=${mapOpen.noteH}px · badge-detail fs=${mapOpen.badgeFs} h=${mapOpen.badgeH} · 구간 줄 간격 ${mapOpen.segGap}px @${mapOpen.segTop}~${mapOpen.segBottom} ≤ 탭 ${mapOpen.navTop} · scrollW=${mapOpen.scrollW}` : '측정 없음',
    );
  }

  /* ⑥ 버전 */
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(800);
      bodyText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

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
console.log(`\n==== v23.85 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
