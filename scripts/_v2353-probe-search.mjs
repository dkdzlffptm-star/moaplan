/**
 * v23.53 진단 — 라이브(Vercel) 실서버 게스트에서 장소 검색이 왜 20초 뒤 0건이 되는지 관찰.
 *   node scripts/_v2353-probe-search.mjs
 * 게스트 세션은 qa-results/_v2353-probe/guest-state.json 에 저장해 다음 실행에서 재사용한다(가입 한도 절약).
 * 정리: node scripts/_v2353-probe-search.mjs --cleanup
 *
 * v23.55 ⑤ — 게스트 정리 누수 막음.
 *   · --cleanup 뒤에는 저장해 둔 세션 파일(guest-state.json)을 지운다. 예전에는 지운 계정의 토큰이 남아,
 *     다음 실행이 죽은 세션으로 로그인 화면에 떨어져 **새 익명 계정을 또 만들었다**.
 *   · 진단 실행이 끝나면(성공·실패 무관) 그 게스트를 스스로 지운다 — 예전에는 --cleanup 을 따로 불러야 했다.
 */
import { chromium } from 'playwright';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const OUT = path.join(ROOT, 'qa-results', '_v2353-probe');
mkdirSync(OUT, { recursive: true });
const STATE = path.join(OUT, 'guest-state.json');
const envText = readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const ANON = env('VITE_SUPABASE_ANON_KEY');

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  ...(existsSync(STATE) ? { storageState: STATE } : {}),
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
    localStorage.setItem('moaplan.guide.v1', 'done');
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const log = [];
const netLog = [];
p.on('console', (m) => {
  const t = m.text();
  if (/kakao|resolve|photon|nominatim|검색|error|401|403|CORS/i.test(t)) log.push({ type: 'console', msg: t.slice(0, 300) });
});
p.on('request', (req) => {
  const u = req.url();
  if (/resolve-place-query|dapi\.kakao|photon\.komoot|nominatim|functions\/v1|openapi\.kakao/.test(u)) netLog.push({ phase: 'req', url: u.slice(0, 200), at: Date.now() });
});
p.on('requestfailed', (req) => {
  const u = req.url();
  if (/resolve-place-query|dapi\.kakao|photon\.komoot|nominatim|functions\/v1|openapi\.kakao/.test(u)) netLog.push({ phase: 'fail', url: u.slice(0, 200), err: req.failure()?.errorText });
});
p.on('response', async (res) => {
  const u = res.url();
  if (/resolve-place-query|dapi\.kakao|photon\.komoot|nominatim|functions\/v1|openapi\.kakao/.test(u)) {
    let body = '';
    try { body = (await res.text()).slice(0, 240); } catch { /* ignore */ }
    netLog.push({ phase: 'res', status: res.status(), url: u.slice(0, 200), body });
  }
});
p.on('pageerror', (e) => log.push({ type: 'pageerror', msg: String(e).slice(0, 300) }));

const readToken = () => p.evaluate(() => {
  for (const key of Object.keys(localStorage)) {
    if (!key.includes('auth-token')) continue;
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? '{}');
      const found = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
      if (found) return found;
    } catch { /* ignore */ }
  }
  return null;
});

const closeOverlays = async () => {
  for (let i = 0; i < 4; i += 1) {
    const overlay = await p.evaluate(() => {
      const el = document.querySelector('div.fixed.inset-0.z-\\[900\\], div[class*="z-[9"], div[class*="z-[1"]');
      const blocker = [...document.querySelectorAll('div')].find((d) => /fixed inset-0/.test(d.className) && d.getBoundingClientRect().height > 700);
      return blocker ? (blocker.textContent ?? '').replace(/\s+/g, ' ').slice(0, 160) : '';
    });
    if (!overlay) return;
    const named = p.getByTestId('nickname-name');
    if (await named.count()) {
      await named.fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
      continue;
    }
    for (const label of ['나중에', '닫기', '건너뛰기', '확인', '취소']) {
      const btn = p.getByRole('button', { name: label }).first();
      if (await btn.count()) {
        await btn.click({ timeout: 3000 }).catch(() => undefined);
        await p.waitForTimeout(900);
        break;
      }
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
    const again = await p.evaluate(() => [...document.querySelectorAll('div')].some((d) => /fixed inset-0/.test(d.className) && d.getBoundingClientRect().height > 700));
    if (!again) return;
  }
};

await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
if (await p.getByText('로그인 없이 둘러보기').count()) {
  await p.getByText('로그인 없이 둘러보기').first().click();
  await p.waitForTimeout(7000);
}
await closeOverlays();
await ctx.storageState({ path: STATE });
const token = await readToken();
console.log('guest token?', Boolean(token));

if (process.argv.includes('--cleanup')) {
  let status = null;
  if (token) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch((e) => ({ status: String(e) }));
    status = res.status;
  }
  console.log('cleanup status:', status);
  if (status === 204) rmSync(STATE, { force: true });
  await browser.close();
  process.exit(0);
}

// 일정 카드 열기
if (!(await p.getByTestId('timeline-add-place').count())) {
  const card = p.getByTestId('plan-card').first();
  if (await card.count()) {
    await card.click({ timeout: 6000 }).catch((e) => console.log('card click:', String(e).slice(0, 100)));
    await p.waitForTimeout(3200);
    await closeOverlays();
  }
}
console.log('URL after open plan:', p.url(), 'addPlace=', await p.getByTestId('timeline-add-place').count());

const kakaoState = await p.evaluate(() => ({ hasKakao: Boolean(window.kakao), hasServices: Boolean(window.kakao?.maps?.services) }));
console.log('kakaoState:', kakaoState);

const addBtn = p.getByTestId('timeline-add-place');
await addBtn.first().click({ timeout: 8000 }).catch((e) => console.log('add-place click failed:', String(e).slice(0, 120)));
await p.waitForTimeout(1600);
console.log('search sheet?', await p.getByTestId('place-search-context').count());
if (!(await p.getByTestId('place-search-context').count())) {
  console.log('AFTER ADD-PLACE BODY:', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(-700));
  await p.screenshot({ path: path.join(OUT, 'after-add-place_390x844.png') });
  const sheet = p.getByTestId('timeline-add-memo');
  console.log('memo btn?', await sheet.count());
}

const tSearch = Date.now();
await p.locator('input.input').first().fill('성수 카페', { timeout: 8000 }).catch((e) => console.log('fill failed:', String(e).slice(0, 100)));
let firstRowsAt = null;
let rowsSeen = 0;
for (let i = 0; i < 44; i += 1) {
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => ({
    rows: document.querySelectorAll('[data-testid="place-remote-result"], [data-testid="place-recommended-result"]').length,
    text: (document.querySelector('[data-testid="place-search-context"]')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 160),
  }));
  if (state.rows > 0 && firstRowsAt === null) { firstRowsAt = Date.now() - tSearch; rowsSeen = state.rows; }
  if (i % 6 === 0) console.log(`t+${Date.now() - tSearch}ms rows=${state.rows} · ${state.text.slice(0, 80)}`);
  if (firstRowsAt !== null && i > 30) break;
}
const final = await p.evaluate(() => ({
  rows: document.querySelectorAll('[data-testid="place-remote-result"], [data-testid="place-recommended-result"]').length,
  names: [...document.querySelectorAll('[data-testid="place-remote-result"], [data-testid="place-recommended-result"]')].slice(0, 8).map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 60)),
  note: (document.querySelector('[data-testid="place-search-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  body: (document.querySelector('[data-testid="place-search-context"]')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 260),
}));
await p.screenshot({ path: path.join(OUT, 'search-probe_390x844.png') });
await ctx.storageState({ path: STATE });

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ base: BASE, kakaoState, firstRowsAt, rowsSeen, final, netLog, log }, null, 2));
console.log(JSON.stringify({ kakaoState, firstRowsAt, rowsSeen, final }, null, 2));
console.log('--- net ---');
for (const n of netLog) console.log(n.phase, n.status ?? '', n.err ?? '', n.url, n.body ? String(n.body).slice(0, 140) : '');
console.log('--- console ---');
for (const l of log) console.log(l.type, l.msg);
/* v23.55 ⑤ — 진단이 끝나면 게스트를 스스로 지우고 세션 파일도 지운다(누수 방지). */
try {
  const endToken = token ?? (await readToken());
  if (endToken) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ANON, Authorization: `Bearer ${endToken}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    console.log('auto cleanup status:', res.status);
    if (res.status === 204) rmSync(STATE, { force: true });
  }
} catch (error) {
  console.log('auto cleanup failed:', String(error).slice(0, 160));
}
await browser.close();
