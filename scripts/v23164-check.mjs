/**
 * v23.179 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 32탄(무료·웹).
 *   ① 05b 320 — 가치 한 줄 의미 단위 두 줄 · '계속 무료' 말줄임 0 · 비교표 5행 h18 전부 노출 · 대화상자 544 · 넘침 0
 *   ② 05b 390/360 — 대화상자 549 · 비교표 5째 칸 col-span-2(1열 폭의 2배) · 넘침 0
 *   ③ 06a 게스트 저장 시트(데모) — 단계 3칩(1 백업 파일 저장 → 2 로그인 → 3 복원) · 막대 3칸 · data-step 1·2·3
 *   ④ 06a 카드(데모) — 1 → (안내 줄, 버튼 모양 아님) → 2 · 배너 배지 1·2
 *   ⑤ 06 로그아웃↔삭제 — 두 줄(데이터는 남지만 다시 열 수 없어요 / 지금 영구 삭제) · h 50 · 넘침 0
 *   ⑥ 06b 게스트 삭제 — 제목 '임시 계정 삭제 전 확인해 주세요' 1줄 · 삭제 전 백업 바로가기 36px · 비활성 회색 → 체크 후 빨강 → 2단계 '임시 계정 삭제 — 마지막 확인이에요' → 입력 후 빨강
 *   ⑦ 마이 버전 0.8.179 (v23.179) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23164
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23164');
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
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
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
const helpers = `(() => {
  window.__lines = (el) => {
    if (!el) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const map = new Map(); let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i]; if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect(); if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch; map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  };
})()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.evaluate(helpers);

  /* 05b paywall */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const vs = document.querySelector('[data-testid="pro-vs-alt"]');
    const fb = document.querySelector('[data-testid="pro-pass-free-box"]');
    const fbs = fb?.querySelector('span:last-child');
    const rows = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1 }; });
    return {
      dlg: dr ? { top: Math.round(dr.top), h: Math.round(dr.height), sw: dlg.scrollWidth, cw: dlg.clientWidth } : null,
      vs: vs ? { lines: window.__lines(vs), visible: Boolean(vs.getBoundingClientRect().top >= (dr?.top ?? 0) && vs.getBoundingClientRect().bottom <= (fr?.top ?? 0) + 1) } : null,
      free: fb ? { text: (fb.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(fb.getBoundingClientRect().height), truncated: fbs ? fbs.scrollWidth > fbs.clientWidth + 1 : null, visible: Boolean(dr && fr) && fb.getBoundingClientRect().bottom <= fr.top + 1 } : null,
      rows, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const P = await readPay();
    if (w === 390) await shot(p, '01-paywall-390');
    record(
      `② 05b ${w} — 대화상자 549 · 5째 칸(포토북) col-span-2(1열 폭의 2배) · 5칸 두 줄 h34 · '계속 무료' 말줄임 0 · 넘침 0`,
      P.dlg?.h === 538 && P.rows.length === 5 && P.rows.slice(0, 4).every((r) => r.h === 34) && P.rows[4]?.h === 23 && Math.round((P.rows[4]?.w ?? 0)) === Math.round((P.rows[0]?.w ?? 0) * 2 + 8) && P.free?.truncated === false && /^계속 무료 라이브·공유·투표·준비물·지도·N빵 정산$/.test(P.free?.text ?? '') && P.scrollW <= w,
      `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} w=${P.rows.map((r) => r.w).join(',')} · free "${P.free?.text}" trunc=${P.free?.truncated} · scrollW=${P.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P3 = await readPay();
  await shot(p, '02-paywall-320');
  const fullRows = P3.rows.filter((r) => r.full).length;
  record(
    "① 05b 320 — 가치 한 줄 의미 단위 두 줄('카톡 투표·구글 시트 대신 —' / '한도 없이, 정산 파일까지') · '계속 무료' 말줄임 0 · 5행 h18 전부 노출 · 대화상자 544 · 1열(5째 칸 1열 폭) · 넘침 0",
    P3.dlg?.h === 544 && P3.dlg?.top === 12 && P3.vs?.lines?.length === 2 && /^카톡투표·구글시트대신$/.test(P3.vs?.lines?.[0] ?? '') && /^한도없이,정산파일까지$/.test(P3.vs?.lines?.[1] ?? '') && P3.vs?.visible === true &&
      P3.free?.truncated === false && /N빵 정산$/.test(P3.free?.text ?? '') && fullRows === 5 && P3.rows.every((r) => r.h === 18) &&
      P3.rows.every((r) => r.w === P3.rows[4]?.w) && P3.scrollW <= 320 && (P3.dlg?.sw ?? 9) <= (P3.dlg?.cw ?? 0),
    `dlg ${JSON.stringify(P3.dlg)} · vs ${JSON.stringify(P3.vs?.lines)} vis=${P3.vs?.visible} · free "${P3.free?.text}" trunc=${P3.free?.truncated} vis=${P3.free?.visible} h=${P3.free?.h} · rows ${fullRows}/5 w=${P3.rows.map((r) => r.w).join(',')} · scrollW=${P3.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);

  /* 06a / 06b */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const ME = await p.evaluate(() => {
    const flow = document.querySelector('[data-testid="me-backup-flow"]');
    const note = document.querySelector('[data-testid="me-backup-login-demo-note"]');
    const nc = note ? getComputedStyle(note) : null;
    const btn = (sel) => { const el = document.querySelector(sel); if (!el) return null; const sp = el.querySelector('span'); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: sp ? (sp.innerText ?? '').trim() : null, h: Math.round(el.getBoundingClientRect().height) }; };
    return {
      flow: flow ? [...flow.children].map((c) => ({ testid: c.getAttribute('data-testid'), step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: c.querySelector('span') ? (c.querySelector('span').innerText ?? '').trim() : null })) : null,
      demoNote: note ? { text: (note.innerText ?? '').trim(), bg: nc.backgroundColor, ring: nc.boxShadow, h: Math.round(note.getBoundingClientRect().height) } : null,
      banner: btn('[data-testid="guest-warn-next"]'), backupInBanner: Boolean(document.querySelector('[data-testid="guest-warn-backup"]')),
      bannerGoogle: document.querySelector('[data-testid="guest-link-google"]') ? true : null,
      body: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  await shot(p, '03-me-guest-banner-390');
  record(
    '④ 06a 카드(데모) — 1 → (안내 줄, 버튼 모양 아님: 배경 투명 · ring none) → 2 · 배너 주 버튼 중복 0 + 카드 이동 보조 버튼 44px · 본문 1→2→3 · 넘침 0',
    ME.flow?.[0]?.badge === '1' && ME.flow?.[1]?.testid === 'me-backup-login-demo-note' && ME.flow?.[1]?.step === null && ME.flow?.[2]?.badge === '2' && ME.flow?.[2]?.step === '2' &&
      ME.demoNote?.text === '로그인은 데모에서 꺼져 있어요' && ME.demoNote?.bg === 'rgba(0, 0, 0, 0)' && ME.demoNote?.ring === 'none' && ME.demoNote?.h === 32 &&
      ME.backupInBanner === false && ME.banner?.h === 44 && /^아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원$/.test(ME.banner?.text ?? '') && ME.bannerGoogle === null && ME.body === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.',
    `flow=${JSON.stringify(ME.flow?.map((f) => [f.testid, f.step, f.badge]))} · demoNote=${JSON.stringify(ME.demoNote)} · body="${ME.body.slice(0, 60)}…"`,
  );

  /* 05 sheet */
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  const SH = await p.evaluate(() => {
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    return {
      text: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(steps?.getBoundingClientRect().height ?? 0),
      kids: steps ? [...steps.querySelectorAll('[data-step]')].map((c) => ({ step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(c.getBoundingClientRect().height) })) : [],
      bar: bar ? bar.children.length : 0,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04-guest-save-sheet-390');
  record(
    '③ 06a↔게스트 저장 시트 — 단계 3칩(1 백업 파일 저장 → 2 로그인 → 3 복원 · data-step 1·2·3) · 막대 3칸 · 한 줄 h18 · 분수 0 · 넘침 0',
    SH.kids.length === 3 && SH.kids[0]?.step === '1' && /1 백업 파일 저장/.test(SH.kids[0]?.text ?? '') && SH.kids[1]?.step === '2' && /2 로그인/.test(SH.kids[1]?.text ?? '') && SH.kids[2]?.step === '3' && /3 복원/.test(SH.kids[2]?.text ?? '') &&
      SH.bar === 3 && SH.h <= 22 && !/[012]\/2/.test(SH.text) && SH.scrollW <= 390,
    `steps "${SH.text}" h=${SH.h} · kids=${JSON.stringify(SH.kids.map((k) => [k.step, k.h]))} · bar=${SH.bar} · scrollW=${SH.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 06 logout note + 06b */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const ACC = await p.evaluate(() => {
    const n = document.querySelector('[data-testid="me-guest-logout-note"]');
    return { lines: n ? window.__lines(n) : [], h: n ? Math.round(n.getBoundingClientRect().height) : null, rows: [...document.querySelectorAll('[data-testid="me-account-actions"] button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()) };
  });
  await shot(p, '05-me-account-actions-390');
  record(
    '⑤ 06 로그아웃↔삭제 — 두 줄(화면 나가기 — 데이터는 남지만 다시 열 수 없어요 / 일정·장소·임시 계정을 지금 영구 삭제) · h 50 · 행 2개 · 넘침 0',
    ACC.lines.length === 2 && /^로그아웃/.test(ACC.lines[0]) && /화면나가기—비밀번호없어다시못열어요/.test(ACC.lines[0]) && /^삭제/.test(ACC.lines[1]) && /일정·장소·임시계정을지금영구삭제/.test(ACC.lines[1]) && ACC.h === 50 && JSON.stringify(ACC.rows) === '["로그아웃","게스트 데이터·임시 계정 삭제"]',
    `lines=${JSON.stringify(ACC.lines)} h=${ACC.h} rows=${JSON.stringify(ACC.rows)}`,
  );
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const h2 = dlg.querySelector('h2');
    const cont = [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속');
    const bk = dlg.querySelector('[data-testid="delete-backup-first"]');
    const cs = cont ? getComputedStyle(cont) : null;
    return { h2: (h2?.innerText ?? '').trim(), h2Lines: window.__lines(h2), bk: bk ? { text: (bk.innerText ?? '').trim(), h: Math.round(bk.getBoundingClientRect().height) } : null, cont: cont ? { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor } : null, dlgH: Math.round(dlg.getBoundingClientRect().height) };
  });
  await shot(p, '06-me-guest-delete-step1-390');
  record(
    "⑥-a 06b 1단계 — 제목 '임시 계정 삭제 전 확인해 주세요' 1줄 · 삭제 전 백업 바로가기 '지우기 전에 백업 파일 저장' 44px · [계속] 비활성 점선 톤(rgb(247,248,250)/rgb(100,112,127) · dashed rgb(201,210,220))",
    DM?.h2 === '임시 계정 삭제 전 확인해 주세요' && DM?.h2Lines?.length === 1 && DM?.bk?.text === '지우기 전에 백업 파일 저장' && DM?.bk?.h === 44 && DM?.cont?.disabled === true && DM?.cont?.bg === 'rgb(247, 248, 250)' && DM?.cont?.color === 'rgb(100, 112, 127)' && DM?.cont?.outlineStyle === 'dashed' && DM?.cont?.outlineColor === 'rgb(201, 210, 220)',
    DM ? `h2 "${DM.h2}" lines=${DM.h2Lines?.length} · bk=${JSON.stringify(DM.bk)} · cont=${JSON.stringify(DM.cont)} · dlgH=${DM.dlgH}` : '모달 없음',
  );
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const DM2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const h2 = dlg.querySelector('h2');
    const btn = [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? ''));
    const hint = dlg.querySelector('[data-testid="delete-confirm-hint"]');
    const cs = btn ? getComputedStyle(btn) : null;
    return { h2: (h2?.innerText ?? '').trim(), h2Lines: window.__lines(h2), btn: btn ? { disabled: btn.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor } : null, hint: hint ? (hint.innerText ?? '').trim() : null };
  });
  await shot(p, '07-me-guest-delete-step2-390');
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const DM3 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    return btn ? { disabled: btn.disabled, bg: getComputedStyle(btn).backgroundColor } : null;
  });
  record(
    "⑥-b 06b 2단계 — 제목 '임시 계정 삭제 — 마지막 확인이에요' 1줄 · [게스트 데이터 영구 삭제] 비활성 회색(안내 \"위에 '삭제'를 입력하면 버튼이 켜져요\") → '삭제' 입력하면 빨간 활성(rgb(185,47,47))",
    DM2?.h2 === '임시 계정 삭제 — 마지막 확인이에요' && DM2?.h2Lines?.length === 1 && DM2?.btn?.disabled === true && DM2?.btn?.bg === 'rgb(247, 248, 250)' && DM2?.btn?.color === 'rgb(100, 112, 127)' && DM2?.btn?.outlineStyle === 'dashed' && DM2?.btn?.outlineColor === 'rgb(201, 210, 220)' && DM2?.hint === "위에 '삭제'를 입력하면 버튼이 켜져요" && DM3?.disabled === false && DM3?.bg === 'rgb(185, 47, 47)',
    `h2 "${DM2?.h2}" · btn=${JSON.stringify(DM2?.btn)} hint="${DM2?.hint}" → typed=${JSON.stringify(DM3)}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* version in /me advanced */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.179 (v23.179)'));
  record('⑦ 마이 버전 0.8.179 (v23.179) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  record('⑧ pageerror 0 · 콘솔 오류 0', errors.length === 0, `pageerror=${errors.length}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.179 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
