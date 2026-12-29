/**
 * v23.36 화면 검증 (데모, 390×844)
 *   ① 마이 버전 표기 0.8.36 (v23.36)
 *   ② 공유 링크를 비회원으로 열면 Day 동선 지도에 핀이 있다(예전엔 '지도에 0곳')
 *   ③ 공동보관함: 보드 초대·지도에서 추가·접기·지역 칩 32px 이상
 *   ④ 보관함에서 장소를 고르면 선택 바가 하단 탭 위에 고정되고 '이 일정에 담기'가 바로 보인다
 *   ⑤ 마이 언어·테마 칩 32px 이상 · 타임라인 시간 칩 32px
 *
 *   npm run build:demo && node scripts/v2336-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2336');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const newCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await newCtx();
const page = await ctx.newPage();
const shot = async (name, p = page) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(320); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const h = async (p, sel) => p.locator(sel).first().evaluate((el) => Math.round(el.getBoundingClientRect().height)).catch(() => -1);

async function guestSignIn() {
  for (let i = 0; i < 12; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1600); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); return; }
    if (await page.getByTestId('home-new-plan').count()) return;
    await page.waitForTimeout(800);
  }
}

let link = '';
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await guestSignIn();
  await page.getByTestId('home-new-plan').waitFor({ timeout: 12000 });

  // ① 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(900);
  const advToggle = page.getByTestId('me-advanced-toggle');
  if (await advToggle.count()) { await advToggle.click(); await page.waitForTimeout(500); }
  const meText = await page.evaluate(() => document.body.innerText);
  /* v23.37: 옛 회차 화면 검사는 버전 리터럴을 보지 않는다(표기 모양만) — 버전업마다 깨지지 않게. */
  record('① 마이 버전 표기(x.y.z (vN.NN))', /0\.8\.\d+ \(v23\.\d+\)/.test(meText), (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0]);
  await shot('c01-mypage');

  // ⑤ 마이 칩
  const langH = await h(page, '[data-testid="settings-lang-ko"]');
  const themeH = await h(page, '[data-testid="settings-theme-dark"]');
  record('⑤ 마이 언어·테마 칩 32px', langH >= 32 && themeH >= 32, `언어 ${langH} · 테마 ${themeH}`);
  const secColor = await page.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => /^언어 · Language$/.test(d.textContent?.trim() ?? ''));
    return el ? getComputedStyle(el).color : '';
  });
  const contrast = (rgb) => {
    const m = rgb.match(/rgb\((\d+), (\d+), (\d+)\)/);
    if (!m) return 0;
    const lum = [m[1], m[2], m[3]].map((v) => { const c = Number(v) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 1.05 / (0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2] + 0.05);
  };
  record('⑤ 마이 섹션 라벨 대비 4.5:1 이상', contrast(secColor) >= 4.5, `${secColor || '(없음)'} · ${contrast(secColor).toFixed(2)}:1`);

  // ② 공유 링크 → 비회원 열람
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1600);
  const timeH = await h(page, '[data-testid="item-time"]');
  record('⑤ 타임라인 시간 칩 32px', timeH >= 32, `${timeH}px`);

  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1500);
  link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  const trimBanner = await page.getByTestId('share-link-truncated-banner').count().catch(() => 0);
  await shot('c02-share-sheet');
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  if (link) {
    const gctx = await newCtx();
    const gp = await gctx.newPage();
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(2000);
    const mapInfo = await gp.evaluate(() => {
      const pinEls = document.querySelectorAll('.leaflet-marker-icon');
      const chip = [...document.querySelectorAll('span')].map((s) => s.textContent?.trim() ?? '').find((t) => /^직선 약 [\d,.]+km$/.test(t) || /^지도에 \d+곳$/.test(t)) ?? '';
      const missing = [...document.querySelectorAll('div,span')].map((s) => s.textContent?.trim() ?? '').find((t) => /^위치 미지정 \d+곳/.test(t)) ?? '';
      return { pins: pinEls.length, chip, missing };
    });
    const pins = mapInfo.pins;
    const mapChip = mapInfo.chip;
    await gp.getByTestId('share-route-map').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await gp.waitForTimeout(1200);
    await shot('c03-share-public-map', gp);
    record('② 공유 화면 동선 지도에 핀', pins > 0, `핀 ${pins}개 · ${mapChip || '칩 없음'} · ${mapInfo.missing} · 줄임 배너 ${trimBanner}`);
    await gctx.close();
  } else record('② 공유 화면 동선 지도에 핀', false, '공유 링크를 얻지 못함');

  // ③④ 공동보관함
  await page.getByRole('button', { name: /공동보관함/ }).first().click();
  await page.waitForTimeout(1600);
  await shot('c04-stash');
  const inviteH = await h(page, '[data-testid="stash-invite-open"]');
  const addMapH = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((el) => /지도에서 추가/.test(el.textContent ?? ''));
    return b ? Math.round(b.getBoundingClientRect().height) : -1;
  });
  const hideH = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((el) => /^(접기|지도 열기)$/.test((el.textContent ?? '').trim()));
    return b ? Math.round(b.getBoundingClientRect().height) : -1;
  });
  const regionH = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((el) => /^전체$/.test((el.textContent ?? '').trim()));
    return b ? Math.round(b.getBoundingClientRect().height) : -1;
  });
  record('③ 보관함 버튼·칩 32px', inviteH >= 32 && addMapH >= 32 && hideH >= 32 && regionH >= 32, `초대 ${inviteH} · 지도추가 ${addMapH} · 접기 ${hideH} · 지역 ${regionH}`);

  const firstSelect = page.getByTestId('stash-select').first();
  if (await firstSelect.count()) {
    await firstSelect.click();
    await page.waitForTimeout(700);
    const geo = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="stash-add-to-plan"]');
      if (!bar) return null;
      const barBox = bar.getBoundingClientRect();
      const nav = document.querySelector('nav');
      const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
      return { barTop: Math.round(barBox.top), barBottom: Math.round(barBox.bottom), navTop: Math.round(navTop), inView: barBox.top >= 0 && barBox.bottom <= navTop + 1, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    await shot('c05-stash-selected');
    record('④ 선택 바가 하단 탭 위에 고정', Boolean(geo) && geo.inView, JSON.stringify(geo));
    await firstSelect.click().catch(() => undefined);
  } else record('④ 선택 바가 하단 탭 위에 고정', false, '보관함에 장소가 없다');
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 300));
  await shot('c99-fail').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.36 화면 ${results.length - failed}/${results.length} ====`);
await browser.close();
if (server) await server.close();
process.exit(failed ? 1 : 0);
