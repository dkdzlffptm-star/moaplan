/**
 * v23.64 화면 검증 (데모, 390×844 · 360×800)
 *   ① 페이월 — '지금은 전부 무료 · 정식 출시 후 팀 패스 3,900원' 기준 줄이 **시트 맨 위에서**
 *      고정 CTA 아래로 잘리지 않는다(390 은 경계 카드 전체 · 360 은 기준 줄) · 헤더 잘림 0 · 금액 1회
 *   ② 정산 — 무료 정산과 패스 리포트의 차이를 비교 기준 한 줄로 보여 준다(넘침 0 · 40px 이내)
 *   ③ 지도 — 폴백 '구글맵 앱에서 이 동선 보기'가 안내문 첫 줄 · '근거 더 보기'를 펼쳐도 같은 자리
 *   ④ 지도 — ⤢ 아이콘 아래 상시 라벨(32×12)이 1회 힌트가 닫힌 뒤에도 남는다 · 누르면 몰입/복귀
 *   ⑤ 게스트 백업 — 이 기기 백업 2번째·3번째 안내(3번째는 계정으로 옮겨 두기 권장) · 자동 이관 없음
 *   ⑥ 5행 비교표를 펼쳐도 기준 줄·헤더가 가려지지 않는다
 *   ⑦ 버전 · ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2364
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2364');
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
      /* v23.68 ② 계약 갱신 — 1회 힌트를 이미 쓴 상태에서 상시 라벨을 잰다(힌트↔라벨은 같은 자리 either/or). */
      'moaplan.mapImmersiveHint.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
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

  /* ① 페이월 — 기준 줄이 시트 맨 위에서 잘리지 않는다 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
      if (sc) sc.scrollTop = 0;
    }).catch(() => undefined);
    await p.waitForTimeout(350);
    const pay = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left), text: (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dlg = document.querySelector('[role="dialog"]');
      return {
        dlg: dlg ? { top: Math.round(dlg.getBoundingClientRect().top), bottom: Math.round(dlg.getBoundingClientRect().bottom), scrollTop: dlg.scrollTop } : null,
        baseline: box('[data-testid="pro-free-baseline"]'),
        card: box('[data-testid="pro-compare-glance"]'),
        free: box('[data-testid="pro-pass-free-box"]'),
        paid: box('[data-testid="pro-pass-paid-box"]'),
        example: box('[data-testid="pro-pass-example"]'),
        h2: box('[role="dialog"] h2'),
        ctaWrap: box('[role="dialog"] .sticky.-bottom-5'),
        note: box('[data-testid="pro-beta-note"]'),
        money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 기준 줄이 시트 맨 위에서 고정 CTA 위에 온전히 보인다`,
      Boolean(pay.baseline) && (pay.baseline?.bottom ?? 9999) <= (pay.ctaWrap?.top ?? 0) && (pay.baseline?.top ?? 0) >= (pay.dlg?.top ?? 0),
      `기준 줄 ${pay.baseline?.top}~${pay.baseline?.bottom} ≤ CTA ${pay.ctaWrap?.top} · 시트 ${pay.dlg?.top}`,
    );
    record(
      `① ${w}px — 헤더 잘림 0 · 금액 1회 · 2열 칩 불변`,
      (pay.h2?.top ?? 0) >= (pay.dlg?.top ?? 0) && pay.money === 1 && Boolean(pay.free) && Boolean(pay.paid) && (pay.free?.h ?? 99) <= 22 && /계속 무료/.test(pay.free?.text ?? '') && /지금 베타 · 이 기기만/.test(pay.baseline?.text ?? '') && (pay.scrollW ?? 9999) <= w,
      `h2@${pay.h2?.top} ≥ 시트 ${pay.dlg?.top} · 금액 ${pay.money} · 칩 h=${pay.example?.h} · 넘침 ${pay.scrollW}`,
    );
    if (w === 390) {
      record(
        '① 390px — 경계 카드 전체가 CTA 위에 들어온다(기준 줄만이 아니라 카드 끝도)',
        (pay.card?.bottom ?? 9999) <= (pay.ctaWrap?.top ?? 0),
        `카드 ${pay.card?.top}~${pay.card?.bottom} ≤ CTA ${pay.ctaWrap?.top}`,
      );
      await shot(p, '01-paywall-baseline-top');
    } else {
      await shot(p, '02-paywall-baseline-top-360');
    }

    /* ⑥ 5행 비교표를 펼쳐도 헤더·기준 줄이 가려지지 않는다 */
    const toggle = p.getByTestId('pro-compare-toggle').first();
    if (await toggle.count()) {
      await toggle.locator('summary').first().click().catch(() => undefined);
      await p.waitForTimeout(700);
      const open = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="pro-compare-toggle"]');
        const base = document.querySelector('[data-testid="pro-free-baseline"]');
        const rows = [...document.querySelectorAll('[data-testid="pro-compare-toggle"] .grid')];
        const cta = document.querySelector('[role="dialog"] .sticky.-bottom-5');
        const last = rows[rows.length - 1]?.getBoundingClientRect();
        const dlg = document.querySelector('[role="dialog"]');
        return {
          open: el?.hasAttribute('open') ?? false,
          rows: rows.length,
          baseText: (base?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          baseH: base ? Math.round(base.getBoundingClientRect().height) : null,
          lastBottom: last ? Math.round(last.bottom) : null,
          ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
          scrollTop: dlg ? Math.round(dlg.scrollTop) : null,
        };
      });
      record(
        `⑥ ${w}px — 5행 비교표를 펼쳐도 기준 줄이 살아 있고 마지막 행이 CTA 위에 온다`,
        open.open && open.rows >= 5 && /3,900원/.test(open.baseText) && (open.baseH ?? 0) >= 20 && (open.lastBottom ?? 9999) <= (open.ctaTop ?? 0),
        `open=${open.open} · 행 ${open.rows} · 기준 줄 h=${open.baseH} · 마지막 행 ${open.lastBottom} ≤ CTA ${open.ctaTop} · scrollTop ${open.scrollTop}`,
      );
      if (w === 390) await shot(p, '03-paywall-compare-open');
    }
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* ② 정산 — 비교 기준 한 줄 */
  await p.setViewportSize({ width: 390, height: 844 });
  await openPlan(p, /성수동/);
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1500);
  const cmp = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="split-pass-block"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(r.height),
      w: Math.round(r.width),
      right: Math.round(r.right),
      scrollW: document.documentElement.scrollWidth,
      basis: Boolean(document.querySelector('[data-testid="split-pass-basis"]')),
    };
  });
  record(
    '② 정산 — 팀 패스 안내 한 블록(무료 베타 · 리포트 PDF·CSV·오프라인 팩 · 1인당 근거)으로 모았다(v23.82 ③)',
    Boolean(cmp) && /지금은 전부 무료 베타/.test(cmp?.text ?? '') && /PDF·CSV/.test(cmp?.text ?? '') && /일정 1건에 한 번/.test(cmp?.text ?? '') && (cmp?.h ?? 999) <= 120 && (cmp?.scrollW ?? 9999) <= 390,
    cmp ? `h=${cmp.h} · "${cmp.text.slice(0, 70)}"` : '없음',
  );
  record(
    '② 정산 — 1인당 근거 줄과 나란히 있고 화면에서 사라지지 않는다',
    Boolean(cmp?.basis) && (cmp?.right ?? 9999) <= 390,
    `기준 줄 유지=${cmp?.basis} · 오른쪽 끝 ${cmp?.right}`,
  );
  await p.getByTestId('split-pass-block').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(300);
  await shot(p, '04-split-pass-compare');

  /* ③④ 지도 — 폴백 링크 첫 줄 · 크게 보기 상시 라벨 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(600);
  /* 폴백이 아니면(키가 살아 있으면) 링크는 원래 없다 — 그 사실을 detail 에 남긴다. */
  const fallbackState = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope][data-map-active]');
    return { active: scope?.getAttribute('data-map-active') ?? null };
  });
  if (fallbackState.active === 'basic') {
    const rows = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
      };
      /* v23.73 ① 계약 갱신 — 배지·기본 줄·근거는 접이식 메타(map-meta-head) 안.
         v23.110 ③ — 국내 OSM 폴백은 고지와 메타 헤더를 한 상자 한 줄로 합치고, 길찾기 링크는 아래 '외부 지도 길찾기' 알약이 맡는다. */
      return { block: box('[data-testid="map-fallback-block"]'), link: box('[data-testid="map-google-route"]'), ext: box('[data-testid="map-external-directions"]'), badges: box('[data-testid="map-meta-head"]'), note: box('[data-testid="map-note"]') };
    });
    record(
      '③ 지도 — 국내 OSM 폴백 한 줄 압축: 고지·메타 헤더가 한 상자 안 · 파란 동선 버튼 대신 외부 지도 길찾기 알약',
      Boolean(rows.block) && Boolean(rows.badges) && (rows.badges?.top ?? 0) >= (rows.block?.top ?? 0) - 1 && (rows.badges?.bottom ?? 0) <= (rows.block?.bottom ?? 0) + 1 && rows.link === null && Boolean(rows.ext) && (rows.ext?.top ?? 0) >= (rows.block?.bottom ?? 0) - 1 && (rows.ext?.h ?? 0) >= 30,
      `상자 ${rows.block?.top}~${rows.block?.bottom} ⊃ 메타 헤더 ${rows.badges?.top}~${rows.badges?.bottom} · 파란 링크 ${rows.link ? '있음' : '없음'} · 외부 지도 길찾기 ${rows.ext?.top}~${rows.ext?.bottom} h=${rows.ext?.h}`,
    );
    const more = p.getByTestId('map-meta-toggle').first();
    if (await more.count()) {
      await more.click().catch(() => undefined);
      await p.waitForTimeout(600);
    }
    const srcBadge = p.getByTestId('map-badge-source').first();
    if (await srcBadge.count()) {
      await srcBadge.click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(400);
    }
    const after = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
      };
      return { link: box('[data-testid="map-google-route"]'), ext: box('[data-testid="map-external-directions"]'), badges: box('[data-testid="map-badges"]'), detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')) };
    });
    record(
      "③ 지도 — 메타 아코디언을 펼쳐 근거를 열어도 외부 지도 길찾기 알약이 같은 자리에 남는다",
      Boolean(after.ext) && Boolean(after.badges) && (after.ext?.top ?? 0) >= (after.badges?.bottom ?? 0) - 1 && after.detail === true && after.link === null,
      `펼침 detail=${after.detail} · 배지 ${after.badges?.top}~${after.badges?.bottom} < 외부 지도 길찾기 ${after.ext?.top}~${after.ext?.bottom} · 파란 링크 ${after.link ? '있음' : '없음'}`,
    );
    await shot(p, '05-map-google-route-first');
    if (await more.count()) {
      await more.click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
  } else {
    record('③ 지도 — 폴백 링크는 폴백일 때만(이번 데모는 폴백 아님)', true, `active=${fallbackState.active} · 링크 조건부(계약은 단위 ④)`);
  }

  const immLabel = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-immersive-label"]');
    const btn = document.querySelector('[data-testid="map-immersive"]');
    if (!el || !btn) return null;
    const r = el.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const centerGap = Math.abs((r.top + r.bottom) / 2 - (b.top + b.bottom) / 2);
    return { text: (el.innerText ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), btnLeft: Math.round(b.left), centerGap: Math.round(centerGap), pe: getComputedStyle(el).pointerEvents };
  });
  /* v23.68 ② 계약 갱신 — 라벨은 아이콘 **왼쪽·같은 높이**에 붙는다(지도 위 요소 하나 감소). */
  record(
    '④ 지도 — ⤢ 아이콘 왼쪽 상시 라벨이 보인다(같은 높이 · 겹침 없음)',
    Boolean(immLabel) && (immLabel?.h ?? 0) >= 10 && (immLabel?.right ?? 999) <= (immLabel?.btnLeft ?? 0) - 1 && (immLabel?.centerGap ?? 99) <= 8 && immLabel?.pe === 'none',
    immLabel ? `"${immLabel.text}" ${immLabel.w}×${immLabel.h} 우끝 ${immLabel.right} ≤ 버튼 왼끝 ${immLabel.btnLeft} · 높이차 ${immLabel.centerGap} · ${immLabel.pe}` : '없음',
  );
  const immToggle = await p.evaluate(async () => {
    const btn = document.querySelector('[data-testid="map-immersive"]');
    const before = { pressed: btn?.getAttribute('aria-pressed'), label: document.querySelector('[data-testid="map-immersive-label"]')?.textContent?.trim() };
    btn?.click();
    await new Promise((r) => setTimeout(r, 700));
    const after = { pressed: btn?.getAttribute('aria-pressed'), label: document.querySelector('[data-testid="map-immersive-label"]')?.textContent?.trim() };
    return { before, after };
  });
  record(
    '④ 지도 — 라벨이 몰입 상태를 따라간다(크게 ↔ 원래)',
    /크게/.test(immToggle.before.label ?? '') && /원래/.test(immToggle.after.label ?? '') && immToggle.after.pressed === 'true',
    `${immToggle.before.label}(${immToggle.before.pressed}) → ${immToggle.after.label}(${immToggle.after.pressed})`,
  );
  await p.evaluate(() => document.querySelector('[data-testid="map-immersive"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await p.waitForTimeout(600);
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(300);
  await shot(p, '06-map-immersive-label');

  /* ⑤ 게스트 백업 횟수 안내 */
  for (const [count, name] of [[2, '07-guest-backup-count-2'], [3, '08-guest-backup-count-3']]) {
    await p.evaluate((n) => {
      try {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
        localStorage.setItem('moaplan.backup.confirmedAt', new Date().toISOString());
        localStorage.setItem('moaplan.backup.count', String(n));
      } catch { /* ignore */ }
    }, count);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    /* 게스트 배너가 접혀 있으면 펼치고, 저장 안내 칩을 눌러 시트를 연다(열림 상태는 매번 확인한다). */
    for (let i = 0; i < 3; i += 1) {
      if (await p.getByTestId('guest-save-sheet').count()) break;
      const warn = p.getByTestId('guest-warning-toggle');
      if ((await warn.count()) && i === 0) {
        const expanded = await p.evaluate(() => document.querySelector('[data-testid="guest-warning-toggle"]')?.getAttribute('aria-expanded'));
        if (expanded === 'false') await warn.first().click().catch(() => undefined);
        await p.waitForTimeout(500);
      }
      const info = p.getByTestId('me-guest-save-info');
      if (await info.count()) {
        await info.first().click().catch(() => undefined);
        await p.waitForTimeout(900);
      }
    }
    record(`⑤ ${count}회차 — 저장·백업 시트가 열렸다`, (await p.getByTestId('guest-save-sheet').count()) > 0, `testid guest-save-sheet`);
    const line = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-sheet-backup-count"]');
      return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height) } : null;
    });
    record(
      count === 2 ? '⑤ 게스트 — 백업 2번째는 횟수만 사실대로 적는다' : "⑤ 게스트 — 백업 3번째는 '계정으로 옮겨 두기'를 권한다",
      count === 2 ? Boolean(line) && /백업 2번째/.test(line?.text ?? '') && !/계정으로 옮겨/.test(line?.text ?? '') : Boolean(line) && /백업 3번째/.test(line?.text ?? '') && /계정으로 옮겨 두면/.test(line?.text ?? ''),
      line ? `"${line.text}" · h=${line.h}` : '없음',
    );
    await shot(p, name);
    const closeSheet = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await closeSheet.count()) await closeSheet.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }

  /* ⑦ 버전 */
  await p.evaluate(() => localStorage.removeItem('moaplan.backup.count')).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  /* 앱 버전 줄은 마이 › 고급 안에 있다 — 고급을 펼친 상태로 열어 값을 읽는다. */
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch { /* ignore */ }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  record('⑦ 마이 — 화면 버전이 빌드 버전과 같다', meText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '09-me-version');

  /* ⑧ pageerror */
  record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots }, null, 1));
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.64 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
