/**
 * v23.206 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 67탄(v23.206).
 *   ① 마이 버전 0.8.206 (v23.206)
 *   ② 하단 토스트 '·' 행두 0 — 보관함 삭제 토스트 2줄: 1행이 '·' 로 끝나고 2행은 '·' 로 시작하지 않는다(390)
 *   ③ 백업 성공 → 06a 백업 카드 배지 '최근 백업 방금 전' + 백업 토스트(마침표 없음)
 *   ④ 복원 미리보기 모달이 토스트를 닫아도 배지 유지 · 모달 닫힘 뒤 배지 그대로 · 새로고침 뒤 '오늘 HH:MM 백업됨'
 *   ⑤ 06a 카드 bottom ≤ 탭바 top (배지 포함 · 390)
 *   ⑥ 360px — 토스트 '·' 행두 0 · 배지 한 줄 · 카드 bottom ≤ 탭바 top · 넘침 0
 *   ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23200
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23200');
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
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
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
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
/* 토스트 읽기 — 스팬의 글자별 사각형으로 **시각적 줄별 글자**를 복원해 '·' 행두 여부를 판정한다. */
async function readToast(p, timeout = 4000) {
  const sel = '[data-testid="toast"]';
  const found = await p.waitForSelector(sel, { timeout }).then(() => true).catch(() => false);
  if (!found) return null;
  await p.waitForTimeout(140);
  return p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]') || document.querySelector('nav.fixed');
    const nr = nav ? nav.getBoundingClientRect() : null;
    const act = el.querySelector('[data-testid="toast-action"]');
    const ar = act ? act.getBoundingClientRect() : null;
    const span = el.querySelector('span');
    const sr = span ? span.getBoundingClientRect() : null;
    const cs = span ? getComputedStyle(span) : null;
    const lineList = [];
    if (span) {
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const t = node.textContent ?? '';
        for (let i = 0; i < t.length; i += 1) {
          const rg = document.createRange();
          rg.setStart(node, i); rg.setEnd(node, i + 1);
          const rc = rg.getBoundingClientRect();
          if (rc.height === 0) { rg.detach?.(); continue; }
          const top = Math.round(rc.top);
          let line = lineList.find((l) => Math.abs(l.top - top) <= 2);
          if (!line) { line = { top, text: '', l: rc.left, r: rc.right }; lineList.push(line); }
          line.text += t[i];
          line.l = Math.min(line.l, rc.left); line.r = Math.max(line.r, rc.right);
          rg.detach?.();
        }
      }
    }
    lineList.sort((a, b) => a.top - b.top);
    const lines = lineList.map((l) => ({ top: l.top, text: l.text.replace(/\u00A0/g, ' ').trim(), w: Math.round(l.r - l.l) }));
    const raw = span?.textContent ?? '';
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      msg: (span?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      nbspBeforeDot: /\u00A0· /.test(raw),
      rawSpaceBeforeDot: / · /.test(raw),
      action: act ? (act.innerText ?? '').trim() : null,
      actionVisible: ar ? ar.width > 0 && ar.right <= window.innerWidth + 1 : false,
      top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: nr ? Math.round(nr.top) : null,
      gap: nr ? Math.round(nr.top - r.bottom) : null,
      spanW: sr ? Math.round(sr.width) : null,
      wordBreak: cs?.wordBreak ?? null, textWrap: cs?.textWrap ?? null,
      lines, lineTexts: lines.map((l) => l.text),
      sw: document.documentElement.scrollWidth,
    };
  });
}
const stashInfo = (p) => p.evaluate(() => {
  const pills = [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim());
  const cards = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
    const card = el.closest('.rounded-2xl');
    const h3 = card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
    return h3;
  }).filter(Boolean);
  return { pills, pillsN: pills.length, cardsN: cards.length, names: cards, sw: document.documentElement.scrollWidth, vw: window.innerWidth };
});
const meLayout = (p) => p.evaluate(() => {
  const q = (id) => document.querySelector(`[data-testid="${id}"]`);
  const badge = q('me-last-backup');
  const card = q('me-backup-card');
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  const cr = card ? card.getBoundingClientRect() : null;
  const nr = nav ? nav.getBoundingClientRect() : null;
  const br = badge ? badge.getBoundingClientRect() : null;
  const span = badge ? badge.querySelector('span') : null;
  return {
    badge: badge ? (badge.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
    badgeInline: badge ? getComputedStyle(badge).display : null,
    badgeH: br ? Math.round(br.height) : null, badgeW: br ? Math.round(br.width) : null,
    badgeLines: badge ? badge.getClientRects().length : null,
    badgeRight: br ? Math.round(br.right) : null,
    cardB: cr ? Math.round(cr.bottom) : null, navTop: nr ? Math.round(nr.top) : null,
    cardBottomOk: cr && nr ? cr.bottom <= nr.top : null,
    sw: document.documentElement.scrollWidth,
  };
});

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
  await p.waitForTimeout(300);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(LABEL)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(200);
  record(`① 마이 버전 — ${LABEL}`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);
  const L0 = await meLayout(p);
  record('①-1 백업 전 — 최근 백업 배지 없음 · 06a 카드 bottom ≤ 탭바 top(390) · 넘침 0',
    L0.badge === null && L0.cardBottomOk === true && L0.sw <= 390, JSON.stringify(L0));
  await shot(p, 'e0-me-before-backup-390');

  /* ③ 백업 성공 → 배지 */
  await p.getByTestId('me-backup-export').first().scrollIntoViewIfNeeded().catch(() => undefined);
  const dlPromise = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  const dl = await dlPromise;
  let ownPath = null;
  if (dl) { ownPath = path.join(OUT, 'backup-own-390.json'); await dl.saveAs(ownPath).catch(() => undefined); }
  /* v23.206 — 백업 성공 알림은 카드 직상단 인라인 띠(me-backup-notice)다(구 상단 토스트 폐지). */
  const TBackup = await (async () => {
    const found = await p.waitForSelector('[data-testid="me-backup-notice"]', { timeout: 2500 }).then(() => true).catch(() => false);
    if (!found) return null;
    await p.waitForTimeout(120);
    return p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      if (!n) return null;
      const raw = n.querySelector('span.flex-1')?.textContent ?? '';
      return { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), nbspBeforeDot: /\u00A0· /.test(raw) };
    });
  })();
  await shot(p, 'e1-backup-toast-390');
  const LB = await meLayout(p);
  record('③-0 백업 성공 — 알림 띠 …백업됨 숙소…(마침표 없음 · nbsp 앞묶음) · 배지 최근 백업 방금 전 · 카드 bottom ≤ 탭바 top',
    Boolean(TBackup) && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 3개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요 · \d\d:\d\d:\d\d$/.test(TBackup.text) && !/\.\s*·/.test(TBackup.text) && TBackup.nbspBeforeDot === true && LB.badge === '최근 백업 방금 전' && LB.cardBottomOk === true,
    JSON.stringify({ notice: TBackup?.text, badge: LB.badge, cardB: LB.cardB, navTop: LB.navTop }).slice(0, 380));
  await shot(p, 'e2-me-last-backup-badge-390');

  /* ② 보관함 토스트 '·' 행두 0 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const before = await stashInfo(p);
  await p.getByTestId('stash-delete').first().click().catch(() => undefined);
  const T1 = await readToast(p, 3000);
  await p.waitForTimeout(200);
  await shot(p, 'e3-stash-undo-toast-dot-390');
  const expectMsg = `보관함에서 삭제했어요 · ${before.names[0]}`;
  record('② 하단 토스트 2줄 고정 — 1행이 \'·\' 로 끝나고 2행은 \'·\' 로 시작하지 않는다 · nbsp 앞묶음 · 줄균형 45% · 탭바 위 ≥8px',
    Boolean(T1) && T1.lineTexts.length === 2 && T1.lineTexts[0].endsWith('·') && !T1.lineTexts[1].startsWith('·') && T1.rawSpaceBeforeDot === false && T1.nbspBeforeDot === true &&
      T1.msg === expectMsg && T1.action === '실행 취소' && T1.actionVisible && T1.gap >= 8 && T1.sw <= 390 &&
      Math.min(...T1.lines.map((l) => l.w)) >= Math.max(...T1.lines.map((l) => l.w)) * 0.45,
    JSON.stringify({ lines: T1?.lineTexts, widths: T1?.lines?.map((l) => l.w), nbsp: T1?.nbspBeforeDot, rawSpace: T1?.rawSpaceBeforeDot, msg: T1?.msg, gap: T1?.gap }).slice(0, 420));
  await p.getByTestId('toast-action').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const afterUndo = await stashInfo(p);
  record('②-1 [실행 취소] → 카드 복귀(같은 자리)', afterUndo.cardsN === before.cardsN && afterUndo.names[0] === before.names[0], `cards=${afterUndo.cardsN}`);

  /* ④ 복원 미리보기 모달 → 배경 토스트 닫힘, 배지 유지 */
  if (ownPath) {
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const LB2 = await meLayout(p);
    await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
    await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
    await p.waitForTimeout(350);
    const modalState = await p.evaluate(() => ({
      open: Boolean(document.querySelector('[data-testid="restore-preview"]')),
      toastN: document.querySelectorAll('[data-testid="toast"]').length,
      badge: (() => { const b = document.querySelector('[data-testid="me-last-backup"]'); return b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      confirm: (() => { const c = document.querySelector('[data-testid="restore-preview-confirm"]'); return c ? (c.innerText ?? '').trim() : null; })(),
    }));
    await shot(p, 'e4-restore-preview-modal-badge-390');
    record('④-0 복원 미리보기 모달 — 모달 열림 · 배경 토스트 0 · 배지 유지(모달 밖) · 첫 복원 [복원하기]',
      modalState.open === true && modalState.toastN === 0 && modalState.badge === '최근 백업 방금 전' && modalState.confirm === '복원하기',
      JSON.stringify(modalState));
    await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const LB3 = await meLayout(p);
    record('④-1 모달 닫힘 뒤 — 배지 그대로 \'최근 백업 방금 전\' · 카드 bottom ≤ 탭바 top', LB3.badge === '최근 백업 방금 전' && LB3.cardBottomOk === true, JSON.stringify(LB3));
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const LB4 = await meLayout(p);
    record('④-2 새로고침 뒤 — 로컬 lastAt 로 배지 유지(방금 전) · 한 줄 · 카드 bottom ≤ 탭바 top',
      LB4.badge === '최근 백업 방금 전' && LB4.badgeLines === 1 && LB4.cardBottomOk === true && LB4.sw <= 390,
      JSON.stringify(LB4));
    /* 10분 전 백업 시각으로 바꿔 새로고침 → '오늘 HH:MM 백업됨' 표기 확인 */
    const tenAgo = await p.evaluate(() => {
      const d = new Date(Date.now() - 10 * 60000);
      localStorage.setItem('moaplan.backup.lastAt', d.toISOString());
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const LB5 = await meLayout(p);
    record('④-3 10분 전 백업 — 배지 \'오늘 HH:MM 백업됨\' · 한 줄 · 카드 bottom ≤ 탭바 top',
      LB5.badge === `오늘 ${tenAgo} 백업됨` && LB5.badgeLines === 1 && LB5.cardBottomOk === true && LB5.sw <= 390,
      JSON.stringify({ badge: LB5.badge, expect: `오늘 ${tenAgo} 백업됨`, cardB: LB5.cardB, navTop: LB5.navTop }));
    await shot(p, 'e5-me-last-backup-today-390');
  } else {
    record('④ 복원 모달 배지 검증 — 백업 파일 없음', false, 'download 없음');
  }
  await ctx.close();

  /* ⑥ 360px */
  const ctx360 = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx360.addInitScript(initScript);
  await ctx360.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx360.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p360 = await ctx360.newPage();
  p360.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p360);
  await p360.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p360.waitForTimeout(1600);
  const W0 = await stashInfo(p360);
  await p360.getByTestId('stash-delete').first().click().catch(() => undefined);
  const W1 = await readToast(p360, 3000);
  await shot(p360, 'e6-stash-undo-toast-dot-360');
  record('⑥-0 360px 토스트 — 2줄 · 1행 \'·\' 끝 · 2행 \'·\' 시작 0 · nbsp 앞묶음 · 탭바 위 ≥8px · 넘침 0',
    Boolean(W1) && W1.lineTexts.length === 2 && W1.lineTexts[0].endsWith('·') && !W1.lineTexts[1].startsWith('·') && W1.nbspBeforeDot === true && W1.rawSpaceBeforeDot === false && W1.gap >= 8 && W1.sw <= 360,
    JSON.stringify({ lines: W1?.lineTexts, gap: W1?.gap, sw: W1?.sw }).slice(0, 320));
  await p360.getByTestId('toast-action').click().catch(() => undefined);
  await p360.waitForTimeout(400);
  /* 360 백업 → 배지 한 줄 · 카드 bottom ≤ 탭바 top */
  await p360.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p360.waitForTimeout(1300);
  const dl2 = p360.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p360.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dl2;
  await p360.waitForTimeout(500);
  const WB = await meLayout(p360);
  await shot(p360, 'e7-me-last-backup-360');
  record('⑥-1 360px 백업 배지 — \'최근 백업 방금 전\' 한 줄 · 카드 bottom ≤ 탭바 top · 넘침 0',
    WB.badge === '최근 백업 방금 전' && WB.badgeLines === 1 && WB.cardBottomOk === true && WB.sw <= 360, JSON.stringify(WB));
  await ctx360.close();

  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 3).join(' | ') || '없음');
} catch (error) {
  record('실행 오류', false, String(error).slice(0, 300));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 화면 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, results }, null, 1));
if (fail > 0) process.exitCode = 1;
