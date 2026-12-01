/**
 * S4 · 무료 사용자 vs PRO 관점 (한 계정)
 * AI 일정 생성(Gemini/폴백) → 내 일정 반영 → 공유 링크(비로그인 열람·참여)
 * → PDF(기본 인쇄 요약) → 포토북 PDF(PRO 게이트) → PRO 베타 체험 켜기 → 해제
 * → 플랜 B(현장 대체안)
 */
import {
  launch,
  persona,
  newContext,
  makeRecorder,
  shot,
  shareLinkOf,
  waitText,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  ROOT,
  BASE,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s4');
const RUN = String(Date.now()).slice(-5);
const F = { name: `하늘${RUN}`, handle: `sky${RUN}`.toLowerCase() };
const accounts = [];
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const browser = await launch();
const env = publicEnv();
try {
  const f = await persona(browser, rec, F);
  accounts.push({ role: 'F', ...F, id: idOf(f.token) });
  rec.record('무료 사용자 · 게스트 가입', f.profile.saved === true, `@${F.handle}`);

  /* ── AI 코스 생성 ──────────────────────────────────────── */
  await f.page.getByText('AI 10초 코스 생성', { exact: false }).first().click();
  await f.page.waitForTimeout(1500);
  const textarea = f.page.locator('textarea').first();
  await textarea.fill('오사카 2박 3일 먹방 여행, 유니버설은 둘째 날에');
  const t0 = Date.now();
  await f.page.getByRole('button', { name: /AI 코스 만들기/ }).click();
  const genDeadline = Date.now() + 90000;
  let generated = false;
  while (Date.now() < genDeadline) {
    if (await f.page.getByText('AI가 만든 코스').count()) {
      generated = true;
      break;
    }
    await f.page.waitForTimeout(1500);
  }
  const genSec = Math.round((Date.now() - t0) / 1000);
  const genBody = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  const gemini = /Gemini/.test(genBody);
  const fallback = /앱 내 생성기/.test(genBody);
  rec.record('AI 코스 생성 · 결과 표시', generated, `${genSec}초 · ${gemini ? 'Gemini 응답' : fallback ? '앱 내 생성기 폴백' : '출처 미상'}`);
  const itemCount = (await f.page.locator('text=개 일정').count()) > 0 ? '장소 목록 표시' : '';
  rec.record('AI 코스 생성 · 일정 항목 렌더', /DAY 1|Day 1|장소/.test(genBody), itemCount || genBody.slice(0, 80));
  await shot(f.page, 's4_ai_result');

  await f.page.getByRole('button', { name: /내 일정에 반영/ }).click();
  const saved = await f.page.waitForURL(/#\/plan\//, { timeout: 40000 }).then(() => true).catch(() => false);
  const planId = f.page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
  rec.record('AI 코스 · 내 일정에 반영', saved && Boolean(planId), planId);
  await f.page.waitForTimeout(2600);

  /* ── 기본 PDF(인쇄 요약) ───────────────────────────────── */
  await f.page.locator('header button', { hasText: 'PDF' }).first().click({ timeout: 15000 }).catch(() => undefined);
  await f.page.waitForTimeout(1800);
  const pdfSheet = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('무료 · 기본 PDF(인쇄 요약) 열림', /PDF|인쇄|저장/.test(pdfSheet) && (await f.page.getByRole('dialog').count()) > 0, pdfSheet.slice(230, 330));
  await shot(f.page, 's4_pdf');
  await f.page.keyboard.press('Escape');
  await f.page.waitForTimeout(800);

  /* ── 포토북 PDF = PRO 게이트 ───────────────────────────── */
  await f.page.getByTestId('plan-subtab-photobook').click();
  await f.page.waitForTimeout(1800);
  const photobookBody = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('무료 · 포토북에 PRO 표기', /PRO/.test(photobookBody), photobookBody.match(/[^ ]*30장[^ ]*/)?.[0] ?? '');
  await f.page.getByRole('button', { name: /PDF·ZIP 저장/ }).click().catch(() => undefined);
  await f.page.waitForTimeout(1500);
  const gate = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('무료 · 포토북 PDF 클릭 시 PRO 안내', /PRO 전용|PRO 요금제|베타무료|PRO 체험/.test(gate), gate.slice(200, 320));
  await shot(f.page, 's4_pro_gate');

  /* ── PRO 베타 체험 켜기 → 잠금 해제 ─────────────────────── */
  const proOn = f.page.getByRole('button', { name: /베타 무료 PRO 체험 켜기/ });
  if (await proOn.isVisible().catch(() => false)) {
    await proOn.click();
    await f.page.waitForTimeout(1800);
  }
  await f.page.getByRole('button', { name: /PDF·ZIP 저장/ }).click().catch(() => undefined);
  await f.page.waitForTimeout(2200);
  const afterPro = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  const proToast = /PRO: 장소별 PDF|준비했어요/.test(afterPro);
  const stillGated = /PRO 요금제/.test(afterPro) && (await f.page.getByRole('dialog').count()) > 0;
  rec.record('PRO 체험 · 포토북 PDF 잠금 해제', proToast || !stillGated, proToast ? 'PRO 안내 토스트' : `게이트 재표시=${stillGated}`);
  const photobookAfter = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('PRO 체험 · 사진 한도 표기가 무제한으로', /무제한/.test(photobookAfter), photobookAfter.match(/[^ ]*무제한[^ ]*/)?.[0] ?? '');
  await shot(f.page, 's4_pro_on');

  /* ── 플랜 B ────────────────────────────────────────────── */
  await f.page.getByTestId('plan-subtab-timeline').click();
  await f.page.waitForTimeout(1200);
  const planB = f.page.getByRole('button', { name: /플랜 B/ }).first();
  if (await planB.count()) {
    await planB.click();
    await f.page.waitForTimeout(2000);
    const bBody = (await f.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const hasOptions = /비가|웨이팅|휴무|대체|대안/.test(bBody);
    rec.record('플랜 B · 현장 대체안 시트 열림', (await f.page.getByRole('dialog').count()) > 0 && hasOptions, bBody.slice(200, 320));
    await shot(f.page, 's4_plan_b');
    await f.page.keyboard.press('Escape');
    await f.page.waitForTimeout(600);
  } else {
    rec.skip('플랜 B', '장소 카드에 플랜 B 버튼 없음');
  }

  /* ── 공유 링크: 비로그인 열람 → 참여 ────────────────────── */
  const link = await shareLinkOf(f.page);
  rec.record('공유 링크 생성', /#\/s\//.test(link), link);
  const guestCtx = await newContext(browser, rec);
  const g = await guestCtx.newPage();
  await g.goto(link, { waitUntil: 'domcontentloaded' });
  const shareReady = await g.getByTestId('share-accept-cta').waitFor({ timeout: 35000 }).then(() => true).catch(() => false);
  const shareBody = (await g.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('비로그인 · 공유 페이지 열람', /공유된 일정/.test(shareBody), shareBody.slice(0, 80));
  rec.record('비로그인 · 참여 폼 노출', shareReady, '');
  if (shareReady) {
    const joinName = `게스트참여${RUN}`;
    const nickInput = g.getByTestId('share-nickname');
    if (await nickInput.count()) await nickInput.fill(joinName);
    await g.getByTestId('share-accept-cta').click();
    const joined = await g.waitForURL(/#\/plan\//, { timeout: 35000 }).then(() => true).catch(() => false);
    await g.waitForTimeout(2000);
    rec.record('비로그인 → 닉네임 한 줄로 일정 참여', joined, joinName);
    const gToken = await tokenOf(g);
    accounts.push({ role: 'guest', id: idOf(gToken) });
    await shot(g, 's4_share_join');
  }
  await guestCtx.close();

  const members = await apiGet(env.url, env.key, f.token, `plan_members?select=name,role&plan_id=eq.${planId}`);
  rec.record('서버 · AI 일정 + 참여자 저장', Array.isArray(members) && members.length >= 1, JSON.stringify(members));

  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s4-plans.json'), JSON.stringify({ planId, link }, null, 1));
} catch (error) {
  console.error('S4 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S4 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  writeAccountLedger('s4', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
