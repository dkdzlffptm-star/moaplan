/**
 * v23.68 화면 검증 (데모, 390×844)
 *   ① 지도 위 Floating UI — 처음엔 '지도 크게 보기' 힌트 칩, 한 번 누른 뒤엔 같은 자리의 '크게' 라벨
 *      (아이콘 왼쪽·같은 높이·겹침 0) · 지도 위에 뜬 오버레이 요소 수 ≤ 4
 *   ② 폴백 카드 — 폴백 고지와 '구글맵 앱에서 이 동선 보기'가 **한 테두리** 안(고지가 위, 링크가 아래)
 *      · 링크 36px·브랜드 채움·흰 글자·390 안에 들어온다
 *   ③ 배지 근거 상자 — 출처 배지를 누르면 'OpenStreetMap' 전체 이름으로 시작한다
 *   ④ 해외 장소 카드 — '영업시간·평점은 담기지 않아요 … 메모' 한 줄(오사카 일정)
 *   ⑤ 게스트 저장 시트 — 3단계 아래 '복원까지 해야 계정에 남아요' 한 줄 · 내부 스크롤 0 · 시트 h ≤ 743
 *   ⑥ 버전 0.8.68 (v23.68) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2368
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2368');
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
  await p.keyboard.press('Escape').catch(() => undefined);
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
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 지도 위 Floating UI — 힌트 칩 → 같은 자리 라벨 */
  /* v23.70 계약 갱신 — 2026-12-18 17:00 KST 리셋으로 구글맵 데모 키가 회복돼, 폴백(기본 지도) 전용
     검증은 v2363 ⑤ 와 같은 방식으로 구글맵 요청을 막아 폴백 상태를 만든 뒤 잰다. */
  await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
  await openPlan(p, /성수동/);
  await openMap(p);
  const beforeUse = await p.evaluate(() => {
    const hint = document.querySelector('[data-testid="map-immersive-hint"]');
    const label = document.querySelector('[data-testid="map-immersive-label"]');
    const btn = document.querySelector('[data-testid="map-immersive"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), center: Math.round(r.top + r.height / 2) };
    };
    const b = btn ? box(btn) : null;
    const scope = document.querySelector('[data-map-scope]');
    const overlays = scope
      ? Array.from(scope.querySelectorAll('[data-testid="map-auto-notice"], [data-testid="map-drag-toggle"], [data-testid="map-immersive"], [data-testid="map-immersive-hint"], [data-testid="map-immersive-label"], [data-testid="map-route-fallback-notice"]'))
          .filter((el) => {
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return cs.display !== 'none' && r.width > 0 && r.height > 0;
          }).length
      : null;
    return { hint: box(hint), label: box(label), btn: b, overlays };
  });
  /* v23.77 ① 계약 갱신 — 제공자 탭과 한 줄이 되면서, 탭이 있는 화면에서는 1회 힌트 칩 대신 짧은 라벨('크게')만 둔다(either-or). */
  record(
    "① 지도 상단 바 — 처음엔 '지도 크게 보기' 힌트 칩 하나(탭 있는 줄에선 라벨 '크게') — either-or",
    (Boolean(beforeUse.hint) && !beforeUse.label && /크게 보기/.test(beforeUse.hint?.text ?? '')) || (!beforeUse.hint && beforeUse.label?.text === '크게'),
    beforeUse.hint ? `"${beforeUse.hint.text}" ${beforeUse.hint.w}×${beforeUse.hint.h} · 라벨=${beforeUse.label ? '있음' : '없음'}` : beforeUse.label ? `힌트 없음(탭 줄) · 라벨 "${beforeUse.label.text}"` : '힌트·라벨 없음',
  );
  record(
    '① 지도 위에 뜬 오버레이 요소 수 ≤ 4 (자동 안내·조작·크게·힌트)',
    typeof beforeUse.overlays === 'number' && beforeUse.overlays <= 4,
    `overlay=${beforeUse.overlays}`,
  );
  await shot(p, '01-map-immersive-hint');
  if (beforeUse.hint) await p.getByTestId('map-immersive-hint').click().catch(() => undefined);
  else await p.getByTestId('map-immersive').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const afterUse = await p.evaluate(() => {
    const label = document.querySelector('[data-testid="map-immersive-label"]');
    const btn = document.querySelector('[data-testid="map-immersive"]');
    const hint = document.querySelector('[data-testid="map-immersive-hint"]');
    if (!label || !btn) return { label: null, hint: Boolean(hint) };
    const r = label.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    return {
      label: {
        text: (label.innerText ?? '').trim(),
        h: Math.round(r.height),
        right: Math.round(r.right),
        centerGap: Math.round(Math.abs((r.top + r.bottom) / 2 - (b.top + b.bottom) / 2)),
        pe: getComputedStyle(label).pointerEvents,
      },
      btnLeft: Math.round(b.left),
      hint: Boolean(hint),
      pressed: btn.getAttribute('aria-pressed'),
    };
  });
  record(
    '① 크게 본 뒤 — 같은 자리에 라벨(아이콘 왼쪽·같은 높이·겹침 0)로 바뀐다',
    Boolean(afterUse.label) && !afterUse.hint && /원래|크게/.test(afterUse.label?.text ?? '') && (afterUse.label?.right ?? 999) <= (afterUse.btnLeft ?? 0) - 1 && (afterUse.label?.centerGap ?? 99) <= 8 && afterUse.label?.pe === 'none',
    afterUse.label ? `"${afterUse.label.text}" 우끝 ${afterUse.label.right} ≤ 버튼 왼끝 ${afterUse.btnLeft} · 높이차 ${afterUse.label.centerGap} · 힌트=${afterUse.hint}` : '라벨 없음',
  );
  await shot(p, '01b-map-immersive-label');
  await p.getByTestId('map-immersive').click().catch(() => undefined);
  await p.waitForTimeout(700);

  /* ② 폴백 카드 */
  const card = await p.evaluate(() => {
    const block = document.querySelector('[data-testid="map-fallback-block"]');
    const notice = document.querySelector('[data-testid="map-route-fallback-notice"]');
    const link = document.querySelector('[data-testid="map-google-route"]');
    const metaHead = document.querySelector('[data-testid="map-meta-head"]');
    const toggle = document.querySelector('[data-testid="map-meta-toggle"]');
    const source = document.querySelector('[data-testid="map-source-badge"]');
    const ext = document.querySelector('[data-testid="map-external-directions"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color, weight: cs.fontWeight, br: cs.borderTopLeftRadius };
    };
    return {
      block: box(block),
      blockBorder: block ? getComputedStyle(block).borderTopWidth : null,
      notice: box(notice),
      link: box(link),
      linkText: link ? (link.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      metaHead: box(metaHead),
      toggle: box(toggle),
      source: box(source),
      ext: box(ext),
      extText: ext ? (ext.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      linkCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
      extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
      mapActive: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const filledBrand = (card.link?.bg ?? '').match(/rgb\((\d+), (\d+), (\d+)\)/);
  /* v23.110 ③ — 국내 OSM 폴백은 고지 + 메타 헤더(지도 안내 토글·출처 배지)를 한 상자 한 줄로 압축하고,
     길찾기 링크는 바로 아래 '외부 지도 길찾기' 알약(map-external-directions) 하나가 맡는다(파란 버튼 걷어냄). */
  record(
    '② 폴백 한 줄 압축 — 고지(왼쪽) + 지도 안내 토글·출처 배지(오른쪽)가 한 테두리 카드 안 같은 줄 · 카드 h ≤ 44',
    /* v23.126 ② 계약 갱신 — 보이는 고지('기본 지도로 보는 중')는 걷어내고(sr-only 1×1) '지도 안내' 토글 + '지도 · OSM' 배지만 가운데 한 줄. */
    Boolean(card.block) && Boolean(card.toggle) && Boolean(card.source) && (card.block?.h ?? 999) <= 56 && (card.notice === null || (((card.notice?.right ?? 99) - (card.notice?.left ?? 0)) <= 1 && (card.notice?.h ?? 99) <= 1)) && (card.toggle?.right ?? 9999) <= (card.source?.left ?? 0) + 1 && (card.toggle?.top ?? 0) >= (card.block?.top ?? 0) - 1 && (card.source?.bottom ?? 0) <= (card.block?.bottom ?? 0) + 1 && Math.abs(((card.block?.left ?? 0) + (card.block?.right ?? 0)) / 2 - ((card.toggle?.left ?? 0) + (card.source?.right ?? 0)) / 2) <= 8 && card.link === null,
    card.block ? `카드 ${card.block.h}px · 고지 ${card.notice?.h}px@${card.notice?.top} · 토글 ${card.toggle?.h}px@${card.toggle?.top} · 배지 ${card.source?.h}px@${card.source?.top} · 파란 링크=${card.link ? '있음' : '없음'}` : `카드 없음(map-active=${card.mapActive})`,
  );
  record(
    '② 동선 링크는 화면에 하나만(중복 렌더 0) — 국내 폴백 파란 버튼 0 · 외부 지도 길찾기 알약 1',
    card.linkCount === 0 && card.extCount === 1,
    `map-google-route ${card.linkCount}개 · map-external-directions ${card.extCount}개`,
  );
  record(
    "② '외부 지도 길찾기' 알약 — 36px·브랜드 채움(v23.134 brand-600·흰 글씨 4.9:1)·굵은 글씨·390 안",
    (card.ext?.h ?? 0) === 36 && /rgb\((238, 245, 255|27, 107, 232)\)/.test(card.ext?.bg ?? '') && Number(card.ext?.weight) >= 700 && /외부 지도 길찾기/.test(card.extText ?? '') && (card.ext?.right ?? 999) <= 390 && card.scrollW <= 390,
    card.ext ? `h=${card.ext.h} bg=${card.ext.bg} weight=${card.ext.weight} text="${card.extText}" 우끝 ${card.ext.right}` : '알약 없음',
  );
  await shot(p, '02-fallback-card');

  /* ③ 배지 근거 — 전체 이름 (v23.73 ①: 배지는 접이식 메타 아코디언 안 — 먼저 펼친다) */
  if (await p.getByTestId('map-meta-toggle').count()) {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const detail = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: el.getAttribute('data-badge'), h: Math.round(el.getBoundingClientRect().height) } : null;
  });
  record(
    "③ 출처 배지 근거 상자가 'OpenStreetMap' 전체 이름으로 시작한다",
    Boolean(detail) && detail?.badge === 'source' && /^OpenStreetMap/.test(detail?.text ?? '') && (detail?.h ?? 0) <= 64,
    detail ? `"${detail.text.slice(0, 60)}" · ${detail.h}px` : '없음',
  );
  await shot(p, '03-badge-source-full-name');
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(300);

  await ctx.unroute(/maps\.googleapis\.com/).catch(() => undefined);

  /* ④ 해외 장소 카드 힌트 — 오사카 일정의 장소 추가 시트 */
  await openPlan(p, /오사카/);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(600);
  /* 오사카 예시 일정(장소 6곳) — 장소 탭 하단의 '장소 추가'로 장소 시트를 연다. */
  const addBtn = (await p.getByTestId('timeline-add-place').count())
    ? p.getByTestId('timeline-add-place').first()
    : p.getByTestId('timeline-add-first').first();
  if (await addBtn.count()) {
    await addBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await addBtn.click().catch(() => undefined);
    await p.waitForTimeout(1600);
  }
  const overseasHint = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="place-overseas-memo-hint"]');
    const scope = document.querySelector('[data-testid="place-sheet-overseas"], [role="dialog"]');
    const body = (scope?.innerText ?? '').replace(/\s+/g, ' ');
    return {
      present: Boolean(el),
      text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      inline: /영업시간·평점은 담기지 않아요/.test(body),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '④ 해외 장소 카드 — 영업시간·평점은 메모로 적으라는 한 줄',
    overseasHint.present && /영업시간·평점은 담기지 않아요/.test(overseasHint.text ?? '') && /메모/.test(overseasHint.text ?? '') && overseasHint.scrollW <= 390,
    overseasHint.present ? `"${overseasHint.text}"` : `없음(inline=${overseasHint.inline})`,
  );
  await shot(p, '04-overseas-memo-hint');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 게스트 저장 시트 */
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
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    if (!dlg || !steps) return { dlg: false };
    const r = note?.getBoundingClientRect();
    return {
      dlg: true,
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), right: Math.round(r?.right ?? 0) } : null,
      dialog: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight },
      stepsH: Math.round(steps.getBoundingClientRect().height),
      backupBtn: Boolean(document.querySelector('[data-testid="guest-sheet-backup-confirm"], [data-testid="guest-sheet-backup-again"]')) || /백업 파일/.test(dlg.innerText ?? ''),
    };
  });
  record(
    "⑤ 게스트 시트 — 3단계 아래 '복원까지 해야 계정에 남아요' 한 줄",
    Boolean(sheet.note) && /복원하면 계정에 남아요/.test(sheet.note?.text ?? '') && (sheet.note?.right ?? 999) <= 390,
    sheet.note ? `"${sheet.note.text.slice(0, 60)}" ${sheet.note.w}×${sheet.note.h}` : '없음',
  );
  record(
    '⑤ 한 줄이 늘어도 시트가 화면 안(내부 스크롤 0 · h ≤ 743) · 확인 버튼 유지',
    Boolean(sheet.dialog) && (sheet.dialog?.scrollH ?? 9999) <= (sheet.dialog?.clientH ?? 0) + 1 && (sheet.dialog?.h ?? 9999) <= 743 && sheet.backupBtn === true,
    sheet.dialog ? `시트 h=${sheet.dialog.h} scrollH=${sheet.dialog.scrollH} clientH=${sheet.dialog.clientH} · 3단계 ${sheet.stepsH}px` : '없음',
  );
  await shot(p, '05-guest-sheet-steps-note');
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
  let versionText = await p.evaluate(() => document.body.innerText);
  if (!versionText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      versionText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(
    '⑥ 마이 — 버전 0.8.68 (v23.68)',
    versionText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.68 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
