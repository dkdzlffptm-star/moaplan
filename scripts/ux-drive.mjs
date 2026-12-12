/**
 * 실사용자 UX 점검용 브라우저 실행기 (390×844, 라이브).
 *
 * 사람이 폰에서 하듯 화면을 한 단계씩 눌러 보기 위한 얇은 도구다.
 * 단계 목록은 JSON 파일로 받고, 각 단계마다 스크린샷과 '화면 모델'(보이는 글자 +
 * 누를 수 있는 요소의 위치·크기)을 남긴다. 코드 수정·배포는 하지 않는다.
 *
 * 사용: node scripts/ux-drive.mjs qa-results/ux-review/steps-01.json
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results/ux-review');
const STATE = path.join(OUT, 'state.json');
mkdirSync(OUT, { recursive: true });

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
  process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}

const stepsFile = process.argv[2];
const steps = JSON.parse(readFileSync(stepsFile, 'utf8'));
const opts = steps.opts ?? {};
const prefix = steps.prefix ?? path.basename(stepsFile, '.json');

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  acceptDownloads: true,
  userAgent: MOBILE_UA,
  ...(opts.fresh ? {} : existsSync(STATE) ? { storageState: STATE } : {}),
});
if (opts.tourOptOut) {
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {}
  });
}
const log = { console: [], pageerror: [], http: [], popups: [], downloads: [] };
ctx.on('page', (p) => {
  p.on('console', (m) => m.type() === 'error' && log.console.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => log.pageerror.push(String(e).slice(0, 300)));
});
const page = await ctx.newPage();
page.on('console', (m) => m.type() === 'error' && log.console.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => log.pageerror.push(String(e).slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.http.push(`${r.status()} ${r.url().slice(0, 160)}`));
page.on('popup', async (p) => {
  await p.waitForLoadState('domcontentloaded').catch(() => {});
  log.popups.push({ url: p.url() });
  await p.close().catch(() => {});
});
page.on('download', async (d) => {
  const target = path.join(OUT, `${prefix}_dl_${d.suggestedFilename()}`);
  await d.saveAs(target).catch(() => {});
  log.downloads.push(target);
});

async function elements() {
  return page.evaluate(() => {
    const out = [];
    const seen = new Set();
    const nodes = document.querySelectorAll(
      'button,a,input,textarea,select,[role="button"],[role="tab"],[tabindex],summary,label,svg,[data-testid]',
    );
    for (const el of nodes) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) continue;
      if (r.bottom < -10 || r.top > window.innerHeight + 10) continue;
      const text = (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('title') || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 90);
      const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)},${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        t: el.tagName.toLowerCase(),
        r: el.getAttribute('role') || '',
        testid: el.getAttribute('data-testid') || '',
        text,
        box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        tag: text ? undefined : el.getAttribute('class')?.slice(0, 60),
      });
    }
    return out.sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0]);
  });
}

const T0 = Date.now();

async function snapshot(name) {
  const body = (await page.locator('body').innerText().catch(() => '')).replace(/\n{3,}/g, '\n\n');
  writeFileSync(path.join(OUT, `${prefix}_${name}.txt`), body);
  writeFileSync(
    path.join(OUT, `${prefix}_${name}.elements.json`),
    JSON.stringify({ url: page.url(), at: new Date().toISOString(), ms: Date.now() - T0, elements: await elements() }, null, 1),
  );
  await page.screenshot({ path: path.join(OUT, `${prefix}_${name}.png`), fullPage: false, timeout: 20000 }).catch(() => {});
  console.log(`\n===== [${name}] +${Date.now() - T0}ms ${page.url()}\n${body.slice(0, opts.bodyChars ?? 1800)}`);
}

async function tapText(text, nth = 0, exact = false) {
  const loc = exact
    ? page.getByText(text, { exact: true })
    : page.getByText(text, { exact: false });
  const n = await loc.count();
  if (!n) throw new Error(`no element with text: ${text}`);
  const el = loc.nth(Math.min(nth, n - 1));
  await el.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  await el.click({ timeout: 8000 });
  await page.waitForTimeout(opts.tapWait ?? 600);
}

async function tapAt(x, y) {
  await page.mouse.click(x, y);
  await page.waitForTimeout(opts.tapWait ?? 600);
}

for (const [i, s] of steps.steps.entries()) {
  const label = s.label || `${String(i + 1).padStart(2, '0')}-${s.action}`;
  try {
    switch (s.action) {
      case 'goto':
        await page.goto(s.url.startsWith('http') ? s.url : `${BASE}${s.url}`, { waitUntil: s.waitUntil ?? 'domcontentloaded' });
        await page.waitForTimeout(s.wait ?? 2500);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'click':
      case 'tapText':
        await tapText(s.text, s.nth ?? 0, s.exact ?? false);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'role':
        await page.getByRole(s.role, { name: s.name }).first().click({ timeout: 10000 });
        await page.waitForTimeout(s.wait ?? 600);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'sel':
        await page.locator(s.sel).nth(s.nth ?? 0).click({ timeout: 10000 });
        await page.waitForTimeout(s.wait ?? 600);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'at':
        await tapAt(s.x, s.y);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'fill':
        await page.getByPlaceholder(s.ph).first().fill(s.text);
        await page.waitForTimeout(s.wait ?? 500);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'type':
        await page.getByPlaceholder(s.ph).first().click();
        await page.keyboard.type(s.text, { delay: s.delay ?? 90 });
        await page.waitForTimeout(s.wait ?? 500);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'press':
        await page.keyboard.press(s.key);
        await page.waitForTimeout(s.wait ?? 600);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'scroll':
        if (s.text) {
          await page.getByText(s.text, { exact: false }).first().scrollIntoViewIfNeeded({ timeout: 6000 }).catch(() => {});
        } else {
          await page.mouse.move(s.x ?? 195, s.y ?? 500);
          await page.mouse.wheel(0, s.dy ?? 500);
        }
        await page.waitForTimeout(s.wait ?? 500);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'swipe': {
        const from = [s.x1 ?? 195, s.y1 ?? 700];
        const to = [s.x2 ?? 195, s.y2 ?? 250];
        await page.mouse.move(from[0], from[1]);
        await page.mouse.down();
        for (let k = 1; k <= 12; k += 1) {
          await page.mouse.move(from[0] + ((to[0] - from[0]) * k) / 12, from[1] + ((to[1] - from[1]) * k) / 12);
          await page.waitForTimeout(16);
        }
        await page.mouse.up();
        await page.waitForTimeout(s.wait ?? 700);
        if (s.shot !== false) await snapshot(label);
        break;
      }
      case 'dragText': {
        const a = page.getByText(s.from, { exact: false }).first();
        const b = page.getByText(s.to, { exact: false }).first();
        const ba = await a.boundingBox();
        const bb = await b.boundingBox();
        if (!ba || !bb) throw new Error('drag target missing');
        await page.mouse.move(ba.x + ba.width / 2, ba.y + ba.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(250);
        for (let k = 1; k <= 14; k += 1) {
          await page.mouse.move(
            ba.x + ba.width / 2 + ((bb.x + bb.width / 2 - ba.x - ba.width / 2) * k) / 14,
            ba.y + ba.height / 2 + ((bb.y + bb.height / 2 - ba.y - ba.height / 2) * k) / 14,
          );
          await page.waitForTimeout(30);
        }
        await page.mouse.up();
        await page.waitForTimeout(s.wait ?? 800);
        if (s.shot !== false) await snapshot(label);
        break;
      }
      case 'eval': {
        const out = await page.evaluate(s.js);
        console.log(`EVAL ${label}:`, JSON.stringify(out).slice(0, 2500));
        if (s.shot) await snapshot(label);
        break;
      }
      case 'wait':
        await page.waitForTimeout(s.ms ?? 1000);
        if (s.shot) await snapshot(label);
        break;
      case 'waitText': {
        const ok = await page.getByText(s.text, { exact: false }).first().waitFor({ timeout: s.timeout ?? 20000 }).then(() => true).catch(() => false);
        console.log(`WAITTEXT ${label} ${s.text}: ${ok}`);
        if (s.shot !== false) await snapshot(label);
        break;
      }
      case 'shot':
        await snapshot(label);
        break;
      case 'back':
        await page.goBack();
        await page.waitForTimeout(s.wait ?? 1200);
        if (s.shot !== false) await snapshot(label);
        break;
      case 'saveState':
        await ctx.storageState({ path: s.path ? path.join(ROOT, s.path) : STATE });
        console.log('STATE SAVED');
        break;
      case 'token': {
        const t = await page.evaluate(() => {
          for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i) ?? '';
            if (!k.includes('auth-token')) continue;
            try {
              const v = JSON.parse(localStorage.getItem(k) ?? '{}');
              const tk = v?.access_token ?? v?.currentSession?.access_token;
              if (tk) return tk;
            } catch {}
          }
          return null;
        });
        writeFileSync(path.join(OUT, `${prefix}_token.txt`), t ?? '');
        console.log('TOKEN', t ? 'saved' : 'none');
        break;
      }
      default:
        console.log('unknown action', s.action);
    }
  } catch (e) {
    console.log(`STEP FAILED [${label}] ${s.action}: ${String(e).slice(0, 200)}`);
    await snapshot(`${label}-FAILED`);
    if (s.continueOnError === false) break;
  }
}

writeFileSync(path.join(OUT, `${prefix}_console.json`), JSON.stringify(log, null, 1));
console.log('\nCONSOLE ERRORS', log.console.length, JSON.stringify(log.console.slice(0, 8)));
console.log('HTTP', log.http.length, JSON.stringify(log.http.slice(0, 10)));
console.log('POPUPS', JSON.stringify(log.popups), 'DOWNLOADS', JSON.stringify(log.downloads));
// 세션은 saveState 단계에서만 저장한다(공유 링크를 익명으로 열어 본 실행이 주최자 세션을 덮지 않게).
await browser.close();
