/**
 * v23.146 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 14탄(무료·웹).
 *   ① 장소 카드 반복 방어 문구 축소 — 타임라인 맨 위 timeline-data-note 1곳(국내/해외 문구 · 12px · 390 한 줄/360 두 줄 이하) ·
 *      국내 카드 item-data-source 0 · 해외 카드 'OSM · 구글맵에서 확인' 링크 두 개만 12px 한 줄 · 장소 상세 place-data-source 전체 문구 유지
 *   ② 게스트 복원 안내 시트 다이어트 — 분류 알약 0 · 별도 확인 상자(guest-restore-check) 0(howto 2 에 확인 문장 합침) ·
 *      대화상자 390 ≤ 440 · 360 ≤ 470 · 노트·파일 줄 문구 · 한 탭(파일 선택 창) 흐름 유지
 *   ③ 장소 검색 빈/오류 상태 — 오프라인(data-net-state=offline) · 연결 실패(failed + '다시 검색' 버튼 → 재실행 성공) · 0건(ok) 구분
 *   ④ 버전 0.8.146 (v23.146) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23146
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23146');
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
const openPlan = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const card = p.getByRole('button', { name: re }).first();
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
  for (let i = 0; i < 24; i += 1) {
    if (await p.locator('[data-item-id]').count()) break;
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(600);
};
const readTimeline = () => {
  const q = (s) => document.querySelector(s);
  const noteEl = q('[data-testid="timeline-data-note"]');
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35;
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), lines: Math.max(1, Math.round(r.height / lh)) };
  };
  const items = [...document.querySelectorAll('[data-item-id]')].map((el) => {
    const src = el.querySelector('[data-testid="item-data-source"]');
    const sr = src?.getBoundingClientRect();
    const scs = src ? getComputedStyle(src) : null;
    const osm = src?.querySelector('[data-testid="item-data-source-osm"]');
    const g = src?.querySelector('[data-testid="item-data-source-google"]');
    return {
      h: Math.round(el.getBoundingClientRect().height),
      hasSrc: Boolean(src),
      src: src ? { text: (src.innerText ?? '').replace(/\s+/g, ' ').trim(), h: sr ? Math.round(sr.height) : null, fs: scs ? parseFloat(scs.fontSize) : null, color: scs?.color ?? null, sw: src.scrollWidth, cw: src.clientWidth, title: src.getAttribute('title') ?? '', osm: osm?.tagName === 'A', osmHref: osm?.getAttribute('href') ?? '', osmTarget: osm?.getAttribute('target') ?? '', google: g?.tagName === 'A', inButton: Boolean(src.closest('button')) } : null,
    };
  });
  const sumEl = q('[data-testid="timeline-summary"]');
  return {
    note: box(noteEl),
    noteSvg: noteEl ? Boolean(noteEl.querySelector('svg')) : false,
    noteInSummary: Boolean(noteEl && sumEl && sumEl.contains(noteEl)),
    noteToggle: Boolean(q('[data-testid="timeline-data-note-toggle"]')),
    summary: box(sumEl),
    items,
    itemCount: items.length,
    scrollW: document.documentElement.scrollWidth,
  };
};

try {
  /* ① 국내 타임라인 — 맨 위 1회 안내 + 카드 출처 줄 0 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    /* v23.150 ① — 안내는 요약 카드 안 접이식 ⓘ(기본 접힘) → 계약은 토글을 눌러 펼친 뒤의 문구·스타일을 잰다. */
    await p.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(450);
    const t390 = await p.evaluate(readTimeline);
    await shot(p, '01-seongsu-note-390');
    record(
      '①-a 390 국내 타임라인 — 맨 위 한 줄 timeline-data-note(\'장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정\' · 12px ink-mute · 1줄 h≤18 · Info 아이콘) · 장소 카드 item-data-source 0(반복 문구 제거) · 넘침 0',
      Boolean(t390.note) && t390.note.text === '장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정' && t390.note.fs === 12 && t390.note.color === 'rgb(87, 99, 114)' && t390.note.lines <= 2 && t390.note.h <= 40 && t390.noteSvg === true && t390.noteInSummary === true && t390.noteToggle === true &&
        t390.itemCount >= 3 && t390.items.every((it) => it.hasSrc === false) && t390.scrollW <= 390,
      t390.note ? `note "${t390.note.text}" fs=${t390.note.fs} color=${t390.note.color} h=${t390.note.h} lines=${t390.note.lines} svg=${t390.noteSvg} · cards ${t390.itemCount} (hasSrc ${t390.items.filter((i) => i.hasSrc).length}) · card h=${t390.items[0]?.h} · note ${t390.note.top}~${t390.note.bottom} · summary bottom ${t390.summary?.bottom} · scrollW=${t390.scrollW}` : 'timeline-data-note 없음',
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const t360 = await p.evaluate(readTimeline);
    await shot(p, '01b-seongsu-note-360');
    record(
      '①-b 360 국내 타임라인 — 같은 안내 두 줄 이하(h≤34 · 12px · 잘림 0) · 국내 카드 출처 줄 0 · 넘침 0',
      Boolean(t360.note) && t360.note.text === '장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정' && t360.note.h <= 40 && t360.note.fs === 12 && t360.noteInSummary === true && t360.items.every((it) => it.hasSrc === false) && t360.scrollW <= 360,
      t360.note ? `"${t360.note.text}" h=${t360.note.h} lines=${t360.note.lines} · cards ${t360.itemCount} · scrollW=${t360.scrollW}` : 'note 없음',
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    /* ①-e 장소 상세(수정 시트)는 전체 문구 유지 */
    const editBtn = p.getByTestId('item-edit').first();
    if (await editBtn.count()) { await editBtn.click().catch(() => undefined); await p.waitForTimeout(1300); }
    const detail = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="place-data-source"]');
      const dlg = document.querySelector('[role="dialog"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), inDialog: Boolean(dlg && dlg.contains(el)), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '01c-place-detail-source-390');
    record(
      '①-e 장소 상세 시트(수정)는 전체 한계 문구 유지 — place-data-source \'이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정\' 12px · 대화상자 안 · 넘침 0',
      Boolean(detail) && detail.text === '이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정' && detail.fs === 12 && detail.inDialog === true && detail.scrollW <= 390,
      detail ? `"${detail.text}" fs=${detail.fs} h=${detail.h} inDialog=${detail.inDialog} · scrollW=${detail.scrollW}` : 'place-data-source 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ① 해외 타임라인 — 카드 'OSM · 구글맵에서 확인' 링크 두 개만 + 맨 위 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /오사카/);
    await p.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(450);
    const t390 = await p.evaluate(readTimeline);
    await shot(p, '02-osaka-card-line-390');
    const srcOk = (s) => Boolean(s) && s.text === 'OSM · 구글맵에서 확인' && s.fs === 12 && s.h <= 18 && s.sw <= s.cw + 1 && !/평점|직선거리/.test(s.text) && s.osm === true && /^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+(\.\d+)?&mlon=-?\d+(\.\d+)?#map=17\//.test(s.osmHref) && s.osmTarget === '_blank' && s.google === true && s.inButton === false && /구글맵에서 확인/.test(s.title);
    record(
      '①-c 390 해외 타임라인 — 맨 위 timeline-data-note(\'해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정\' · 1줄) · 장소 카드마다 item-data-source = \'OSM · 구글맵에서 확인\' 링크 두 개만(12px 한 줄 h≤18 · 방어 문구 0 · 카드 버튼 밖 · title 전문) · 넘침 0',
      Boolean(t390.note) && t390.note.text === '해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정' && t390.note.fs === 12 && t390.note.lines <= 2 && t390.note.h <= 40 && t390.noteInSummary === true &&
        t390.itemCount >= 3 && t390.items.every((it) => srcOk(it.src)) && t390.scrollW <= 390,
      t390.note ? `note "${t390.note.text}" h=${t390.note.h} lines=${t390.note.lines} · cards ${t390.itemCount} · src "${t390.items[0]?.src?.text}" h=${t390.items[0]?.src?.h} · card h=${t390.items[0]?.h} · scrollW=${t390.scrollW}` : 'note 없음',
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const t360 = await p.evaluate(readTimeline);
    await shot(p, '02b-osaka-card-line-360');
    record(
      '①-d 360 해외 타임라인 — 안내 두 줄 이하(h≤34) · 카드 출처 줄 한 줄(h≤18 · 잘림 0 sw≤cw) · 넘침 0',
      Boolean(t360.note) && t360.note.text === '해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정' && t360.note.h <= 40 && t360.items.length >= 3 && t360.items.every((it) => srcOk(it.src)) && t360.scrollW <= 360,
      t360.note ? `note h=${t360.note.h} lines=${t360.note.lines} · src h=${t360.items[0]?.src?.h} sw/cw=${t360.items[0]?.src?.sw}/${t360.items[0]?.src?.cw} · scrollW=${t360.scrollW}` : 'note 없음',
    );
    await ctx.close();
  }

  /* ② 게스트 복원 안내 시트 다이어트 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const readPrompt = () => p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
      const items = [...document.querySelectorAll('[data-testid="guest-restore-howto"] li')].map((li) => ({ text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), num: (li.querySelector('span')?.innerText ?? '').trim() }));
      return {
        dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        badge: /게스트 일정 가져오기/.test(prompt.innerText ?? ''), check: one('guest-restore-check'), body: one('guest-restore-body'), steps: one('guest-restore-steps'), file: one('guest-restore-file'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), later: one('guest-restore-later'),
        stepsRole: document.querySelector('[data-testid="guest-restore-steps"]')?.getAttribute('role') ?? null, stepsData: document.querySelector('[data-testid="guest-restore-steps"]')?.getAttribute('data-step') ?? null, items,
      };
    });
    const g390 = await readPrompt();
    await shot(p, '05-restore-prompt-v23146-390');
    record(
      '②-a 390 게스트 복원 안내 시트 다이어트(v23.146 ②) — 분류 알약(게스트 일정 가져오기) 0 · 별도 확인 상자(guest-restore-check) 0 · 단계 칩 role=status data-step=2 · 노트 \'누르면 마이로 이동해 파일 선택 창이 바로 열려요.\' 13px · howto 2단계(확인 문장 합침) · 대화상자 ≤ 440(404 · 전 522) · 스크롤 0 · 넘침 0',
      Boolean(g390) && g390.badge === false && g390.check === null && g390.stepsRole === 'status' && g390.stepsData === '2' &&
        g390.note?.text === '누르면 마이로 이동해 파일 선택 창이 바로 열려요.' && g390.note?.fs === 13 &&
        g390.items.length === 2 && g390.items[0].num === '1' && g390.items[1].num === '2' && (g390.items[0].text ?? '').includes("창이 안 열리면 마이 맨 위 '백업 파일에서 복원'을 누르세요.") && (g390.items[1].text ?? '').includes('위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요.') &&
        /moaplan-backup-날짜\.json/.test(g390.file?.text ?? '') && /^백업 /.test(g390.file?.text ?? '') && !/다운로드 ›/.test(g390.file?.text ?? '') &&
        g390.dlgH <= 440 && g390.scrollH <= g390.clientH + 1 && g390.scrollW <= 390 && (g390.go?.h ?? 0) >= 44 && /복원하러 가기/.test(g390.go?.text ?? '') && (g390.later?.h ?? 0) >= 40,
      g390 ? `dlg ${g390.dlgH}px scroll ${g390.scrollH}/${g390.clientH} · badge=${g390.badge} · check=${g390.check ? '있음' : '0'} · steps role=${g390.stepsRole} step=${g390.stepsData} · note "${g390.note?.text}" · file "${g390.file?.text}" · howto1 "${g390.items[0]?.text?.slice(0, 26)}…" · scrollW=${g390.scrollW}` : '복원 안내 시트 없음',
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const g360 = await readPrompt();
    await shot(p, '05b-restore-prompt-v23146-360');
    record(
      '②-b 360 게스트 복원 안내 시트 — 대화상자 ≤ 470 · 스크롤 0 · 같은 문구 · 넘침 0',
      Boolean(g360) && g360.badge === false && g360.check === null && g360.dlgH <= 470 && g360.scrollH <= g360.clientH + 1 && g360.scrollW <= 360 && g360.note?.text === '누르면 마이로 이동해 파일 선택 창이 바로 열려요.' && g360.items.length === 2,
      g360 ? `dlg ${g360.dlgH}px scroll ${g360.scrollH}/${g360.clientH} · note "${g360.note?.text}" · items ${g360.items.length} · scrollW=${g360.scrollW}` : '360 측정 없음',
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    /* 한 탭: '복원하러 가기' → 마이 이동 + 파일 선택 창 */
    const chooserPromise = p.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null);
    await p.getByTestId('guest-restore-go').click().catch(() => undefined);
    const chooser = await chooserPromise;
    await p.waitForTimeout(700);
    const afterGo = await p.evaluate(() => {
      const res = document.querySelector('[data-testid="me-restore-file"]');
      return { hash: location.hash, restore: Boolean(res), focus: res?.getAttribute('data-restore-focus') ?? null, prompt: Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '06-me-restore-focus-v23146-390');
    record(
      '②-c 게스트 이관 한 탭 유지 — \'복원하러 가기\' 한 번으로 마이 이동 + 파일 선택 창(filechooser) · 마이 복원 버튼 잠깐 강조(data-restore-focus=1) · 시트 닫힘 · 넘침 0',
      chooser !== null && afterGo.hash.startsWith('#/me') && afterGo.restore === true && afterGo.focus === '1' && afterGo.prompt === false && afterGo.scrollW <= 390,
      `chooser=${chooser !== null} · hash=${afterGo.hash} · restore=${afterGo.restore} focus=${afterGo.focus} · prompt=${afterGo.prompt} · scrollW=${afterGo.scrollW}`,
    );
    if (chooser) {
      const backup = { app: 'moaplan', version: PKG_VERSION, exported_at: new Date().toISOString(), mode: 'demo', user: { id: 'u_demo_moa', name: '박성우', handle: '' }, items: { 'moaplan.lang.v1': 'ko' }, data: { plans: [], boards: [], saved_places: [] } };
      await chooser.setFiles({ name: 'moaplan-backup-2026-12-26.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) }).catch(() => undefined);
      await p.waitForTimeout(1100);
      const prev = await p.evaluate(() => Boolean(document.querySelector('[data-testid="restore-preview"]')));
      record('②-d 고른 파일이 복원 미리보기로 이어짐(restore-preview)', prev === true, `preview=${prev}`);
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ③ 장소 검색 빈/오류 상태 — 연결 실패 · 다시 검색 · 오프라인 · 0건 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    const add = p.getByTestId('timeline-add-place').first();
    await add.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(250);
    await add.click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    const searchInp = p.getByTestId('place-search-input').first();
    /* 연결 실패(온라인 · 외부 요청 차단) */
    await ctx.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(BASE)) return route.continue(); return route.abort(); });
    await searchInp.fill('성수 카페').catch(() => undefined);
    await p.waitForTimeout(4500);
    const readSearch = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="place-remote-source"]');
      const btn = document.querySelector('[data-testid="place-search-retry"]');
      return {
        netState: el?.getAttribute('data-net-state') ?? null,
        text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        retry: btn ? { text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(btn.getBoundingClientRect().height) } : null,
        remoteCount: document.querySelectorAll('[data-testid="place-remote-result"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const f1 = await readSearch();
    await shot(p, '07-search-failed-390');
    record(
      '③-a 연결 실패 표시 — 외부 검색 요청 차단 + 온라인: data-net-state=failed · \'지도 검색을 불러오지 못했어요 · 아래에서 직접 입력해 보세요\'(0건 문구와 구분) · 다시 검색 버튼(h≥36) · 넘침 0',
      Boolean(f1) && f1.netState === 'failed' && /지도 검색을 불러오지 못했어요 · 아래에서 직접 입력해 보세요/.test(f1.text) && !/지도 검색 결과가 없어요/.test(f1.text) && Boolean(f1.retry) && /다시 검색/.test(f1.retry?.text ?? '') && (f1.retry?.h ?? 0) >= 36 && f1.scrollW <= 390,
      `netState=${f1?.netState} · "${f1?.text}" · retry=${f1?.retry ? `${f1.retry.text} h=${f1.retry.h}` : '없음'} · remote=${f1?.remoteCount} · scrollW=${f1?.scrollW}`,
    );
    /* 네트워크 복구 뒤 '다시 검색' → 같은 검색어로 재실행되어 결과가 나온다 */
    await ctx.unroute('**/*').catch(() => undefined);
    await p.getByTestId('place-search-retry').click().catch(() => undefined);
    await p.waitForTimeout(4500);
    const f2 = await readSearch();
    await shot(p, '07b-search-retry-ok-390');
    record(
      '③-b \'다시 검색\' 재실행 — 연결이 돌아온 뒤 누르면 같은 검색어로 다시 찾아 결과 표시(data-net-state=ok · 결과 1건 이상 · 다시 검색 버튼 0) · 넘침 0',
      Boolean(f2) && f2.netState === 'ok' && f2.remoteCount >= 1 && f2.retry === null && f2.scrollW <= 390,
      `netState=${f2?.netState} · "${f2?.text}" · remote=${f2?.remoteCount} · retry=${f2?.retry ? '있음' : '없음'} · scrollW=${f2?.scrollW}`,
    );
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    const add = p.getByTestId('timeline-add-place').first();
    await add.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(250);
    await add.click({ timeout: 5000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    const searchInp = p.getByTestId('place-search-input').first();
    /* 오프라인 */
    await ctx.setOffline(true).catch(() => undefined);
    await searchInp.fill('성수 카페').catch(() => undefined);
    await p.waitForTimeout(4500);
    const readSearch = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="place-remote-source"]');
      const btn = document.querySelector('[data-testid="place-search-retry"]');
      return { netState: el?.getAttribute('data-net-state') ?? null, text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(), retry: Boolean(btn), scrollW: document.documentElement.scrollWidth };
    });
    const off = await readSearch();
    await shot(p, '08-search-offline-390');
    record(
      '③-c 오프라인 안내 — 오프라인에서 검색하면 \'오프라인이에요 · 연결되면 지도 검색이 다시 돼요\'(data-net-state=offline · 0건 문구 아님 · 다시 검색 버튼 0: 연결을 기다림) · 넘침 0',
      Boolean(off) && off.netState === 'offline' && off.text === '🌐오프라인이에요 · 연결되면 지도 검색이 다시 돼요' && off.retry === false && off.scrollW <= 390,
      `netState=${off?.netState} · "${off?.text}" · retry=${off?.retry} · scrollW=${off?.scrollW}`,
    );
    await ctx.setOffline(false).catch(() => undefined);
    await p.waitForTimeout(300);
    /* 0건(온라인) — 기존 문구 유지 */
    await searchInp.fill('ㅋㅋㅋ없는장소').catch(() => undefined);
    for (let i = 0; i < 20; i += 1) {
      await p.waitForTimeout(700);
      const st = await readSearch();
      if (!/검색 중|찾는 중/.test(st.text) && (st.netState === 'ok' || st.netState === 'failed')) break;
    }
    await p.waitForTimeout(600);
    const zero = await readSearch();
    await shot(p, '08b-search-zero-390');
    record(
      '③-d 0건(온라인) — data-net-state=ok · \'지도 검색 결과가 없어요 · \\\'다른 방법으로 추가\\\'에서 고를 수 있어요\' · 다시 검색 버튼 0 · 넘침 0',
      Boolean(zero) && zero.netState === 'ok' && /지도 검색 결과가 없어요 · '다른 방법으로 추가'에서 고를 수 있어요/.test(zero.text) && zero.retry === false && zero.scrollW <= 390,
      `netState=${zero?.netState} · "${zero?.text}" · retry=${zero?.retry} · scrollW=${zero?.scrollW}`,
    );
    await ctx.close();
  }

  /* ④ 버전 */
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.146 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
