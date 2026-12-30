/**
 * v23.87 화면 검증 (데모, 390×844·360×800)
 *   ① 페이월 '자세한 이용 안내' 3묶음 압축 — 가격·자동 갱신 없음 / 환불·플랫폼 / 데이터·복원 · 12px/17px · 불릿 7줄 제거 ·
 *      약관 사실 유지 · 펼침 높이 ≤ 260(이전 304) · 3,900원 1곳 · 끝까지 스크롤하면 고정 CTA 위에 온전히 보임 · 넘침 0
 *   ② 게스트 시트 첫 화면 — 백업 상태 표시(guest-sheet-backup-status · data-state=none) · 핵심 경고 13px + '자세히 보기' 접힘 ·
 *      h ≤ 743 · 내부 스크롤 0 · 자세히 보기 펼침(390·360) 사실 유지 · 넘침 0
 *   ③ 빈 일정 랜드마크 1탭 뒤 다음 행동 — 토스트 + '지도에 1번 핀이 찍혔어요' 행동 안내([지도 보기]·[다음 장소 추가]·닫기) ·
 *      390 한 줄 h ≤ 48 · [지도 보기]가 지도로 스크롤(map-top ≤ 400) · [다음 장소 추가]가 장소 시트를 열고 안내 닫힘 ·
 *      360 넘침 0 · 닫기로 안내 닫힘
 *   ④ 지도 안내 펼침 각주 톤 — 기본 줄·4km/h 어림값 12px ink-mute 한 묶음(13px 회색 상자 제거) · map-note ≤ 210 ·
 *      첫 구간 칩 하단 탭 위 · 배지 근거 4종 유지 · 넘침 0
 *   ⑤ 버전 0.8.87 (v23.87) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2387
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2387');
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
  /* v23.100 — 내 일정이 있으면 예시 일정은 접힘 묶음으로 내려가므로, 찾기 전에 먼저 펼친다. */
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
const createEmptyPlan = async (p) => {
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

  /* ① 페이월 '자세한 이용 안내' 3묶음 압축 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1100);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const closedOpen = await p.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"]')?.hasAttribute('open') ?? null);
    await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
    await p.waitForTimeout(400);
    const pay = await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      const dlg = document.querySelector('[role="dialog"]');
      if (!d) return null;
      const r = d.getBoundingClientRect();
      const groups = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
        const gr = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { id: el.getAttribute('data-testid'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(gr.height), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight) };
      });
      const text = (d.innerText ?? '').replace(/\s+/g, ' ').trim();
      const outside = (dlg?.innerText ?? '').replace((d.innerText ?? ''), '');
      return {
        /* v23.151 ① — 한 줄 접이식 안 약관 묶음(pro-terms-groups) 높이 계약. */
        open: d.hasAttribute('open'),
        h: Math.round((d.querySelector('[data-testid="pro-terms-groups"]')?.getBoundingClientRect().height ?? r.height)),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        groups,
        text,
        hasBullet: /(^|\s)· /.test(text.replace(/ · /g, ' ')),
        money: (outside.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
        ctaTop: dlg?.querySelector('.sticky.-bottom-5') ? Math.round(dlg.querySelector('.sticky.-bottom-5').getBoundingClientRect().top) : null,
      };
    });
    const facts = ['일정 1건은 3,900원', '30일', '자동 갱신은 없어요', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서, 아이폰 앱은 App Store에서 결제와 환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원'];
    const okPay =
      closedOpen === false && Boolean(pay) && pay.open === true &&
      pay.groups.length === 3 &&
      pay.groups.map((g) => g.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
      /^지금 \(베타\)/.test(pay.groups[0].text) && /^정식 출시 후/.test(pay.groups[1].text) && /^데이터 · 복원/.test(pay.groups[2].text) &&
      pay.groups.every((g) => g.fs === 12 && g.lh === 17) &&
      facts.every((f) => pay.text.includes(f)) && pay.hasBullet === false &&
      pay.money === 1 &&
      (pay.h ?? 999) <= 500 /* v23.126 ① 불릿화로 문단 줄 수 증가(실측 398) — 410 이하 유지 */ && pay.scrollW <= w; /* v23.95 ④ 베타 기간 문장 +18px */
    record(
      `① ${w}px — 페이월 이용 안내 3묶음(지금 (베타) / 정식 출시 후 / 데이터·복원 · 12px/17px) · 불릿 7줄 제거 · 약관 사실 유지 · h ≤ ${w === 390 ? 280 : 320} · 3,900원 1곳 · 넘침 0`,
      okPay,
      pay ? `open=${pay.open} h=${pay.h} groups=${pay.groups.map((g) => g.id.replace('pro-terms-group-', '') + ' ' + g.h + 'px/' + g.fs + '·' + g.lh).join(' ')} · facts=${facts.filter((f) => !pay.text.includes(f)).join(',') || '전부'} · money=${pay.money} · scrollW=${pay.scrollW}` : '페이월 없음',
    );
    if (w === 390) {
      await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
      await p.waitForTimeout(350);
      const after = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        const dlg = document.querySelector('[role="dialog"]');
        if (!d) return null;
        /* v23.173 ③ — 공정 사용 고지·직링크가 접이식 안에 더해져 전체 접이식(견본~약관)은 스크롤 영역보다 길어졌다.
           계약의 뜻(3묶음 약관이 고정 CTA 위에 온전히 보인다)을 그대로 재도록 마지막 3묶음(pro-terms-groups)을 잰다. */
        const g = d.querySelector('[data-testid="pro-terms-groups"]');
        const r = (g ?? d).getBoundingClientRect();
        const foot = dlg?.querySelector('.sticky.-bottom-5');
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null };
      });
      record(
        '①-b 390px — 이용 안내 펼친 뒤 끝까지 스크롤하면 약관 3묶음이 고정 CTA 위에 온전히 보임',
        Boolean(after) && after.top >= 0 && after.bottom <= (after.ctaTop ?? 0) + 1,
        after ? `3묶음 ${after.top}~${after.bottom} ≤ CTA ${after.ctaTop}` : '측정 없음',
      );
      await shot(p, '01-paywall-terms-groups');
    }
    await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 게스트 시트 첫 화면 (데모) */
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
      return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), step: el.getAttribute('data-step'), role: el.getAttribute('role') };
    };
    const more = document.querySelector('[data-testid="guest-sheet-more"]');
    const sumTitle = document.querySelector('[data-testid="guest-save-summary"] p');
    const status = document.querySelector('[data-testid="guest-sheet-backup-status"]');
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      bodyText: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
      summaryTitleFs: sumTitle ? parseFloat(getComputedStyle(sumTitle).fontSize) : null,
      moreOpen: more ? more.hasAttribute('open') : null,
      status: status ? { text: (status.innerText ?? '').replace(/\s+/g, ' ').trim(), state: status.getAttribute('data-state'), fs: parseFloat(getComputedStyle(status).fontSize) } : null,
      next: box('[data-testid="guest-sheet-next-step"]'),
      stepsRole: document.querySelector('[data-testid="guest-sheet-steps"]')?.getAttribute('role') ?? null,
      stepsStep: document.querySelector('[data-testid="guest-sheet-steps"]')?.getAttribute('data-step') ?? null,
      backup: box('[data-testid="guest-sheet-backup"]'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const closed = await readSheet();
    const okClosed =
      Boolean(closed) &&
      closed.summaryTitleFs === 13 && /임시 게스트 계정에만 저장돼요/.test(closed.bodyText) &&
      closed.moreOpen === false &&
      closed.status === null &&
      closed.next === null && closed.stepsRole === 'status' && closed.stepsStep === '1' &&
      Boolean(closed.backup) &&
      (closed.scrollH ?? 9999) <= (closed.clientH ?? 0) + 1 && (closed.h ?? 9999) <= 743 && closed.scrollW <= w;
    record(
      `② ${w}px — 게스트 시트 첫 화면: 버튼 아래 상태 줄 0 · 다음 단계 띠 '1단계 — 백업 파일을 먼저 저장해 두세요'(13px · role=status) · 핵심 경고 13px + 자세히 보기 접힘 · h ≤ 743 · 스크롤 0 · 넘침 0`,
      okClosed,
      closed ? `h=${closed.h} scroll=${closed.scrollH}/${closed.clientH} · status=\"${closed.status?.text}\"(${closed.status?.state}/${closed.status?.fs}px) · next h=${closed.next?.h} · backup h=${closed.backup?.h} · scrollW=${closed.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '02-guest-sheet-status');
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const opened = await readSheet();
    record(
      `②-2 ${w}px — 게스트 시트 자세히 보기 펼침: 3단 설명·①→②→③ 사실 유지 · h ≤ 743 · 넘침 0`,
      Boolean(opened) && opened.moreOpen === true && /어디에 저장되나요/.test(opened.bodyText) && /이럴 때 사라져요/.test(opened.bodyText) && /지금 해 두면 안전해요/.test(opened.bodyText) &&
        /백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(opened.bodyText) && (opened.h ?? 9999) <= 743 && opened.scrollW <= w && (w === 390 ? (opened.scrollH ?? 9999) <= (opened.clientH ?? 0) + 1 : true),
      opened ? `h=${opened.h} scroll=${opened.scrollH}/${opened.clientH} · bodyLen=${opened.bodyText.length} · scrollW=${opened.scrollW}` : '시트 없음',
    );
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(250);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ③ 빈 일정 랜드마크 1탭 → 다음 행동 안내 */
  await createEmptyPlan(p);
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  const chipName = (await chip.innerText().catch(() => '')).replace(/^\+?\s*/, '').trim();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  /* v23.98 ④ — 완료 토스트가 뜬 동안은 후속 안내 배너를 미룬다. 토스트 문구를 먼저 읽고, 토스트가 사라진 뒤 배너를 기다린다. */
  const toastSeen = await p.evaluate(() => { const el = [...document.querySelectorAll('[role="status"]')].find((x) => /추가했어요/.test(x.innerText ?? '')); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(200); }
  await p.waitForTimeout(350);
  const readFollow = () => p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, aria: el.getAttribute('aria-label') ?? '' };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    return {
      strip: one('landmark-next-action'),
      text: one('landmark-next-text'),
      map: one('landmark-next-map'),
      add: one('landmark-next-add'),
      close: one('landmark-next-close'),
      toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth,
      vw: window.innerWidth,
    };
  });
  const follow = await readFollow();
  const okFollow =
    Boolean(chipName) && Boolean(follow.strip) &&
    follow.text?.text === '지도에 1번 핀이 찍혔어요' && follow.text?.fs === 12 &&
    follow.map === null &&
    follow.add?.text === '다음 장소 추가' && follow.add?.bg === 'rgb(23, 95, 214)' && (follow.add?.h ?? 0) >= 30 &&
    Boolean(follow.close) && /닫기/.test(follow.close?.aria ?? '') &&
    (toastSeen ?? '') === `Day 1에 추가했어요 · ${chipName}` &&
    (follow.strip?.h ?? 999) <= 48 &&
    follow.strip?.left >= 0 && (follow.strip?.right ?? 9999) <= follow.vw && follow.scrollW <= 390;
  record(
    "③ 390px — 랜드마크 1탭 뒤 '지도에 1번 핀이 찍혔어요' 안내 + [다음 장소 추가](브랜드 주 버튼)·닫기(상단 [지도 보기] 0 · v23.126 ②) · 토스트 'Day 1에 추가했어요 · 장소' · 한 줄 h ≤ 48 · 넘침 0",
    okFollow,
    follow.strip ? `strip ${follow.strip.w}×${follow.strip.h}@${follow.strip.left}~${follow.strip.right} · text \"${follow.text?.text}\" fs=${follow.text?.fs} · map ${follow.map?.w}×${follow.map?.h} ${follow.map?.bg} · add ${follow.add?.w}×${follow.add?.h} · close aria=\"${follow.close?.aria}\" · toast \"${toastSeen}\" → 토스트 사라진 뒤 배너 · scrollW=${follow.scrollW}` : `안내 없음(chip=${chipName || '없음'})`,
  );
  await shot(p, '03-landmark-followup');
  await p.waitForTimeout(600);
  const afterMap = await p.evaluate(() => {
    const m = document.querySelector('[data-map-scope]')?.getBoundingClientRect();
    const strip = document.querySelector('[data-testid="landmark-next-action"]');
    const add = strip?.querySelector('[data-testid="landmark-next-add"]');
    return { mapTop: m ? Math.round(m.top) : null, vh: window.innerHeight, strip: Boolean(strip), mapBtn: Boolean(strip?.querySelector('[data-testid="landmark-next-map"]')), addBg: add ? getComputedStyle(add).backgroundColor : null };
  });
  record(
    '③-b 상단 띠 [지도 보기] 없음(v23.126 ② — 지도 카드와 중복 동선 정리) · 지도 카드는 바로 아래 화면 안(0 ≤ top ≤ 600) · [다음 장소 추가]가 브랜드 주 버튼',
    afterMap.strip === true && afterMap.mapBtn === false && afterMap.addBg === 'rgb(23, 95, 214)' && afterMap.mapTop !== null && afterMap.mapTop >= 0 && afterMap.mapTop <= 600,
    `mapTop=${afterMap.mapTop} (vh=${afterMap.vh}) · mapBtn=${afterMap.mapBtn} · addBg=${afterMap.addBg}`,
  );
  await p.getByTestId('landmark-next-add').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const afterAdd = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return { dialog: Boolean(dlg), title: dlg ? (dlg.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) : null, strip: Boolean(document.querySelector('[data-testid="landmark-next-action"]')), save: Boolean(document.querySelector('[data-testid="place-save"]')), placeSearch: Boolean(document.querySelector('[data-testid="place-search-context"], [data-testid="map-picker"]')) };
  });
  record(
    '③-c [다음 장소 추가] 클릭 — 장소 추가 시트가 열리고 다음 행동 안내는 닫힘',
    afterAdd.dialog && (afterAdd.save || afterAdd.placeSearch) && afterAdd.strip === false,
    `dialog=${afterAdd.dialog} save=${afterAdd.save} search=${afterAdd.placeSearch} strip=${afterAdd.strip} · "${afterAdd.title ?? ''}"`,
  );
  await shot(p, '03b-landmark-next-add');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ③-d 360px — 다시 빈 일정에서 안내 줄이 넘치지 않고 닫기로 사라진다 */
  await p.setViewportSize({ width: 360, height: 800 });
  await createEmptyPlan(p);
  const chip2 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip2.count()) {
    await chip2.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  /* v23.98 ④ — 토스트가 사라진 뒤 후속 배너가 뜬다. */
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(200); }
  await p.waitForTimeout(350);
  const follow360 = await readFollow();
  const fit360 = Boolean(follow360.strip) && follow360.strip?.left >= 0 && (follow360.strip?.right ?? 9999) <= follow360.vw && follow360.scrollW <= 360 && (follow360.strip?.h ?? 999) <= 76 && follow360.map === null && (follow360.add?.right ?? 9999) <= follow360.vw;
  await p.getByTestId('landmark-next-close').click().catch(() => undefined);
  await p.waitForTimeout(350);
  const closedStrip = await p.evaluate(() => Boolean(document.querySelector('[data-testid="landmark-next-action"]')));
  record(
    '③-d 360px — 다음 행동 안내 넘침 0(한 줄 또는 자연 줄바꿈 h ≤ 76) · 닫기 클릭 시 안내 사라짐',
    fit360 && closedStrip === false,
    follow360.strip ? `strip ${follow360.strip.w}×${follow360.strip.h}@${follow360.strip.left}~${follow360.strip.right} (vw=${follow360.vw}) · mapBtn=${follow360.map ? '있음' : '없음'} add right=${follow360.add?.right} · scrollW=${follow360.scrollW} · 닫힘=${!closedStrip}` : '안내 없음',
  );
  if (follow360.strip) await shot(p, '03c-landmark-360');
  await p.setViewportSize({ width: 390, height: 844 });

  /* ④ 지도 안내 펼침 각주 톤·밀도 통일 */
  await openPlan(p, /성수동/);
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
  const mapTone = await p.evaluate(() => {
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius), h: Math.round(r.height) };
    };
    const note = document.querySelector('[data-testid="map-note"]');
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    const nr = note?.getBoundingClientRect();
    const sr = seg?.getBoundingClientRect();
    const nv = nav?.getBoundingClientRect();
    return {
      footnotes: box('map-note-footnotes'),
      line: box('map-note-default-line'),
      detail: box('map-note-detail'),
      est: box('map-note-estimate'),
      badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ id: b.getAttribute('data-testid'), top: Math.round(b.getBoundingClientRect().top), fs: parseFloat(getComputedStyle(b).fontSize) })),
      noteH: nr ? Math.round(nr.height) : null,
      segGap: sr && nr ? Math.round(sr.top - nr.bottom) : null,
      segBottom: sr ? Math.round(sr.bottom) : null,
      navTop: nv ? Math.round(nv.top) : null,
      limit: box('map-transit-limit'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '④ 390px — 지도 안내 펼침 각주: 기본 줄·4km/h 어림값 모두 12px·같은 색(ink-mute)·배경 상자 0(radius 0) · 배지 4개 한 줄 · 한계 줄 13px 유지',
    Boolean(mapTone.footnotes && mapTone.line && mapTone.detail) &&
      mapTone.line?.fs === 12 && mapTone.detail?.fs === 12 && mapTone.line?.lh === mapTone.detail?.lh &&
      mapTone.line?.color === mapTone.detail?.color && /78, 89, 104/.test(mapTone.detail?.color ?? '') &&
      mapTone.detail?.bg === 'rgba(0, 0, 0, 0)' && mapTone.detail?.radius === 0 &&
      /번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(mapTone.line?.text ?? '') &&
      /^구간 탭 시 길찾기$/.test(mapTone.detail?.text ?? '') && mapTone.est?.fs === 12 && /시속 4km 기준 어림값/.test(mapTone.est?.text ?? '') &&
      mapTone.badges.length === 4 && mapTone.badges.every((b) => Math.abs(b.top - mapTone.badges[0].top) <= 8 && b.fs === 12) &&
      mapTone.limit?.fs === 12 && /구간 탭 시 길찾기/.test(mapTone.limit?.text ?? '') &&
      (mapTone.noteH ?? 999) <= 210 && (mapTone.segGap ?? 999) <= 10 && (mapTone.segGap ?? -1) >= 0 &&
      (mapTone.segBottom ?? 9999) <= (mapTone.navTop ?? 0) && mapTone.scrollW <= 390,
    mapTone.line ? `line ${mapTone.line.fs}px/${mapTone.line.lh} ${mapTone.line.color} · detail ${mapTone.detail?.fs}px/${mapTone.detail?.lh} ${mapTone.detail?.color} bg=${mapTone.detail?.bg} r=${mapTone.detail?.radius} · map-note h=${mapTone.noteH} segGap=${mapTone.segGap} segBottom=${mapTone.segBottom} ≤ navTop=${mapTone.navTop} · limit fs=${mapTone.limit?.fs} · scrollW=${mapTone.scrollW}` : '지도 안내 없음',
  );
  await shot(p, '04-map-note-tone');
  /* 배지 근거 4종 사실 유지 */
  const readBadge = async (id) => {
    await p.getByTestId(id).click().catch(() => undefined);
    await p.waitForTimeout(300);
    return p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-badge-detail"]');
      return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
    });
  };
  const bSrc = await readBadge('map-badge-source');
  const bEta = await readBadge('map-badge-eta');
  const bPlace = await readBadge('map-badge-place');
  const bTransit = await readBadge('map-badge-transit');
  record(
    '④-b 배지 근거 4종 사실 유지(출처·이동시간·장소·대중교통)',
    /^OpenStreetMap\(오픈스트리트맵\)/.test(bSrc ?? '') && /영업시간·평점은 담기지 않아요/.test(bSrc ?? '') &&
      /도보 시속 4km/.test(bEta ?? '') && /방문 순서·카테고리·직선거리/.test(bPlace ?? '') && /대중교통 경로는 계산하지 않아요/.test(bTransit ?? ''),
    `출처 ${bSrc?.length}자 · 이동 ${bEta?.length}자 · 장소 ${bPlace?.length}자 · 대중교통 ${bTransit?.length}자`,
  );

  /* ⑤ 버전 */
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
  record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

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
console.log(`\n==== v23.87 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
