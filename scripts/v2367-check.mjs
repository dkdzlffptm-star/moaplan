/**
 * v23.67 화면 검증 (데모, 390×844 · 360×800)
 *   ① 지도 조작 버튼 히트 44px — 보이는 32px 유지 · 잠금↔크게 보기 간격 8px 유지 ·
 *      elementFromPoint 로 누르는 띠를 실측: 위아래/좌우 44px 이상, 두 띠가 겹치지 않는다
 *   ② '근거 더 보기' 펼침 배지 — 390 에서 한 줄(h≤24) · 축약 문구 · 360 은 두 줄 이내 · 넘침 0
 *   ③ 빈 일정 CTA 위계 — 1차 2개(브랜드 채움) 나란히 · 보조 3개(흰 칩) 한 줄 · 흐름 안내는 위
 *   ④ 페이월 상태 문구 — '실결제 없음' 칩 + '정식 요금은 출시 때 따로 안내' 한 줄, 결제 없음 1곳
 *   ⑤ 게스트 백업 3단계 — '1 백업 파일 저장 → 2 로그인 → 3 복원' 한 줄, 시트가 화면 안에 들어온다(내부 스크롤 0)
 *   ⑥ 버전 · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2367
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2367');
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
const openMap = async (p) => {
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
  await p.waitForTimeout(700);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 지도 조작 버튼 히트 44px 영역 실측 + ② 배지 펼침 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await openPlan(p, /성수동/);
    await openMap(p);
    /* 컨트롤이 화면 가운데에 오게 지도 카드를 가운데로 당긴다 — 상단 고정 헤더(z-600) 밑으로 들어가면
       elementFromPoint 가 헤더를 돌려줘 히트 띠가 잘못 측정된다. */
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(500);
    const geom = await p.evaluate(() => {
      const scan = (testid) => {
        const el = document.querySelector(`[data-testid="${testid}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cx = Math.round(r.left + r.width / 2);
        const cy = Math.round(r.top + r.height / 2);
        const hit = (x, y) => {
          const h = document.elementFromPoint(x, y);
          return Boolean(h && (h === el || el.contains(h)));
        };
        let top = cy;
        let bottom = cy;
        let left = cx;
        let right = cx;
        while (top - 1 >= 0 && hit(cx, top - 1)) top -= 1;
        while (bottom + 1 < innerHeight && hit(cx, bottom + 1)) bottom += 1;
        while (left - 1 >= 0 && hit(left - 1, cy)) left -= 1;
        while (right + 1 < innerWidth && hit(right + 1, cy)) right += 1;
        return {
          rect: { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: Math.round(r.width), h: Math.round(r.height) },
          band: { top, bottom, left, right, w: right - left + 1, h: bottom - top + 1 },
        };
      };
      const lock = scan('map-drag-toggle');
      const imm = scan('map-immersive');
      const hintEl = document.querySelector('[data-testid="map-immersive-hint"]');
      const hintRect = hintEl ? hintEl.getBoundingClientRect() : null;
      return {
        lock,
        imm,
        gap: lock && imm ? Math.round(lock.rect.left - imm.rect.right) : null,
        hintRight: hintRect ? Math.round(hintRect.right) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `① ${w}px — 보이는 크기는 32px(잠금 73×32 · 크게 32×32) · 잠금↔크게 보기 간격 8px · 넘침 0`,
      Boolean(geom.lock) && Boolean(geom.imm) && geom.lock.rect.h === 32 && geom.imm.rect.w === 32 && geom.imm.rect.h === 32 && geom.gap === 8 && geom.scrollW <= w,
      `잠금 ${geom.lock?.rect.w}×${geom.lock?.rect.h} · 크게 ${geom.imm?.rect.w}×${geom.imm?.rect.h} · 간격 ${geom.gap}px`,
    );
    record(
      `① ${w}px — 누르는 띠(실측)가 잠금 ${geom.lock?.band.h}px · 크게 ${geom.imm?.band.w}×${geom.imm?.band.h}px 로 44px 이상`,
      (geom.lock?.band.h ?? 0) >= 44 && (geom.imm?.band.h ?? 0) >= 44 && (geom.imm?.band.w ?? 0) >= 44 && geom.lock?.band.w >= 44,
      `잠금 띠 h=${geom.lock?.band.h}(${geom.lock?.band.top}~${geom.lock?.band.bottom}) · 크게 띠 ${geom.imm?.band.w}×${geom.imm?.band.h}(${geom.imm?.band.top}~${geom.imm?.band.bottom})`,
    );
    record(
      `① ${w}px — 두 히트 띠가 겹치지 않는다(크게 오른끝 < 잠금 왼끝) · 첫 1회 힌트와도 안 겹친다`,
      Boolean(geom.lock && geom.imm) && geom.imm.band.right < geom.lock.band.left && (geom.hintRight === null || geom.hintRight <= geom.imm.band.left),
      `크게 띠 오른끝 ${geom.imm?.band.right} < 잠금 띠 왼끝 ${geom.lock?.band.left} · 힌트 오른끝 ${geom.hintRight ?? '없음'} ≤ 크게 띠 왼끝 ${geom.imm?.band.left}`,
    );
    if (w === 390) await shot(p, '01-map-hit-44');

    /* ② 메타 아코디언 — 기본 접힘(토글 한 줄 + 한계 줄), 펼치면 배지 4개가 한 줄 (v23.73 ① 계약 갱신) */
    const closed = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="map-meta-toggle"]');
      const limit = document.querySelector('[data-testid="map-transit-limit"]');
      return {
        toggle: t ? (t.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        badges: Boolean(document.querySelector('[data-testid="map-badges"]')),
        limit: Boolean(limit),
      };
    });
    record(
      `② ${w}px — 접힘 상태는 메타 토글 한 줄 + 한계 줄(배지·기본 줄은 접힘)`,
      Boolean(closed.toggle) && /지도 안내/.test(closed.toggle) && closed.badges === false && closed.limit === true,
      `toggle="${closed.toggle}" · badges=${closed.badges} · limit=${closed.limit}`,
    );
    await p.getByTestId('map-meta-toggle').evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(450);
    const opened = await p.evaluate(() => {
      const wrap = document.querySelector('[data-testid="map-badges"]');
      if (!wrap) return null;
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').trim(), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right) };
      };
      const ids = ['map-badge-source', 'map-badge-eta', 'map-badge-place', 'map-badge-transit'].map(one);
      return {
        h: Math.round(wrap.getBoundingClientRect().height),
        text: (wrap.innerText ?? '').replace(/\s+/g, ' ').trim(),
        items: ids,
        oneRow: ids.every((i) => i && Math.abs(i.top - ids[0].top) <= 8),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (w === 390) {
      record(
        `② ${w}px — 펼친 배지 4개가 한 줄(h=${opened?.h})에 들어가고 문구가 짧아졌다`,
        Boolean(opened) && opened.h <= 24 && opened.oneRow === true && opened.scrollW <= w &&
          /지도 · (OSM|구글|Google|카카오|Kakao)/.test(opened.text) /* v23.175 계약 갱신 — v23.128 ⑤ 에서 지도 출처 배지를 '구글'·'카카오' 한글로 줄였다(구글 지도가 실제로 뜨면 '지도 · 구글'). */ && /장소 · 이름·좌표/.test(opened.text) && /대중교통 · 앱에서/.test(opened.text) && !/근거 더 보기/.test(opened.text),
        opened ? `h=${opened.h} 한줄=${opened.oneRow} · "${opened.text}"` : '없음',
      );
    } else {
      record(
        `② ${w}px — 360 에서도 짧아진 문구로 두 줄 이내(h≤56 · 12px v23.82 ③) · 넘침 0`,
        Boolean(opened) && opened.h <= 56 && opened.scrollW <= w && /대중교통 · 앱에서/.test(opened.text),
        opened ? `h=${opened.h} · "${opened.text}"` : '없음',
      );
    }
    if (w === 390) {
      await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
      await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
      await p.waitForTimeout(350);
      await shot(p, '02-map-badges-open');
    }
    await p.getByTestId('map-meta-toggle').evaluate((el) => el.click()).catch(() => undefined);
    await p.waitForTimeout(300);
    const recollapsed = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="map-meta-toggle"]');
      return { toggle: t ? (t.innerText ?? '').replace(/\s+/g, ' ').trim() : null, badges: Boolean(document.querySelector('[data-testid="map-badges"]')) };
    });
    record(
      `② ${w}px — '안내 접기'로 돌아오면 다시 토글 한 줄(배지 접힘)`,
      Boolean(recollapsed.toggle) && /지도 안내/.test(recollapsed.toggle) && recollapsed.badges === false,
      `toggle="${recollapsed.toggle}" · badges=${recollapsed.badges}`,
    );
  }

  /* ③ 빈 일정 CTA 위계 — 새 오사카 일정(빈 상태) */
  await p.setViewportSize({ width: 390, height: 844 });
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
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    if (!(await p.getByTestId('timeline-add-first').count())) {
      /* 화면 이동 뒤 빈 오사카 일정으로 돌아온다 */
      await openPlan(p, /오사카/);
    }
    const cta = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight) };
      };
      const flow = document.querySelector('[data-testid="empty-flow"]')?.getBoundingClientRect();
      return {
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), note: one('empty-guest-note'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'),
        flowBottom: flow ? Math.round(flow.bottom) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    /* v23.69 ① 계약 갱신 — 1차는 '첫 장소 추가' 하나(브랜드 채움·48px·전체 폭), AI 코스는 테두리 보조,
       그 사이에 게스트에게 '로그인 없이 바로 시작' 한 줄이 붙는다. */
    const addFilled = Boolean(cta.add) && cta.add.bg === 'rgb(23, 95, 214)' && cta.add.color === 'rgb(255, 255, 255)' && cta.add.h >= 48 && cta.add.w >= 260;
    record(
      `③ ${w}px — 1차 행동 하나(첫 장소 추가) · 브랜드 채움 · 흰 글자 · 48px 이상 · 전체 폭`,
      addFilled,
      cta.add ? `장소 ${cta.add.w}×${cta.add.h}@${cta.add.left} · bg ${cta.add.bg} · fs ${cta.add.fs}` : '없음',
    );
    record(
      `③ ${w}px — AI 10초 코스는 테두리 보조(흰 배경·브랜드 글자·44px 이상) · 첫 장소 추가 아래`,
      Boolean(cta.ai) && cta.ai.bg === 'rgb(255, 255, 255)' && cta.ai.color === 'rgb(23, 95, 214)' && cta.ai.h >= 44 && cta.ai.top >= cta.add.top + cta.add.h + 2 && cta.ai.w >= 260,
      cta.ai ? `AI ${cta.ai.w}×${cta.ai.h}@${cta.ai.top} · bg ${cta.ai.bg} · fg ${cta.ai.color}` : '없음',
    );
    record(
      `③ ${w}px — 게스트 안내 한 줄(로그인 없이 바로 시작)이 첫 버튼 바로 아래 · 가로 넘침 0`,
      Boolean(cta.note) && /로그인 없이 바로 시작/.test(cta.note?.text ?? '') && cta.note.top >= cta.add.top + cta.add.h && cta.note.top + cta.note.h <= (cta.ai?.top ?? 9999) && cta.note.right <= w && (cta.note?.fs ?? 99) <= 12,
      cta.note ? `"${cta.note.text}" ${cta.note.w}×${cta.note.h}@${cta.note.top} · fs ${cta.note.fs}` : '없음',
    );
    const secondary = [cta.memo, cta.map, cta.course].filter(Boolean);
    record(
      `③ ${w}px — 보조 3개(메모 추가 · 지도에서 선택 · 공개 코스)는 가벼운 글자 칩(투명 배경·ink-soft) · 1차보다 작다 · 한 줄`,
      secondary.length === 3 && /* v23.75 ③ — 알약 배경 대신 가벼운 글자 칩(투명 배경) · 11.5px. */ secondary.every((b) => b.bg === 'rgb(255, 255, 255)' && b.color === 'rgb(78, 89, 104)' && b.h <= 36 && b.fs <= 12 && b.fw <= 600) &&
        Math.abs(cta.memo.top - cta.course.top) <= 1 && cta.memo.top >= cta.ai.top + cta.ai.h,
      secondary.length ? secondary.map((b) => `${b.text} ${b.w}×${b.h}/${b.fs}px/${b.fw}`).join(' · ') : '없음',
    );
    record(
      `③ ${w}px — 흐름 안내가 첫 버튼 위 · 가로 넘침 0`,
      (cta.flowBottom ?? 9999) <= (cta.add?.top ?? 0) && cta.scrollW <= w,
      `흐름 아래 ${cta.flowBottom} ≤ 버튼 ${cta.add?.top} · scrollW=${cta.scrollW}`,
    );
    if (w === 390) await shot(p, '03-empty-cta-hierarchy');
  }

  /* ④ 페이월 상태 문구 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const pay = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const leaves = dlg
      ? [...dlg.querySelectorAll('*')].filter((el) => el.children.length === 0 && /베타/.test(el.textContent ?? '')).filter((el) => !el.closest('details:not([open])')).filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < 820 && r.bottom > 0; }).map((el) => (el.textContent ?? '').trim().replace(/\s+/g, ' '))
      : [];
    return {
      cta: box('[data-testid="pro-trial-start"]'),
      chip: box('[data-testid="pro-cta-beta-chip"]'),
      note: box('[data-testid="pro-beta-note"]'),
      row: box('[data-testid="pro-cta-note-row"]'),
      betaLeaves: [...new Set(leaves)],
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "④ 페이월 CTA 아래 — 칩 '실결제 없음' + 고지 한 문장이 한 상자(버튼 바로 아래 · v23.99 한 문장 고정)",
    Boolean(pay.chip) && /실결제·자동 전환 없음/.test(pay.chip?.text ?? '') && Boolean(pay.note) && /누르면 바로 켜져요/.test(pay.note?.text ?? '') &&
      /* v23.110 ② — 고지가 한 줄로 줄어 칩과 같은 줄에 나란히 설 수 있다 */
      ((pay.chip?.bottom ?? 0) <= (pay.note?.top ?? 9999) + 4 || Math.abs((pay.chip?.top ?? 0) - (pay.note?.top ?? 0)) <= 6) && (pay.chip?.top ?? 0) >= (pay.cta?.bottom ?? 0) - 2 && (pay.row?.right ?? 999) <= 390,
    `칩 "${pay.chip?.text}" ${pay.chip?.w}×${pay.chip?.h} · 고지 "${pay.note?.text}" · CTA 아래 ${pay.cta?.bottom} ≤ ${pay.chip?.top}`,
  );
  record(
    '④ 결제 없음 문구는 CTA 근처 한 곳(칩)뿐 — 고지가 되풀이하지 않고 베타도 고지 문장 밖',
    !/결제 없/.test(pay.note?.text ?? '') && !/베타/.test(pay.note?.text ?? '') && pay.betaLeaves.length <= 3 && pay.scrollW <= 390,
    `고지 "${pay.note?.text}" · 보이는 베타 문장 ${pay.betaLeaves.length}곳 ${JSON.stringify(pay.betaLeaves)}`,
  );
  await shot(p, '04-paywall-state');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 게스트 백업 3단계 — 마이 › 게스트 저장 안내 시트 */
  /* 확인 버튼이 보이도록 '이틀 전 백업한 적 있음 · 아직 확인 안 함' 상태를 만든다. */
  await p.evaluate(() => {
    try {
      const d = new Date();
      d.setDate(d.getDate() - 2);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      localStorage.removeItem('moaplan.backup.confirmedAt');
    } catch {
      /* ignore */
    }
  });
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
    await p.waitForTimeout(900);
  }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return { dlg: false, steps: null };
    const r = steps.getBoundingClientRect();
    return {
      dlg: true,
      steps: { text: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) },
      dialog: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      confirm: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirm"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "⑤ 게스트 저장 시트 — '1 백업 파일 저장 → 2 로그인 → 3 복원' 이 한 줄",
    Boolean(sheet.steps) && /백업 파일 저장/.test(sheet.steps?.text ?? '') && /로그인/.test(sheet.steps?.text ?? '') && /복원/.test(sheet.steps?.text ?? '') && /→/.test(sheet.steps?.text ?? '') && (sheet.steps?.h ?? 99) <= 44 && (sheet.steps?.right ?? 999) <= 390,
    sheet.steps ? `"${sheet.steps.text}" · ${sheet.steps.w}×${sheet.steps.h}` : '없음',
  );
  record(
    '⑤ 3단계 줄을 넣어도 시트가 화면 안에 들어온다(내부 스크롤 0) · 기존 확인 버튼 유지',
    Boolean(sheet.dialog) && sheet.dialog.scrollH <= sheet.dialog.clientH + 1 && sheet.dialog.h <= 743 && sheet.confirm === true && sheet.scrollW <= 390,
    sheet.dialog ? `시트 h=${sheet.dialog.h} scrollH=${sheet.dialog.scrollH} clientH=${sheet.dialog.clientH} · 확인버튼=${sheet.confirm}` : '없음',
  );
  await shot(p, '05-guest-sheet-steps');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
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
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      meText = await p.evaluate(() => document.body.innerText);
    }
  }
  record('⑥ 마이 — 화면 버전이 빌드 버전과 같다', meText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '06-me-version');

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots }, null, 1));
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.67 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
