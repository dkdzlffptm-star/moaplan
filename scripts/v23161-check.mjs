/**
 * v23.174 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 29탄(무료·웹).
 *   ① 00-home(예시만) — 통계 '예시 일정 N개'(sample) · 히어로 2줄 균형 · 하단 링크 · 넘침 0
 *   ② 00-home(내 일정 + 예시) — 통계 '다가오는 일정 1개 · 예시 3개'(중복 제거 · data-dedup=1 · data-mode=own) · 히어로 2줄 · 넘침 0
 *   ③ 05 페이월(데모) — 접힘 · 320px 비교표 1열(grid-cols-1) 넘침 0 · 상태 줄 wrap · 펼침 자동 스크롤(힌트 0 · 글줄 절단 0) · 맨 위로 올리면 힌트·20px 페이드 · 약관 5/5/2=12사실 · '해지' 0 · 아이폰 '지금 (베타)'
 *   ④ 06a 마이(데모) — 게스트 첫 줄 · 복사 줄 꺾쇠 0 · 고급 '데이터 저장 방식'·'앱 버전' 꺾쇠 0 · 게스트 삭제 라벨 '게스트 데이터·임시 계정 삭제' + 모달 문구 · 영문 로케일 칩 0
 *   ⑤ 05h — 지도 1곳 배너 · 미니 칩 Info · 헤더 구분선·여행 토글
 *   ⑥ 05c — 반올림 주석
 *   ⑦ 마이 버전 0.8.174 (v23.174) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23161
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23161');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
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
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};
const readHome = () => ({
  stats: (() => { const st = document.querySelector('[data-testid="home-stats"]'); return st ? { text: (st.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: st.getAttribute('data-mode'), dedup: st.getAttribute('data-dedup'), cw: st.clientWidth, sw: st.scrollWidth } : null; })(),
  title: (() => {
    const t = document.querySelector('[data-testid="home-hero-title"]');
    if (!t) return null;
    const cs = getComputedStyle(t);
    const lh = parseFloat(cs.lineHeight) || 0;
    const h = Math.round(t.getBoundingClientRect().height);
    return { text: (t.innerText ?? '').trim(), cw: t.clientWidth, sw: t.scrollWidth, h, lines: lh ? Math.round(h / lh) : null, wrap: cs.textWrap, clamp: cs.webkitLineClamp, cls: String(t.className ?? '') };
  })(),
  heroTop: (() => { const el = document.querySelector('[data-testid="home-hero"]'); return el ? Math.round(el.getBoundingClientRect().top) : null; })(),
  footer: Boolean(document.querySelector('[data-testid="home-store-footer"]')),
  /* v23.174 ① — 필터 탭: 숫자=내 일정(data-own) · 아래 줄 예시 N개(data-sample). */
  filters: [...document.querySelectorAll('.seg button')].map((b) => ({ text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), own: b.getAttribute('data-own'), sample: b.getAttribute('data-sample'), cw: b.clientWidth, sw: b.scrollWidth, aria: b.getAttribute('aria-label') ?? '' })),
  scrollW: document.documentElement.scrollWidth,
});

try {
  /* ① 00-home (예시만) 390 / 360 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(200);
      const H = await p.evaluate(readHome);
      if (w === 390) await shot(p, '01-home-sample-390');
      record(
        `①-${w} 00-home(예시만) — 통계 '예시 일정 3개'(data-mode=sample) · 필터 탭 숫자=내 일정(전체 0 · 모임·당일 0 · 여행 0) + 아래 줄 예시 3/1/2개(data-own/data-sample) · 히어로 제목 2줄 균형(cw=sw) · 하단 링크 있음(데모) · hero top ≤ 300 · 넘침 0`,
        Boolean(H.stats && H.title) && /^예시 일정 \d+개$/.test(H.stats?.text ?? '') && H.stats?.mode === 'sample' && (H.stats?.sw ?? 9) <= (H.stats?.cw ?? 0) + 1 &&
          H.filters.length === 3 && H.filters.every((f) => f.own === '0' && f.cw === f.sw) && H.filters.map((f) => f.sample).join(',') === '3,1,2' && /^전체 0\s*예시 3개$/.test(H.filters[0].text) && /^모임·당일 0\s*예시 1개$/.test(H.filters[1].text) && /^여행 0\s*예시 2개$/.test(H.filters[2].text) && /전체 — 내 일정 0개, 예시 3개/.test(H.filters[0].aria) &&
          H.title?.wrap === 'balance' && H.title?.clamp === '2' && H.title?.cw === H.title?.sw && (H.title?.lines ?? 9) <= 2 && /text-balance/.test(H.title?.cls ?? '') &&
          H.footer === true && (H.heroTop ?? 999) <= 300 && H.scrollW <= w,
        `stats "${H.stats?.text}" mode=${H.stats?.mode} ${H.stats?.sw}/${H.stats?.cw} · filters=${H.filters.map((f) => `${f.text}[own=${f.own},sample=${f.sample},${f.cw}/${f.sw}]`).join(' | ')} · title "${H.title?.text}" lines=${H.title?.lines} wrap=${H.title?.wrap} clamp=${H.title?.clamp} cw/sw=${H.title?.cw}/${H.title?.sw} · footer=${H.footer} heroTop=${H.heroTop} scrollW=${H.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);

    /* ② 내 일정(긴 제목) 추가 → 홈 통계 own + 예시 + 히어로 2줄 제목 */
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
      if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
      await p.waitForTimeout(1000);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(250);
      }
    }
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(200);
      const H = await p.evaluate(readHome);
      if (w === 390) await shot(p, '02-home-own-mixed-390');
      record(
        `②-${w} 00-home(내 일정+예시) — 통계 '다가오는 일정 1개 · 예시 3개'(중복 제거 · data-dedup=1 · data-mode=own · 잘림 0) · 필터 탭 숫자=내 일정(전체 1 · 모임·당일 0 · 여행 1) + 아래 줄 예시 3/1/2개 · 히어로 '오사카 2박 3일 먹방 & 감성 여행' 2줄 말줄임 0(cw=sw · lines 2) · 넘침 0`,
        Boolean(H.stats && H.title) && H.stats?.mode === 'own' && H.stats?.dedup === '1' && /^다가오는 일정 \d+개 · 예시 \d+개$/.test(H.stats?.text ?? '') && (H.stats?.sw ?? 9) <= (H.stats?.cw ?? 0) + 1 &&
          H.filters.length === 3 && H.filters.map((f) => f.own).join(',') === '1,0,1' && H.filters.map((f) => f.sample).join(',') === '3,1,2' && H.filters.every((f) => f.cw === f.sw) && /^전체 1\s*예시 3개$/.test(H.filters[0].text) && /^여행 1\s*예시 2개$/.test(H.filters[2].text) &&
          H.title?.text === '오사카 2박 3일 먹방 & 감성 여행' && H.title?.cw === H.title?.sw && H.title?.lines === 2 && H.title?.wrap === 'balance' && H.scrollW <= w,
        `stats "${H.stats?.text}" mode=${H.stats?.mode} dedup=${H.stats?.dedup} ${H.stats?.sw}/${H.stats?.cw} · filters=${H.filters.map((f) => `${f.text}[own=${f.own},sample=${f.sample},${f.cw}/${f.sw}]`).join(' | ')} · title "${H.title?.text}" lines=${H.title?.lines} cw/sw=${H.title?.cw}/${H.title?.sw} wrap=${H.title?.wrap} h=${H.title?.h} · scrollW=${H.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);

    /* ⑤ 05h — 오사카 일정 상세: 지도 1곳 배너 · 미니 칩 Info */
    const heroEl = p.getByTestId('home-hero').first();
    if (await heroEl.count()) { await heroEl.click().catch(() => undefined); } else if (await p.locator('[data-testid="plan-card"]').first().count()) { await p.locator('[data-testid="plan-card"]').first().click().catch(() => undefined); }
    await p.waitForTimeout(2000);
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
      await p.waitForTimeout(500);
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await shot(p, '05h-map-single-hint-390');
    const F = await p.evaluate(() => {
      const hint = document.querySelector('[data-testid="map-single-place-hint"]');
      const chip = document.querySelector('[data-testid="guest-device-chip"]');
      const svg = chip?.querySelector('svg');
      return {
        hint: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        chip: chip ? { text: (chip.innerText ?? '').replace(/\s+/g, ' ').trim(), icon: svg ? String(svg.getAttribute('class') ?? '') : null } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      "⑤ 05h — 지도 1곳 배너 '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요'(구간 길찾기 통일) · '이 기기에만 저장' 미니 칩 Info 아이콘(lucide-info · shield 0) · 넘침 0",
      F.hint === '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' && F.chip?.text === '이 기기에만 저장' && /lucide-info/.test(F.chip?.icon ?? '') && !/shield/.test(F.chip?.icon ?? '') && F.scrollW <= 390,
      F.chip ? `hint "${F.hint}" · chip "${F.chip.text}" icon="${F.chip.icon}" · scrollW=${F.scrollW}` : '미니 칩 없음',
    );
    /* v23.174 ④ — 05h 헤더: 위치 공유 ↔ 여행 토글 사이 세로 구분선 · 여행 토글 둥근 사각 66px */
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(200);
      const HD = await p.evaluate(() => {
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), b: Math.round(b.bottom) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const div = document.querySelector('[data-testid="plan-controls-divider"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const dest = document.querySelector('[data-testid="plan-destination-open"]');
        const cs = travel ? getComputedStyle(travel) : null;
        return { live: r(live), div: r(div), travel: r(travel), dest: r(dest), radius: cs?.borderRadius ?? null, bg: cs?.backgroundColor ?? null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 05h 헤더 — 위치 공유(55) 다음 세로 구분선 1×16 → 여행 토글 70×32 · 둥근 사각(11px) · 세로 가운데 정렬 · 목적지 ≥ ${w === 390 ? 240 : 180}(${HD.dest?.w}) · 넘침 0`,
        HD.live?.w === 55 && HD.div?.w === 1 && HD.div?.h === 16 && HD.div?.l > HD.live?.r && HD.travel?.l > HD.div?.r && HD.travel?.w === 70 && HD.travel?.h === 32 && HD.radius === '11px' &&
          Math.abs((HD.div?.t ?? 0) + (HD.div?.h ?? 0) / 2 - ((HD.travel?.t ?? 0) + (HD.travel?.h ?? 0) / 2)) <= 1 && (HD.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && HD.scrollW <= w,
        `live ${JSON.stringify(HD.live)} · div ${JSON.stringify(HD.div)} · travel ${JSON.stringify(HD.travel)} r=${HD.radius} bg=${HD.bg} · dest ${HD.dest?.w} · scrollW=${HD.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);

    /* ④ 06a 마이(데모) — 게스트 첫 줄 · 2단계 데모 안내 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await shot(p, '06a-me-demo-390');
    /* 버전 줄(고급 안)을 펼쳐 확인 */
    { const adv = p.getByTestId('me-advanced-toggle').first(); if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); } }
    const M = await p.evaluate(() => {
      const line = document.querySelector('[data-testid="me-backup-guest-line"]');
      const demoNote = document.querySelector('[data-testid="me-backup-login-demo-note"]');
      const version = document.body.innerText;
      const g = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), own: el.getAttribute('data-own'), sample: el.getAttribute('data-sample') } : null; };
      const note = document.querySelector('[data-testid="me-stats-note"]');
      const copyRow = [...document.querySelectorAll('button')].find((b) => /고객센터 이메일 복사/.test(b.innerText ?? ''));
      const copyChev = copyRow ? [...copyRow.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length : null;
      const card = document.querySelector('[data-testid="me-profile-card"]');
      const headerName = card?.querySelector('h2')?.innerText ?? null;
      const headerChips = card ? [...card.querySelectorAll('span')].filter((sp) => (sp.innerText ?? '').trim() === '게스트').length : null;
      const rowChev = (re) => { const row = [...document.querySelectorAll('button')].find((b) => re.test(b.innerText ?? '')); if (!row) return null; return [...row.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length; };
      const verRow = document.querySelector('[data-testid="me-version-row"]');
      const delRow = document.querySelector('[data-testid="me-account-actions"] button:last-of-type');
      return {
        line: line ? (line.innerText ?? '').replace(/\s+/g, ' ').trim() : null, demoNote: demoNote ? (demoNote.innerText ?? '').replace(/\s+/g, ' ').trim() : null, hasVersion: version.includes('0.8.174 (v23.174)'), scrollW: document.documentElement.scrollWidth,
        plans: g('me-stat-plans'), places: g('me-stat-places'), note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        gmail: version.includes('dkdzlffptm@gmail.com'), copyText: (copyRow?.innerText ?? '').replace(/\s+/g, ' ').trim(), footer: (version.match(/© 2026 MoaPlan[^\n]*/) ?? [''])[0],
        copyChev, headerName, headerChips, headerChipCount: headerChips === null ? null : headerChips,
        storageChev: rowChev(/^데이터 저장 방식/), versionChev: verRow ? [...verRow.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length : null, deleteText: delRow ? (delRow.innerText ?? '').replace(/\s+/g, ' ').trim() : null, deleteChev: delRow ? [...delRow.querySelectorAll('svg')].filter((sv) => /chevron-right/.test(String(sv.getAttribute('class') ?? ''))).length : null,
      };
    });
    record(
      "④ 06a 마이(데모) — 게스트 첫 줄 '게스트 일정: 백업 파일 저장 → 여기서 복원'(v23.174 괄호 중복 제거) · 2단계 '로그인은 데모에서 꺼져 있어요' · 넘침 0",
      M.line === '게스트 일정은 아래 순서대로 옮겨요' && /로그인은 데모에서 꺼져 있어요/.test(M.demoNote ?? '') && M.scrollW <= 390,
      `line "${M.line}" · demoNote "${M.demoNote}" · scrollW=${M.scrollW}`,
    );
    /* v23.174 ② — 고객센터 이메일 복사 줄은 제자리 복사 동작이라 이동용 꺾쇠(>)를 붙이지 않는다. */
    record(
      '④-c 06 고객센터 이메일 복사 줄 꺾쇠 0(v23.174 ②) — 줄 안 chevron-right 0개 · 왼쪽 Copy 아이콘 유지 · 값 \'탭해서 복사\' 그대로',
      M.copyChev === 0 && /고객센터 이메일 복사/.test(M.copyText ?? '') && /탭해서 복사/.test(M.copyText ?? ''),
      `copyChev=${M.copyChev} copy="${M.copyText}"`,
    );
    /* v23.174 ④ — demo-02 이름 '게스트' + 칩 '게스트' 중복 제거(이름이 이미 게스트면 칩을 거둔다). */
    record(
      '④-d 06a 프로필 헤더(v23.174 ④) — 이름 "게스트" 와 같은 말인 칩 "게스트" 를 거둬 중복 0(헤더 안 "게스트" 텍스트 1곳 = 이름뿐)',
      M.headerName === '게스트' && M.headerChips === 0,
      `headerName="${M.headerName}" · 게스트 칩 span ${M.headerChips}개(0 기대)`,
    );
    record(
      "④-b 06a 통계(데모) — 내 일정만 센다: '내 일정 1개'(data-own=1 · data-sample=3) · '모은 장소 1곳'(data-own=1 · data-sample=29) · note '데모 예시 일정 3개(장소 29곳)는 빼고 셌어요'(v23.174 데모 표기) · 개인 Gmail 화면 노출 0(복사 줄 '탭해서 복사' · 푸터 '문의: 고객센터') · 넘침 0",
      M.plans?.text === '1개' && M.plans?.own === '1' && M.plans?.sample === '3' && M.places?.text === '1곳' && M.places?.own === '1' && M.places?.sample === '29' && M.note === '데모 예시 일정 3개(장소 29곳)는 빼고 셌어요' &&
        M.gmail === false && /탭해서 복사/.test(M.copyText) && /문의: 고객센터/.test(M.footer) && M.scrollW <= 390,
      `plans "${M.plans?.text}" own=${M.plans?.own} sample=${M.plans?.sample} · places "${M.places?.text}" own=${M.places?.own} sample=${M.places?.sample} · note "${M.note}" · gmail=${M.gmail} copy="${M.copyText}" footer="${M.footer}" · scrollW=${M.scrollW}`,
    );
    /* v23.174 ①② — 고급 안의 '데이터 저장 방식'·'앱 버전' 행 꺾쇠 0 · 게스트 삭제 라벨이 '회원 탈퇴'가 아니다. */
    record(
      "④-e 06 고급 행 꺾쇠(v23.174 ①) — '데이터 저장 방식'(토스트 설명)·'앱 버전'(정적 값) 모두 chevron-right 0개 · 게스트 삭제 행 라벨 '게스트 데이터·임시 계정 삭제'(회원 탈퇴 0 · 꺾쇠 1 유지)",
      M.storageChev === 0 && M.versionChev === 0 && M.deleteText === '게스트 데이터·임시 계정 삭제' && M.deleteChev === 1,
      `storageChev=${M.storageChev} versionChev=${M.versionChev} delete="${M.deleteText}" deleteChev=${M.deleteChev}`,
    );
    await shot(p, '06b-me-advanced-rows-390');
    /* v23.174 ① — 게스트 삭제 모달: '회원 탈퇴' 대신 '게스트 데이터 삭제' 문구·확인 단어 '삭제' */
    {
      const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
      if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(600); }
      const DM = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
        return { dlg: Boolean(dlg), txt: txt.slice(0, 220), label: dlg?.getAttribute('aria-label') ?? '' };
      });
      await shot(p, '06c-me-guest-delete-modal-390');
      record(
        "④-f 06 게스트 삭제 모달(v23.174 ①) — 제목 '게스트 데이터 삭제' · '임시 계정 삭제 전 확인해 주세요' · 동의 '게스트 데이터와 임시 계정이 영구 삭제' · '회원 탈퇴' 문구 0",
        DM.dlg && DM.label === '게스트 데이터 삭제' && /임시 계정 삭제 전 확인해 주세요/.test(DM.txt) && /게스트 데이터와 임시 계정이 영구 삭제/.test(DM.txt) && !/회원 탈퇴/.test(DM.txt),
        `dlg=${DM.dlg} label="${DM.label}" txt="${DM.txt.slice(0, 130)}"`,
      );
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
    }

    /* ③ 05 페이월(데모) + ⑥ 05c 견본 리포트 */
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const dr = dlg?.getBoundingClientRect();
        const vis = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
        const note = document.querySelector('[data-testid="pro-beta-note"]');
        const chip = document.querySelector('[data-testid="pro-cta-beta-chip"]');
        const row = document.querySelector('[data-testid="pro-cta-note-row"]');
        const nr = note?.getBoundingClientRect();
        const cr = chip?.getBoundingClientRect();
        return {
          dialogH: dr ? Math.round(dr.height) : null, visLen: vis.length,
          note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(nr.height), w: Math.round(nr.width), t: Math.round(nr.top), b: Math.round(nr.bottom) } : null,
          chip: chip ? { text: (chip.innerText ?? '').trim(), r: Math.round(cr.right) } : null,
          sameRow: Boolean(note && chip) && Math.abs((nr?.top ?? 0) - (cr?.top ?? 0)) <= 12,
          rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
          legend: (() => { const el = document.querySelector('[data-testid="pro-unlock-legend"]'); if (!el) return null; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), chips: [...el.querySelectorAll('span')].map((sp) => getComputedStyle(sp).backgroundColor), cw: el.clientWidth, sw: el.scrollWidth }; })(),
          cells: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => ({ cw: li.clientWidth, sw: li.scrollWidth, text: (li.innerText ?? '').replace(/\s+/g, ' ').trim() })),
          hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '03-paywall-demo-390');
      record(
        `③-${w} 05 페이월(데모) — 고지 '누르면 바로 켜져요 · 데모용' 한 줄 · 같은 행 · 상자 h ≤ 50 · 대화상자 ≤ ${w === 390 ? 560 : 576} · 가시 글자 < 410 · 넘침 0`,
        P.chip?.text === '실결제·자동 전환 없음' && P.note?.text === '누르면 바로 켜져요 · 데모용' && P.sameRow === true && (P.note?.h ?? 99) <= 24 && (P.rowH ?? 99) <= 50 &&
          (P.dialogH ?? 999) <= (w === 390 ? 560 : 576) && P.visLen < 410 && P.scrollW <= w,
        `note "${P.note?.text}" ${P.note?.w}×${P.note?.h} · chip "${P.chip?.text}" · sameRow=${P.sameRow} rowH=${P.rowH} · dlg ${P.dialogH} · 글자 ${P.visLen}자 · scrollW=${P.scrollW}`,
      );
      record(
        `③-l-${w} 05b 범례·2열 격자 — 범례 '무료 → 팀 패스' 두 칩(회색 rgb(242,244,246) / 브랜드 틴트 rgb(238,245,255)) · 잘림 0(${P.legend?.cw}/${P.legend?.sw}) · 격자 5칸 넘침 0(cw=sw) · 접힘에 스크롤 힌트 없음`,
        P.legend?.text === '무료 → 팀 패스' && (P.legend?.chips ?? []).includes('rgb(242, 244, 246)') && (P.legend?.chips ?? []).includes('rgb(238, 245, 255)') && P.legend?.cw === P.legend?.sw &&
          P.cells.length === 5 && P.cells.every((c) => c.cw === c.sw) && P.hint === false && P.scrollW <= w,
        `legend "${P.legend?.text}" chips=${JSON.stringify(P.legend?.chips)} ${P.legend?.cw}/${P.legend?.sw} · cells=${P.cells.map((c) => `${c.text.slice(0, 14)}[${c.cw}/${c.sw}]`).join(' | ')} · hint=${P.hint} · scrollW=${P.scrollW}`,
      );
    }
    /* v23.174 ④-320 — 320px 초소형 폭 실측: 비교표 1열(max-[340px]:grid-cols-1) · 상태 줄 wrap · 넘침 0 */
    await p.setViewportSize({ width: 320, height: 568 });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const P320 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const dr = dlg?.getBoundingClientRect();
      const ul = document.querySelector('[data-testid="pro-pass-unlocks"] ul');
      const cols = ul ? getComputedStyle(ul).gridTemplateColumns.split(' ').filter(Boolean).length : null;
      const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const sp = [...li.querySelectorAll(':scope > span')];
        const val = sp[1];
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), cw: li.clientWidth, sw: li.scrollWidth, vcw: val?.clientWidth ?? null, vsw: val?.scrollWidth ?? null };
      });
      const row = document.querySelector('[data-testid="pro-status-now-row"]');
      const now = document.querySelector('[data-testid="pro-status-now"]');
      const launch = document.querySelector('[data-testid="pro-status-launch"]');
      const rr = row?.getBoundingClientRect(); const nr = now?.getBoundingClientRect(); const lr = launch?.getBoundingClientRect();
      return {
        dialogW: dr ? Math.round(dr.width) : null, cols, cells,
        row: row ? { cw: row.clientWidth, sw: row.scrollWidth, h: Math.round(rr.height), wrap: getComputedStyle(row).flexWrap } : null,
        now: now ? { cw: now.clientWidth, sw: now.scrollWidth, h: Math.round(nr.height), l: Math.round(nr.left), r: Math.round(nr.right) } : null,
        launch: launch ? { cw: launch.clientWidth, sw: launch.scrollWidth, h: Math.round(lr.height), t: Math.round(lr.top) } : null,
        scrollW: document.documentElement.scrollWidth, dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null,
      };
    });
    await shot(p, '03c-paywall-320');
    record(
      "④-320 05 페이월 320px 초소형 폭 — 비교표 1열(grid-cols-1 · 5칸 모두 li·값줄 넘침 0) · 상태 줄 wrap 로 넘침 0(두 줄) · 가로 스크롤 0",
      P320.cols === 1 && P320.cells.length === 5 && P320.cells.every((c) => c.cw === c.sw && (c.vcw ?? 9) >= (c.vsw ?? 0) && (c.vsw ?? 0) <= (c.vcw ?? 0) + 1) &&
        P320.row?.wrap === 'wrap' && (P320.row?.sw ?? 9) <= (P320.row?.cw ?? 0) + 1 && (P320.now?.sw ?? 9) <= (P320.now?.cw ?? 0) + 1 && (P320.launch?.sw ?? 9) <= (P320.launch?.cw ?? 0) + 1 &&
        (P320.row?.h ?? 0) > 30 && P320.scrollW <= 320 && (P320.dlgSW ?? 9) <= (P320.dlgCW ?? 0),
      `dlgW=${P320.dialogW} cols=${P320.cols} cells=${P320.cells.map((c) => `${c.text.slice(0, 12)}[${c.cw}/${c.sw}·${c.vcw}/${c.vsw}·h${c.h}]`).join(' | ')} · row ${JSON.stringify(P320.row)} now ${JSON.stringify(P320.now)} launch ${JSON.stringify(P320.launch)} scrollW=${P320.scrollW} dlg ${P320.dlgSW}/${P320.dlgCW}`,
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    /* v23.174 ③ — 약관 펼치면 자동으로 접이식이 보이게 내려 전체 약관이 고정 띠 위에 들어온다(페이드가 글줄을 가로지르지 않음). */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(750);
    const openAuto = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
      const st = sticky?.getBoundingClientRect(); const bandTop = (st?.top ?? 0) - 20;
      const hits = [];
      if (dlg) {
        const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n;
        while ((n = walker.nextNode())) {
          const txt = (n.textContent ?? '').trim(); if (!txt) continue;
          const r = document.createRange(); r.selectNodeContents(n);
          for (const rect of [...r.getClientRects()]) if (rect.height > 0 && rect.bottom > bandTop && rect.top < (st?.top ?? 0)) hits.push(txt.slice(0, 30));
        }
      }
      return { gap: dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), hits: [...new Set(hits)] };
    });
    await shot(p, '03a-paywall-open-390');
    record(
      '③-o 05b 펼침 자동 스크롤(v23.174 ③) — 접이식을 누르면 그 자리로 이어서 내려(390) 펼친 약관 12불릿 전체가 고정 CTA 띠 위에 들어옴 · scrollGap 0 · 힌트 0 · 페이드 띠에 걸리는 글줄 0',
      openAuto.gap === 0 && openAuto.hint === false && openAuto.hits.length === 0,
      `scrollTop=${openAuto.scrollTop} gap=${openAuto.gap} hint=${openAuto.hint} bandHits=${JSON.stringify(openAuto.hits)}`,
    );
    await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
    await p.waitForTimeout(600);
    const hintTop = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const el = document.querySelector('[data-testid="pro-scroll-hint"]');
      const st = el?.closest('div.sticky'); const cs = st ? getComputedStyle(st, '::before') : null;
      return { hint: Boolean(el), text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(), gap: dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null, inFooter: Boolean(el && el.closest('div.sticky')), fade: cs ? { content: cs.content, h: cs.height, bg: cs.backgroundImage.slice(0, 70) } : null };
    });
    await shot(p, '03a-paywall-open-top-390');
    await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
    await p.waitForTimeout(400);
    const hintBottom = await p.evaluate(() => Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')));
    await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
    await p.waitForTimeout(300);
    record(
      "③-h 05b 펼침 스크롤 힌트 — 사용자가 맨 위로 올려 스크롤이 남았을 때만 고정 CTA 바 안쪽 위에 '견본·무료 비교·이용 안내 펼쳐 보기 ▾' (본문 비가림) · 끝까지 내리면 사라짐",
      hintTop.hint === true && hintTop.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' && hintTop.inFooter === true && (hintTop.gap ?? 0) > 24 && hintBottom === false,
      `top hint=${hintTop.hint} text="${hintTop.text}" inFooter=${hintTop.inFooter} gap=${hintTop.gap} · bottom hint=${hintBottom}`,
    );
    /* v23.174 ③ — 수동 스크롤로 스크롤이 남았을 때만 고정 CTA 띠 바로 위 20px 페이드. */
    record(
      '③-f 05b 펼침 고정 CTA 띠 위 페이드(v23.174 ③) — 수동으로 위로 올려 스크롤이 남았을 때만(hasMoreBelow) 띠 ::before 20px 흰 그라데이션 · 맨 아래에선 끔',
      hintTop.fade?.content !== 'none' && hintTop.fade?.h === '20px' && /linear-gradient/.test(hintTop.fade?.bg ?? '') && hintBottom === false,
      `fade=${JSON.stringify(hintTop.fade)} · bottomHint=${hintBottom}`,
    );
    const GF = await p.evaluate(() => {
      const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const spans = [...li.querySelectorAll(':scope > span')];
        const label = spans[0]?.getBoundingClientRect(); const value = spans[1]?.getBoundingClientRect();
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), lines: spans.length, stacked: Boolean(label && value) && label.bottom <= value.top + 1, cw: li.clientWidth, sw: li.scrollWidth, w: Math.round(li.getBoundingClientRect().width), left: label ? Math.round(label.left) : null };
      });
      return { lis };
    });
    record(
      '③-g 05b 비교표 두 줄 칸(v23.174 ③) — 5칸 모두 라벨 위·값 아래(h 34) · 정산 리포트/오프라인 팩에 무료 상태 \'미리보기 →\' · 포토북은 전폭 한 줄 가운데 정렬(v23.174 ② · 라벨·값 같은 높이) · 넘침 0',
      GF.lis.length === 5 && GF.lis.slice(0, 4).every((c) => c.h === 34 && c.lines === 2 && c.stacked && c.cw === c.sw) && GF.lis[4].h === 23 && GF.lis[4].lines === 2 && GF.lis[4].stacked === false && GF.lis[4].cw === GF.lis[4].sw &&
        GF.lis[2]?.text === '정산 리포트 미리보기 → CSV·PDF' && GF.lis[3]?.text === '오프라인 팩 미리보기 → 저장·열람' && GF.lis[4]?.text === '포토북 사진 담기 30장 → 무제한' &&
        GF.lis[4]?.w === (GF.lis[0]?.w ?? 0) * 2 + 8 && GF.lis[4]?.left > (GF.lis[0]?.left ?? 0) + 20,
      GF.lis.map((c) => `${c.text}[h${c.h}·${c.lines}L·${c.cw}/${c.sw}·w${c.w}@${c.left}]`).join(' | '),
    );
    const T = await p.evaluate(() => {
      const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim());
      const groups = [...document.querySelectorAll('[data-testid="pro-terms-groups"] > div')].map((g) => g.querySelectorAll('li').length);
      return { lis, groups };
    });
    await shot(p, '03b-paywall-terms-390');
    record(
      "③-b 05d 약관 12불릿 — 5/5/2 · 모두 해요체(…요.) · '해지' 0 · 아이폰 불릿은 '지금 (베타)' 끝(5번째) · 안드로이드는 '결제와 환불'(9번째) · 12사실 유지",
      T.lis.length === 12 && JSON.stringify(T.groups) === '[5,5,2]' && T.lis.every((t) => t.endsWith('요.') || t.endsWith('요).')) && !/결제·해지|해지·환불/.test(T.lis.join(' | ')) && /^아이폰\(사파리 홈 화면 앱\)은 스토어 결제 전까지 베타 체험으로만 켜져요\.$/.test(T.lis[4] ?? '') && /^안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요\./.test(T.lis[8] ?? '') && /아이폰 앱은 App Store에서 결제와 환불을 처리해요\./.test(T.lis[8] ?? '') && /웹은 웹에서 결제하고 환불은 고객센터로 요청해요\./.test(T.lis[8] ?? ''),
      `lis ${T.lis.length} groups ${JSON.stringify(T.groups)} · 해요체 ${T.lis.filter((t) => t.endsWith('요.') || t.endsWith('요).')).length}/12 · 해지표현 ${(/결제·해지|해지·환불/.test(T.lis.join(' | ')) ? 1 : 0)} · [4] "${(T.lis[4] ?? '').slice(0, 24)}" [8] "${(T.lis[8] ?? '').slice(0, 30)}"`,
    );
    /* ⑥ 05c 견본 리포트 — 반올림 주석 */
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(300);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const SR = await p.evaluate(() => {
      const page = document.querySelector('[data-testid="sample-report-page"]');
      const note = document.querySelector('[data-testid="sample-report-rounding-note"]');
      const txt = (page?.innerText ?? '').replace(/\s+/g, ' ');
      return { sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), approx: txt.includes('≈ ₩912,000'), note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null };
    });
    await shot(p, '06-sample-report-rounding-390');
    record(
      "⑥ 05c 견본 리포트 — '≈ ₩912,000' + 천 원 반올림 주석 '≈ 는 천 원 미만을 반올림한 값이에요 — ¥98,400 ÷ 100 × 927 = ₩912,168.'",
      SR.sheet && SR.approx && SR.note === '≈ 는 천 원 미만을 반올림한 값이에요 — ¥98,400 ÷ 100 × 927 = ₩912,168.',
      `sheet=${SR.sheet} ≈=${SR.approx} note "${SR.note}"`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);

    /* ① v23.174 — 03-map-multi: 390·360 '총 …' 머리말 통일 · 제목 81/81 · '추가' 좁은 라벨 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    {
      const exToggle = p.getByTestId('home-example-toggle').first();
      if (await exToggle.count()) {
        const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
        if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
      }
      const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
      const cnt = await exCards.count();
      for (let i = 0; i < cnt; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
      await p.waitForTimeout(2500);
    }
    const mtab = p.getByTestId('plan-subtab-map');
    if (await mtab.count()) { await mtab.click().catch(() => undefined); await p.waitForTimeout(1300); }
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
    const mapStat = {};
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
      await p.waitForTimeout(400);
      mapStat[w] = await p.evaluate(() => {
        const title = document.querySelector('[data-testid="route-map-title"]');
        const stat = document.querySelector('[data-testid="route-map-stat"]');
        const prefix = document.querySelector('[data-testid="route-map-stat-prefix"]');
        const add = document.querySelector('[data-testid="map-add-place"]');
        const row = title?.closest('.flex.items-center.justify-between');
        return { title: { text: title?.innerText ?? '', cw: title?.clientWidth, sw: title?.scrollWidth }, stat: { text: stat?.innerText.trim() ?? '', prefix: prefix?.innerText ?? null, prefixDisplay: prefix ? getComputedStyle(prefix).display : null }, add: (add?.innerText ?? '').replace(/\s+/g, ' ').trim(), addH: add ? Math.round(add.getBoundingClientRect().height) : null, rowSW: row ? row.scrollWidth - row.clientWidth : null, scrollW: document.documentElement.scrollWidth };
      });
      if (w === 390) await shot(p, '03-map-multi-390');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    record(
      "① v23.174 03-map-multi 총 거리 표기 통일 — 390·360 모두 '총 …' 머리말(prefix display inline) · 제목 'Day 1 동선 지도' 81/81 말줄임 0 · 360 '지도에서 추가'→'추가' 로 줄여 자리 확보 · 행 넘침 0",
      /^직선 약 \d+(\.\d+)?(km|m)$/.test(mapStat[390]?.stat?.text ?? '') && mapStat[360]?.stat?.text === mapStat[390]?.stat?.text &&
        mapStat[390]?.title?.cw === 81 && mapStat[390]?.title?.sw === 81 && mapStat[360]?.title?.cw === 81 && mapStat[360]?.title?.sw === 81 &&
        mapStat[360]?.stat?.prefixDisplay === 'inline' && mapStat[360]?.add === '추가' && mapStat[390]?.add === '지도에서 추가' &&
        mapStat[390]?.rowSW === 0 && mapStat[360]?.rowSW === 0 && mapStat[360]?.scrollW <= 360 && mapStat[390]?.scrollW <= 390,
      `390 "${mapStat[390]?.stat?.text}" title ${mapStat[390]?.title?.cw}/${mapStat[390]?.title?.sw} add="${mapStat[390]?.add}" rowSW=${mapStat[390]?.rowSW} · 360 "${mapStat[360]?.stat?.text}" title ${mapStat[360]?.title?.cw}/${mapStat[360]?.title?.sw} add="${mapStat[360]?.add}" prefix=${mapStat[360]?.stat?.prefixDisplay} rowSW=${mapStat[360]?.rowSW} · scrollW=${mapStat[360]?.scrollW}`,
    );

    /* ⑦ 버전 · pageerror */
    record(`⑦ 마이 버전 표기 — ${PKG_VERSION} (${PKG_TAG})`, M.hasVersion === true && PKG_VERSION === '0.8.174' && PKG_TAG === 'v23.174', `hasVersion=${M.hasVersion} · ${PKG_VERSION} (${PKG_TAG})`);
    record('⑧ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
    await ctx.close();
  }

  /* v23.174 ⑤ — 영문 로케일 게스트: 이름이 'Guest'라 같은 말인 칩을 거둔다(['게스트', 'Guest'] 비교) · 영문 삭제 라벨 */
  {
    const ctxEn = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
    await ctxEn.addInitScript(() => {
      try {
        for (const [k, v] of Object.entries({
          'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
          'moaplan.lang.v1': 'en', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
        })) localStorage.setItem(k, v);
      } catch { /* ignore */ }
    });
    await ctxEn.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctxEn.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const pe = await ctxEn.newPage();
    pe.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(pe);
    await pe.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await pe.waitForTimeout(1400);
    const EN = await pe.evaluate(() => {
      const card = document.querySelector('[data-testid="me-profile-card"]');
      const head = card?.querySelector('div');
      const name = head?.querySelector('h2')?.innerText ?? null;
      const chips = head ? [...head.querySelectorAll('span')].map((s) => (s.innerText ?? '').trim()).filter(Boolean) : [];
      const delRow = document.querySelector('[data-testid="me-account-actions"] button:last-of-type');
      return { name, chips, deleteText: delRow ? (delRow.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(pe, '06d-me-en-guest-390');
    record(
      "⑤-EN 영문 로케일 게스트(v23.174 ④) — 이름 'Guest' 옆 같은 칩 0(['게스트','Guest'] 비교) · 삭제 라벨 'Delete guest data & temp account'(회원 탈퇴 0) · 넘침 0",
      EN.name === 'Guest' && !EN.chips.includes('Guest') && /Delete guest data/.test(EN.deleteText ?? '') && !/Delete account \(permanent\)/.test(EN.deleteText ?? '') && EN.scrollW <= 390,
      `name="${EN.name}" chips=${JSON.stringify(EN.chips)} delete="${EN.deleteText}" scrollW=${EN.scrollW}`,
    );
    await ctxEn.close();
  }
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, tag: PKG_TAG, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.174 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
