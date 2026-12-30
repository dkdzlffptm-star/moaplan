/**
 * v23.99 화면 검증 (데모, 390×844 · 360×800)
 *   ① 홈 예시 일정 접기·하단 이동 — 예시만 있으면 펼침(토글 '예시 일정 접기') · AI 코스 카드 앞(위)에
 *      성수동 히어로, 그 아래 AI 코스, 그 아래 예시 묶음(2장) · 접으면 plan-card 0 · 다시 펼침 ·
 *      내 일정을 만들면 기본 접힘('예시 일정 N개 더 보기')
 *   ② 페이월 CTA 고지 한 문장 — 칩 '실결제 없음' + '누르면 바로 켜져요'
 *      · 12.5px bold #6B4A08 한 상자(배경) · 보이는 '베타' 1곳 · 3,900원 1곳 · 경계 카드 아래 ≤ CTA 위 · 390/360
 *   ③ 05c 견본 리포트 하단 안내 — 11px ink-soft(rgb(78,89,104)) · sample-preview-footer · 문구 유지 · 390/360
 *   ④ 03c 지도 메타 아코디언 펼침 높이 절감 — 접힘 대비 펼침 증가 ≤ 92px · 펼침 전체 ≤ 196px · 배지 4개 한 줄 · 390
 *   ⑤ 외부 API(날씨) 실패 상태 UI — Open-Meteo 429 → checklist-weather-fallback('날씨 연결이 안 돼요') +
 *      checklist-weather-retry('다시 시도' ≥32px) · 정상 응답 뒤 '다시 시도' → 기존 checklist-weather 카드 복귀
 *   ⑥ 공유 시트 게스트 이전 안내 — share-guest-transfer('아직 이 기기에만 있어요 · 공유 전에 백업 파일 저장 → 로그인 → 복원') +
 *      32px '백업·복원 안내'(share-store-reopen) 탭 → guest-save-sheet · share-store-note 12px ink-soft
 *   ⑦ 버전 0.8.99 (v23.99) · ⑧ pageerror 0 · 360px 가로 넘침 0
 *
 *   npm run build:demo && npm run verify:v2399
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2399');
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
  /* ① 홈 예시 일정 접기·하단 이동 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1600);
    const home = await p.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right) };
      };
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      return {
        hero: box(document.querySelector('[data-testid="home-hero"]')),
        ai: box(document.querySelector('[data-testid="home-quick-ai"]')),
        firstCard: box(cards[0]),
        cardCount: cards.length,
        group: (() => { const g = document.querySelector('[data-testid="home-example-group"]'); return g ? { open: g.getAttribute('data-open'), top: Math.round(g.getBoundingClientRect().top), h: Math.round(g.getBoundingClientRect().height) } : null; })(),
        toggle: (() => { const b = document.querySelector('[data-testid="home-example-toggle"]'); return b ? { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), expanded: b.getAttribute('aria-expanded'), h: Math.round(b.getBoundingClientRect().height) } : null; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      '①-1 390px — 홈(예시만 있는 첫 방문): 히어로 → AI 코스 → 예시 묶음(펼침 2장 + 토글 \'예시 일정 접기\' · aria-expanded=true) · AI 코스가 예시 카드보다 위 · 넘침 0',
      Boolean(home.hero && home.ai && home.group && home.toggle) && home.cardCount === 2 && home.group?.open === '1' && /^예시 일정 접기$/.test(home.toggle?.text ?? '') && home.toggle?.expanded === 'true' && home.ai.top > home.hero.top && home.ai.top < (home.firstCard?.top ?? 0) && home.group.top > home.ai.top && (home.toggle?.h ?? 0) >= 36 && home.scrollW <= 390,
      `hero ${home.hero?.top}~${home.hero?.bottom} · ai ${home.ai?.top} · 예시 첫 카드 ${home.firstCard?.top} · group open=${home.group?.open} top=${home.group?.top} · toggle "${home.toggle?.text}" h=${home.toggle?.h} · cards=${home.cardCount} · scrollW=${home.scrollW}`,
    );
    await shot(p, '01-home-examples-open-390');
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const folded = await p.evaluate(() => {
      const g = document.querySelector('[data-testid="home-example-group"]');
      const b = document.querySelector('[data-testid="home-example-toggle"]');
      return {
        open: g?.getAttribute('data-open'),
        cards: document.querySelectorAll('[data-testid="plan-card"]').length,
        list: Boolean(document.querySelector('[data-testid="home-example-list"]')),
        toggle: (b?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        expanded: b?.getAttribute('aria-expanded'),
        hero: Boolean(document.querySelector('[data-testid="home-hero"]')),
      };
    });
    record(
      '①-2 예시 일정 접기 — plan-card 0 · 목록 숨김 · 토글 \'예시 일정 2개 더 보기\'(aria-expanded=false) · 히어로 유지',
      folded.open === '0' && folded.cards === 0 && folded.list === false && /^예시 일정 2개 더 보기$/.test(folded.toggle ?? '') && folded.expanded === 'false' && folded.hero === true,
      `open=${folded.open} cards=${folded.cards} list=${folded.list} toggle="${folded.toggle}" expanded=${folded.expanded} hero=${folded.hero}`,
    );
    await shot(p, '02-home-examples-folded-390');
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const reopened = await p.evaluate(() => ({
      open: document.querySelector('[data-testid="home-example-group"]')?.getAttribute('data-open'),
      cards: document.querySelectorAll('[data-testid="plan-card"]').length,
      toggle: (document.querySelector('[data-testid="home-example-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    }));
    record('①-3 다시 펼치기 — 예시 카드 2장 복귀 · 토글 \'예시 일정 접기\'', reopened.open === '1' && reopened.cards === 2 && /^예시 일정 접기$/.test(reopened.toggle ?? ''), `open=${reopened.open} cards=${reopened.cards} toggle="${reopened.toggle}"`);

    /* 내 일정이 생기면 예시 일정은 기본 접힘 */
    await createEmptyPlan(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const afterOwn = await p.evaluate(() => {
      const g = document.querySelector('[data-testid="home-example-group"]');
      const b = document.querySelector('[data-testid="home-example-toggle"]');
      return {
        open: g?.getAttribute('data-open') ?? null,
        list: Boolean(document.querySelector('[data-testid="home-example-list"]')),
        toggle: (b?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        expanded: b?.getAttribute('aria-expanded') ?? null,
        exampleCards: [...document.querySelectorAll('[data-testid="plan-card"]')].filter((c) => c.querySelector('[data-testid="plan-example-badge"]')).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      "①-4 내 일정을 만든 뒤 홈 — 예시 일정은 기본 접힘(data-open=0 · 목록 없음 · '예시 일정 N개 더 보기' · 예시 카드 0)",
      afterOwn.open === '0' && afterOwn.list === false && /^예시 일정 \d+개 더 보기$/.test(afterOwn.toggle ?? '') && afterOwn.expanded === 'false' && afterOwn.exampleCards === 0 && afterOwn.scrollW <= 390,
      `open=${afterOwn.open} list=${afterOwn.list} toggle="${afterOwn.toggle}" expanded=${afterOwn.expanded} exampleCards=${afterOwn.exampleCards}`,
    );
    await shot(p, '03-home-own-plan-examples-folded-390');
    await ctx.close();
  }

  /* ② 페이월 CTA 고지 한 문장 + ③ 견본 하단 대비 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const readNote = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const glance = document.querySelector('[data-testid="pro-compare-glance"]');
      const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
      const outside = dlg ? (() => { const c = dlg.cloneNode(true); c.querySelectorAll('details').forEach((d) => d.remove()); return (c.textContent ?? '').replace(/\s+/g, ' '); })() : '';
      return {
        row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'),
        glanceBottom: glance ? Math.round(glance.getBoundingClientRect().bottom) : null,
        ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
        money: (outside.match(/3,900원/g) ?? []).length,
        beta: (outside.match(/베타/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const note = await readNote();
    record(
      "②-1 390px — 페이월 CTA 고지 한 문장: 한 상자 안에 칩 '실결제 없음' + '누르면 바로 켜져요'(12.5px bold #6B4A08) · 보이는 '베타' 1곳 · 3,900원 1곳 · 경계 카드 아래 ≤ CTA 위",
      Boolean(note.row && note.chip && note.note) && note.chip?.text === '실결제·자동 전환 없음' && note.note?.text .startsWith('누르면 바로 켜져요') && note.note?.fs === 12.5 && note.note?.weight === '700' && /rgb\(107, 74, 8\)/.test(note.note?.color ?? '') && note.row?.bg === 'rgba(0, 0, 0, 0)' && note.beta === 1 && note.money === 1 && (note.glanceBottom ?? 9999) <= (note.ctaTop ?? 0) - 20 && note.scrollW <= 390,
      note.note ? `row "${note.row?.text}" bg=${note.row?.bg} h=${note.row?.h} · chip "${note.chip?.text}" · note "${note.note?.text}" fs=${note.note?.fs} w=${note.note?.weight} ${note.note?.color} · beta=${note.beta} money=${note.money} · glanceBottom ${note.glanceBottom} ≤ CTA ${note.ctaTop} · scrollW=${note.scrollW}` : '페이월 없음',
    );
    await shot(p, '04-paywall-cta-note-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const note360 = await readNote();
    record('②-2 360px — CTA 고지 한 문장 유지 · 보이는 베타 1곳 · 3,900원 1곳 · 가로 넘침 0', Boolean(note360.note) && note360.note?.text .startsWith('누르면 바로 켜져요') && note360.beta === 1 && note360.money === 1 && note360.scrollW <= 360, note360.note ? `note "${note360.note?.text}" · beta=${note360.beta} money=${note360.money} scrollW=${note360.scrollW}` : '없음');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);

    /* ③ 05c 견본 리포트 하단 안내 대비 */
    /* v23.150 ① — 견본 버튼은 접이식 '무료 비교 · 베타 조건 · 견본 보기'(pro-terms-accordion) 안으로 접혔다. 열고 누른다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(350);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const footer = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="sample-preview-footer"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "③-1 390px — 05c 견본 리포트 하단 안내 12px(v23.100 계약 갱신): sample-preview-footer 12px ink-soft(rgb(78,89,104)) · 문구 유지 · 넘침 0",
      Boolean(footer) && footer?.fs === 12 && /rgb\(78, 89, 104\)/.test(footer?.color ?? '') && footer?.text === '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.' && (footer?.right ?? 999) <= 390 && footer?.scrollW <= 390,
      footer ? `"${footer.text}" fs=${footer.fs} ${footer.color} h=${footer.h} right=${footer.right} · scrollW=${footer.scrollW}` : '견본 하단 안내 없음',
    );
    await shot(p, '05-sample-report-footer-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const footer360 = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="sample-preview-footer"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { fs: parseFloat(getComputedStyle(el).fontSize), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    record('③-2 360px — 견본 하단 안내 12px 유지 · 가로 넘침 0', Boolean(footer360) && footer360?.fs === 12 && (footer360?.right ?? 999) <= 360 && footer360?.scrollW <= 360, footer360 ? `fs=${footer360.fs} right=${footer360.right} scrollW=${footer360.scrollW}` : '없음');
    await p.setViewportSize({ width: 390, height: 844 });
    await ctx.close();
  }

  /* ④ 03c 지도 메타 아코디언 펼침 높이 절감 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    const readNoteH = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note"]');
      const body = document.querySelector('[data-testid="map-meta-body"]');
      return {
        noteH: el ? Math.round(el.getBoundingClientRect().height) : null,
        body: Boolean(body),
        bodyH: body ? Math.round(body.getBoundingClientRect().height) : null,
        badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const closed = await readNoteH();
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const open = await readNoteH();
    const delta = (open.noteH ?? 0) - (closed.noteH ?? 0);
    record(
      '④ 390px — 03c 지도 메타 아코디언 펼침 높이 절감: 펼침 증가 ≤ 92px · 펼침 전체 ≤ 196px · 배지 4개 한 줄 · 넘침 0',
      Boolean(closed.body === false && open.body === true && open.noteH && closed.noteH) && delta > 20 && delta <= 92 && (open.noteH ?? 999) <= 196 && open.badges?.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8) && open.scrollW <= 390,
      `note ${closed.noteH} → ${open.noteH}px (증가 ${delta}px) · body ${open.bodyH}px · badges=${open.badges?.length} · scrollW=${open.scrollW}`,
    );
    await p.getByTestId('map-badge-source').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const detail = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-badge-detail"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el).fontSize) };
    });
    record('④-2 03c 출처 근거 상자 — 문구·12px·컴팩트 패딩 유지', Boolean(detail) && /OpenStreetMap|Google Maps|Kakao Map/.test(detail?.text ?? '') && detail?.fs === 12 && (detail?.h ?? 99) <= 48, detail ? `"${detail.text.slice(0, 48)}…" fs=${detail.fs} h=${detail.h}` : '근거 상자 없음');
    await shot(p, '06-map-meta-compact-390');
    await ctx.close();
  }

  /* ⑤ 날씨 API 실패 폴백 + 다시 시도 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    let weatherMode = 'fail';
    const days = Array.from({ length: 16 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const mockWeather = {
      current: { temperature_2m: 18.4, weather_code: 2 },
      daily: {
        time: days,
        weather_code: days.map(() => 2),
        temperature_2m_max: days.map(() => 21),
        temperature_2m_min: days.map(() => 12),
        precipitation_probability_max: days.map(() => 10),
      },
    };
    await p.route('**/api.open-meteo.com/**', async (route) => {
      if (weatherMode === 'fail') {
        await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockWeather) });
      }
    });
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    const fb = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="checklist-weather-fallback"]');
      const btn = document.querySelector('[data-testid="checklist-weather-retry"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        h: Math.round(r.height),
        retry: btn ? { text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(br.height), w: Math.round(br.width) } : null,
        card: Boolean(document.querySelector('[data-testid="checklist-weather"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      "⑤-1 390px — Open-Meteo 429 실패: 카드 숨김 대신 가벼운 폴백 줄 '날씨 연결이 안 돼요' + '다시 시도' 버튼(≥32px · checklist-weather-retry) · 추정 날씨 카드 0 · 넘침 0",
      Boolean(fb) && /^🌤\s*날씨 연결이 안 돼요\s*다시 시도$/.test(fb?.text ?? '') && fb?.retry?.text === '다시 시도' && (fb?.retry?.h ?? 0) >= 32 && fb?.card === false && fb?.scrollW <= 390,
      fb ? `"${fb.text}" h=${fb.h} · retry "${fb.retry?.text}" ${fb.retry?.w}×${fb.retry?.h} · card=${fb.card} · scrollW=${fb.scrollW}` : '폴백 줄 없음',
    );
    await shot(p, '07-weather-fallback-390');
    weatherMode = 'ok';
    await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
    let liveCard = null;
    for (let i = 0; i < 12; i += 1) {
      await p.waitForTimeout(400);
      liveCard = await p.evaluate(() => {
        const c = document.querySelector('[data-testid="checklist-weather"]');
        const basis = document.querySelector('[data-testid="checklist-weather-basis"]');
        return {
          card: Boolean(c),
          title: (c?.querySelector('p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          basis: (basis?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          fallback: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (liveCard.card) break;
    }
    record(
      "⑤-2 '다시 시도' → 정상 응답이면 기존 날씨 맞춤 준비물 카드 복귀 · 폴백 줄 사라짐",
      Boolean(liveCard?.card) && /날씨 맞춤 준비물/.test(liveCard?.title ?? '') && /예보 기준|현재 날씨 기준/.test(liveCard?.basis ?? '') && liveCard?.fallback === false && (liveCard?.scrollW ?? 999) <= 390,
      liveCard ? `card=${liveCard.card} title="${liveCard.title}" basis="${liveCard.basis}" fallback=${liveCard.fallback}` : '카드 복귀 안 함',
    );
    await shot(p, '08-weather-recovered-390');
    await ctx.close();
  }

  /* ⑥ 공유 시트 게스트 이전 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    const share = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor };
      };
      return { transfer: one('share-guest-transfer'), reopen: one('share-store-reopen'), note: one('share-store-note'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑥-1 390px — 공유 시트 게스트 이전 안내 통합(v23.100 계약 갱신): share-guest-transfer 노란 상자 하나 · '이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원' + 32px '백업·복원 안내'",
      Boolean(share.transfer && share.reopen && share.note) && /이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원/.test(share.transfer?.text ?? '') && share.reopen?.text === '백업·복원 안내' && (share.reopen?.h ?? 0) >= 32 && share.note?.fs === 12 && share.note?.color === 'rgb(122, 90, 18)' && share.scrollW <= 390,
      share.transfer ? `transfer "${share.transfer.text}" · reopen "${share.reopen?.text}" ${share.reopen?.h}px · note fs=${share.note?.fs} ${share.note?.color} · scrollW=${share.scrollW}` : '공유 게스트 안내 없음',
    );
    await shot(p, '09-share-guest-transfer-390');
    await p.getByTestId('share-store-reopen').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const sheet = await p.evaluate(() => {
      const s = document.querySelector('[data-testid="guest-save-sheet"]');
      return s ? { has: true, nudge: s.getAttribute('data-nudge') ?? '', heading: (s.querySelector('h2')?.innerText ?? '').replace(/\s+/g, ' ').trim() } : { has: false };
    });
    record('⑥-2 공유 시트 \'백업·복원 안내\' 탭 → 저장·백업 안내 시트(GuestSaveSheet) 열림', sheet.has === true, sheet.has ? `data-nudge="${sheet.nudge}" heading="${sheet.heading}"` : '열리지 않음');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const share360ok = await p.evaluate(() => document.documentElement.scrollWidth <= 360);
    record('⑥-3 360px — 게스트 저장·백업 시트 가로 넘침 0', share360ok === true, `scrollW≤360=${share360ok}`);
    await p.setViewportSize({ width: 390, height: 844 });
    await ctx.close();
  }

  /* ⑦ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑦ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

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
console.log(`\n==== v23.99 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
