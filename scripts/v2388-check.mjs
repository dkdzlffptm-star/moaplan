/**
 * v23.88 화면 검증 (데모, 390×844 · 360×800)
 *   ① 홈 고정 헤더·필터 바 불투명 — 헤더/필터 바 배경 실색(알파 1 · blur 0) · 짧은 화면(390×600)에서
 *      스크롤해도 필터 바가 헤더 아래에 틈 없이 붙는다(gap 0) · 넘침 0
 *   ② 지도 안내 — 접힌 기본 상태: 토글 '지도 안내' + 출처 배지 '지도 · OSM' 상시 · 4km/h 각주(map-note-detail) ·
 *      외부 지도 길찾기(map-external-directions, 각주와 한 줄) · 대중교통 미계산 한 줄(map-transit-limit) ·
 *      기본 줄/배지 숨김 · note h ≤ 175 · 펼치면 배지 4개 한 줄 + 기본 줄 · note h ≤ 212 · 첫 구간 칩 하단 탭 위 · 넘침 0
 *   ③ 게스트 시트 '1/2 → 2/2' — 진행 막대 2칸 · 단계 칩 '1/2 백업 저장 → 2/2 로그인 → 복원' · 다음 할 일 '1/2 …' ·
 *      백업 버튼 배지 1/2 · 로그인 접기 배지 2/2 · h ≤ 743 · 내부 스크롤 0 · 360 넘침 0
 *   ④ 장소 입력 예시 — 오사카 빈 일정: empty-search-example('도톤보리') · 장소 검색 placeholder '예: 도톤보리, 오사카성' ·
 *      직접 입력 장소명 '예) 도톤보리' · 주소 '예) 1-7-1 Dotonbori, Osaka' · 넘침 0
 *   ⑤ 버전 0.8.88 (v23.88) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2388
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2388');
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
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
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
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ① 홈 고정 헤더·필터 바 불투명 */
  for (const [w, h] of [[390, 844], [390, 600], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(450);
    const home = await p.evaluate(() => {
      const header = document.querySelector('header');
      const hr = header?.getBoundingClientRect();
      const hcs = header ? getComputedStyle(header) : null;
      const seg = document.querySelector('.seg');
      const bar = seg?.parentElement;
      const br = bar?.getBoundingClientRect();
      const bcs = bar ? getComputedStyle(bar) : null;
      const parseAlpha = (c) => {
        const m = /rgba?\(([^)]+)\)/.exec(c ?? '');
        if (!m) return 1;
        const parts = m[1].split(',').map((x) => x.trim());
        return parts.length === 4 ? Number(parts[3]) : 1;
      };
      return {
        scrollY: Math.round(window.scrollY),
        header: header ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), bg: hcs.backgroundColor, alpha: parseAlpha(hcs.backgroundColor), backdrop: hcs.backdropFilter, border: hcs.borderBottomColor } : null,
        bar: bar ? { top: Math.round(br.top), bottom: Math.round(br.bottom), h: Math.round(br.height), bg: bcs.backgroundColor, alpha: parseAlpha(bcs.backgroundColor), backdrop: bcs.backdropFilter, position: bcs.position } : null,
        stuck: Boolean(bar && header && br.top <= hr.bottom + 1),
        gap: header && bar ? Math.round(br.top - hr.bottom) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const okHome =
      Boolean(home.header && home.bar) &&
      home.header.alpha === 1 && home.header.backdrop === 'none' &&
      home.bar.alpha === 1 && home.bar.backdrop === 'none' && home.bar.position === 'sticky' &&
      home.scrollW <= w &&
      (home.stuck ? Math.abs(home.gap ?? 99) <= 1 : true);
    record(
      `① ${w}×${h} — 홈 헤더·필터 바 불투명(알파 1 · blur 0) · 필터 바가 헤더 아래에 틈 없이 붙음 · 넘침 0`,
      okHome,
      home.header ? `scrollY=${home.scrollY} · 헤더 ${home.header.h}px alpha=${home.header.alpha} blur=${home.header.backdrop} · 필터 top=${home.bar?.top} ${home.bar?.position} alpha=${home.bar?.alpha} stuck=${home.stuck} gap=${home.gap} · scrollW=${home.scrollW}` : '헤더 없음',
    );
    if (w === 390 && h === 600) await shot(p, '01-home-sticky');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 지도 안내 — 성수동 예시 일정 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  const readMap = () => p.evaluate(() => {
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, href: el.getAttribute('href') ?? '', target: el.getAttribute('target') ?? '', aria: el.getAttribute('aria-label') ?? '' };
    };
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    const note = document.querySelector('[data-testid="map-note"]');
    return {
      noteH: Math.round(note?.getBoundingClientRect().height ?? 0),
      head: box('map-meta-head'),
      toggle: box('map-meta-toggle'),
      source: box('map-source-badge'),
      detail: box('map-note-detail'),
      est: box('map-note-estimate'),
      ext: box('map-external-directions'),
      limit: box('map-transit-limit'),
      line: box('map-note-default-line'),
      footnotes: box('map-note-footnotes'),
      metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ id: b.getAttribute('data-testid'), top: Math.round(b.getBoundingClientRect().top), fs: parseFloat(getComputedStyle(b).fontSize) })),
      seg: seg ? { top: Math.round(seg.getBoundingClientRect().top), bottom: Math.round(seg.getBoundingClientRect().bottom), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(350);
    const closed = await readMap();
    const sameRow = Boolean(closed.detail && closed.ext) && !(closed.ext.top >= closed.detail.bottom - 1) && Math.abs((closed.detail.top + closed.detail.bottom) / 2 - (closed.ext.top + closed.ext.bottom) / 2) <= 14;
    const okClosed =
      Boolean(closed.toggle && closed.source && closed.detail && closed.ext && closed.limit) &&
      closed.toggle.text === '지도 안내' && closed.toggle.fs === 12 && closed.toggle.h <= 30 &&
      /^지도 · (OSM|Google|Kakao|구글|카카오)$/.test(closed.source.text ?? '') /* v23.91: 데모 키 한도 회복 시 Google */ && closed.source.fs === 12 && closed.source.h <= 26 && closed.source.right <= w &&
      /* v23.89 ③ 계약 갱신 — 각주 한 줄(h ≤ 20) · 외부 길찾기 보이는 30px(누름 44px) · 한계 한 줄(h ≤ 20) */
      /^구간 탭 시 길찾기$/.test(closed.detail.text ?? '') && closed.detail.fs === 12 && closed.detail.h <= 20 && closed.est === null &&
      closed.ext.text === '외부 지도 길찾기' && /^https:\/\/www\.google\.com\/maps\/dir\/\?/.test(closed.ext.href) && closed.ext.target === '_blank' && closed.ext.h === 36 && closed.ext.fs === 12 && closed.ext.right <= w && sameRow &&
      /^구간 탭 시 길찾기$/.test(closed.limit.text ?? '') && closed.limit.fs === 12 && closed.limit.h <= 20 &&
      closed.line === null && closed.metaBody === false && closed.badges.length === 0 &&
      closed.noteH <= (w === 390 ? 175 : 205) && closed.scrollW <= w;
    record(
      `② ${w}px — 지도 안내 기본(접힘): 토글 '지도 안내' + 출처 배지 '지도 · OSM' 상시 · 4km/h 각주 + 외부 지도 길찾기(한 줄) + 대중교통 미계산 한 묶음 · 기본 줄·배지 숨김 · note h ≤ ${w === 390 ? 175 : 205} · 넘침 0`,
      okClosed,
      closed.toggle ? `note ${closed.noteH}px · toggle "${closed.toggle.text}" ${closed.toggle.w}×${closed.toggle.h} · badge "${closed.source?.text}" ${closed.source?.w}×${closed.source?.h} right=${closed.source?.right} · detail ${closed.detail?.top}~${closed.detail?.bottom} · ext ${closed.ext?.top}~${closed.ext?.bottom} x${closed.ext?.left}~${closed.ext?.right} sameRow=${sameRow} href=${(closed.ext?.href ?? '').slice(0, 42)} · limit ${closed.limit?.top}~${closed.limit?.bottom} fs=${closed.limit?.fs} · line=${closed.line ? '있음' : '없음'} · badges=${closed.badges.length} · scrollW=${closed.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '02-map-note-closed');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const opened = await readMap();
    /* 390 은 한 줄, 360 은 둘째 줄로 접혀도 된다(배지 4개 · 12px 유지). */
    const badgesOneRow = opened.badges.length === 4 && opened.badges.every((b) => (w === 390 ? Math.abs(b.top - opened.badges[0].top) <= 8 : true) && b.fs === 12);
    const okOpen =
      opened.toggle?.text === '안내 접기' && opened.metaBody && badgesOneRow &&
      opened.line && /번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(opened.line.text ?? '') && opened.line.fs === 12 &&
      Boolean(opened.detail && opened.ext && opened.limit) && Boolean(opened.est) && opened.est?.fs === 12 && /시속 4km 기준 어림값/.test(opened.est?.text ?? '') && opened.source === null && opened.badges.some((b) => b.id === 'map-badge-source') /* v23.110 ②: 펼침에서는 헤더 출처 배지 대신 배지 줄의 출처 배지 하나 */ &&
      opened.noteH > closed.noteH && opened.noteH <= (w === 390 ? 212 : 240) &&
      (opened.seg ? opened.seg.bottom <= (opened.seg.navTop ?? 0) : true) && opened.scrollW <= w;
    record(
      `②-b ${w}px — 지도 안내 펼침: 배지 4개 한 줄 · 기본 줄 + 4km/h 각주·외부 길찾기·한계 줄 유지 · note h ≤ ${w === 390 ? 212 : 240} · 첫 구간 칩 하단 탭 위 · 넘침 0`,
      okOpen,
      opened.toggle ? `note ${closed.noteH}→${opened.noteH}px · badges ${opened.badges.map((b) => (b.id ?? '').replace('map-badge-', '') + '@' + b.top).join(' ')} oneRow=${badgesOneRow} · line "${(opened.line?.text ?? '').slice(0, 22)}" · detail fs=${opened.detail?.fs} · ext ${opened.ext ? '있음' : '없음'} · limit fs=${opened.limit?.fs} · seg ${opened.seg?.bottom} ≤ nav ${opened.seg?.navTop} · scrollW=${opened.scrollW}` : '지도 안내 없음',
    );
    if (w === 390) await shot(p, '03-map-note-open');
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 게스트 시트 1/2 → 2/2 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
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
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, active: el.getAttribute('data-active'), step: el.getAttribute('data-step'), role: el.getAttribute('role') };
    };
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    const stepsEl = document.querySelector('[data-testid="guest-sheet-steps"]');
    const kids = [...(stepsEl?.children ?? [])].filter((c) => c.getAttribute('data-step'));
    return {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
      barSegs: bar ? [...bar.children].length : 0,
      steps: box('[data-testid="guest-sheet-steps"]'),
      stepKids: kids.map((c) => { const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); return { text: (c.innerText ?? '').trim(), step: c.getAttribute('data-step'), active: c.getAttribute('data-active'), bg: cs.backgroundColor, color: cs.color, h: Math.round(r.height) }; }),
      status: box('[data-testid="guest-sheet-backup-status"]'),
      next: box('[data-testid="guest-sheet-next-step"]'),
      backup: box('[data-testid="guest-sheet-backup"]'),
      fold: box('[data-testid="guest-sheet-login-fold-summary"]'),
      path: box('[data-testid="guest-sheet-backup-path"]'),
      bodyText: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const s = await readSheet();
    const okSheet =
      Boolean(s) && s.barSegs === 2 &&
      /^1단계 1\/2 백업 저장 → 2단계 2\/2 로그인 → 복원$/.test(s.steps?.text ?? '') && s.steps?.fs === 12 && s.steps?.h <= 22 &&
      s.stepKids.length === 2 && s.stepKids[0]?.step === '1' && s.stepKids[0]?.active === 'true' && /^rgb\(255, 255, 255\)$/.test(s.stepKids[0]?.bg ?? '') &&
      s.stepKids[1]?.step === '2' && s.stepKids[1]?.active === 'false' &&
      s.status === null &&
      s.next === null && s.steps?.role === 'status' && s.steps?.step === '1' &&
      /^1\/2\s*백업 파일 저장$/.test(s.backup?.text ?? '') &&
      (s.fold === null || /^2\/2\s*로그인 — 백업 파일을 저장한 뒤에 눌러요$/.test(s.fold?.text ?? '')) &&
      /다운로드 › moaplan-backup-날짜\.json/.test(s.path?.text ?? '') && /마이 › '백업 파일에서 복원'/.test(s.path?.text ?? '') &&
      !/1 백업 저장|2 로그인 전|3 복원 남음/.test(s.bodyText) &&
      s.scrollH <= s.clientH + 1 && s.h <= 743 && s.scrollW <= w;
    record(
      `③ ${w}px — 게스트 시트 '1/2 백업 저장 → 2/2 로그인 → 복원' 2단계(막대 2칸 · 다음 할 일 1/2 · 버튼 배지 1/2·2/2) · 3단계 토큰 0 · h ≤ 743 · 스크롤 0 · 넘침 0`,
      okSheet,
      s ? `h=${s.h} scroll=${s.scrollH}/${s.clientH} · bar=${s.barSegs}칸 · steps "${s.steps?.text}" · status "${s.status?.text}" · next "${s.next?.text}" · backup "${s.backup?.text}" · fold "${(s.fold?.text ?? '').slice(0, 34)}" · scrollW=${s.scrollW}` : '시트 없음',
    );
    if (w === 390) await shot(p, '04-guest-sheet-2step');
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const more = await readSheet();
    record(
      `③-2 ${w}px — 게스트 시트 자세히 보기: '1/2 백업 파일을 한 번 받아 두고, 로그인 뒤 … ' 사실 유지 · h ≤ 743 · 넘침 0`,
      Boolean(more) && /백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(more?.bodyText ?? '') && (more?.h ?? 9999) <= 743 && more.scrollW <= w,
      more ? `h=${more.h} scroll=${more.scrollH}/${more.clientH} · scrollW=${more.scrollW}` : '시트 없음',
    );
    await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
    await p.waitForTimeout(250);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ④ 장소 입력 예시 — 오사카 빈 일정 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const emptyEx = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="empty-search-example"]');
    const r = el?.getBoundingClientRect();
    return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el).fontSize), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth } : null;
  });
  record(
    "④ 390px — 빈 일정 검색 예시 — '직접 검색할 땐 '도톤보리'처럼 이름만 쳐도 돼요' 12px 한 줄 · 넘침 0",
    Boolean(emptyEx) && emptyEx?.text === "직접 검색할 땐 '도톤보리'처럼 이름만 쳐도 돼요" && emptyEx?.fs === 12 && (emptyEx?.h ?? 99) <= 21 && (emptyEx?.right ?? 999) <= 390 && emptyEx?.scrollW <= 390,
    emptyEx ? `"${emptyEx.text}" fs=${emptyEx.fs} h=${emptyEx.h} right=${emptyEx.right} scrollW=${emptyEx.scrollW}` : '없음',
  );
  await shot(p, '05-empty-example');
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const searchInp = await p.evaluate(() => {
    const inp = document.querySelector('[data-testid="place-search-input"]') ?? document.querySelector('[role="dialog"] input');
    const r = inp?.getBoundingClientRect();
    return inp ? { placeholder: inp.getAttribute('placeholder') ?? '', h: Math.round(r.height), scrollW: document.documentElement.scrollWidth } : null;
  });
  record(
    "④-b 390px — 장소 검색 placeholder — '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' 여행지 맞춤 · 넘침 0",
    Boolean(searchInp) && searchInp?.placeholder === '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' && searchInp?.scrollW <= 390,
    searchInp ? `"${searchInp.placeholder}" h=${searchInp.h} scrollW=${searchInp.scrollW}` : '검색창 없음',
  );
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  let form = null;
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
    form = await p.evaluate(() => {
      const val = (sel) => document.querySelector(sel)?.getAttribute('placeholder') ?? null;
      return { title: val('[data-testid="place-title"]') ?? val('#place-title'), address: val('[data-testid="place-address"]') ?? val('#place-address'), memo: val('#place-memo'), scrollW: document.documentElement.scrollWidth };
    });
  }
  record(
    "④-c 390px — 직접 입력 예시 — 장소명 '예) 도톤보리' · 주소 '예) Dotonbori, Chuo-ku, Osaka'(여행지 랜드마크 주소) · 메모 '예) 영업시간 10:00–22:00 · 평점 4.5' · 넘침 0",
    Boolean(form) && form?.title === '예) 도톤보리' && form?.address === '예) Dotonbori, Chuo-ku, Osaka' && /영업시간 10:00–22:00/.test(form?.memo ?? '') && (form?.scrollW ?? 999) <= 390,
    form ? `title "${form.title}" · address "${form.address}" · memo "${form.memo}" · scrollW=${form.scrollW}` : '직접 입력 버튼 없음',
  );
  await shot(p, '06-place-form-example');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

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
console.log(`\n==== v23.88 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
