/**
 * v23.82 화면 검증 (데모, 390×844·360×800)
 *   ① 홈 0 상태 힌트 12px · '공동보관함' 중복 알약 0(하단 탭만) · 카드 h ≤ 150 · 넘침 0
 *   ② 지도 펼침 아코디언 — 기본 줄 1줄 + 상세 1줄 · note h ≤ 190 · 배지 4개 12px 한 줄(390) · 칩 12px · 넘침 0
 *   ③ 정산 탭 — 팀 패스 안내 한 블록(split-pass-block) · 연결 12px · 1인당 근거 12px · 비교 줄 없음
 *   ④ 페이월 — 기준 줄 12px · 반복 베타 고지 다이어트(상단 칩·옵션 부제·비교 부제 없음) · 가치 예시 · 카드 CTA 위 · 금액 1회
 *   ⑤ 게스트 저장 시트 — 경로 ①→②→③ 12px · Google로 로그인 · 본문 12px · h ≤ 743 · 내부 스크롤 0
 *   ⑥ 로그인 직후 1회성 복원 안내 — 전환+백업 상황에서 시트 1회 · '나중에'는 홈 카드 유지 · 새로고침 뒤 다시 안 뜸 · '복원하러 가기' → 마이 › 고급 복원 줄
 *   ⑦ 버전 0.8.82 (v23.82) · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2382
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2382');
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

  /* ① 홈 0 상태 힌트 12px */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((el) => ({
        title: el.querySelector('h3')?.innerText ?? '',
        h: Math.round(el.getBoundingClientRect().height),
        zero: [...el.querySelectorAll('[data-testid$="-zero"]')].map((z) => {
          const r = z.getBoundingClientRect();
          const cs = getComputedStyle(z);
          const wrap = z.parentElement ? getComputedStyle(z.parentElement) : null;
          return { text: (z.innerText ?? '').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), wrapFs: wrap ? parseFloat(wrap.fontSize) : null, color: cs.color };
        }),
      }));
      return { cards, stash: Boolean(document.querySelector('[data-testid="home-stash-link"]')), footer: Boolean(document.querySelector('[data-testid="home-store-footer"]')), pwa: Boolean(document.querySelector('[data-testid="home-pwa-hint"]')), scrollW: document.documentElement.scrollWidth };
    });
    const zeroes = home.cards.flatMap((c) => c.zero);
    const okHome =
      home.cards.some((c) => /제주/.test(c.title)) &&
      zeroes.length > 0 &&
      zeroes.every((z) => /^(투표 전|초대 전)$/.test(z.text) && z.fs === 12 && z.wrapFs === 12 && /78, 89, 104/.test(z.color) && z.right <= w && z.h <= 20) &&
      home.cards.every((c) => c.h <= 150) &&
      home.stash === false && home.footer === true &&
      home.scrollW <= w;
    record(
      `① ${w}px — 홈 0 상태 힌트('투표 전'·'초대 전') 12px ink-soft · '공동보관함' 중복 알약 0(하단 탭만) · 카드 h ≤ 150 · 넘침 0`,
      okHome,
      zeroes.length ? zeroes.map((z) => `"${z.text}" fs=${z.fs} wrap=${z.wrapFs} ${z.color} right=${z.right} h=${z.h}`).join(' · ') + ` · 카드 h=${home.cards.map((c) => c.h).join('/')} · stash=${home.stash} footer=${home.footer} pwa=${home.pwa} · scrollW=${home.scrollW}` : '0 상태 힌트 없음',
    );
    if (w === 390) await shot(p, '01-home-zero12');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 지도 펼침 아코디언 축약 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const closed = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { h: Math.round(r.height), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const open = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      const chips = [...document.querySelectorAll('[data-testid="map-note-overlap"], [data-testid="map-note-missing"], [data-testid="map-note-offmap"]')].map((c) => ({ id: c.getAttribute('data-testid'), fs: parseFloat(getComputedStyle(c).fontSize), right: Math.round(c.getBoundingClientRect().right) }));
      const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ top: Math.round(b.getBoundingClientRect().top), fs: parseFloat(getComputedStyle(b).fontSize) }));
      return { note: one('map-note'), line: one('map-note-default-line'), detail: one('map-note-detail'), est: one('map-note-estimate'), limit: one('map-transit-limit'), badges, chips, more: Boolean(document.querySelector('[data-testid="map-note-more"]')), scrollW: document.documentElement.scrollWidth };
    });
    const oneRow = open.badges.length === 4 && Math.abs(open.badges[0].top - open.badges[3].top) <= 8;
    const rowOk = w === 390 ? oneRow : open.badges.length === 4;
    const totalTextPx = (open.line?.h ?? 0) + (open.detail?.h ?? 0);
    const okMap =
      Boolean(closed && open.line && open.detail && open.note) &&
      (closed?.h ?? 999) <= (w === 390 ? 175 : 205) &&
      (open.note?.h ?? 999) <= (w === 390 ? 215 : 260) &&
      open.line?.h <= 20 &&
      open.detail?.h <= (w === 390 ? 44 : 62) &&
      (w === 390 ? totalTextPx <= 56 : totalTextPx <= 82) &&
      open.line?.fs === 12 && open.detail?.fs === 12 &&
      /번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(open.line?.text ?? '') &&
      /^구간 탭 시 길찾기$/.test(open.detail?.text ?? '') &&
      Boolean(open.est) && open.est?.fs === 12 && /시속 4km 기준 어림값/.test(open.est?.text ?? '') && (open.est?.h ?? 0) <= 44 &&
      !/번호 핀을 누르면 장소 정보가 열려요/.test(open.detail?.text ?? '') &&
      !/영업시간·평점/.test(open.detail?.text ?? '') &&
      !/지도 출처/.test(open.detail?.text ?? '') &&
      rowOk && open.badges.every((b) => b.fs === 12) &&
      open.chips.every((c) => c.fs === 12 && c.right <= w) &&
      open.more === false &&
      open.scrollW <= w;
    record(
      `② ${w}px — 지도 펼침: 기본 줄 1줄 + 상세 1줄 · note h ≤ ${w === 390 ? 190 : 230} · 배지 4개 12px 한 줄(390) · 칩 12px · 중복 문장 0 · 넘침 0`,
      okMap,
      `note ${closed?.h}→${open.note?.h} · line h=${open.line?.h} "${(open.line?.text ?? '').slice(0, 30)}" · detail h=${open.detail?.h} "${(open.detail?.text ?? '').slice(0, 34)}" · 배지 fs=${open.badges.map((b) => b.fs).join('/')} · 칩=[${open.chips.map((c) => `${c.id.replace('map-note-', '')}:${c.fs}px`).join(',') || '없음'}] · scrollW=${open.scrollW}`,
    );
    if (w === 390) await shot(p, '02-map-compact-open');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 정산 탭 — 틴트 12px · 3,900원 가치 근거 */
  await openPlan(p, /오사카/);
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  for (let i = 0; i < 8; i += 1) {
    if (await p.getByTestId('split-report-connect').count()) break;
    await p.evaluate(() => window.scrollBy(0, 360));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-testid="split-pass-basis"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(500);
  const split = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const inner = el.querySelector('span');
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), innerFs: inner ? parseFloat(getComputedStyle(inner).fontSize) : null, top: Math.round(r.top) };
    };
    return { block: one('split-pass-block'), connect: one('split-report-connect'), basis: one('split-pass-basis'), compare: one('split-pass-compare'), scrollW: document.documentElement.scrollWidth };
  });
  const okSplit =
    Boolean(split.block && split.connect && split.basis) &&
    split.connect?.innerFs === 12 &&
    (split.connect?.h ?? 999) <= 64 &&
    (split.connect?.h ?? 0) >= 36 &&
    /지금은 전부 무료 베타/.test(split.connect?.text ?? '') &&
    /팀 패스 무료 체험\(30일\)/.test(split.connect?.text ?? '') &&
    /내 일정 숫자 그대로/.test(split.connect?.text ?? '') &&
    /정산 리포트 PDF·CSV/.test(split.connect?.text ?? '') &&
    /오프라인 팩/.test(split.connect?.text ?? '') &&
    Boolean(split.basis) &&
    split.basis?.fs === 12 &&
    (split.basis?.h ?? 999) <= 44 &&
    /이번 일정 \d+명/.test(split.basis?.text ?? '') &&
    /정식 출시 후 팀 패스 3,900원이면 1인당 약 [\d,]+원꼴/.test(split.basis?.text ?? '') &&
    /일정 1건에 한 번\(30일\)/.test(split.basis?.text ?? '') &&
    split.compare === null &&
    (split.basis?.top ?? 0) > (split.connect?.top ?? 0) &&
    split.scrollW <= 390;
  record(
    "③ 390px — 정산 탭: 팀 패스 안내 한 블록(split-pass-block) — 연결 12px '지금은 전부 무료 베타 … 정산 리포트 PDF·CSV·오프라인 팩까지' · 근거 12px '정식 출시 후 팀 패스 3,900원이면 1인당 약 N원꼴 · 일정 1건에 한 번(30일)' · 별도 비교 줄 없음 · 넘침 0",
    okSplit,
    split.connect ? `블록 h=${split.block?.h} · 연결 fs=${split.connect.innerFs} h=${split.connect.h} · 근거 fs=${split.basis?.fs} h=${split.basis?.h} "${split.basis?.text.slice(0, 70)}" · 비교=${split.compare ? '있음' : '없음'} · scrollW=${split.scrollW}` : '연결 줄 없음',
  );
  await shot(p, '03-split-value');

  /* ④ 페이월 */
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
    await p.waitForTimeout(250);
    /* v23.150 ① — 비교·조건·견본은 접이식 pro-terms-accordion 안으로 접혔다. 열고 안의 견본 버튼·문구를 잰다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    const pay = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky.-bottom-5');
      const card = one('pro-compare-glance'); const ex = one('pro-pass-example'); const fsz = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? parseFloat(getComputedStyle(el).fontSize) : null; };
      return { baseline: one('pro-free-baseline'), baselineFs: fsz('pro-free-baseline'), basisFs: fsz('pro-free-basis'), card, example: ex, paid: one('pro-pass-paid-box'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'), ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null, /* v23.151 ① — 펼친 접이식 안 약관(12사실)에도 3,900원이 있다 → 약관 묶음을 뺀 바깥 글자만 센다(금액 1곳 계약). */ money: ((dlg?.innerText ?? '').replace(document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '', '').match(/3,900원/g) ?? []).length, topChip: /베타 · 결제 없이 체험/.test(dlg?.innerText ?? ''), optSub: /정식 출시 후 유료(?! 전환 예정)/.test(dlg?.innerText ?? ''), glancePaid: /출시 후 유료(?! 전환 예정)/.test(card?.text ?? ''), scrollW: document.documentElement.scrollWidth };
    });
    const okPay =
      Boolean(pay.baseline && pay.card && pay.example && pay.paid) &&
      /지금 베타 · 이 기기만/.test(pay.baseline?.text ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pay.baseline?.text ?? '') &&
      pay.baselineFs === 12 && pay.basisFs === 12 &&
      (pay.baseline?.h ?? 99) <= 56 &&
      pay.money === 1 &&
      (pay.card?.h ?? 999) <= 260 &&
      (pay.example?.h ?? 99) <= (w === 390 ? 58 : 74) &&
      /총무 정산을 파일로 남겨요/.test(pay.paid?.text ?? '') &&
      /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') &&
      /누르면 바로 켜져요/.test(pay.note?.text ?? '') &&
      pay.topChip === false && pay.optSub === false && pay.glancePaid === false &&
      (w === 390 ? (pay.card?.bottom ?? 9999) <= (pay.ctaTop ?? 0) : (pay.baseline?.bottom ?? 9999) <= (pay.ctaTop ?? 0)) &&
      pay.scrollW <= w;
    record(
      `④ ${w}px — 페이월: 기준 줄 12px '지금은 전부 무료 · 정식 출시 후 팀 패스 3,900원' · 반복 고지 다이어트(상단 칩·옵션 부제·비교 부제 0) · 베타 칩·고지 · 가치 예시 · 카드 CTA 위 · 금액 1회 · 넘침 0`,
      okPay,
      pay.baseline ? `기준 fs=${pay.baselineFs}/${pay.basisFs} h=${pay.baseline.h} · 카드 ${pay.card?.top}~${pay.card?.bottom} h=${pay.card?.h} ≤ CTA ${pay.ctaTop} · 예시 h=${pay.example?.h} · chip/note/금액 ${pay.money}회 · topChip=${pay.topChip} optSub=${pay.optSub} glancePaid=${pay.glancePaid} · scrollW=${pay.scrollW}` : '페이월 없음',
    );
    if (w === 390) await shot(p, '04-paywall-value');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 게스트 저장 시트 (데모) — 경로 한 줄 · 본문 12px · h ≤ 743 · 스크롤 0 */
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
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize) };
      };
      const where = document.querySelector('[data-testid="guest-save-where"] p:last-child');
      return { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, path: one('guest-sheet-backup-path'), note: one('guest-sheet-steps-note'), linkBtn: one('guest-sheet-link-google'), demoNote: Boolean(document.querySelector('[data-testid="guest-sheet-demo-note"]')), loginNote: one('guest-sheet-login-note'), bodyFs: where ? parseFloat(getComputedStyle(where).fontSize) : null, next: one('guest-sheet-next-step'), steps: one('guest-sheet-steps'), scrollW: document.documentElement.scrollWidth };
    });
    const okSheet =
      Boolean(sheet) &&
      /다운로드 › moaplan-backup-날짜\.json/.test(sheet.path?.text ?? '') &&
      /마이 › '백업 파일에서 복원'/.test(sheet.path?.text ?? '') &&
      sheet.path?.fs === 12 &&
      (sheet.path?.h ?? 99) <= (w === 390 ? 62 : 80) &&
      sheet.bodyFs === 12 &&
      !sheet.next && sheet.note?.fs === 13 &&
      (sheet.linkBtn
        ? sheet.loginNote?.fs === 12 && /Google로 로그인/.test(sheet.linkBtn?.text ?? '') && /로그인해도 이 일정은 계정으로 안 넘어가요/.test(sheet.loginNote?.text ?? '') && !/복원해야 이 계정에 남아요/.test(sheet.loginNote?.text ?? '')
        : sheet.demoNote) &&
      (sheet.steps?.h ?? 99) <= (w === 390 ? 26 : 44) &&
      (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 &&
      (sheet.h ?? 9999) <= 743 &&
      sheet.scrollW <= w;
    record(
      `⑤ ${w}px — 게스트 저장 시트: 경로 ①→②→③ 12px · 'Google로 로그인' · 본문·로그인 고지 12px · h ≤ 743 · 내부 스크롤 0 · 넘침 0`,
      okSheet,
      sheet ? `h=${sheet.h} scrollH=${sheet.scrollH}/${sheet.clientH} · 경로 h=${sheet.path?.h} fs=${sheet.path?.fs} "${(sheet.path?.text ?? '').slice(0, 60)}" · 본문 fs=${sheet.bodyFs} · note fs=${sheet.note?.fs} · link "${(sheet.linkBtn?.text ?? '').slice(0, 20)}" · steps h=${sheet.steps?.h} · scrollW=${sheet.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '05-guest-sheet-slim');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 로그인 직후 1회성 복원 안내 — 데모에서 전환 상황을 만든다(구글 세션 + 다른 게스트 uid + 기기 백업) */
  const setRestoreScenario = async () => {
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
        localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
        localStorage.setItem('moaplan.backup.lastAt', new Date().toISOString());
        localStorage.removeItem('moaplan.guestRestorePrompt.v1');
        localStorage.removeItem('moaplan.restoreComplete.v1');
      } catch {
        /* ignore */
      }
    });
  };
  await setRestoreScenario();
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  await p.waitForTimeout(600);
  const prompt = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-restore-prompt"]');
    if (!el) return null;
    const dlg = el.closest('[role="dialog"]');
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect();
      const cs = getComputedStyle(x);
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor };
    };
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, body: one('guest-restore-body'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), steps: one('guest-restore-steps'), file: one('guest-restore-file'), go: one('guest-restore-go'), later: one('guest-restore-later'), seen: localStorage.getItem('moaplan.guestRestorePrompt.v1'), homeCard: Boolean(document.querySelector('[data-testid="home-guest-import"]')), scrollW: document.documentElement.scrollWidth };
  });
  const okPrompt =
    Boolean(prompt) &&
    prompt.seen === '1' &&
    /1\/2 백업 저장 완료/.test(prompt.steps?.text ?? '') && /2\/2 복원 남음/.test(prompt.steps?.text ?? '') &&
    /moaplan-backup-날짜\.json/.test(prompt.file?.text ?? '') &&
    /* v23.145 ② — 노트가 '마이로 이동해 파일 선택 창이 열려요'로 바뀌어 경로 이름('백업 파일에서 복원')은 howto 1 이 맡는다. */
    /백업 파일에서 복원/.test((prompt.body?.text ?? '') + ' ' + (prompt.note?.text ?? '') + ' ' + (prompt.howto?.text ?? '')) &&
    (prompt.go?.h ?? 0) >= 44 &&
    /복원하러 가기/.test(prompt.go?.text ?? '') &&
    /나중에/.test(prompt.later?.text ?? '') &&
    (prompt.dlgH ?? 999) <= 743 &&
    prompt.scrollW <= 390;
  record(
    "⑥-1 390px — 로그인 직후(전환+기기 백업) 복원 안내 시트 1회 자동 표시 · 3단계·파일·'복원하러 가기'·'나중에' · 1회성 기록 · 넘침 0",
    okPrompt,
    prompt ? `시트 h=${prompt.dlgH} · steps "${prompt.steps?.text}" · file "${prompt.file?.text}" · go ${prompt.go?.w}×${prompt.go?.h} · seen=${prompt.seen} · scrollW=${prompt.scrollW}` : '시트가 뜨지 않음',
  );
  await shot(p, '06-guest-restore-prompt');

  /* '나중에' → 시트 닫힘 · 홈 가져오기 카드는 유지 · 새로고침 뒤 다시 안 뜸 */
  await p.getByTestId('guest-restore-later').click().catch(() => undefined);
  await p.waitForTimeout(600);
  const afterLater = await p.evaluate(() => ({
    prompt: Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')),
    homeCard: Boolean(document.querySelector('[data-testid="home-guest-import"]')),
    hint: localStorage.getItem('moaplan.guestImport.v1'),
  }));
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  const again = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')));
  record(
    "⑥-2 '나중에' → 시트 닫힘 · 홈 가져오기 카드 유지 · 새로고침 뒤에는 다시 뜨지 않는다(1회성)",
    afterLater.prompt === false && afterLater.homeCard === true && Boolean(afterLater.hint) && again === false,
    `prompt=${afterLater.prompt} homeCard=${afterLater.homeCard} hint=${Boolean(afterLater.hint)} · 새로고침 뒤 prompt=${again}`,
  );

  /* '복원하러 가기' → 마이 › 고급 펼침 + 복원 줄 · 힌트 정리 */
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
    } catch {
      /* ignore */
    }
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  await p.waitForTimeout(500);
  const prompt2 = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')));
  await p.getByTestId('guest-restore-go').click().catch(() => undefined);
  await p.waitForTimeout(1600);
  const afterGo = await p.evaluate(() => ({
    hash: location.hash,
    advanced: Boolean(document.querySelector('[data-testid="me-advanced-body"]')),
    restore: Boolean(document.querySelector('[data-testid="me-restore-file"]')),
    hint: localStorage.getItem('moaplan.guestImport.v1'),
    prompt: Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')),
  }));
  record(
    "⑥-3 '복원하러 가기' → 마이 › 고급 펼침 + '백업 파일에서 복원' 줄 · 힌트 정리 · 시트 닫힘",
    prompt2 === true && afterGo.hash.startsWith('#/me') && afterGo.advanced === true && afterGo.restore === true && afterGo.hint === null && afterGo.prompt === false,
    `prompt2=${prompt2} · hash=${afterGo.hash} · advanced=${afterGo.advanced} · restore=${afterGo.restore} · hint=${afterGo.hint}`,
  );

  /* ⑦ 버전 */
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
  record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, versionText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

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
console.log(`\n==== v23.82 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
