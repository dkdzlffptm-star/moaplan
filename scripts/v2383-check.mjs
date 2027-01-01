/**
 * v23.83 화면 검증 (데모, 390×844·360×800)
 *   ① 여행 정보 바 — 칩 줄 줄바꿈으로 '참고' 배지 잘림 0(칩 오른쪽 ≤ 줄 오른쪽 · scrollW == clientW · 두 줄 안)
 *   ② 빈 일정 — 빈 날 요약 카드('장소 0곳') 없음 · 상단 위치 공유 안내 한 줄(h ≤ 32) · 첫 장소 추가 48px · 추천 랜드마크 3칩 · 넘침 0
 *   ③ 페이월 — '패스에서 열려요' 2열 5칸(높이 동일 · 오른쪽 ≤ 카드 오른쪽) · '한눈에' 표 0 · 카드 ≤ 260 · 카드 아래 ≤ CTA 위 · 금액 1회
 *   ④ 게스트 저장 시트 — '③ 복원까지…' 1곳 · 로그인 고지에 복원 문장 0 · h ≤ 743 · 내부 스크롤 0
 *   ⑤ 정산 탭 팀 패스 블록(회귀) · ⑥ 버전 0.8.83 (v23.83) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2383
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2383');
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
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* 빈 일정 만들기(오사카 빠른 선택) */
  const makeEmptyPlan = async () => {
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) {
        await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
        await p.waitForTimeout(1200);
      }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
    }
    await p.waitForTimeout(600);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
  };
  await makeEmptyPlan();

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(600);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor };
      };
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const rr = row?.getBoundingClientRect();
      const card = document.querySelector('[data-testid="travelbar"]')?.getBoundingClientRect();
      const kids = [...(row?.children ?? [])].map((el) => {
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 24), top: Math.round(r.top), right: Math.round(r.right), w: Math.round(r.width) };
      });
      const rate = document.querySelector('[data-testid="travelbar-rate"]');
      const badge = document.querySelector('[data-testid="travelbar-rate-source"]');
      const rateR = rate?.getBoundingClientRect();
      const badgeR = badge?.getBoundingClientRect();
      const art = document.querySelector('.empty-art')?.getBoundingClientRect();
      return {
        row: rr ? { w: Math.round(rr.width), h: Math.round(rr.height), left: Math.round(rr.left), right: Math.round(rr.right), scrollW: row.scrollWidth, clientW: row.clientWidth } : null,
        card: card ? { w: Math.round(card.width), h: Math.round(card.height), right: Math.round(card.right), left: Math.round(card.left) } : null,
        kids,
        rate: rateR ? { right: Math.round(rateR.right), h: Math.round(rateR.height), text: (rate?.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
        badge: badgeR ? { right: Math.round(badgeR.right), text: (badge?.textContent ?? '').trim() } : null,
        hint: one('live-hint'),
        hintEmpty: one('live-hint-empty'),
        summary: one('timeline-summary'),
        flow: one('empty-flow'),
        add: one('timeline-add-first'),
        ai: one('empty-ai-fill'),
        note: one('empty-guest-note'),
        land: one('empty-landmark-suggest'),
        landChips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => { const r = b.getBoundingClientRect(); return { t: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(getComputedStyle(b).fontSize) }; }),
        quick: one('empty-quick-fill'),
        art: art ? { top: Math.round(art.top), bottom: Math.round(art.bottom), h: Math.round(art.height) } : null,
        scrollW: document.documentElement.scrollWidth,
        docH: document.documentElement.scrollHeight,
      };
    });

    const kidsInside = Boolean(m.row) && m.kids.every((k) => k.right <= (m.row?.right ?? 0) + 0.5 && k.w > 0);
    record(
      `① ${w}px — 여행 정보 바: 칩이 줄바꿈으로 모두 안쪽(칩 오른쪽 ≤ 줄 오른쪽) · 가로 스크롤 0 · '참고' 배지 잘림 0`,
      Boolean(m.row && m.card) && (m.row?.scrollW ?? 999) <= (m.row?.clientW ?? 0) + 1 && kidsInside && (m.badge?.right ?? 9999) <= (m.row?.right ?? 0) + 0.5 && (m.badge?.text ?? '') === '참고' && (m.row?.h ?? 999) <= 100 && m.scrollW <= w,
      `줄 ${m.row?.w}×${m.row?.h} (scroll ${m.row?.scrollW}/${m.row?.clientW}) · 칩 ${m.kids.map((k) => `${k.text}@${k.top}~${k.right}`).join(' | ')} · 배지 right=${m.badge?.right} ≤ ${m.row?.right} · 카드 h=${m.card?.h} · scrollW=${m.scrollW}`,
    );
    record(
      `② ${w}px — 빈 일정: 요약 카드('장소 0곳') 0 · 상단 위치 공유 안내 한 줄(h ≤ 32) · 첫 장소 추가 48px · 랜드마크 3칩 · 넘침 0`,
      m.summary === null &&
        Boolean(m.hint) && /'위치 공유'를 켜면 일행 상태\(출발·도착\)가 함께 보여요\./.test(m.hint?.text ?? '') && (m.hint?.h ?? 99) <= 32 && (m.hint?.right ?? 999) <= w &&
        Boolean(m.add) && m.add?.h >= 48 && m.add?.bg === 'rgb(23, 95, 214)' &&
        (m.landChips ?? []).length === 3 && (m.landChips ?? []).every((c) => c.fs === 12 && c.right <= w && Math.abs(c.top - (m.landChips?.[0]?.top ?? 0)) <= 1) &&
        m.scrollW <= w,
      `요약=${m.summary ? '있음' : '없음'} · 안내 h=${m.hint?.h} "${(m.hint?.text ?? '').slice(0, 40)}" · CTA ${m.add?.w}×${m.add?.h}@${m.add?.top} · 랜드마크 ${m.landChips?.length}칩 · quick bottom=${m.quick?.bottom} · docH=${m.docH}`,
    );
    if (w === 390) await shot(p, '01-empty-plan');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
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
    /* v23.150 ① — 비교·조건·견본은 접이식 pro-terms-accordion 안으로 접혔다. 열고 안의 견본 버튼·문구를 잰다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    const pay = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right) };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
      const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const r = li.getBoundingClientRect();
        return { t: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) };
      });
      return {
        unlocks: one('pro-pass-unlocks'),
        lis,
        card: one('pro-compare-glance'),
        glanceRows: document.querySelectorAll('[data-testid^="pro-glance-row-"]').length,
        baseline: one('pro-free-baseline'),
        example: one('pro-pass-example'),
        chip: one('pro-cta-beta-chip'),
        note: one('pro-beta-note'),
        report: one('pro-sample-report'),
        offline: one('pro-sample-offline'),
        ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
        /* v23.151 ① — 펼친 접이식 안 약관(12사실)에도 3,900원이 있다 → 약관 묶음을 뺀 바깥 글자만 센다(금액 1곳 계약). */ money: ((dlg?.innerText ?? '').replace(document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '', '').match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const twoCols = pay.lis.length === 5 && pay.lis[0].top === pay.lis[1].top && pay.lis[2].top === pay.lis[3].top && pay.lis[4].left === pay.lis[0].left && Math.abs(pay.lis[4].right - pay.lis[1].right) <= 1 && pay.lis.slice(0, 4).every((l) => l.h === pay.lis[0].h) && (pay.lis[0]?.h ?? 0) >= 30 && pay.lis[4].h >= 18; /* v23.190 ③ — 두 줄 칸(h 34) · 포토북도 1열 칸 */
    const okPay =
      Boolean(pay.unlocks && pay.card && pay.baseline) &&
      twoCols &&
      (pay.lis.every((l) => l.right <= (pay.card?.right ?? 0) + 0.5)) &&
      pay.glanceRows === 0 &&
      /패스에서 열려요/.test(pay.unlocks?.text ?? '') &&
      /AI 코스/.test(pay.lis[0]?.t ?? '') && /무제한/.test(pay.lis[0]?.t ?? '') &&
      /영수증/.test(pay.lis[1]?.t ?? '') && /정산 리포트/.test(pay.lis[2]?.t ?? '') && /CSV·PDF/.test(pay.lis[2]?.t ?? '') && /오프라인 팩/.test(pay.lis[3]?.t ?? '') && /저장·열람/.test(pay.lis[3]?.t ?? '') && /포토북/.test(pay.lis[4]?.t ?? '') &&
      /* v23.84 ④ — 미리보기 알약은 격자 밖 '견본 먼저 보기' 한 줄(28px · '정산 리포트 ↗'/'오프라인 팩 ↗'). */
      /정산 리포트 ↗/.test(pay.report?.text ?? '') && /오프라인 팩 ↗/.test(pay.offline?.text ?? '') && (pay.report?.h ?? 0) >= 26 && (pay.report?.h ?? 0) <= 32 &&
      (pay.card?.h ?? 999) <= 260 &&
      (w === 390 ? (pay.card?.bottom ?? 9999) <= (pay.ctaTop ?? 0) : Boolean(pay.unlocks) && (pay.unlocks?.top ?? 9999) < (pay.ctaTop ?? 0) && (pay.lis[0]?.top ?? 9999) < (pay.ctaTop ?? 0)) &&
      pay.money === 1 &&
      /지금 베타 · 이 기기만/.test(pay.baseline?.text ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay.baseline?.text ?? '') &&
      /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') && /누르면 바로 켜져요/.test(pay.note?.text ?? '') &&
      pay.scrollW <= w;
    record(
      `③ ${w}px — 페이월 '패스에서 열려요' 2열 5칸(같은 높이·카드 안) · '한눈에' 표 0 · 카드 ≤ 260 · 카드 아래 ≤ CTA 위 · 금액 1회 · 넘침 0`,
      okPay,
      pay.unlocks
        ? `칸 ${pay.lis.map((l) => `${l.t.slice(0, 12)}@${l.top}/${l.h}/${l.left}~${l.right}`).join(' · ')} · 표 ${pay.glanceRows}행 · 카드 ${pay.card?.top}~${pay.card?.bottom} h=${pay.card?.h} ≤ CTA ${pay.ctaTop} · 금액 ${pay.money}회 · scrollW=${pay.scrollW}`
        : '페이월 없음',
    );
    if (w === 390) await shot(p, '02-paywall-unlocks');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 게스트 저장 시트(데모) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(getComputedStyle(el).fontSize) };
      };
      return {
        h: Math.round(dlg.getBoundingClientRect().height),
        scrollH: dlg.scrollHeight,
        clientH: dlg.clientHeight,
        stepsNote: one('guest-sheet-steps-note'),
        loginNote: one('guest-sheet-login-note'),
        demoNote: Boolean(document.querySelector('[data-testid="guest-sheet-demo-note"]')),
        path: one('guest-sheet-backup-path'),
        next: one('guest-sheet-next-step'),
        count: (dlg.innerText.match(/복원하면 계정에 남아요/g) ?? []).length,
        countAll: (dlg.innerText.match(/복원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const okSheet =
      Boolean(sheet) &&
      sheet.count === 1 &&
      /복원하면 계정에 남아요/.test(sheet.stepsNote?.text ?? '') &&
      (sheet.loginNote ? !/복원해야 이 계정에 남아요/.test(sheet.loginNote?.text ?? '') : sheet.demoNote) &&
      /다운로드 › moaplan-backup-날짜\.json/.test(sheet.path?.text ?? '') &&
      (sheet.path?.fs ?? 0) === 12 &&
      (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 &&
      (sheet.h ?? 9999) <= 743 &&
      sheet.scrollW <= w;
    record(
      `④ ${w}px — 게스트 시트: '③ 복원까지…' 1곳 · 로그인 고지에 복원 문장 0 · 경로 12px · h ≤ 743 · 내부 스크롤 0`,
      okSheet,
      sheet ? `h=${sheet.h} scroll=${sheet.scrollH}/${sheet.clientH} · 복원 문장 ${sheet.count}회 · note "${(sheet.stepsNote?.text ?? '').slice(0, 30)}" · loginNote=${sheet.loginNote ? `"${sheet.loginNote.text.slice(0, 40)}"` : '데모(demoNote)'} · scrollW=${sheet.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '03-guest-sheet');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑤ 정산 탭 팀 패스 블록 회귀 */
  const openPlan = async (nameRe) => {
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
  await openPlan(/오사카 2박 3일 먹방/);
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('split-pass-basis').count()) break;
    await p.evaluate(() => window.scrollBy(0, 340));
    await p.waitForTimeout(280);
  }
  await p.evaluate(() => document.querySelector('[data-testid="split-pass-basis"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(400);
  const split = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el.querySelector('span') ?? el).fontSize), right: Math.round(r.right) };
    };
    return { block: Boolean(document.querySelector('[data-testid="split-pass-block"]')), connect: one('split-report-connect'), basis: one('split-pass-basis'), scrollW: document.documentElement.scrollWidth };
  });
  record(
    '⑤ 390px — 정산 탭 팀 패스 한 블록(연결 띠 12px + 1인당 근거 12px) 회귀 없음 · 넘침 0',
    split.block && /지금은 전부 무료 베타/.test(split.connect?.text ?? '') && split.connect?.fs === 12 && /정식 출시 후 팀 패스 3,900원이면 1인당 약/.test(split.basis?.text ?? '') && split.basis?.fs === 12 && split.scrollW <= 390,
    `연결 "${(split.connect?.text ?? '').slice(0, 34)}" fs=${split.connect?.fs} · 근거 "${(split.basis?.text ?? '').slice(0, 40)}" fs=${split.basis?.fs}`,
  );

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
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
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
console.log(`\n==== v23.83 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
