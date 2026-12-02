/**
 * v18 프로브 — 라이브 앱의 현재 화면·버튼 구조를 확인한다(수정 없음).
 *   node scripts/v18-probe.mjs
 */
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, newContext, persona, createPlan, addPlaceByMap, shot, BASE } from './qa-v99-lib.mjs';

const ROOT = '/workspace/work/moaplan';
const RUN = String(Date.now()).slice(-5);
const out = [];
const log = (...a) => { out.push(a.join(' ')); console.log(...a); };

const browser = await launch();
const rec = { consoleErrors: [] };
const acct = await persona(browser, rec, { name: `프로브${RUN}`, handle: `prb${RUN}` });
const page = acct.page;
try {
  log('signed in', Boolean(acct.token), acct.profile);
  const planId = await createPlan(page, { title: `프로브 여행 ${RUN}`, days: 2, destination: '오사카', startOffset: 3 });
  log('plan', planId, page.url());
  await addPlaceByMap(page, '도톤보리');
  await page.waitForTimeout(1500);
  log('--- plan body ---');
  log((await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 1500));
  log('--- testids ---');
  const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')).filter((v, i, a) => a.indexOf(v) === i));
  log(ids.join(', '));
  await shot(page, '00_probe');
} catch (e) {
  log('ERR', String(e).slice(0, 400));
} finally {
  writeFileSync(path.join(ROOT, 'qa-results', 'v18-probe.txt'), out.join('\n'));
  await acct.ctx.close().catch(() => {});
  await browser.close().catch(() => {});
}
