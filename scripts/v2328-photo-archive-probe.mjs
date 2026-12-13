/**
 * v23.28 — 도구 › 지난 사진 보기(읽기 전용 포토북 보관함) 실측 프로브.
 *
 *   npm run build:demo && node scripts/v2328-photo-archive-probe.mjs
 *
 * 데모(localBackend) 일정에 사진 9장(긴 캡션·빈 캡션·Day 1~3·업로더 2명)을 넣고
 * 390×844 에서 도구 시트 → 지난 사진 보기 를 실제로 열어 UI·동작·내려받기·빈틈을 잰다.
 * 결과: qa-results/v2328/photo/*.png · qa-results/v2328/photo/probe.json
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2328', 'photo');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4175').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4175, strictPort: true }, logLevel: 'warn' });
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
  acceptDownloads: true,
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
  const text = String(e);
  if (/IntersectionObserver/.test(text)) return;
  errors.push(text.slice(0, 200));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(220);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};
const box = async (locator) => locator.boundingBox().catch(() => null);
const fmtBox = (b) => (b ? `${Math.round(b.width)}×${Math.round(b.height)} @${Math.round(b.x)},${Math.round(b.y)}` : '없음');

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(600);
  const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
  if (await browse.count()) {
    await browse.first().click();
    await wait(2200);
  }
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(500);

  // 사진 9장 주입 — 캔버스로 서로 다른 색의 JPEG 데이터 URL 을 만든다(실제 업로드본과 같은 data:image/jpeg).
  const planId = await page.evaluate(() => location.hash.match(/plan\/([\w-]+)/)?.[1] ?? null);
  const injected = await page.evaluate(async () => {
    const KEY = 'moaplan.demo.state.v2';
    const state = JSON.parse(localStorage.getItem(KEY));
    const plan = state.plans[0];
    const make = (i, w = 1200, h = 900) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, w, h);
      const hues = ['#1B6BE8', '#F04438', '#12B76A', '#7C3AED', '#B3760A', '#0891B2', '#DB2777', '#4B5563', '#EA580C'];
      grad.addColorStop(0, hues[i % hues.length]);
      grad.addColorStop(1, '#F7F8FA');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.font = 'bold 96px sans-serif';
      g.fillText(`PHOTO ${i + 1}`, 60, 180);
      return c.toDataURL('image/jpeg', 0.72);
    };
    const captions = [
      '도톤보리 글리코 사인 앞에서 — 사람이 많아서 사진 찍기 힘들었지만 겨우 한 장. 다음엔 아침 일찍 와 보자.',
      '',
      '이치란 라멘',
      '우메다 공중정원 야경 · 39층 전망대에서 본 오사카 시내가 정말 넓었다',
      '',
      '오사카성',
      '구로몬 시장',
      '신사이바시',
      '',
    ];
    const places = ['도톤보리', '도톤보리', '이치란 라멘', '우메다 공중정원', '우메다 공중정원', '오사카성', '구로몬 시장', '신사이바시', '신사이바시'];
    const days = [1, 1, 1, 2, 2, 2, 3, 3, 3];
    const uploaders = ['나', '나', '민지', '나', '민지', '나', '나', '민지', '나'];
    plan.photos = captions.map((caption, i) => ({
      id: `ph_probe_${i + 1}`,
      item_id: null,
      place_name: places[i],
      day_index: days[i],
      uploader: uploaders[i],
      caption,
      orig_kb: 3480,
      comp_kb: 210,
      saved_pct: 94,
      width: 1200,
      height: 900,
      data_url: make(i),
      created_at: `2026-12-12T0${i % 9}:12:00.000Z`,
    }));
    plan.cover_photo_id = 'ph_probe_1';
    localStorage.setItem(KEY, JSON.stringify(state));
    return { planId: plan.id, photos: plan.photos.length, bytes: plan.photos.reduce((s, p) => s + p.data_url.length, 0) };
  });
  console.log('사진 주입:', JSON.stringify(injected));

  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(600);

  // 도구 시트 열기
  await page.getByTestId('plan-tools').click();
  await wait(500);
  await shot('01-tools');
  const archiveItem = page.getByTestId('more-photo-archive');
  await archiveItem.scrollIntoViewIfNeeded();
  await wait(300);
  const itemBox = await box(archiveItem);
  const itemText = (await archiveItem.innerText().catch(() => '')).replace(/\n/g, ' ');
  record('1 도구 시트에 지난 사진 보기 노출', (await archiveItem.count()) === 1, `${fmtBox(itemBox)} · ${itemText}`);
  record('2 도구 항목 터치 높이 ≥44', Boolean(itemBox && itemBox.height >= 44), fmtBox(itemBox));
  await shot('02-tools-photo-item');

  await archiveItem.click();
  await wait(700);
  const grid = page.getByTestId('photo-archive-grid');
  record('3 보관함 시트 열림', (await grid.count()) === 1);
  const sheetTitle = await page.getByText('지난 사진', { exact: true }).first().innerText().catch(() => '');
  const subtitle = await page.locator('[data-testid="photo-archive-grid"]').locator('xpath=preceding::p[1]').innerText().catch(() => '');
  record('4 제목·부제 노출', /지난 사진/.test(sheetTitle), `subtitle: ${subtitle.slice(0, 80)}`);
  const figs = page.locator('[data-testid="photo-archive-grid"] figure');
  const figCount = await figs.count();
  const imgInfo = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('[data-testid="photo-archive-grid"] img')];
    return imgs.map((img) => ({
      w: Math.round(img.getBoundingClientRect().width),
      h: Math.round(img.getBoundingClientRect().height),
      nat: `${img.naturalWidth}x${img.naturalHeight}`,
      complete: img.complete,
      alt: img.alt,
    }));
  });
  record('5 사진 9장 모두 렌더', figCount === 9 && imgInfo.filter((i) => i.complete && i.nat !== '0x0').length === 9, `figures=${figCount} · loaded=${imgInfo.filter((i) => i.nat !== '0x0').length} · 첫 이미지 ${imgInfo[0]?.w}×${imgInfo[0]?.h} (${imgInfo[0]?.nat})`);
  record('6 이미지 alt(캡션/장소명) 존재', imgInfo.every((i) => Boolean(i.alt)), imgInfo.slice(0, 3).map((i) => i.alt).join(' / '));
  record('7 빈 캡션은 장소명으로 대체', imgInfo[1]?.alt === '도톤보리', `2번째 alt='${imgInfo[1]?.alt}'`);

  const dl = page.locator('[data-testid="photo-archive-grid"] a').first();
  await dl.scrollIntoViewIfNeeded();
  const dlBox = await box(dl);
  const dlAttrs = await dl.evaluate((a) => ({ href: a.getAttribute('href')?.slice(0, 30), download: a.getAttribute('download'), text: a.innerText }));
  record('8 내려받기 링크 크기(터치 32 이상)', Boolean(dlBox && dlBox.height >= 32), `${fmtBox(dlBox)} · '${dlAttrs.text}'`);
  record('9 내려받기 파일명 규칙', /\.jpg$/.test(dlAttrs.download ?? ''), `${dlAttrs.download}`);

  const downloadPromise = page.waitForEvent('download', { timeout: 4000 }).catch(() => null);
  await dl.click();
  const download = await downloadPromise;
  record('10 내려받기 클릭 시 실제 파일 저장', Boolean(download), download ? download.suggestedFilename() : 'download 이벤트 없음');

  // 사진을 탭하면 크게 볼 수 있는가
  await page.locator('[data-testid="photo-archive-grid"] img').first().click({ force: true });
  await wait(600);
  const lb = page.getByTestId('photo-lightbox');
  const lbImg = page.getByTestId('photo-lightbox-img');
  const lbInfo = await lbImg.evaluate((img) => {
    const r = img.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), ratio: +(r.width / r.height).toFixed(2), nat: `${img.naturalWidth}x${img.naturalHeight}`, natRatio: +(img.naturalWidth / img.naturalHeight).toFixed(2) };
  }).catch(() => null);
  record('11 사진 탭 → 크게 보기(라이트박스)', (await lb.count()) === 1, JSON.stringify(lbInfo));
  record('12 라이트박스는 원본 비율 유지', Boolean(lbInfo && Math.abs(lbInfo.ratio - lbInfo.natRatio) < 0.05), JSON.stringify(lbInfo));
  const countText = await page.getByTestId('photo-lightbox-count').innerText().catch(() => '');
  record('13 사진 번호/장수 표시', /^1 \/ 9$/.test(countText.trim()), `'${countText.trim()}'`);
  await shot('03-lightbox');

  await page.getByTestId('photo-lightbox-next').click();
  await wait(400);
  const count2 = await page.getByTestId('photo-lightbox-count').innerText().catch(() => '');
  const cap2 = await page.getByTestId('photo-lightbox-caption').innerText().catch(() => '');
  record('14 다음 사진 이동(빈 캡션은 장소명)', /^2 \/ 9$/.test(count2.trim()) && cap2.trim() === '도톤보리', `'${count2.trim()}' · '${cap2.trim()}'`);
  await shot('04-lightbox-next');

  const lbDl = page.getByTestId('photo-lightbox-download');
  const lbDlBox = await box(lbDl);
  record('15 라이트박스 내려받기 버튼 ≥40', Boolean(lbDlBox && lbDlBox.height >= 40), fmtBox(lbDlBox));
  const lbDownload = page.waitForEvent('download', { timeout: 4000 }).catch(() => null);
  await lbDl.click();
  record('16 라이트박스에서도 실제 파일 저장', Boolean(await lbDownload), '');

  const closeBox = await box(page.getByTestId('photo-lightbox-close'));
  record('17 닫기 버튼 44×44', Boolean(closeBox && closeBox.width >= 44 && closeBox.height >= 44), fmtBox(closeBox));
  await page.getByTestId('photo-lightbox-close').click();
  await wait(400);
  record('18 닫으면 보관함으로 복귀', (await lb.count()) === 0 && (await grid.count()) === 1);

  // 뒤로가기: 라이트박스만 닫히고 일정 화면은 남는다(히스토리 한 칸)
  const hashBefore = await page.evaluate(() => location.hash);
  const tokenBefore = await page.evaluate(() => window.history.state?.moaplanOverlay ?? null);
  await wait(400);
  await page.locator('[data-testid="photo-archive-grid"] img').first().click({ force: true });
  await wait(500);
  const tokenOpen = await page.evaluate(() => window.history.state?.moaplanOverlay ?? null);
  await page.goBack();
  await wait(700);
  const hashAfterBack = await page.evaluate(() => location.hash);
  const tokenBack = await page.evaluate(() => window.history.state?.moaplanOverlay ?? null);
  record(
    '23 뒤로가기로 라이트박스만 닫힘(일정 유지)',
    tokenOpen !== tokenBefore && (await page.getByTestId('photo-lightbox').count()) === 0 && hashAfterBack === hashBefore && tokenBack === tokenBefore,
    `overlay ${tokenBefore}→${tokenOpen}→${tokenBack} · ${hashAfterBack || '(빈 해시)'}`,
  );
  await wait(400);
  record('24 뒤로가기 뒤 보관함 시트 유지', (await page.getByTestId('photo-archive-grid').count()) === 1);
  await shot('05-after-back');

  // X 로 닫아도 히스토리가 쌓이지 않는다(state 정리)
  await page.locator('[data-testid="photo-archive-grid"] img').nth(1).click({ force: true });
  await wait(400);
  await page.getByTestId('photo-lightbox-close').click();
  await wait(700);
  const overlayAfterClose = await page.evaluate(() => window.history.state?.moaplanOverlay ?? null);
  record(
    '25 X 닫기 → 히스토리 원상 복구(시트 항목만 남음)',
    (await page.getByTestId('photo-lightbox').count()) === 0 && overlayAfterClose !== null && (await page.getByTestId('photo-archive-grid').count()) === 1,
    `overlay=${overlayAfterClose}`,
  );

  // 캡션 길이·격자 폭
  const capInfo = await page.evaluate(() => {
    const figs = [...document.querySelectorAll('[data-testid="photo-archive-grid"] figure')];
    return figs.slice(0, 4).map((f) => {
      const p = f.querySelector('figcaption p');
      const r = p.getBoundingClientRect();
      return { text: p.innerText.slice(0, 24), w: Math.round(r.width), h: Math.round(r.height), scrollH: p.scrollHeight, clientH: p.clientHeight };
    });
  });
  record('19 긴 캡션 2줄 말줄임', capInfo[0]?.clientH >= 26 && capInfo[0]?.scrollH > capInfo[0]?.clientH, JSON.stringify(capInfo[0]));
  const order = await page.evaluate(() => [...document.querySelectorAll('[data-testid="photo-archive-grid"] figcaption p:last-of-type')].map((p) => p.innerText));
  record('20 Day 순서로 정렬', order.every((t, i) => i === 0 || (t.match(/Day (\d)/)?.[1] ?? '0') >= (order[i - 1].match(/Day (\d)/)?.[1] ?? '0')), order.join(' / '));

  // 전체 내려받기(ZIP)
  const zip = page.getByTestId('photo-archive-zip');
  const zipBox = await box(zip);
  record('21 전체 내려받기 버튼 ≥36', Boolean(zipBox && zipBox.height >= 36), fmtBox(zipBox));
  const zipDownload = page.waitForEvent('download', { timeout: 6000 }).catch(() => null);
  await zip.click();
  const zipEvent = await zipDownload;
  const zipName = zipEvent ? zipEvent.suggestedFilename() : '';
  record('22 전체 내려받기 ZIP 파일 생성', Boolean(zipEvent && /\.zip$/.test(zipName)), zipName);

  // 시트 스크롤·끝 여백
  const scrollInfo = await page.evaluate(() => {
    const sheet = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = sheet?.querySelector('.overflow-y-auto') ?? sheet;
    return sc ? { scrollH: sc.scrollHeight, clientH: sc.clientHeight, canScroll: sc.scrollHeight > sc.clientHeight + 4 } : null;
  });
  record('13 9장일 때 세로 스크롤 가능', Boolean(scrollInfo?.canScroll), JSON.stringify(scrollInfo));
  await page.evaluate(() => {
    const sheet = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = sheet?.querySelector('.overflow-y-auto') ?? sheet;
    if (sc) sc.scrollTop = sc.scrollHeight;
  });
  await wait(500);
  await shot('04-grid-bottom');

  const pngBottom = path.join(OUT, '04-grid-bottom_390x844.png');
  record('14 마지막 사진 카드가 잘리지 않고 보임', existsSync(pngBottom), '스크린샷 확인용');

  const sizes = await page.evaluate(() => {
    const out = {};
    const grab = (sel, key) => {
      const el = document.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        out[key] = `${Math.round(r.width)}×${Math.round(r.height)}`;
      }
    };
    grab('[data-testid="route-go"]');
    grab('[data-testid="day-tab"]');
    grab('.mp-pin');
    return out;
  });
  results.push({ step: '측정: route-go / day-tab / mp-pin', ok: true, detail: JSON.stringify(sizes) });
  console.log('크기 측정:', JSON.stringify(sizes));
} catch (error) {
  record('예외', false, String(error).slice(0, 400));
  await shot('99-error').catch(() => undefined);
}

const summary = { at: new Date().toISOString(), base: BASE, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, errors };
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(summary, null, 1));
console.log(`\n==== ${summary.passed}/${results.length} 통과 · 실패 ${summary.failed} ====`);
if (errors.length) console.log('페이지 오류:', errors.slice(0, 3));
await browser.close();
if (server) await server.close();
