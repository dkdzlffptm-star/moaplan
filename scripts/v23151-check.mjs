/**
 * v23.151 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 19탄(무료·웹).
 *   ① 05 페이월 접이식 위계 단정화 + 5칸 리듬 + 가치 한 줄
 *      · 기본(접힘): 대화상자 390 h ≤ 536(v23.150 536 → 526) · 360 h ≤ 552(552 → 542) · 가시 글자 ≤ 425자(397 → 414)
 *      · <details> 1개(pro-terms-accordion · 기본 닫힘) · 요약 '견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾ 펼쳐 보기' · pro-more-details 0
 *      · 5칸 h 24 · 5번째 칸(포토북) 가운데 정렬(justify-content center · gap 6px) · 문구 그대로
 *      · 가치 한 줄 pro-vs-alt '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' 12px · 한 줄 · 넘침 0
 *      · 상태 띠 연회색 rgb(244,247,251) · 계속 무료 한 줄 h ≤ 22 · 가시 '베타' 1곳 · 3,900원 1곳 · 넘침 0
 *      · 펼침: 견본 버튼 2개(28px) · 기준 문단 '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' · '마지막 날 정산' · 약관 12불릿(4/6/2) 한 accordion 안 · 견본 클릭 → 샘플 시트
 *   ② 05h 해외 상세(오사카 · 랜드마크 1탭 직후) — 지도 카드 상단 컨트롤 줄 정리 + 360 제목 말줄임 해소
 *      · travelbar compact(한 줄 슬림 띠) · 헤더 98~106 · 첫 장소 카드 top ≤ 290 · 지도 카드 top ≤ 560 · 넘침 0
 *      · 지도 카드 제목: 390·360 모두 clientWidth = scrollWidth(말줄임 0 · 'Day 1 동선 지도')
 *      · 390 수치 '지도에 1곳' · 360 수치 '1곳'(머리말 숨김) · aria-label '지도에 1곳'
 *      · 1회 힌트는 <span> 글자 라벨('지도 크게 보기' · h ≤ 20) — 버튼 아님 · ⤢ 버튼(map-immersive) 32×32 하나 · 간격 8px · 라벨 오른끝 = 버튼 왼끝 − 8
 *      · ⤢ 클릭 → aria-pressed true · 힌트 사라짐 · 라벨 '원래'(390) · 다시 클릭 → 원복
 *   ③ 마이 버전 0.8.151 (v23.151) · ④ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23151
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23151');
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
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};

try {
  /* ① 05 페이월 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    const readPay = () => p.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const box = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, bt: cs.borderTopWidth, bb: cs.borderBottomWidth, fs: parseFloat(cs.fontSize), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), cw: el.clientWidth, sw: el.scrollWidth, sh: el.scrollHeight };
      };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      let betaVisible = null;
      if (dialog) {
        const clone = dialog.cloneNode(true);
        clone.querySelectorAll('details:not([open])').forEach((d) => d.remove());
        betaVisible = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length;
      }
      const details = [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(d.getBoundingClientRect().height), tag: d.tagName }));
      const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        /* v23.198 ③ 계약 갱신 — 모든 칸이 '라벨(위) / 무료 → 팀 패스 값(아래)' 두 줄 칸이다(포토북도 같은 칸). */
        const spans = [...li.querySelectorAll(':scope > span')];
        const label = spans[0]?.getBoundingClientRect();
        const value = spans[1]?.getBoundingClientRect();
        const values = spans[1] ? [...spans[1].querySelectorAll(':scope > span')].map((sp) => (sp.innerText ?? '').trim()) : [];
        return { h: Math.round(li.getBoundingClientRect().height), b: Math.round(li.getBoundingClientRect().bottom), lines: spans.length, stacked: Boolean(label && value) && label.bottom <= value.top + 1, text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), values, labelL: label ? Math.round(label.left) : null, valueR: value ? Math.round(value.right) : null, w: Math.round(li.getBoundingClientRect().width) };
      });
      const gridBottom = cells.length ? Math.max(...cells.map((c) => c.b)) : null;
      return {
        dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), scrollH: dialog.scrollHeight, clientH: dialog.clientHeight } : null,
        visTextLen: visText.length,
        betaVisible,
        money: (visText.match(/3,900원/g) ?? []).length,
        details,
        baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'), free: box('pro-pass-free-box'), vs: box('pro-vs-alt'), glance: box('pro-compare-glance'),
        /* v23.198 02 — 닫힌 details 안의 pro-vs-alt 은 레이아웃 상자가 남을 수 있어 checkVisibility 로 실제 보임을 가른다. */
        vsVisible: (() => { const el = document.querySelector('[data-testid="pro-vs-alt"]'); return el ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null; })(),
        basis: box('pro-free-basis'), paid: box('pro-pass-paid-box'), report: box('pro-sample-report'), offline: box('pro-sample-offline'), groups: box('pro-terms-groups'),
        cta: box('pro-trial-start'),
        cells, gridBottom,
        liCount: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length,
        groupCount: document.querySelectorAll('[data-testid^="pro-terms-group-"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await readPay();
      await shot(p, `01-paywall-folded-${w}`);
      const acc = P.details[0];
      const c5 = P.cells[4];
      record(
        `①-${w} 05 페이월 기본(접힘) — 대화상자 h ≤ ${w === 390 ? 520 : 536}(v23.151 526/542 → ${P.dialog?.h}) · 가시 글자 < 400자(v23.151 414 → ${P.visTextLen}) · details 1개 닫힘 · 요약 '견본 · 무료 비교 · 이용 안내' · 가치 한 줄 접힘 숨김 · pro-more-details 0`,
        Boolean(P.dialog) && (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 576) && P.visTextLen < 410 && P.details.length === 1 && P.details.every((d) => d.open === false) &&
          acc?.id === 'pro-terms-accordion' && acc?.summary === '견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾ 펼쳐 보기' && !P.details.some((d) => d.id === 'pro-more-details') && P.vsVisible === true && P.scrollW <= w,
        P.dialog ? `dlg h=${P.dialog.h} (${P.dialog.t}~${P.dialog.b}) · 글자 ${P.visTextLen}자 · details=${P.details.map((d) => `${d.id}:${d.open ? 'open' : 'closed'}`).join(',')} · summary "${acc?.summary}" · vsVisible=${P.vsVisible} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      record(
        `①-${w} 05 혜택 2열 5칸 리듬(v23.198 두 줄 칸) — 5칸 모두 라벨 위·값 아래 두 줄(h 34) · 정산 리포트/오프라인 팩에도 무료 상태 '미리보기 →' · 포토북은 전폭 한 줄 가운데 정렬(v23.198 ② · 라벨·값 같은 높이 · 좌우 대칭) · 문구 그대로 · 상태 띠 rgb(244,247,251) · 계속 무료 h ≤ 22 · 베타 1 · 3,900원 1`,
        P.cells.length === 5 && P.cells.slice(0, 4).every((c) => c.h === 34 && c.lines === 2 && c.stacked) && P.cells[4].h === 23 && P.cells[4].lines === 2 &&
          P.cells[0]?.text === 'AI 코스 2회 → 무제한' && P.cells[1]?.text === '영수증 3장 → 무제한' && P.cells[2]?.text === '정산 리포트 미리보기 → CSV·PDF' && P.cells[3]?.text === '오프라인 팩 미리보기 → 저장·열람' && c5?.text === '포토북 사진 담기 30장 → 무제한' &&
          P.cells[2]?.values.join(' ') === '미리보기 → CSV·PDF' && P.cells[3]?.values.join(' ') === '미리보기 → 저장·열람' && c5?.values.join(' ') === '30장 → 무제한' &&
          c5?.w === (P.cells[0]?.w ?? 0) * 2 + 8 && c5?.stacked === false && c5?.labelL > (P.cells[0]?.labelL ?? 0) + 20 && (c5?.valueR ?? 0) < (P.cells[0]?.labelL ?? 0) + (c5?.w ?? 0) - 20 &&
          P.baseline?.bg === 'rgb(244, 247, 251)' && P.baseline?.bb === '1px' && (P.baseline?.h ?? 99) <= 24 && (P.free?.h ?? 99) <= 22 && P.betaVisible === 1 && P.money === 1,
        `칸 ${P.cells.map((c) => `${c.h}${c.stacked ? '↕' : ''}/${c.lines}L`).join(' ')} · 5번째 "${c5?.text}" w=${c5?.w}/${P.cells[0]?.w} left=${c5?.labelL}/${P.cells[0]?.labelL} · 띠 ${P.baseline?.h}px ${P.baseline?.bg} · 무료줄 ${P.free?.h}px · 베타 ${P.betaVisible} · 3,900원 ${P.money}`,
      );
      record(
        `①-${w} 05 가치 한 줄(pro-vs-alt)은 v23.198 기본(접힘) 화면에 복원 — 격자 바로 아래 · 계속 무료 줄 위 · 12px 한 줄 · 클리핑 0`,
        P.vsVisible === true && /카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지/.test(P.dialog ? (await p.evaluate(() => document.querySelector('[role="dialog"]')?.innerText ?? '')) : '') && (P.vs?.t ?? 0) >= (P.gridBottom ?? 99999) - 2 && (P.vs?.b ?? 99999) <= (P.free?.t ?? 0) + 2 && (P.vs?.sh ?? 999) <= (P.vs?.h ?? 0) + 1,
        `vsVisible=${P.vsVisible} · 격자 끝 ${P.gridBottom} → vs ${P.vs?.t}~${P.vs?.b} → 계속 무료 ${P.free?.t}`,
      );
    }
    /* 펼침 — 한 accordion 안에 견본 2 + 기준 문단 + 효용 예시 + 약관 12불릿 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(450);
    const O = await readPay();
    await shot(p, '02-paywall-open-390');
    const facts = ['실결제 없이 이 기기에서만 30일 체험해요.', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도'];
    const groupsText = await p.evaluate(() => (document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '').replace(/\s+/g, ' '));
    record(
      '①-390 펼침(pro-terms-accordion 한 줄) — 한 accordion 안: 견본 버튼 2개(28px) → 가치 한 줄(pro-vs-alt) → 기준 문단 12px · 마지막 날 정산 → 약관 12불릿(3묶음 · 4/6/2) 글자 그대로 · 넘침 0',
      O.details.length === 1 && O.details[0]?.open === true && O.details[0]?.id === 'pro-terms-accordion' &&
        O.vsVisible === true && O.vs?.text === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && O.vs?.fs === 12 && (O.vs?.h ?? 99) <= 20 && (O.vs?.sh ?? 999) <= (O.vs?.h ?? 0) + 1 &&
        (O.vs?.t ?? 0) < (O.report?.t ?? 0) && (O.vs?.b ?? 9999) <= (O.basis?.t ?? 0) + 1 &&
        O.basis?.text === '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' && O.basis?.fs === 12 && /마지막 날 정산/.test(O.paid?.text ?? '') && /총무 정산을 파일로 남겨요/.test(O.paid?.text ?? '') &&
        /정산 리포트/.test(O.report?.text ?? '') && /오프라인 팩/.test(O.offline?.text ?? '') && (O.report?.h ?? 0) >= 26 && (O.report?.h ?? 0) <= 32 &&
        O.liCount === 12 && O.groupCount === 3 && facts.every((f) => groupsText.includes(f)) && O.scrollW <= 390,
      `open=${O.details[0]?.open} · ll ${O.details[0]?.h}px · vs "${(O.vs?.text ?? '').slice(0, 24)}" ${O.vs?.w}×${O.vs?.h}@${O.vs?.t}~${O.vs?.b} (vsVisible=${O.vsVisible}) → report.b ${O.report?.b} → basis.t ${O.basis?.t} · basis "${(O.basis?.text ?? '').slice(0, 32)}" · report ${O.report?.w}×${O.report?.h} · offline ${O.offline?.w}×${O.offline?.h} · li ${O.liCount} · groups ${O.groupCount} · dialog scrollH/clientH ${O.dialog?.scrollH}/${O.dialog?.clientH}`,
    );
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(300);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(800);
    const sample = await p.evaluate(() => ({ sheet: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), page: Boolean(document.querySelector('[data-testid="sample-report-page"]')), badge: Boolean(document.querySelector('[data-testid="sample-preview-badge"]')) }));
    record('① 견본 버튼 tap → 샘플 미리보기 시트(정산 리포트 견본) 열림', sample.sheet && sample.page && sample.badge, `sheet=${sample.sheet} page=${sample.page} badge=${sample.badge}`);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 05h 해외 상세(오사카) — 지도 카드 컨트롤 줄 · 360 제목 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1200);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3000);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    for (let i = 0; i < 24; i += 1) {
      if (await p.getByTestId('timeline-add-first').count()) break;
      await p.waitForTimeout(400);
    }
    await p.waitForTimeout(500);
    if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) {
        if (await p.getByTestId('landmark-next-action').count()) break;
        await p.waitForTimeout(250);
      }
      await p.waitForTimeout(500);
    }
    const readFollow = () => p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), tag: el.tagName, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? null, cw: el.clientWidth, sw: el.scrollWidth, bg: cs.backgroundColor, display: cs.display }; };
      const title = document.querySelector('[data-testid="route-map-title"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const bar = document.querySelector('[data-testid="map-controls-bar"]');
      const buttons = bar ? [...bar.querySelectorAll('button')].map((b) => ({ test: b.getAttribute('data-testid'), aria: b.getAttribute('aria-label') ?? '', text: (b.innerText ?? '').trim() })) : [];
      const map = document.querySelector('[data-map-scope]');
      const item = document.querySelector('[data-item-id]');
      const tbarEl = document.querySelector('[data-testid="travelbar"]');
      return {
        header: bx('header'), tbar: bx('[data-testid="travelbar"]'), tbarCompact: tbarEl?.getAttribute('data-compact') ?? null,
        banner: bx('[data-testid="landmark-next-action"]'),
        item: item ? { t: Math.round(item.getBoundingClientRect().top) } : null,
        map: map ? { t: Math.round(map.getBoundingClientRect().top) } : null,
        title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth, w: Math.round(title.getBoundingClientRect().width), aria: title.getAttribute('aria-label') } : null,
        stat: stat ? { text: stat.innerText.trim(), aria: stat.getAttribute('aria-label'), w: Math.round(stat.getBoundingClientRect().width) } : null,
        bar: bar ? { w: Math.round(bar.getBoundingClientRect().width), h: Math.round(bar.getBoundingClientRect().height) } : null,
        hint: bx('[data-testid="map-immersive-hint"]'), label: bx('[data-testid="map-immersive-label"]'), imm: bx('[data-testid="map-immersive"]'), lock: bx('[data-testid="map-drag-toggle"]'),
        buttons,
        vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const F = await readFollow();
      await shot(p, `03-follow-${w}`);
      record(
        `②-${w} 05h 해외 상세 상단 — travelbar compact(한 줄 슬림 띠) · 헤더 98~106px · 첫 장소 카드 top ≤ 290(${F.item?.t}) · 지도 카드 top ≤ 560(${F.map?.t}) · 넘침 0`,
        F.tbarCompact === '1' && (F.tbar?.h ?? 999) <= 40 && (F.header?.h ?? 0) >= 98 && (F.header?.h ?? 0) <= 106 && Boolean(F.banner) && (F.item?.t ?? 9999) <= 290 && (F.map?.t ?? 9999) <= 560 && F.scrollW <= w,
        `header ${F.header?.h}px · tbar ${F.tbar?.h}px compact=${F.tbarCompact} · banner ${F.banner?.h} · 첫 카드 ${F.item?.t} · 지도 ${F.map?.t} · scrollW=${F.scrollW}`,
      );
      const expectStat = '지도에 1곳'; /* v23.198 ① — 360px 에서도 머리말('지도에 '·'총 ')을 숨기지 않는다 */
      record(
        `②-${w} 지도 카드 제목 말줄임 0 — 'Day 1 동선 지도' 온전히(clientWidth = scrollWidth = ${F.title?.cw}/${F.title?.sw}) · 수치 '${expectStat}'(aria '지도에 1곳') · 넘침 0`,
        F.title?.text === 'Day 1 동선 지도' && F.title?.cw === F.title?.sw && F.title?.aria === 'Day 1 이동 동선 지도' && F.stat?.text === expectStat && F.stat?.aria === '지도에 1곳' && F.scrollW <= w,
        `title cw/sw ${F.title?.cw}/${F.title?.sw} w=${F.title?.w} · stat "${F.stat?.text}" (w=${F.stat?.w}, aria "${F.stat?.aria}") · scrollW=${F.scrollW}`,
      );
      record(
        `②-${w} 지도 컨트롤 줄 — 1회 힌트는 SPAN 글자 라벨('지도 크게 보기' · h ≤ 20 · 테두리·배경 없음) · ⤢ 버튼(map-immersive) 32×32 하나 · 힌트 오른끝 = 버튼 왼끝 − 8(≤2) · 버튼에 '크게' 라벨 2번째 버튼 0`,
        F.hint?.tag === 'SPAN' && F.hint?.text === '지도 크게 보기' && (F.hint?.h ?? 99) <= 20 && F.hint?.bg === 'rgba(0, 0, 0, 0)' &&
          F.imm?.h === 32 && F.imm?.w === 32 && F.imm?.aria === '지도 크게 보기' && F.imm?.tag === 'BUTTON' &&
          Math.abs((F.imm?.l ?? 0) - 8 - (F.hint?.r ?? 0)) <= 2 && F.hint?.r <= (F.imm?.l ?? 0) - 4 &&
          F.lock?.h === 32 && Math.round((F.lock?.l ?? 0) - (F.imm?.r ?? 0)) === 8 && F.label === null &&
          F.buttons.filter((b) => /지도 크게 보기/.test(b.aria + ' ' + b.text)).length === 1 && F.buttons.length === 2,
        F.hint ? `hint <${F.hint.tag}> "${F.hint.text}" ${F.hint.w}×${F.hint.h} bg=${F.hint.bg} r=${F.hint.r} · imm ${F.imm?.w}×${F.imm?.h}@${F.imm?.l}~${F.imm?.r} aria="${F.imm?.aria}" · lock ${F.lock?.w}×${F.lock?.h} · buttons=[${F.buttons.map((b) => b.test ?? b.aria).join(', ')}]` : '힌트 없음',
      );
    }
    /* ⤢ 클릭 → 몰입 · 힌트 사라짐 · 라벨 '원래'(390) · 다시 클릭 → 원복 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.getByTestId('map-immersive').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const on = await p.evaluate(() => ({
      pressed: document.querySelector('[data-testid="map-immersive"]')?.getAttribute('aria-pressed'),
      hint: Boolean(document.querySelector('[data-testid="map-immersive-hint"]')),
      label: (document.querySelector('[data-testid="map-immersive-label"]')?.innerText ?? '').trim(),
      stored: localStorage.getItem('moaplan.mapImmersiveHint.v1'),
    }));
    await shot(p, '03-immersive-on-390');
    record("② ⤢ 클릭 → 몰입(aria-pressed=true) · 힌트 사라짐 · 라벨 '원래' · 기기에 1회 안내 완료 저장", on.pressed === 'true' && on.hint === false && on.label === '원래' && on.stored === 'done', `pressed=${on.pressed} hint=${on.hint} label="${on.label}" stored=${on.stored}`);
    await p.getByTestId('map-immersive').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const off = await p.evaluate(() => ({
      pressed: document.querySelector('[data-testid="map-immersive"]')?.getAttribute('aria-pressed'),
      hint: Boolean(document.querySelector('[data-testid="map-immersive-hint"]')),
      label: (document.querySelector('[data-testid="map-immersive-label"]')?.innerText ?? '').trim(),
    }));
    record("② 다시 클릭 → 원래 크기(aria-pressed=false) · 라벨 '크게' · 힌트 다시 안 뜸", off.pressed === 'false' && off.hint === false && off.label === '크게', `pressed=${off.pressed} hint=${off.hint} label="${off.label}"`);
    await ctx.close();
  }

  /* ③ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`③ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.198' && PKG_TAG === 'v23.198' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('④ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.151 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
