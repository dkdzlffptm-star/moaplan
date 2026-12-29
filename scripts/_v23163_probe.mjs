/**
 * v23.163 실측 프로브(데모) — ① 05b sticky 헤더 경계·견본 버튼 잘림·390 펼침 · 320 가독성(상태 줄 화살표·비교표 행 높이·'카톡 투표' 줄 절단)
 *   ② 06b 비활성 [계속]·[영구 삭제] 톤 · 체크 전 안내 · ③ 06a 배너/카드 번호 · demo-02 단계 · ④ 06 로그아웃/삭제 구분 · 05c 표 헤더 ₩
 *   node scripts/_v23163_probe.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'run';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23163-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, pay: {}, p320: {}, banner: {}, del: {}, me: {}, report: {}, demo: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const lineHelper = `(() => {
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
    const f = lum(fg), b = lum(bg); return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 100) / 100;
  };
})()`;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(700);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.evaluate(lineHelper);

  /* ① 05b 페이월 390 — 헤더 sticky 경계 · 약관 펼침 자동 스크롤 뒤 견본 버튼 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollTo(0, 0));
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
    const hcs = head ? getComputedStyle(head) : null;
    const hAfter = head ? getComputedStyle(head, '::after') : null;
    return {
      dlg: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height), scrollTop: Math.round(dlg.scrollTop), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      head: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), pos: hcs?.position, afterH: hAfter?.height, afterBg: hAfter?.backgroundColor, afterContent: hAfter?.content, afterImg: (hAfter?.backgroundImage ?? '').slice(0, 80), borderB: hcs?.borderBottomWidth, boxShadow: (hcs?.boxShadow ?? '').slice(0, 80) } : null,
      x: xr ? { top: Math.round(xr.top), bottom: Math.round(xr.bottom), inDialog: xr.top >= (dr?.top ?? 0) - 1 && xr.bottom <= (dr?.bottom ?? 0) + 1 } : null,
      h2: h2 ? { lines: window.__lines(h2), fs: getComputedStyle(h2).fontSize } : null,
      sub: sub ? { lines: window.__lines(sub), fs: getComputedStyle(sub).fontSize } : null,
      note: (dlg?.querySelector('[data-testid="pro-beta-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rows: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), lh: getComputedStyle(li.querySelector('span')).lineHeight, full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1 }; }),
      footTop: fr ? Math.round(fr.top) : null,
      scrollW: document.documentElement.scrollWidth, dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null,
    };
  });
  out.pay.closed = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-closed-${TAG}-390.png`) });

  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  out.pay.open = await readPay();
  out.pay.open.detail = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const head = document.querySelector('[data-testid="pro-sticky-header"]');
    const hr = head?.getBoundingClientRect();
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    const dr = d?.getBoundingClientRect();
    const sum = d?.querySelector('summary')?.getBoundingClientRect();
    const spr = document.querySelector('[data-testid="pro-sample-previews"]');
    const srr = spr?.getBoundingClientRect();
    const pr = document.querySelector('[data-testid="pro-sample-report"]')?.getBoundingClientRect();
    const valid = document.querySelector('[data-testid="pro-sample-offline"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const vis = (r) => r && r.top >= (hr?.bottom ?? 0) - 1 && r.bottom <= (foot?.top ?? 9999) + 1;
    const gap = dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null;
    return {
      gap, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
      headBottom: hr ? Math.round(hr.bottom) : null,
      detailsTop: dr ? Math.round(dr.top) : null,
      summary: sum ? { top: Math.round(sum.top), bottom: Math.round(sum.bottom) } : null,
      sampleRow: srr ? { top: Math.round(srr.top), bottom: Math.round(srr.bottom) } : null,
      sampleReport: pr ? { top: Math.round(pr.top), bottom: Math.round(pr.bottom), visible: vis(pr) } : null,
      sampleOffline: valid ? { top: Math.round(valid.top), bottom: Math.round(valid.bottom), visible: vis(valid) } : null,
      liCount: lis.length, liVisible: lis.filter((li) => vis(li.getBoundingClientRect())).length,
      groups: [...document.querySelectorAll('[data-testid="pro-terms-groups"] > div')].map((g) => g.querySelectorAll('li').length),
      stickyHeadAfter: (() => { const hcs = head ? getComputedStyle(head, '::after') : null; return { h: hcs?.height, bg: hcs?.backgroundColor, img: (hcs?.backgroundImage ?? '').slice(0, 80) }; })(),
    };
  });
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390.png`) });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(500);

  /* ② 05b 320 첫 화면 — 상태 줄 화살표 · 행 높이 · '카톡 투표' 줄 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  out.p320 = await readPay();
  out.p320.detail = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const row = document.querySelector('[data-testid="pro-status-now-row"]');
    const kids = row ? [...row.children].map((c) => { const r = c.getBoundingClientRect(); return { tag: c.tagName, text: (c.innerText ?? c.textContent ?? '').trim().slice(0, 24), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), lines: window.__lines(c) }; }) : [];
    const rowR = row?.getBoundingClientRect();
    const vs = document.querySelector('[data-testid="pro-vs-alt"]');
    const vsr = vs?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const fAfter = foot ? getComputedStyle(foot, '::before') : null;
    const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')];
    return {
      dialog: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollTop: Math.round(dlg.scrollTop) } : null,
      statusRow: rowR ? { top: Math.round(rowR.top), bottom: Math.round(rowR.bottom), h: Math.round(rowR.height), scrollW: row.scrollWidth, cw: row.clientWidth, kids } : null,
      vsAlt: vsr ? { top: Math.round(vsr.top), bottom: Math.round(vsr.bottom), h: Math.round(vsr.height), lines: window.__lines(vs), text: (vs.innerText ?? '').replace(/\s+/g, ' ').trim(), visible: vsr.top >= (dr?.top ?? 0) && vsr.bottom <= (fr?.top ?? 0) + 1, behindFoot: vsr.bottom > (fr?.top ?? 9999), lh: getComputedStyle(vs).lineHeight } : null,
      foot: fr ? { top: Math.round(fr.top), h: Math.round(fr.height), beforeH: fAfter?.height, beforeImg: (fAfter?.backgroundImage ?? '').slice(0, 60) } : null,
      li: lis.map((li) => { const r = li.getBoundingClientRect(); const first = li.querySelector('span'); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lh: getComputedStyle(first).lineHeight, fs: getComputedStyle(first).fontSize, full: r.top >= (dr?.top ?? 0) - 1 && r.bottom <= (fr?.top ?? 9999) + 1 }; }),
      hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
    };
  });
  await p.screenshot({ path: path.join(SHOT, `paywall-closed-${TAG}-320.png`) });
  /* 320 펼침 */
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(800);
  out.p320.open = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const head = document.querySelector('[data-testid="pro-sticky-header"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const vs = document.querySelector('[data-testid="pro-vs-alt"]')?.getBoundingClientRect();
    return { scrollTop: Math.round(dlg.scrollTop), gap: Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight), headBottom: Math.round(head.bottom), footTop: Math.round(foot.top), liVisible: lis.filter((li) => { const r = li.getBoundingClientRect(); return r.top >= head.bottom - 1 && r.bottom <= foot.top + 1; }).length, liCount: lis.length, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), vsAlt: vs ? { top: Math.round(vs.top), bottom: Math.round(vs.bottom) } : null };
  });
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-320.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ③ 06a 배너 · 카드 (데모 = 로그인 꺼짐) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(250);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(450); }
  out.banner = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-warn-backup"]');
    const g = document.querySelector('[data-testid="guest-link-google"]');
    const actions = document.querySelector('[data-testid="guest-warn-actions"]');
    const flow = document.querySelector('[data-testid="me-backup-flow"]');
    const readBtn = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const sp = el.querySelector('span'); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), firstSpan: sp ? (sp.innerText ?? '').trim() : null, badgeW: sp ? Math.round(sp.getBoundingClientRect().width) : null, aria: el.getAttribute('aria-label') }; };
    return {
      body: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      note: (document.querySelector('[data-testid="guest-warn-login-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      backup: readBtn(b), google: readBtn(g), demoNote: readBtn(document.querySelector('[data-testid="guest-link-demo-note"]')),
      actionsH: actions ? Math.round(actions.getBoundingClientRect().height) : null,
      flow: flow ? [...flow.children].map((c) => ({ testid: c.getAttribute('data-testid'), step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(c.getBoundingClientRect().height), firstSpan: c.querySelector('span') ? (c.querySelector('span').innerText ?? '').trim() : null })) : null,
      bannerH: document.querySelector('[data-testid="guest-save-warning"]')?.getBoundingClientRect().height ? Math.round(document.querySelector('[data-testid="guest-save-warning"]').getBoundingClientRect().height) : null,
      backupCardH: document.querySelector('[data-testid="me-backup-card"]')?.getBoundingClientRect().height ? Math.round(document.querySelector('[data-testid="me-backup-card"]').getBoundingClientRect().height) : null,
      guestLine: (document.querySelector('[data-testid="me-backup-guest-line"]')?.innerText ?? '').trim(),
    };
  });
  await p.screenshot({ path: path.join(SHOT, `banner-open-${TAG}-390.png`) });
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-backup-card"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, `backupcard-${TAG}-390.png`) });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);

  /* ④ 06 계정 영역(로그아웃·삭제 안내) */
  out.me = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-guest-logout-note"]');
    const actions = document.querySelector('[data-testid="me-account-actions"]');
    return {
      note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      noteH: note ? Math.round(note.getBoundingClientRect().height) : null,
      rows: actions ? [...actions.querySelectorAll('button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()) : [],
      actionsText: actions ? (actions.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
    };
  });

  /* ⑤ 06b 게스트 삭제 모달 — 비활성 [계속] · 안내 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.del.step1 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return { text: (dlg?.innerText ?? '').slice(0, 200) };
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    const dcs = dlg ? getComputedStyle(dlg) : null;
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, opacity: Number(cs.opacity), contrast: window.__contrast(cs.color, cs.backgroundColor), ring: cs.boxShadow, h: Math.round(cont.getBoundingClientRect().height), cursor: cs.cursor, hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hint.getBoundingClientRect().height), color: getComputedStyle(hint).color } : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null };
  });
  await p.screenshot({ path: path.join(SHOT, `delete-step1-${TAG}-390.png`) });
  /* 체크 → 활성 */
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  out.del.step1Checked = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, contrast: window.__contrast(cs.color, cs.backgroundColor), hint: hint ? (hint.innerText ?? '').trim() : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null };
  });
  await p.screenshot({ path: path.join(SHOT, `delete-step1-checked-${TAG}-390.png`) });
  if (await p.locator('[role="dialog"] button', { hasText: '계속' }).count()) { await p.locator('[role="dialog"] button', { hasText: '계속' }).first().click().catch(() => undefined); await p.waitForTimeout(500); }
  out.del.step2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    if (!btn) return { text: (dlg?.innerText ?? '').slice(0, 200) };
    const cs = getComputedStyle(btn);
    const hint = dlg.querySelector('[data-testid="delete-confirm-hint"]');
    return { disabled: btn.disabled, bg: cs.backgroundColor, color: cs.color, opacity: Number(cs.opacity), contrast: window.__contrast(cs.color, cs.backgroundColor), h: Math.round(btn.getBoundingClientRect().height), cursor: cs.cursor, hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hint.getBoundingClientRect().height) } : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null };
  });
  await p.screenshot({ path: path.join(SHOT, `delete-step2-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑥ 05c 정산 리포트 표 헤더 — 페이월 견본 버튼으로 열기 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(600);
  const sr = p.getByTestId('pro-sample-report').first();
  if (await sr.count()) { await sr.scrollIntoViewIfNeeded().catch(() => undefined); await sr.click().catch(() => undefined); await p.waitForTimeout(800); }
  out.report = await p.evaluate(() => {
    const box = document.querySelector('[data-testid="sample-report-members"]');
    if (!box) return { open: false };
    const grid = box.querySelector('.grid');
    const cells = grid ? [...grid.children].map((c) => { const r = c.getBoundingClientRect(); return { text: (c.innerText ?? '').trim(), w: Math.round(r.width), cw: c.clientWidth, sw: c.scrollWidth, h: Math.round(r.height), top: Math.round(r.top) }; }) : [];
    const page = document.querySelector('[data-testid="sample-report-page"]')?.getBoundingClientRect();
    const dlg = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    return { open: true, cells, rowW: grid ? Math.round(grid.getBoundingClientRect().width) : null, scrollW: document.documentElement.scrollWidth, page: page ? { top: Math.round(page.top), h: Math.round(page.height), w: Math.round(page.width) } : null, dlg: dlg ? { top: Math.round(dlg.top), bottom: Math.round(dlg.bottom), h: Math.round(dlg.height) } : null };
  });
  await p.screenshot({ path: path.join(SHOT, `sample-report-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  await ctx.close();
} catch (e) {
  out.error = e instanceof Error ? `${e.message}\n${e.stack?.slice(0, 400)}` : String(e);
} finally {
  writeFileSync(path.join(SHOT, `probe-${TAG}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
