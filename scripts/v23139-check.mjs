/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 7탄(무료·웹).
 *   ① 03c 핀 팝업 하단 inset — 핀 아래(below) 팝업이 지도 저작권 바(Leaflet | © OSM)와 겹치지 않는다(간격 ≥ 4px · data-mp-popup-bottom-inset ≥ 16) · 다른 핀 교차 0 · 확대 버튼 교차 0 · 지도 안 · 위(above) 자리는 그대로
 *   ② 05-guest-save-sheet 인지 부하 다이어트 — 대화상자 ≤ 445(390·360) · 시각적 박스 1개(CTA)만 · 요약 줄 평평(그림자·테두리 0) · 안전 섹션 구분선(배경 투명) · '자세히 보기' 맨 아래(주 버튼 뒤) · 단계·경로·사실 유지 · 스크롤 0
 *   ③ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   v23.205 ③ — 이 검사도 Leaflet(기본 지도) 계약이라 지도 선택을 'basic' 으로 고정한다(Google Maps 키가 살아 있는 날에도
 *   환경에 기대지 않고 통과).
 *
 *   npm run build:demo && npm run verify:v23139
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23139');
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
      /* v23.205 ③ — 이 검사는 Leaflet(기본 지도) 핀 팝업·저작권 바 계약이다. Google Maps 데모 키가 살아 있는 날에는
         기본 선택이 구글맵이라 Leaflet 팝업이 뜨지 않는다(v23.205 은 키 소진 덕에 통과). 환경에 기대지 않도록
         지도 선택을 '기본 지도(OSM)'로 고정해 명시적으로 OSM 환경에서 돈다. */
      'moaplan.map.choice.v1': 'basic',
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
const readPopupState = (p) => p.evaluate(() => {
  const el = document.querySelector('.leaflet-popup');
  if (!el) return null;
  const wrap = el.querySelector('.leaflet-popup-content-wrapper');
  const wr = wrap.getBoundingClientRect();
  const mapEl = document.querySelector('.mp-leaflet');
  const mr = mapEl?.getBoundingClientRect();
  const attrEl = mapEl?.querySelector('.leaflet-control-attribution');
  const ar = attrEl?.getBoundingClientRect();
  const pins = [...document.querySelectorAll('.mp-pin-wrap')].map((pin) => { const r = pin.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, l: r.left + 3, r: r.right - 3, t: r.top + 3, b: r.bottom - 3 }; });
  /* 팝업이 붙은 핀(가장 많이 교차하는 핀 = 말풍선이 붙은 번호 핀)은 겹침으로 세지 않는다 — 나머지 번호 핀만 본다. */
  const areas = pins.map((b) => Math.max(0, Math.min(wr.right, b.r) - Math.max(wr.left, b.l)) * Math.max(0, Math.min(wr.bottom, b.b) - Math.max(wr.top, b.t)));
  const anchorIdx = areas.some((a) => a > 0) ? areas.indexOf(Math.max(...areas)) : -1;
  const hits = pins.filter((b, i) => i !== anchorIdx && wr.right > b.l + 2 && wr.left < b.r - 2 && wr.bottom > b.t + 2 && wr.top < b.b - 2);
  const ov = (a, b) => (a && b ? !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) : null);
  const ctrl = document.querySelector('.leaflet-control-zoom');
  const cr = ctrl?.getBoundingClientRect();
  const R = (r) => (r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null);
  const btn = el.querySelector('.mp-popup-close');
  const br = btn?.getBoundingClientRect();
  return {
    pos: el.getAttribute('data-mp-popup-pos'),
    overlap: el.getAttribute('data-mp-popup-overlap'),
    below: el.classList.contains('mp-popup-below'),
    inset: el.getAttribute('data-mp-popup-bottom-inset'),
    wrap: wr ? { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom), w: Math.round(wr.width), h: Math.round(wr.height) } : null,
    map: R(mr), attr: R(ar), attrText: (attrEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    attrHit: ov(wr, ar), attrGap: ar ? Math.round(ar.top - wr.bottom) : null,
    ctrlHit: ov(wr, cr),
    pinHits: hits.length,
    inMap: mr ? wr.left >= mr.left + 1 && wr.right <= mr.right - 1 && wr.top >= mr.top - 1 && wr.bottom <= mr.bottom + 1 : null,
    close: btn ? { w: Math.round(br.width), h: Math.round(br.height), aria: btn.getAttribute('aria-label') } : null,
    text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
  };
});

try {
  /* ① 03c 핀 팝업 하단 inset — 저작권 바와 겹침 0 */
  {
    for (const [w, h] of [[390, 844], [360, 800]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await ctx.addInitScript(initScript);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
      await enterGuest(p);
      await p.waitForTimeout(1200);
      await openSampleMap(p);
      const pinCount = await p.locator('.mp-pin-wrap').count();
      const clickPin = async (idx) => {
        const pin = p.locator('.mp-pin-wrap').nth(idx);
        if (!(await pin.count())) return false;
        await pin.scrollIntoViewIfNeeded().catch(() => undefined);
        await pin.click({ force: true }).catch(() => undefined);
        await p.waitForTimeout(900);
        return true;
      };
      const closeByButton = async () => p.evaluate(async () => {
        const btn = document.querySelector('.mp-popup-close');
        if (!btn) return 'no-btn';
        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await new Promise((r) => setTimeout(r, 350));
        return document.querySelector('.leaflet-popup') ? 'still-open' : 'closed';
      });
      /* 5번 핀: 위 자리가 3번 핀을 가려 아래(below)로 내려가던 자리 — 이제 저작권 바 위로 4px 띄운다 */
      const clicked5 = await clickPin(4);
      const s5 = await readPopupState(p);
      record(
        `①-${w} 03c 핀 5번 팝업(아래) — 저작권 바(Leaflet | © OSM)와 교차 0(간격 ≥ 4px) · data-mp-popup-bottom-inset ≥ 16 · 다른 핀 교차 0 · 확대 버튼 교차 0 · 지도 안 · 꼬리 뒤집기(below)`,
        clicked5 && Boolean(s5) && s5.pos === 'below' && s5.overlap === '0' && s5.below === true && s5.attrHit === false && (s5.attrGap ?? -99) >= 4 && Number(s5.inset) >= 16 &&
          s5.pinHits === 0 && s5.ctrlHit === false && s5.inMap === true && Boolean(s5.attrText) && /Leaflet/.test(s5.attrText ?? ''),
        s5 ? `pos=${s5.pos} overlap=${s5.overlap} below=${s5.below} inset=${s5.inset} wrap ${s5.wrap.l},${s5.wrap.t}~${s5.wrap.r},${s5.wrap.b} attr t=${s5.attr?.t} gap=${s5.attrGap} attrHit=${s5.attrHit} · map b=${s5.map?.b} · pinHits=${s5.pinHits}/${pinCount} ctrlHit=${s5.ctrlHit} inMap=${s5.inMap} close=${s5.close?.w}×${s5.close?.h} attrText="${s5.attrText}"` : '팝업 없음',
      );
      await shot(p, `03c-popup-attribution-${w}`);
      const c5 = await closeByButton();
      /* 1번 핀: 위(above) 자리 그대로 · 저작권 바와 무관(간격 큼) */
      const clicked1 = await clickPin(0);
      const s1 = await readPopupState(p);
      record(
        `①-${w} 03c 핀 1번 팝업 — 위(above) 자리 유지 · 저작권 바 교차 0 · 다른 핀 교차 0 · 닫기 버튼 28×28 · 닫힘`,
        clicked1 && Boolean(s1) && s1.pos === 'above' && s1.overlap === '0' && s1.pinHits === 0 && s1.attrHit === false && s1.ctrlHit === false && s1.close?.w === 28 && s1.close?.h === 28 && s1.close?.aria === '장소 정보 닫기' && c5 === 'closed',
        s1 ? `pos=${s1.pos} overlap=${s1.overlap} gap=${s1.attrGap} attrHit=${s1.attrHit} pinHits=${s1.pinHits} close ${s1.close?.w}×${s1.close?.h} aria="${s1.close?.aria}" closeBtn=${c5}` : '팝업 없음',
      );
      await shot(p, `03c-popup-above-${w}`);
      await ctx.close();
    }
  }

  /* ② 05-guest-save-sheet 인지 부하 다이어트 */
  {
    for (const [w, h] of [[390, 844], [360, 800]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const root = document.querySelector('[data-testid="guest-save-sheet"]');
        if (!dlg || !root) return null;
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), bg: cs.backgroundColor, shadow: cs.boxShadow, borderTop: parseFloat(cs.borderTopWidth) || 0, fs: parseFloat(cs.fontSize) }; };
        /* 시각적 '박스' = 둥근 모서리(≥12px) + 배경/테두리/그림자 + 자식(버튼·아이콘) 있음 + 높이 ≥ 24px */
        const boxes = [...root.querySelectorAll('*')].filter((el) => {
          const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
          if (r.height < 24 || r.width < 60 || el.children.length === 0) return false;
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
          const hasBorder = (parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== 'none';
          const hasShadow = cs.boxShadow !== 'none';
          return rad >= 12 && (hasBg || hasBorder || hasShadow);
        }).map((el) => ({ id: el.getAttribute('data-testid') ?? el.tagName, cls: String(el.className).slice(0, 60) }));
        return {
          dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
          boxes,
          progress: one('guest-sheet-progress'), summary: one('guest-save-summary'), safe: one('guest-sheet-safe-card'), steps: one('guest-sheet-steps'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), more: one('guest-sheet-more'),
          moreOpen: document.querySelector('[data-testid="guest-sheet-more"]')?.hasAttribute('open') ?? null,
        };
      });
      record(
        `②-${w} 05-guest-save-sheet 인지 부하 다이어트 — 대화상자 ≤ 445px · 시각적 박스 1개(주 CTA)만 · 요약 줄 평평(그림자 0·테두리 0·흰 바탕) · 안전 섹션 구분선(배경 투명·상단 1px) · '자세히 보기' 접힘·주 버튼 아래 · 단계·경로·사실 유지 · 스크롤 0`,
        Boolean(S) && (S.dlgH ?? 9999) <= 445 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w &&
          S.boxes.length === 1 && S.boxes[0].id === 'guest-sheet-backup' &&
          S.summary?.bg === 'rgb(255, 255, 255)' && S.summary?.shadow === 'none' && S.summary?.borderTop === 0 &&
          S.safe?.bg === 'rgba(0, 0, 0, 0)' && S.safe?.borderTop === 1 && S.more?.bg === 'rgba(0, 0, 0, 0)' && S.moreOpen === false &&
          (S.more?.t ?? 0) > (S.backup?.b ?? 9999) &&
          !S.progress && /^1단계 1 백업 파일 저장/.test(S.steps?.text ?? '') && S.note?.text === '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료' && !S.next && /다운로드 › moaplan-backup-날짜\.json/.test(S.path?.text ?? '') && /마이 › '백업 파일에서 복원'/.test(S.path?.text ?? '') && (S.backup?.h ?? 0) >= 46 &&
          (S.note?.t ?? 0) >= (S.steps?.b ?? 9999) + 3 && (S.path?.t ?? 0) >= (S.note?.b ?? 9999) + 3,
        S ? `dlgH=${S.dlgH} scroll=${S.scrollH}/${S.clientH} · boxes=${S.boxes.length}[${S.boxes.map((b) => b.id).join(',')}] · summary bg=${S.summary?.bg} shadow=${S.summary?.shadow} border=${S.summary?.borderTop} · safe bg=${S.safe?.bg} borderTop=${S.safe?.borderTop} h=${S.safe?.h} · more bg=${S.more?.bg} t=${S.more?.t} > backup b=${S.backup?.b} · gaps ${(S.note?.t ?? 0) - (S.steps?.b ?? 0)}/${(S.next?.t ?? 0) - (S.note?.b ?? 0)}/${(S.path?.t ?? 0) - (S.next?.b ?? 0)} · scrollW=${S.scrollW}` : '시트 없음',
      );
      await shot(p, `05-guest-sheet-diet-${w}`);
      await p.keyboard.press('Escape').catch(() => undefined);
      await ctx.close();
    }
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
    record(`③ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
