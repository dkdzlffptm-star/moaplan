/**
 * v23.206 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 66탄(v23.206).
 *   ① 마이 버전 0.8.206 (v23.206)
 *   ② 백업 성공 토스트 문장부호 — '…백업했어요 · 숙소 비번…'(마침표 제거 · '. ·' 없음) · 캡처
 *   ③ 보관함 화면 — 보드 알약 3개(시드) · 첫 복원 미리보기 [복원하기] · 복원 뒤에도 알약 3개(중복 보드 0) · 장소 수 그대로 · 캡처
 *   ④ 표시 목록 안전 가드 — 같은 이름 보드가 DB(데모 상태)에 중복으로 있어도 알약은 하나 · 두 보드의 장소 모두 표시 · 캡처
 *   ⑤ 보관함 실행 취소 토스트 — break-keep+text-balance(외톨이 단어 줄바꿈 방지) · 탭바 위 여유 · [실행 취소] → 카드 복귀 · 캡처
 *   ⑥ 360px — 보관함 알약·토스트 넘침 0
 *   ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23199
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23199');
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
async function readToast(p, timeout = 4000) {
  const sel = '[data-testid="toast"]';
  const found = await p.waitForSelector(sel, { timeout }).then(() => true).catch(() => false);
  if (!found) return null;
  await p.waitForTimeout(120);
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
    const range = document.createRange();
    const lines = [];
    if (span) {
      range.selectNodeContents(span);
      for (const rc of Array.from(range.getClientRects())) if (rc.height > 0) lines.push({ l: Math.round(rc.left), r: Math.round(rc.right), t: Math.round(rc.top), b: Math.round(rc.bottom) });
    }
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      msg: (span?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      action: act ? (act.innerText ?? '').trim() : null,
      actionVisible: ar ? ar.width > 0 && ar.right <= window.innerWidth + 1 : false,
      top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: nr ? Math.round(nr.top) : null,
      gap: nr ? Math.round(nr.top - r.bottom) : null,
      spanW: sr ? Math.round(sr.width) : null,
      wordBreak: cs?.wordBreak ?? null, textWrap: cs?.textWrap ?? null,
      lines,
      sw: document.documentElement.scrollWidth,
    };
  });
}
const stashInfo = (p) => p.evaluate(() => {
  const pills = [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim());
  const cards = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
    const card = el.closest('.rounded-2xl');
    const h3 = card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
    const chips = card ? [...card.querySelectorAll('span.chip')].map((c) => (c.innerText ?? '').replace(/\s+/g, ' ').trim()) : [];
    return { name: h3, chips };
  }).filter((c) => c.name);
  return {
    pills, pillsN: pills.length, cardsN: cards.length, cards,
    activeBoard: (document.querySelector('[data-testid="stash-active-board"]')?.innerText ?? '').trim(),
    empty: Boolean(document.querySelector('[data-testid="stash-empty"]')),
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  };
});
const previewInfo = (p) => p.evaluate(() => {
  const box = document.querySelector('[data-testid="restore-preview"]');
  if (!box) return { open: false };
  const t = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; };
  const confirm = document.querySelector('[data-testid="restore-preview-confirm"]');
  return {
    open: true,
    other: t('restore-preview-other'), duplicate: t('restore-preview-duplicate'),
    confirm: confirm ? (confirm.innerText ?? '').trim() : null,
    summary: t('restore-preview-summary'),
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

  /* ② 백업 성공 토스트 — 마침표 제거 */
  await p.getByTestId('me-backup-export').first().scrollIntoViewIfNeeded().catch(() => undefined);
  const dlPromise = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  const dl = await dlPromise;
  let ownPath = null;
  if (dl) { ownPath = path.join(OUT, 'backup-own-390.json'); await dl.saveAs(ownPath).catch(() => undefined); }
  const ownRaw = ownPath && existsSync(ownPath) ? readFileSync(ownPath, 'utf8') : null;
  /* v23.206 — 백업 성공 알림은 카드 직상단 인라인 띠(me-backup-notice · 2줄)다(구 상단 토스트 폐지). */
  const TBackup = await (async () => {
    const found = await p.waitForSelector('[data-testid="me-backup-notice"]', { timeout: 2500 }).then(() => true).catch(() => false);
    if (!found) return null;
    await p.waitForTimeout(120);
    return p.evaluate(() => { const n = document.querySelector('[data-testid="me-backup-notice"]'); return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim() } : null; });
  })();
  await shot(p, 'e1-backup-toast-nodot-390');
  record('②-0 백업 파일 내려받기 — data 포함(보관함 3개) · 백업 알림 띠 문장부호 ...백업됨 숙소… (마침표 없음 · 시각 HH:MM:SS)',
    Boolean(ownRaw) && ownRaw.includes('"app": "moaplan"') && Boolean(TBackup) && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 3개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요 · \d\d:\d\d:\d\d$/.test(TBackup.text) && !/\.\s*·/.test(TBackup.text),
    `bytes=${ownRaw?.length ?? 0} · notice="${TBackup?.text ?? ''}"`);

  /* ③ 보관함 — 복원 전후 보드 알약 수·장소 수 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const S0 = await stashInfo(p);
  await shot(p, '01-stash-before-restore-390');
  record('③-0 보관함 시드 — 보드 알약 3개(중복 0) · 장소 카드 있음 · 넘침 0',
    S0.pillsN === 3 && new Set(S0.pills).size === 3 && S0.cardsN > 0 && S0.sw <= S0.vw,
    `pills=${S0.pillsN}(${S0.pills.join(' / ')}) · cards=${S0.cardsN} · sw=${S0.sw}`);

  if (ownRaw) {
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
    await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
    await p.waitForTimeout(300);
    const P2 = await previewInfo(p);
    await shot(p, 'e2-first-restore-preview-390');
    record('③-1 경고 없는 첫 복원 미리보기 — 다른 계정 줄 0 · 중복 경고 0 · [복원하기]',
      P2.open && !P2.other && !P2.duplicate && P2.confirm === '복원하기',
      JSON.stringify(P2).slice(0, 360));
    await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
    await p.waitForTimeout(2600);
    await p.waitForLoadState('networkidle').catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const S1 = await stashInfo(p);
    await shot(p, '02-stash-after-restore-390');
    record('③-2 v23.206 ① 같은 파일 복원 뒤에도 보관함 보드 알약 3개(중복 보드 0) · 장소 수 그대로(같은 이름 장소 건너뜀)',
      S1.pillsN === 3 && new Set(S1.pills).size === 3 && S1.cardsN === S0.cardsN,
      `before pills=${S0.pillsN} cards=${S0.cardsN} → after pills=${S1.pillsN}(${S1.pills.join(' / ')}) cards=${S1.cardsN}`);
  } else {
    record('③ 복원 검증 — 백업 파일 없음', false, 'download 없음');
  }

  /* ④ 표시 목록 안전 가드 — 같은 이름 보드가 상태에 중복으로 있어도 알약 1개 · 두 보드의 장소 모두 표시 */
  await p.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key) ?? '{}');
    const mine = (st.boards ?? []).find((b) => b.name === '내 개인 보관함');
    if (!mine) return;
    if (!(st.boards ?? []).some((b) => b.id === 'board_dup_v23199')) {
      st.boards.push({ ...mine, id: 'board_dup_v23199', invite_slug: 'mine-board-dup' });
      st.stashes.push({
        id: 'stash_dup_v23199', board_id: 'board_dup_v23199', added_by: displayNameOf(st), region: '오사카', name: '중복 보드에만 있던 장소',
        category: 'sight', source: '여러 곳 붙여넣기', memo: '', cost: 0, likes: 0, lat: 34.665, lng: 135.506,
        created_at: '2027-01-01T00:00:00.000Z',
      });
    }
    function displayNameOf(state) {
      const member = (state.members ?? []).find((m) => m.is_me);
      return member?.name ?? '나';
    }
    localStorage.setItem(key, JSON.stringify(st));
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const minePill = p.getByTestId('stash-board-pill').filter({ hasText: '내 개인 보관함' }).first();
  await minePill.click().catch(() => undefined);
  await p.waitForTimeout(700);
  const S2 = await stashInfo(p);
  await shot(p, '03-stash-dup-board-guard-390');
  record('④ v23.206 ② 표시 목록 안전 가드 — 같은 이름 보드 중복이어도 알약은 3개(하나) · 두 보드의 장소 모두 표시(중복 보드 전용 장소 보임)',
    S2.pillsN === 3 && new Set(S2.pills).size === 3 && S2.cards.some((c) => c.name === '중복 보드에만 있던 장소'),
    `pills=${S2.pillsN}(${S2.pills.join(' / ')}) · cards=${S2.cardsN} · dupPlace=${S2.cards.some((c) => c.name === '중복 보드에만 있던 장소')}`);

  /* ⑤ 실행 취소 토스트 — break-keep+text-balance · 탭바 여유 · 복귀 */
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(200);
  const before = await stashInfo(p);
  await p.getByTestId('stash-delete').first().click().catch(() => undefined);
  const T1 = await readToast(p, 3000);
  await p.waitForTimeout(200);
  await shot(p, '04-stash-undo-toast-balance-390');
  const afterDel = await stashInfo(p);
  record('⑤-0 v23.206 하단 토스트 문구 — break-keep + text-balance · 줄 균형(외톨이 단어 없음) · 탭바 위 ≥8px · 넘침 0',
    Boolean(T1) && T1.wordBreak === 'keep-all' && T1.textWrap === 'balance' && T1.lines.length >= 1 && T1.gap !== null && T1.gap >= 8 && T1.sw <= 390 &&
      (T1.lines.length < 2 || Math.min(...T1.lines.map((l) => l.r - l.l)) >= (Math.max(...T1.lines.map((l) => l.r - l.l)) * 0.45)),
    JSON.stringify({ msg: T1?.msg, wordBreak: T1?.wordBreak, textWrap: T1?.textWrap, lines: T1?.lines, gap: T1?.gap }).slice(0, 420));
  record('⑤-1 보관함 단건 X — 카드 즉시 숨김 + [실행 취소] 토스트',
    afterDel.cardsN === before.cardsN - 1 && Boolean(T1) && T1.action === '실행 취소' && T1.actionVisible && /^보관함에서 삭제했어요 · /.test(T1.msg ?? ''),
    `cards ${before.cardsN}→${afterDel.cardsN} · msg="${T1?.msg ?? ''}" · action=${T1?.action}`);
  await p.getByTestId('toast-action').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const afterUndo = await stashInfo(p);
  await shot(p, 'e3-stash-undo-restored-390');
  record('⑤-2 [실행 취소] → 카드 복귀(같은 자리·같은 이름) · 보드 알약 3개 유지',
    afterUndo.cardsN === before.cardsN && afterUndo.cards[0]?.name === before.cards[0]?.name && afterUndo.pillsN === 3,
    `cards=${afterUndo.cardsN} · first=${afterUndo.cards[0]?.name} · expected=${before.cards[0]?.name}`);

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
  await shot(p360, '05-stash-undo-toast-360');
  record('⑥ 360px — 보드 알약 3개(한 줄 유지) · 실행 취소 토스트 넘침 0 · 탭바 위 여유 ≥8px · break-keep/text-balance',
    W0.pillsN === 3 && W0.sw <= 360 && Boolean(W1) && W1.sw <= 360 && W1.gap !== null && W1.gap >= 8 && W1.wordBreak === 'keep-all' && W1.textWrap === 'balance',
    JSON.stringify({ pills: W0.pillsN, sw: W0.sw, toastSw: W1?.sw, gap: W1?.gap, wb: W1?.wordBreak, tw: W1?.textWrap }));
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
