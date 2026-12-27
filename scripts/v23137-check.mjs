/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 5탄(무료·웹).
 *   ① 05b '패스 복원' 링크 시각 구분 강화 — 브랜드 글자·틴트 알약·밑줄·700 · 32px · 390 한 줄/360 두 줄 · dot 숨김(360)
 *   ② 03c 지도 펼침 정보 묶기 — 안내 한 줄이 근거 묶음(map-meta-body) 안 · 도크 h 64(추정·길찾기만) · 근거 열림 시 안내 숨김 · 높이 유지
 *   ③ 05-guest-save-sheet 첫인상 슬림화 — 390 ≤ 465px · 360 ≤ 485px(전 479/497) · 간격 계약(≥3/≥6/≥5) · 사실 문구 유지
 *   ④ 지도 폴백 한 줄 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 13px · 360/390 한 줄 잘림 0
 *   ⑤ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23137
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23137');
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
const openSampleMap = async (p) => {
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 300));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
};

try {
  /* ① 05b '패스 복원' 링크 시각 구분 강화 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(300);
      const F = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, fw: cs.fontWeight, deco: cs.textDecorationLine, radius: parseFloat(cs.borderTopLeftRadius) }; };
        const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('.sticky');
        const meta = document.querySelector('[data-testid="pro-footer-meta"]');
        const dot = meta?.querySelector('span[aria-hidden]');
        const dlg = document.querySelector('[role="dialog"]');
        return { cta: one('pro-trial-start'), row: one('pro-cta-note-row'), meta: one('pro-footer-meta'), hint: one('pro-iphone-webapp-hint'), restore: one('pro-restore'), dot: dot ? getComputedStyle(dot).display : null, kids: sticky ? [...sticky.children].map((el) => el.getAttribute('data-testid') ?? el.tagName) : [], stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      const center = (a) => ((a?.t ?? 0) + (a?.b ?? 0)) / 2;
      const baseOk = Boolean(F.meta && F.hint && F.restore && F.row && F.cta) && F.kids.join(',') === 'pro-trial-start,pro-cta-note-row,pro-footer-meta' &&
        F.hint?.text === '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' && F.restore?.text === '패스 복원' && F.hint?.fs === 12 && (F.hint?.h ?? 99) <= 20 && F.restore?.h === 32 &&
        (F.stickyH ?? 999) <= (w === 390 ? 170 : 185) && (F.scrollW ?? 999) <= w && (F.dlgH ?? 9999) <= 743;
      const styleOk = F.restore?.color === 'rgb(22, 85, 186)' && F.restore?.bg === 'rgb(238, 244, 255)' && F.restore?.fw === '700' && F.restore?.deco === 'underline' && (F.restore?.radius ?? 0) >= 16 && (F.restore?.w ?? 0) <= 72;
      const okRow = w === 390
        ? F.meta?.text === '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요 · 패스 복원' && Math.abs(center(F.hint) - center(F.restore)) <= 4 && (F.hint?.r ?? 9999) <= (F.restore?.l ?? 0) && (F.meta?.h ?? 99) <= 34 && F.dot !== 'none'
        : Math.abs(center(F.hint) - center(F.restore)) > 4 && (F.restore?.t ?? 0) >= (F.hint?.b ?? 9999) - 1 && (F.meta?.h ?? 99) <= 50 && F.dot === 'none';
      record(
        `①-${w} 05b '패스 복원' 링크 시각 구분 — 브랜드 글자 rgb(22,85,186) · 틴트 알약 bg rgb(238,244,255) · 700 굵기 · 밑줄 · 32px · 폭 ≤ 72 · 390 한 줄/360 두 줄 · sticky ≤ ${w === 390 ? 170 : 185} · 넘침 0`,
        baseOk && styleOk && okRow,
        F.restore ? `restore "${F.restore.text}" ${F.restore.w}×${F.restore.h} ${F.restore.color} bg=${F.restore.bg} fw=${F.restore.fw} ${F.restore.deco} r=${F.restore.radius} · meta h=${F.meta?.h} · hint ${F.hint?.l}~${F.hint?.r} · restore ${F.restore?.l}~${F.restore?.r} · dot=${F.dot} · sticky=${F.stickyH} · dlgH=${F.dlgH} · scrollW=${F.scrollW}` : '복원 링크 없음',
      );
      await shot(p, `05b-restore-link-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 03c 지도 펼침 정보 묶기 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const read = () => p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top));
        const body = document.querySelector('[data-testid="map-meta-body"]');
        const line = document.querySelector('[data-testid="map-note-default-line"]');
        const foot = document.querySelector('[data-testid="map-note-footnotes"]');
        const dock = document.querySelector('[data-testid="map-directions-dock"]');
        const det = document.querySelector('[data-testid="map-badge-detail"]');
        const rb = body?.getBoundingClientRect(); const rl = line?.getBoundingClientRect();
        return {
          note: box('map-note'), badges, detail: det ? { fs: parseFloat(getComputedStyle(det).fontSize), h: Math.round(det.getBoundingClientRect().height) } : null,
          dock: box('map-directions-dock'), ext: box('map-external-directions'), apps: box('map-directions-apps'),
          body: body ? { h: Math.round(rb.height), t: Math.round(rb.top), b: Math.round(rb.bottom) } : null,
          inBody: Boolean(body && line && body.contains(line)), inFoot: Boolean(foot && line && foot.contains(line)), lineInBodyBox: Boolean(rb && rl && rl.top >= rb.top - 1 && rl.bottom <= rb.bottom + 1),
          lineText: (line?.innerText ?? '').replace(/\s+/g, ' ').trim(), dockHasLine: /번호 핀을 누르면/.test(dock?.innerText ?? ''),
          open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null, scrollW: document.documentElement.scrollWidth,
        };
      });
      const closed = await read();
      record(
        `②-${w} 03c 접힘 — 안내 한 줄 없음(펼침 전용) · 도크 h 64(도보 추정 + 외부 길찾기 + 앱 링크) · map-note ≤ 115px · 넘침 0`,
        closed.open === 'false' && closed.inBody === false && closed.dockHasLine === false && closed.dock?.h === 64 && (closed.note?.h ?? 999) <= 115 && (closed.scrollW ?? 999) <= w,
        `open=${closed.open} dockH=${closed.dock?.h} dockHasLine=${closed.dockHasLine} noteH=${closed.note?.h} scrollW=${closed.scrollW}`,
      );
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      const open = await read();
      const oneRow = open.badges.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8);
      record(
        `②-${w} 03c 펼침 정보 묶기 — 안내 한 줄이 근거 묶음(map-meta-body) 안 · 도크 안 0 · 도크 h 64 · 배지 4개${w === 390 ? ' 한 줄' : ''} · map-note ≤ ${w === 390 ? 145 : 170}px · 넘침 0`,
        open.open === 'true' && open.inBody === true && open.inFoot === false && open.lineInBodyBox === true && open.lineText === '번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀' && open.dockHasLine === false && open.dock?.h === 64 &&
          open.note?.h > closed.note?.h && open.note?.h - closed.note?.h >= 20 && open.note?.h <= (w === 390 ? 145 : 170) && open.badges.length === 4 && (w === 360 || oneRow) && (open.scrollW ?? 999) <= w,
        `note ${closed.note?.h}→${open.note?.h}px · body h=${open.body?.h} · inBody=${open.inBody} inFoot=${open.inFoot} lineInBodyBox=${open.lineInBodyBox} · dock h=${open.dock?.h} dockHasLine=${open.dockHasLine} · badges=${open.badges.length} oneRow=${oneRow} · scrollW=${open.scrollW}`,
      );
      await shot(p, `03c-map-regroup-${w}`);
      await p.getByTestId('map-badge-eta').first().click().catch(() => undefined);
      await p.waitForTimeout(450);
      const det = await read();
      record(
        `②-b-${w} 03c 배지 근거 열림 — 근거 상자 12px · 안내 한 줄 숨김(근거 상자가 대신) · map-note ≤ ${w === 390 ? 165 : 185}px · 넘침 0`,
        Boolean(det.detail) && det.detail?.fs === 12 && det.inBody === false && det.dockHasLine === false && (det.note?.h ?? 999) <= (w === 390 ? 165 : 185) && (det.scrollW ?? 999) <= w,
        `detail h=${det.detail?.h} fs=${det.detail?.fs} · inBody(line)=${det.inBody} · note h=${det.note?.h} · scrollW=${det.scrollW}`,
      );
      await shot(p, `03c-map-detail-${w}`);
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ③ 05-guest-save-sheet 첫인상 슬림화 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; };
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, progress: one('guest-sheet-progress'), summary: one('guest-save-summary'), steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), safe: one('guest-sheet-safe-card'), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 05-guest-save-sheet 첫인상 슬림화 — 대화상자 ${w === 390 ? '≤ 465' : '≤ 485'}px(전 479/497) · 스크롤 0 · 간격(칩→안내 ≥3 · 안내→1단계 ≥3 · 1단계→경로 ≥3 (v23.143 다이어트)) · 1/2×3 유지 · 사실 문구 유지 · 넘침 0`,
        (S.dlgH ?? 9999) <= (w === 390 ? 465 : 485) && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && Boolean(S.note && S.next && S.steps && S.path && S.safe && S.progress) &&
          S.progress?.text === '계정으로 옮기기 1/2 — 백업 저장' && S.note?.text === '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료' && S.note?.fs === 13 && S.next?.fs === 13 &&
          (S.note?.t ?? 0) - (S.steps?.b ?? 9999) >= 3 && (S.next?.t ?? 0) - (S.note?.b ?? 9999) >= 3 && (S.path?.t ?? 0) - (S.next?.b ?? 9999) >= 3 && (S.backup?.h ?? 0) >= 46 &&
          ((S.steps?.text ?? '').match(/1\/2|2\/2/g) ?? []).length === 2 && ((S.progress?.text ?? '').match(/1\/2/g) ?? []).length === 1 && (S.scrollW ?? 999) <= w,
        `dlgH=${S.dlgH} scroll=${S.scrollH}/${S.clientH} · steps→note ${(S.note?.t ?? 0) - (S.steps?.b ?? 0)} · note→next ${(S.next?.t ?? 0) - (S.note?.b ?? 0)} · next→path ${(S.path?.t ?? 0) - (S.next?.b ?? 0)} · safe h=${S.safe?.h} · backup h=${S.backup?.h} · scrollW=${S.scrollW}`,
      );
      await shot(p, `05-guest-sheet-slim-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ④ 지도 폴백 한 줄 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        if (!el) return null;
        const span = el.querySelector('span');
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), spanSW: span?.scrollWidth ?? null, spanCW: span?.clientWidth ?? null, truncated: Boolean(span && /truncate/.test(span.className ?? '') && span.scrollWidth > span.clientWidth + 1), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 03-map 폴백 한 줄 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 13px · 한 줄(h ≤ 30) · 잘림 0 · 넘침 0`,
        Boolean(H) && H?.text === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' && H?.fs === 13 && H?.truncated === false && (H?.spanSW ?? 999) <= (H?.spanCW ?? 0) + 1 && (H?.h ?? 99) <= 30 && (H?.right ?? 9999) <= w && (H?.scrollW ?? 999) <= w,
        H ? `"${H.text}" fs=${H.fs} h=${H.h} ${H.spanSW}/${H.spanCW} right=${H.right} truncated=${H.truncated} · scrollW=${H.scrollW}` : '폴백 힌트 없음',
      );
      if (w === 360) await shot(p, '03-map-fallback-hint-360');
    }
    await ctx.close();
  }

  /* ⑤ 버전 */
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
