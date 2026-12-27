/**
 * v23.145 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 13탄(무료·웹).
 *   ① 상세 헤더 날짜 줄 통일(planDateLine) — 모임·당일 일정 상세 헤더 '· 당일' 꼬리 0(1.2 (토) · 11px 한 줄) · 여행 일정은 기간·박 수 유지 · 390/360
 *   ② 게스트 복원 안내 시트 압축 + 한 탭 복원 — 진행 알약(guest-restore-progress) 0 · 단계 칩이 role=status·data-step=2 ·
 *      '복원하러 가기' 한 번으로 파일 선택 창이 바로 열림(filechooser) · 마이 복원 버튼 잠깐 강조(data-restore-focus=1) · 파일을 고르면 복원 미리보기까지 이어짐
 *   ③ 해외 장소 카드 출처 줄의 'OSM' 글자가 OpenStreetMap 원본 링크(item-data-source-osm) — 문구·12px 한 줄 유지 · 390/360
 *   ④ 버전 0.8.145 (v23.145) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23145
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23145');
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
  await p.waitForTimeout(1000);
};

try {
  /* ① 상세 헤더 날짜 줄 통일 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(600);
    const readHead = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-header-date"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, title: (document.querySelector('header h1')?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
    });
    const openCard = async (re) => {
      const card = p.getByRole('button', { name: re }).first();
      if (await card.count()) {
        await card.scrollIntoViewIfNeeded().catch(() => undefined);
        await card.click().catch(() => undefined);
        await p.waitForTimeout(2400);
      }
    };
    await openCard(/성수동/);
    const d390 = await readHead();
    await shot(p, '01-plan-header-date-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const d360 = await readHead();
    record(
      '①-a 390/360 상세 헤더 날짜 줄 통일(v23.145 ①) — 모임·당일 일정: 홈과 같은 planDateLine 으로 날짜만(\'· 당일\' 꼬리 0 · 11px · 한 줄 · ink-mute) · 홈 카드와 같은 날짜 표기 · 넘침 0',
      Boolean(d390 && d360) && /^\d+\.\d+ \([일월화수목금토]\)$/.test(d390.text) && !/당일/.test(d390.text) && d390.fs === 11 && d390.h <= 18 && d390.color === 'rgb(87, 99, 114)' && d390.text === d360.text && d360.scrollW <= 360 && d390.scrollW <= 390,
      `390 "${d390?.text}" fs=${d390?.fs} h=${d390?.h} color=${d390?.color} · 360 "${d360?.text}" scrollW ${d390?.scrollW}/${d360?.scrollW} · title "${d390?.title}"`,
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.getByRole('button', { name: /뒤로|Back/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    if (!(await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]'))))) {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1400);
    }
    await openCard(/오사카/);
    const travel = await readHead();
    record(
      '①-b 여행 일정 상세 헤더는 기간·박 수 유지 — planDateLine 이 여행(kind=travel)엔 formatRange 그대로(날짜 ~ 날짜 · N박 N일) · 넘침 0',
      Boolean(travel) && /^\d+\.\d+ \([일월화수목금토]\) ~ \d+\.\d+ \([일월화수목금토]\) · \d+박 \d+일$/.test(travel.text) && travel.scrollW <= 390,
      `"${travel?.text}" fs=${travel?.fs} · scrollW=${travel?.scrollW}`,
    );
    /* ③ 해외 장소 카드 출처 줄 OSM link (오사카 타임라인) */
    let osm = null;
    for (let i = 0; i < 16; i += 1) {
      osm = await p.evaluate(() => {
        const a = document.querySelector('[data-testid="item-data-source-osm"]');
        if (!a) return null;
        const line = a.closest('[data-testid="item-data-source"]');
        const r = line?.getBoundingClientRect();
        const cs = line ? getComputedStyle(line) : null;
        return {
          tag: a.tagName, href: a.getAttribute('href') ?? '', target: a.getAttribute('target') ?? '', rel: a.getAttribute('rel') ?? '', text: (a.innerText ?? '').trim(), aria: a.getAttribute('aria-label') ?? '',
          line: (line?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: r ? Math.round(r.height) : null, fs: cs ? parseFloat(cs.fontSize) : null, color: cs?.color ?? null, inButton: Boolean(a.closest('button')),
          title: line?.getAttribute('title') ?? '', scrollW: document.documentElement.scrollWidth,
        };
      });
      if (osm) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(350);
    }
    if (osm) await p.evaluate(() => document.querySelector('[data-testid="item-data-source-osm"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    await shot(p, '02-osaka-card-osm-link-390');
    const osmOk = (o, w) => Boolean(o) && o.tag === 'A' && /^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+(\.\d+)?&mlon=-?\d+(\.\d+)?#map=17\//.test(o.href) && o.target === '_blank' && o.rel === 'noreferrer' && o.text === 'OSM' && /OpenStreetMap 원본에서 보기/.test(o.aria) && o.line === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && o.fs === 12 && o.h <= 18 && o.inButton === false && o.scrollW <= w;
    record(
      '③-a 390 해외 장소 카드 출처 줄 — \'OSM\' 글자 자체가 OpenStreetMap 원본 링크(item-data-source-osm · 좌표 핀 #map=17 · 새 창 · rel=noreferrer · aria-label) · 보이는 문구·12px·한 줄 유지 · 카드 버튼 밖 · 넘침 0',
      osmOk(osm, 390) && /구글맵에서 확인/.test(osm?.title ?? ''),
      osm ? `href=${osm.href.slice(0, 76)}… · text "${osm.text}" · line "${osm.line}" h=${osm.h} fs=${osm.fs} · aria "${osm.aria}" · target=${osm.target}/${osm.rel} · inButton=${osm.inButton} · scrollW=${osm.scrollW}` : 'OSM 카드 링크 없음',
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(500);
    const osm360 = await p.evaluate(() => {
      const a = document.querySelector('[data-testid="item-data-source-osm"]');
      const line = a?.closest('[data-testid="item-data-source"]');
      if (!line) return null;
      const r = line.getBoundingClientRect();
      const cs = getComputedStyle(line);
      return { line: (line.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), sw: line.scrollWidth, cw: line.clientWidth, scrollW: document.documentElement.scrollWidth };
    });
    record(
      '③-b 360 해외 장소 카드 출처 줄 — OSM 링크 포함 한 줄(h ≤ 18 · 12px · 잘림 0 sw ≤ cw) · 같은 문구 · 넘침 0',
      Boolean(osm360) && osm360.line === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && osm360.h <= 18 && osm360.fs === 12 && osm360.sw <= osm360.cw + 1 && osm360.scrollW <= 360,
      osm360 ? `"${osm360.line}" h=${osm360.h} fs=${osm360.fs} sw/cw=${osm360.sw}/${osm360.cw} scrollW=${osm360.scrollW}` : '360 측정 없음',
    );
    await ctx.close();
  }

  /* ② 게스트 복원 안내 시트 압축 + 한 탭(파일 선택 창) 복원 */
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
    const G = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), role: el.getAttribute('role'), step: el.getAttribute('data-step') }; };
      const items = [...document.querySelectorAll('[data-testid="guest-restore-howto"] li')].map((li) => ({ text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), num: (li.querySelector('span')?.innerText ?? '').trim() }));
      return {
        dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight ?? null, clientH: dlg?.clientHeight ?? null, scrollW: document.documentElement.scrollWidth,
        progress: one('guest-restore-progress'), body: one('guest-restore-body'), steps: one('guest-restore-steps'), check: one('guest-restore-check'), file: one('guest-restore-file'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), later: one('guest-restore-later'), items,
      };
    });
    await shot(p, '05-restore-prompt-v23145-390');
    record(
      '②-a 게스트 복원 안내 시트 압축(v23.145 ②) — 진행 알약(guest-restore-progress) 0 · 단계 칩 한 줄이 role=status·data-step=2(1/2 백업 저장 완료 → 2/2 복원 남음) · 대화상자 높이 ≤ 600 · 스크롤 0 · 넘침 0 · 안내 문구(노트·howto) 한 탭 흐름에 맞게 갱신',
      Boolean(G) && G.progress === null && G.steps?.role === 'status' && G.steps?.step === '2' && /1\/2 백업 저장 완료/.test(G.steps?.text ?? '') && /2\/2 복원 남음/.test(G.steps?.text ?? '') &&
        G.note?.text === '누르면 마이 맨 위로 이동해 파일 선택 창이 열려요.' && G.note?.fs === 13 &&
        G.items.length === 2 && (G.items[0]?.text ?? '').includes("파일 선택 창이 안 열리면 마이 맨 위의 '백업 파일에서 복원' 버튼을 누르면 열려요.") && (G.items[1]?.text ?? '').includes('위 백업 파일(moaplan-backup-날짜.json)을 고르면 이 계정으로 불러와요.') &&
        (G.dlgH ?? 9999) <= 600 && (G.scrollH ?? 9999) <= (G.clientH ?? 0) + 1 && (G.scrollW ?? 999) <= 390 && (G.go?.t ?? 0) >= (G.howto?.b ?? 9999) - 1 && /복원하러 가기/.test(G.go?.text ?? ''),
      G ? `dlg ${G.dlgH}px scroll ${G.scrollH}/${G.clientH} · progress=${G.progress ? '남음' : '0'} · steps "${G.steps?.text}" role=${G.steps?.role} step=${G.steps?.step} · note "${G.note?.text}" · howto1 "${G.items[0]?.text?.slice(0, 28)}…" · go top=${G.go?.t} · scrollW=${G.scrollW}` : '복원 안내 시트 없음',
    );
    /* 한 탭: '복원하러 가기' → 마이로 이동하자마자 파일 선택 창이 열린다 */
    const chooserPromise = p.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null);
    await p.getByTestId('guest-restore-go').click().catch(() => undefined);
    const chooser = await chooserPromise;
    await p.waitForTimeout(700);
    const afterGo = await p.evaluate(() => {
      const res = document.querySelector('[data-testid="me-restore-file"]');
      const inp = document.querySelector('input[type="file"]');
      return { hash: location.hash, restore: Boolean(res), focus: res?.getAttribute('data-restore-focus') ?? null, ring: res ? getComputedStyle(res).boxShadow : null, input: Boolean(inp), prompt: Boolean(document.querySelector('[data-testid="guest-restore-prompt"]')), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '06-me-restore-focus-v23145-390');
    record(
      '②-b 게스트 이관 한 탭(v23.145 ②) — \'복원하러 가기\' 한 번으로 마이 이동 + 파일 선택 창이 바로 열림(filechooser · 같은 탭 활성 유지) · 마이 복원 버튼 잠깐 강조(data-restore-focus=1 · 브랜드 링) · 안내 시트 닫힘 · 넘침 0',
      chooser !== null && afterGo.hash.startsWith('#/me') && afterGo.restore === true && afterGo.focus === '1' && /rgb\(23, 95, 214\)/.test(afterGo.ring ?? '') && afterGo.input === true && afterGo.prompt === false && afterGo.scrollW <= 390,
      `chooser=${chooser !== null} · hash=${afterGo.hash} · restore=${afterGo.restore} focus=${afterGo.focus} ring=${String(afterGo.ring).slice(0, 40)} · input=${afterGo.input} · prompt=${afterGo.prompt} · scrollW=${afterGo.scrollW}`,
    );
    /* 파일을 고르면 복원 미리보기까지 바로 이어진다 */
    if (chooser) {
      const backup = { app: 'moaplan', version: PKG_VERSION, exported_at: new Date().toISOString(), mode: 'demo', user: { id: 'u_demo_moa', name: '박성우', handle: '' }, items: { 'moaplan.lang.v1': 'ko' }, data: { plans: [], boards: [], saved_places: [] } };
      await chooser.setFiles({ name: 'moaplan-backup-2026-12-26.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) }).catch(() => undefined);
      await p.waitForTimeout(1100);
      const prev = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="restore-preview"]');
        return { preview: Boolean(el), text: (el?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120), date: document.querySelector('[data-testid="restore-preview-date"]')?.innerText ?? null };
      });
      await shot(p, '07-restore-preview-after-onetap-390');
      record(
        '②-c 고른 파일이 바로 복원 미리보기로 — 파일 선택 창에서 백업 파일을 고르면 복원 전 확인(restore-preview)이 열림 · 저장 날짜 표시 · 넘침 0',
        prev.preview === true && /저장 날짜/.test(prev.date ?? ''),
        `preview=${prev.preview} · date "${prev.date}" · text "${prev.text}"`,
      );
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
    } else {
      record('②-c 고른 파일이 바로 복원 미리보기로', false, 'filechooser 가 열리지 않아 이어 가지 못함');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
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
console.log(`\n==== v23.145 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
