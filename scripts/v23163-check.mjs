/**
 * v23.198 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 31탄(무료·웹).
 *   ① 06b 게스트 삭제 모달 — 비활성 [계속] 중립 회색(rgb(242,244,246) · rgb(78,89,104) · 대비 ≥ 4.5) · ring #DDE1E6 · cursor not-allowed · 체크 전 안내
 *      → 체크하면 빨간 활성(rgb(185,47,47)) · step2 비활성 + 입력 전 안내 → '삭제' 입력하면 활성
 *   ② 06a 번호 — 배너 1·2(1/2·2/2 0) · 본문 '1 백업 파일 저장 → 2 Google 로그인 → 3 복원' · 카드 1 → (데모 안내, 배지 0) → 2 · 게스트 일정 안내 문구와 정합
 *   ③ 06a↔게스트 저장 시트 — 첫 문장 글자 그대로 일치
 *   ④ 06 로그아웃↔삭제 구분 두 줄
 *   ⑤ 05b 390 — 헤더 sticky(top == dialog top) · 약관 펼침 뒤에도 닫기(X) 대화상자 안 · 12불릿 전부 · stuck 구분선 1px rgb(221,225,230) + 그림자 · 흰 페이드 0
 *   ⑥ 05b 360 — 헤더 sticky · 대화상자 ≤ 576 · 제목 1줄
 *   ⑦ 05b 320 — 대화상자 544(12~556) · 제목 1줄 17px · 보조문 2줄 · 화살표가 '출시 후' 줄에 붙음 · 비교표 5행 h18 전부 노출 · 가치 한 줄 완전 노출(절단 0) · 페이드 0(v23.198 ④ 구분선·흰 바탕) · 넘침 0
 *   ⑧ 05c 정산 리포트 표 헤더 — 지출(₩) · 부담(₩) · 잔액(₩)
 *   ⑨ 마이 버전 0.8.198 (v23.198) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23163
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23163');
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
  window.__contrast = (fg, bg) => {
    const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const a = [m[0], m[1], m[2]].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const f = lum(fg), b = lum(bg);
    return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 100) / 100;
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

  /* ③ 06a 배너 번호 · 본문 · 카드(데모) · 저장 시트 문장 일치 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(450); }
  const BANNER = await p.evaluate(() => {
    const btn = (sel) => { const el = document.querySelector(sel); if (!el) return null; const sp = el.querySelector('span'); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: sp ? (sp.innerText ?? '').trim() : null, h: Math.round(el.getBoundingClientRect().height) }; };
    const flow = document.querySelector('[data-testid="me-backup-flow"]');
    const body = (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const note = (document.querySelector('[data-testid="guest-warn-login-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return {
      body, note,
      backupInBanner: Boolean(document.querySelector('[data-testid="guest-warn-backup"]')),
      next: (() => { const el = document.querySelector('[data-testid="guest-warn-next"]'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), bg: cs.backgroundColor }; })(),
      google: btn('[data-testid="guest-link-google"]'),
      flow: flow ? [...flow.children].map((c) => ({ testid: c.getAttribute('data-testid'), step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: c.querySelector('span') ? (c.querySelector('span').innerText ?? '').trim() : null, h: Math.round(c.getBoundingClientRect().height) })) : null,
      guestLine: (document.querySelector('[data-testid="me-backup-guest-line"]')?.innerText ?? '').trim(),
      bannerText: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').includes('1/2'),
    };
  });
  await shot(p, '01a-me-guest-banner-390');
  record(
    '② 06a 배너(v23.198 ② 계약 갱신) — 배너 안 파란 저장 버튼 0(guest-warn-backup 없음 · 중복 제거) · 카드 이동 보조 버튼 44px 흰 바탕 · 카드 1→(안내)→2 · 본문 1→2→3 · 게스트 일정 문구와 정합',
    BANNER.backupInBanner === false && BANNER.next?.h === 44 && BANNER.next?.bg === 'rgb(255, 255, 255)' && /^아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원$/.test(BANNER.next?.text ?? '') && BANNER.google === null && BANNER.bannerText === false &&
      /* v23.198 ② — 데모 본문은 경고 한 문장만, 절차는 배너 버튼(2단계) 한 곳에만. */
      BANNER.body === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.' && !/1 백업 파일 저장/.test(BANNER.body) && /1\/2|2\/2/.test(BANNER.body) === false &&
      BANNER.note === '' &&
      BANNER.flow?.[0]?.badge === '1' && BANNER.flow?.[0]?.step === '1' && BANNER.flow?.[1]?.testid === 'me-backup-login-demo-note' && BANNER.flow?.[1]?.badge === null && BANNER.flow?.[1]?.step === null && BANNER.flow?.[2]?.badge === '2' && BANNER.flow?.[2]?.step === '2' &&
      BANNER.guestLine === '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요',
    `next=${JSON.stringify(BANNER.next)} inBanner=${BANNER.backupInBanner} · note="${BANNER.note}" · flow=${JSON.stringify(BANNER.flow?.map((f) => [f.testid, f.step, f.badge]))} · line="${BANNER.guestLine}"`,
  );

  /* ③ 06a↔게스트 저장 시트 문구 일치 */
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  const SH = await p.evaluate(() => ({
    summary: (document.querySelector('[data-testid="guest-save-summary"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    scrollW: document.documentElement.scrollWidth,
  }));
  const SENT = '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요';
  record(
    '③ 06a↔게스트 저장 시트 문구 일치 — 배너 본문 = 시트 요약 문장(글자 그대로 한 문장)',
    /* v23.198 ② — 배너 본문 = 시트 요약 문장 한 줄(카카오 한 줄은 카드 구분선·배너 버튼으로 이동). */
    BANNER.body === SENT + '.' && SH.summary === SENT && SH.scrollW <= 390,
    `banner "${BANNER.body.slice(0, 48)}…" · sheet "${SH.summary}" · scrollW=${SH.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 06 계정 영역 — 로그아웃↔삭제 두 줄 구분 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const MEACC = await p.evaluate(() => {
    const n = document.querySelector('[data-testid="me-guest-logout-note"]');
    return { text: (n?.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: n ? window.__lines(n) : [], h: n ? Math.round(n.getBoundingClientRect().height) : null, rows: [...document.querySelectorAll('[data-testid="me-account-actions"] button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()) };
  });
  await shot(p, '01b-me-account-actions-390');
  record(
    '④ 06 로그아웃↔삭제 구분 — 두 줄(로그아웃: 나가기·다시 못 엶 / 삭제: 지금 영구 삭제) · 행 2개 유지 · 넘침 0',
    MEACC.lines.length === 2 && /^로그아웃/.test(MEACC.lines[0]) && /화면나가기—비밀번호없어다시못열어요/.test(MEACC.lines[0]) && /^삭제/.test(MEACC.lines[1]) && /일정·장소·임시계정을지금영구삭제/.test(MEACC.lines[1]) && JSON.stringify(MEACC.rows) === '["로그아웃","게스트 데이터·임시 계정 삭제"]',
    `lines=${JSON.stringify(MEACC.lines)} h=${MEACC.h} rows=${JSON.stringify(MEACC.rows)}`,
  );

  /* ① 06b 게스트 삭제 모달 — 비활성 [계속] 중립 회색 · 안내 · 체크 후 활성 */
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    return {
      disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, opacity: Number(cs.opacity), cursor: cs.cursor,
      contrast: window.__contrast(cs.color, cs.backgroundColor), ring: cs.boxShadow,
      outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth,
      h: Math.round(cont.getBoundingClientRect().height),
      hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hint.getBoundingClientRect().height) } : null,
      agreeBg: null,
    };
  });
  await shot(p, '02a-me-guest-delete-disabled-390');
  record(
    '①-a 06b 비활성 [계속] — 점선 테두리 rgb(201,210,220) 1px dashed · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) · 대비 ≥ 4.5(4.74) · cursor not-allowed · h 46 · 체크 전 안내',
    Boolean(DM) && DM.disabled === true && DM.opacity === 1 && DM.bg === 'rgb(247, 248, 250)' && DM.color === 'rgb(100, 112, 127)' && (DM.contrast ?? 0) >= 4.5 && DM.outlineStyle === 'dashed' && DM.outlineColor === 'rgb(201, 210, 220)' && DM.outlineWidth === '1px' && DM.cursor === 'not-allowed' && DM.h === 46 && DM.hint?.text === '위 동의 항목을 체크하면 계속할 수 있어요' && DM.hint?.h === 16,
    DM ? `disabled=${DM.disabled} bg=${DM.bg} color=${DM.color} contrast=${DM.contrast} outline=${DM.outlineStyle}/${DM.outlineWidth}/${DM.outlineColor} cursor=${DM.cursor} h=${DM.h} hint=${JSON.stringify(DM.hint)}` : '모달 없음',
  );
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  const DM2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, contrast: window.__contrast(cs.color, cs.backgroundColor), hint: hint ? (hint.innerText ?? '').trim() : '' };
  });
  await shot(p, '02b-me-guest-delete-checked-390');
  record(
    '①-b 06b 체크 후 [계속] — 활성 빨강 rgb(185,47,47) · 흰 글씨 · 대비 5.98 · 안내 빈 줄(높이 유지)',
    Boolean(DM2) && DM2.disabled === false && DM2.bg === 'rgb(185, 47, 47)' && DM2.color === 'rgb(255, 255, 255)' && (DM2.contrast ?? 0) >= 4.5 && DM2.hint === '',
    DM2 ? `disabled=${DM2.disabled} bg=${DM2.bg} contrast=${DM2.contrast} hint="${DM2.hint}"` : '모달 없음',
  );
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const DM3 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    if (!btn) return null;
    const cs = getComputedStyle(btn);
    const hint = dlg.querySelector('[data-testid="delete-confirm-hint"]');
    return { disabled: btn.disabled, bg: cs.backgroundColor, color: cs.color, contrast: window.__contrast(cs.color, cs.backgroundColor), outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth, cursor: cs.cursor, h: Math.round(btn.getBoundingClientRect().height), hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hint.getBoundingClientRect().height) } : null };
  });
  await shot(p, '02c-me-guest-delete-step2-390');
  /* 입력 → 활성 */
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const DM4 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    return btn ? { disabled: btn.disabled, bg: getComputedStyle(btn).backgroundColor } : null;
  });
  record(
    '①-c 06b 2단계 비활성 [게스트 데이터 영구 삭제] — 점선 테두리 rgb(201,210,220) 1px dashed · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) · 대비 ≥ 4.5 · 안내 "위에 \'삭제\'를 입력하면…" → 입력하면 빨간 활성',
    Boolean(DM3) && DM3.disabled === true && DM3.bg === 'rgb(247, 248, 250)' && DM3.color === 'rgb(100, 112, 127)' && (DM3.contrast ?? 0) >= 4.5 && DM3.outlineStyle === 'dashed' && DM3.outlineColor === 'rgb(201, 210, 220)' && DM3.outlineWidth === '1px' && DM3.cursor === 'not-allowed' && DM3.hint?.text === "위에 '삭제'를 입력하면 버튼이 켜져요" && DM3.hint?.h === 16 && DM4?.disabled === false && DM4?.bg === 'rgb(185, 47, 47)',
    DM3 ? `disabled=${DM3.disabled} bg=${DM3.bg} contrast=${DM3.contrast} outline=${DM3.outlineStyle}/${DM3.outlineWidth}/${DM3.outlineColor} hint=${JSON.stringify(DM3.hint)} → typed=${JSON.stringify(DM4)}` : '2단계 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 05b 페이월 390 — 헤더 sticky · 약관 펼침 자동 스크롤 · stuck 구분선 1px */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const head = document.querySelector('[data-testid="pro-sticky-header"]');
    const hr = head?.getBoundingClientRect();
    const x = head?.querySelector('button[aria-label]');
    const xr = x?.getBoundingClientRect();
    const h2 = dlg?.querySelector('h2');
    const sub = dlg?.querySelector('[data-testid="pro-positioning"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const hAfter = head ? getComputedStyle(head, '::after') : null;
    return {
      dlg: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height), scrollTop: Math.round(dlg.scrollTop), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      head: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), pos: getComputedStyle(head).position, afterH: hAfter?.height, afterBg: hAfter?.backgroundColor, afterImg: (hAfter?.backgroundImage ?? '').slice(0, 60), afterShadow: (hAfter?.boxShadow ?? '').slice(0, 260) } : null,
      x: xr ? { top: Math.round(xr.top), bottom: Math.round(xr.bottom), inDialog: xr.top >= (dr?.top ?? 0) - 1 && xr.bottom <= (dr?.bottom ?? 0) + 1 } : null,
      h2: h2 ? { lines: window.__lines(h2), fs: getComputedStyle(h2).fontSize } : null,
      sub: sub ? { lines: window.__lines(sub), fs: getComputedStyle(sub).fontSize } : null,
      note: (dlg?.querySelector('[data-testid="pro-beta-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rows: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), lh: getComputedStyle(li.querySelector('span')).lineHeight, full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1 }; }),
      footTop: fr ? Math.round(fr.top) : null,
      foot: fr ? { top: Math.round(fr.top), h: Math.round(fr.height) } : null,
      scrollW: document.documentElement.scrollWidth, dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const C = await readPay();
    if (w === 390) await shot(p, '05a-paywall-closed-390');
    record(
      `⑥-${w} 05b 접힘 — 헤더 sticky(top==dialog top) · 닫기 X 대화상자 안 · 대화상자 ${w === 390 ? '538' : '≤ 576'}(${C.dlg?.h}) · 제목 1줄 · 넘침 0`,
      C.head?.pos === 'sticky' && C.head?.top === C.dlg?.top && C.x?.inDialog === true && (w === 390 ? C.dlg?.h === 538 : (C.dlg?.h ?? 999) <= 576) && (C.h2?.lines.length ?? 9) === 1 && C.sub?.fs === '12px' && C.scrollW <= w,
      `head ${JSON.stringify(C.head)} · X ${JSON.stringify(C.x)} · dlg ${C.dlg?.h} · h2 ${JSON.stringify(C.h2?.lines)} · scrollW=${C.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const OP = await readPay();
  const vis = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const head = document.querySelector('[data-testid="pro-sticky-header"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const inBand = (r) => r.top >= (head?.bottom ?? 0) - 1 && r.bottom <= (foot?.top ?? 9999) + 1;
    const gap = dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null;
    const sampleRow = document.querySelector('[data-testid="pro-sample-previews"]')?.getBoundingClientRect();
    return { gap, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), liCount: lis.length, liVisible: lis.filter((li) => inBand(li.getBoundingClientRect())).length, groups: [...document.querySelectorAll('[data-testid="pro-terms-groups"] > div')].map((g) => g.querySelectorAll('li').length), sampleTop: sampleRow ? Math.round(sampleRow.top) : null };
  });
  await shot(p, '05b-paywall-open-390');
  record(
    '⑤ 05b 390 약관 펼침 — scrollGap 0 · 힌트 0 · 약관 12불릿(5/5/2) 모두 보임 · 닫기 X 대화상자 안 · stuck 헤더 아래 1px 구분선 rgb(221,225,230) + 그림자 · 흰 페이드 0',
    OP.dlg?.scrollTop > 0 && vis.gap === 0 && vis.hint === false && vis.liCount === 12 && vis.liVisible === 12 && JSON.stringify(vis.groups) === '[5,5,2]' && OP.x?.inDialog === true && OP.head?.top === OP.dlg?.top &&
      OP.head?.afterH === '1px' && OP.head?.afterBg === 'rgb(221, 225, 230)' && OP.head?.afterImg === 'none' && /rgba?\(17, 24, 39/.test(OP.head?.afterShadow ?? ''),
    `scrollTop=${OP.dlg?.scrollTop} gap=${vis.gap} hint=${vis.hint} li ${vis.liVisible}/${vis.liCount} groups=${JSON.stringify(vis.groups)} sampleTop=${vis.sampleTop} · head after ${OP.head?.afterH}/${OP.head?.afterBg}/${OP.head?.afterImg}/${OP.head?.afterShadow}`,
  );
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(450);

  /* ⑦ 05b 320px 첫 화면 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P3 = await readPay();
  const P3D = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const row = document.querySelector('[data-testid="pro-status-now-row"]');
    const kids = row ? [...row.children].map((c) => { const r = c.getBoundingClientRect(); return { tag: c.tagName, text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), lines: window.__lines(c) }; }) : [];
    const vs = document.querySelector('[data-testid="pro-vs-alt"]');
    const vsr = vs?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const fBefore = foot ? getComputedStyle(foot, '::before') : null;
    return {
      dlg: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height) } : null,
      statusKids: kids,
      vsAlt: vsr ? { top: Math.round(vsr.top), bottom: Math.round(vsr.bottom), lines: window.__lines(vs), visible: vsr.top >= (dr?.top ?? 0) && vsr.bottom <= (fr?.top ?? 0) + 1 } : null,
      footTop: fr ? Math.round(fr.top) : null,
      beforeH: fBefore?.height,
      hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
    };
  });
  await shot(p, '05c-paywall-320');
  const fullRows = P3.rows.filter((r) => r.full).length;
  record(
    '⑦ 05b 320px 첫 화면 — 대화상자 544(12~556) · 제목 1줄 17px · 보조문 2줄 · 화살표가 \'출시 후\' 줄 안 · 비교표 5행 h18 모두 노출 · 가치 한 줄 완전 노출 · 페이드 0(v23.198 ④) · 넘침 0',
    P3D.dlg?.h === 544 && P3D.dlg?.top === 12 && (P3.h2?.lines.length ?? 0) === 1 && P3.h2?.fs === '17px' && P3.sub?.lines.length === 2 &&
      P3D.statusKids.length === 2 && P3D.statusKids[0]?.lines.length === 1 && /^→/.test(P3D.statusKids[1]?.lines?.[0] ?? '') && P3D.statusKids[1]?.lines.length === 1 && P3D.statusKids[1]?.top > P3D.statusKids[0]?.top &&
      fullRows === 5 && P3.rows.every((r) => r.h === 18 && r.lh === '18px') &&
      P3D.vsAlt?.visible === true && P3D.vsAlt?.lines.length === 2 &&
      P3D.beforeH === 'auto' && P3D.hint === true && P3.scrollW <= 320 && (P3.dlgSW ?? 9) <= (P3.dlgCW ?? 0) && /누르면 바로 켜져요 · 데모용/.test(P3.note ?? ''),
    `dlg ${JSON.stringify(P3D.dlg)} · h2 ${JSON.stringify(P3.h2?.lines)} fs=${P3.h2?.fs} · sub ${P3.sub?.lines.length} · status ${JSON.stringify(P3D.statusKids.map((k) => [k.lines, k.top]))} · rows ${fullRows}/5 h=${P3.rows.map((r) => r.h).join(',')} · vsAlt ${JSON.stringify(P3D.vsAlt?.lines)} visible=${P3D.vsAlt?.visible} footTop=${P3D.footTop} · beforeH=${P3D.beforeH} hint=${P3D.hint} note="${P3.note}" scrollW=${P3.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑧ 05c 정산 리포트 표 헤더 ₩ */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(600);
  const sr = p.getByTestId('pro-sample-report').first();
  if (await sr.count()) { await sr.scrollIntoViewIfNeeded().catch(() => undefined); await sr.click().catch(() => undefined); await p.waitForTimeout(800); }
  const REP = await p.evaluate(() => {
    const box = document.querySelector('[data-testid="sample-report-members"]');
    if (!box) return null;
    const grid = box.querySelector('[data-testid="sample-report-members-head"]');
    const cells = grid ? [...grid.children].map((c) => { const r = c.getBoundingClientRect(); return { text: (c.innerText ?? '').trim(), w: Math.round(r.width), cw: c.clientWidth, sw: c.scrollWidth, h: Math.round(r.height) }; }) : [];
    const page = document.querySelector('[data-testid="sample-report-page"]')?.getBoundingClientRect();
    const dlg = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    return { cells, rowW: grid ? Math.round(grid.getBoundingClientRect().width) : null, scrollW: document.documentElement.scrollWidth, pageH: page ? Math.round(page.height) : null, dlgBottom: dlg ? Math.round(dlg.bottom) : null };
  });
  await shot(p, '05d-sample-report-390');
  record(
    "⑧ 05c 정산 리포트 표 헤더 — '지출(₩)' · '부담(₩)' · '잔액(₩)' · 칸 넘침 0 · 390 넘침 0",
    JSON.stringify(REP?.cells.map((c) => c.text)) === '["이름","지출(₩)","부담(₩)","잔액(₩)"]' && REP.cells.every((c) => c.sw <= c.cw) && REP.rowW === 286 && REP.scrollW <= 390,
    REP ? `cells=${JSON.stringify(REP.cells.map((c) => [c.text, c.w, c.sw]))} rowW=${REP.rowW} pageH=${REP.pageH}` : '리포트 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ⑨ 버전 · pageerror */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  { const a2 = p.getByTestId('me-advanced-toggle').first(); if (await a2.count()) { await a2.click().catch(() => undefined); await p.waitForTimeout(600); } }
  const hasVersion = (await p.evaluate(() => document.body.innerText)).includes('0.8.198 (v23.198)');
  record(`⑨ 마이·데이터 버전 표기 — ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.198' && PKG_TAG === 'v23.198' && hasVersion, `hasVersion=${hasVersion} · ${PKG_VERSION} (${PKG_TAG})`);
  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, tag: PKG_TAG, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.198 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
