/**
 * v23.29 — 2026-12-13 17:00 회차 UX 수정 검증(390×844, 데모 빌드).
 *
 *   ① 첫 진입 Apple 아이콘이 연회색 배경에서 보이는가(대비)
 *   ② 환율 칩이 오른쪽 페이드에 잘리지 않는가(`¥ 100 = 822원`)
 *   ③ 상단 200px 안 도시명 반복(오사카) 2회 이하
 *   ④ 구간 화살표(route-go)가 카드 '길 찾기'와 겹치지 않는가 + 지도 버튼 문구
 *   ⑤ 동선 지도 1번 핀이 지도 안에 들어오는가(fitBounds 여백)
 *   ⑥ N빵 정산 탭에서 날씨·현지 시각 칩 숨김
 *   ⑦ 페이월 문구 모순 제거·iOS 안내·'패스 복원' 명칭
 *   ⑧ 이름 없는 게스트(`게스트8983`)가 정산에 '이름 미정'으로 보이는가
 *   npm run build:demo && node scripts/v2329-eval-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2329');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4179').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4179, strictPort: true }, logLevel: 'warn' });
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  if (!/IntersectionObserver/.test(String(e))) errors.push(String(e).slice(0, 160));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(200);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};
/** 상대 휘도 → 대비비(WCAG) */
const contrastFn = `(a, b) => {
  const lum = (rgb) => {
    const [r, g, bl] = rgb;
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl);
  };
  const la = lum(a), lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}`;

try {
  // ① 첫 진입 — Apple 아이콘 대비
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(800);
  const iconCheck = await page.evaluate((contrastSrc) => {
    const contrast = eval(contrastSrc);
    const btn = [...document.querySelectorAll('[data-provider-ready]')].find((el) => /Apple/.test(el.innerText));
    if (!btn) return null;
    const svg = btn.querySelector('svg');
    const pathEl = svg?.querySelector('path');
    const svgColor = getComputedStyle(svg).color;
    const opacity = Number(getComputedStyle(svg.parentElement).opacity);
    const parse = (s) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    // 아이콘 실효 색 = 아이콘 색 × 부모 투명도(배경과 섞임)
    const fg = parse(svgColor);
    const bg = parse(getComputedStyle(btn).backgroundColor);
    const mixed = fg.map((v, i) => Math.round(v * opacity + bg[i] * (1 - opacity)));
    return {
      fill: pathEl?.getAttribute('fill'),
      iconColor: svgColor,
      opacity,
      bg: getComputedStyle(btn).backgroundColor,
      ratio: Number(contrast(mixed, bg).toFixed(2)),
      size: `${Math.round(svg.getBoundingClientRect().width)}×${Math.round(svg.getBoundingClientRect().height)}`,
    };
  }, contrastFn);
  record('1 Apple 아이콘이 배경과 구분됨(대비 3:1 이상)', Boolean(iconCheck && iconCheck.ratio >= 3), JSON.stringify(iconCheck));
  await shot('01-first-entry');

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(2400);

  // ②③ 타임라인 칩 — 환율 칩 잘림 · 도시명 반복
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(1200);
  const rate = await page.evaluate(() => {
    const chip = document.querySelector('[data-testid="travelbar-rate"]');
    const fade = document.querySelector('[data-testid="travelbar-fade"]');
    const row = document.querySelector('[data-testid="travelbar-row"]');
    if (!chip) return null;
    const c = chip.getBoundingClientRect();
    const f = fade?.getBoundingClientRect();
    // 글자(‘원’)가 페이드에 걸리지 않는지 — 칩 버튼 끝에는 계산기 아이콘이 붙어 있다.
    let textRight = null;
    const walker = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      for (const rect of range.getClientRects()) textRight = Math.max(textRight ?? 0, Math.round(rect.right));
    }
    return {
      text: chip.innerText.replace(/\n/g, ' ').trim(),
      right: Math.round(c.right),
      textRight,
      fadeLeft: f ? Math.round(f.left) : null,
      fadeWidth: f ? Math.round(f.width) : 0,
      overflow: row ? row.scrollWidth - row.clientWidth : 0,
    };
  });
  record(
    '2 환율 칩 문구가 짧고 페이드 밖에서 끝남',
    Boolean(rate && /^\S+ \d+ = [\d,]+원/.test(rate.text) && (rate.fadeLeft === null || (rate.textRight ?? 0) <= rate.fadeLeft)),
    JSON.stringify(rate),
  );
  const cityCount = await page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const range = document.createRange();
      range.selectNodeContents(node);
      // 한 텍스트 노드가 여러 줄로 쪼개져도 한 번만 센다(줄바꿈 rect 중복 제거).
      const rects = [...range.getClientRects()].filter((r) => r.top < 200 && r.bottom > 0);
      if (rects.length > 0 && /오사카/.test(node.textContent ?? '')) {
        const hits = ((node.textContent ?? '').match(/오사카/g) ?? []).length;
        out.push({ top: Math.round(rects[0].top), text: (node.textContent ?? '').trim().slice(0, 40), hits });
      }
    }
    return { rows: out, total: out.reduce((n, r) => n + r.hits, 0) };
  });
  record('3 상단 200px 안 도시명 반복 2회 이하', cityCount.total <= 2, JSON.stringify(cityCount));
  await shot('02-timeline-top');

  // ④ 구간 화살표·지도 버튼 문구
  const routeGo = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="route-go"]');
    return el
      ? {
          text: el.innerText.replace(/\n/g, '').trim(),
          aria: el.getAttribute('aria-label'),
          box: `${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`,
        }
      : null;
  });
  record('4 구간 칩은 글자 없이 화살표만(카드 길 찾기와 중복 없음)', Boolean(routeGo && routeGo.text === '›'), JSON.stringify(routeGo));
  const mapAdd = await page.getByTestId('map-add-place').innerText().catch(() => '');
  record('5 지도 버튼 문구가 의미를 드러냄(지도에서 추가)', /지도에서 추가/.test(mapAdd), mapAdd.trim());

  // ⑤ 동선 지도 핀이 지도 안에
  await page.getByTestId('map-add-place').scrollIntoViewIfNeeded().catch(() => undefined);
  await wait(600);
  const pins = await page.evaluate(() => {
    const box = document.querySelector('[data-map-scope]')?.getBoundingClientRect();
    const marks = [...document.querySelectorAll('.mp-pin')].map((el) => {
      const r = el.getBoundingClientRect();
      return { label: el.innerText.trim().slice(0, 4), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    });
    return {
      map: box ? { top: Math.round(box.top), bottom: Math.round(box.bottom), left: Math.round(box.left), right: Math.round(box.right) } : null,
      marks,
    };
  });
  const inside = pins.map && pins.marks.length > 0
    ? pins.marks.every((m) => m.top >= pins.map.top - 1 && m.bottom <= pins.map.bottom + 1 && m.left >= pins.map.left - 1 && m.right <= pins.map.right + 1)
    : null;
  record('6 동선 지도 핀이 모두 지도 안에 들어옴', inside === true, JSON.stringify(pins).slice(0, 400));
  await shot('03-route-map');

  // ⑥⑦ 정산 탭 — 날씨 칩 숨김·이름 미정 표시
  await page.getByTestId('plan-subtab-split').click();
  await wait(900);
  const travelbarOnSplit = await page.getByTestId('travelbar').count();
  record('7 N빵 정산 탭에서 날씨·현지 시각 칩 숨김', travelbarOnSplit === 0, `travelbar ${travelbarOnSplit}개`);
  await page.getByTestId('split-member-add').click();
  await wait(500);
  await page.getByTestId('split-member-name').fill('게스트8983');
  await page.getByTestId('split-member-add-save').click();
  await wait(1000);
  const chips = await page.getByTestId('split-member-chip').allInnerTexts();
  record('8 이름 없는 게스트가 정산에 이름 미정으로 보임', chips.some((c) => /이름 미정/.test(c)) && !chips.some((c) => /게스트8983/.test(c)), chips.join(' / '));
  const hint = await page.getByTestId('split-unnamed-hint').innerText().catch(() => '');
  record('9 이름 미정 안내 문구 표시', /이름 미정/.test(hint), hint.slice(0, 80));
  await shot('04-split-unnamed');

  // ⑩ 페이월 — 모순 문구·iOS·패스 복원
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(800);
  await page.getByRole('button', { name: /팀 패스|Team Pass/ }).first().click();
  await wait(700);
  const modalText = await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].pop();
    return dialog ? dialog.innerText : '';
  });
  record('10 페이월: 팀 전체 해제 문구 없음', !/팀 전체 해제/.test(modalText), '');
  record('11 페이월: 베타는 기기 1대·정식 출시 후 일행 표현', /기기 1대/.test(modalText) && /일행 최대 10명/.test(modalText), '');
  record('12 페이월: 아이폰(사파리) 안내', /아이폰|iPhone/.test(modalText), '');
  record('13 페이월: 패스 복원 명칭', /패스 복원/.test(modalText) && !/구매 복원/.test(modalText), '');
  record(
    '14 페이월: 무료 한도 기준이 계정·일정으로 적히고 기기 기준은 베타 안내로',
    /계정당 2회/.test(modalText) && /일정당 3장/.test(modalText) && !/기기당/.test(modalText) && /베타에서는 무료 한도를 기기 기준으로/.test(modalText),
    '',
  );
  record('15 페이월: 기기 1대 베타 문구가 카드 안내에도 있음', /기기 1대/.test(modalText) && !/모두 해제돼요/.test(modalText), '');
  await shot('05-team-pass');

  // ⑥ 영수증 시트의 무료 한도 문구(이 일정 + 베타 기기 기준)
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(700);
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await page.getByTestId('plan-subtab-split').click();
  await wait(700);
  await page.getByTestId('receipt-scan-cta').click().catch(async () => {
    await page.getByText('영수증 1초 스캔').first().click();
  });
  await wait(700);
  const limitLine = await page.getByTestId('receipt-free-limit').innerText().catch(() => '');
  record('16 영수증 시트 한도 문구가 이 일정·베타 기기 기준', /이 일정 무료 스캔 .*베타: 기기 기준/.test(limitLine), limitLine.replace(/\n/g, ' ').slice(0, 80));
  await shot('06-receipt-limit');
} catch (error) {
  record('예외', false, String(error).slice(0, 300));
  await shot('99-error').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 1));
console.log(`\n==== ${results.filter((r) => r.ok).length}/${results.length} 통과 ====`);
if (errors.length) console.log('오류:', errors.slice(0, 3));
await browser.close();
if (server) await server.close();
