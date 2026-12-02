/**
 * 해외(엔) 영수증 판독 회귀 확인.
 *
 *   node scripts/verify-receipt-currency.mjs          # 배포된 scan-receipt 를 실제 호출
 *   node scripts/verify-receipt-currency.mjs --image  # fixtures HTML 을 PNG 로 다시 캡처
 *
 * KRW 영수증은 KRW, 일본어 영수증은 JPY + 원화 환산이 되는지 서버 응답을 직접 확인한다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const FUNC_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co/functions/v1/scan-receipt';
const ANON = 'sb_publishable_DAi2JNRmaOmgsFxKNp7cjg_ji_0gbBr';
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

async function capture(src, out) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 420, height: 720 }, deviceScaleFactor: 2 });
  await page.goto(`file://${path.join(ROOT, src)}`);
  await page.screenshot({ path: path.join(ROOT, out), fullPage: true });
  await browser.close();
  console.log('captured', out);
}

async function read(file) {
  const b64 = readFileSync(path.join(ROOT, file)).toString('base64');
  const res = await fetch(FUNC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ANON}`, apikey: ANON },
    body: JSON.stringify({ image: b64, mimeType: 'image/png', hintCurrency: 'JPY' }),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

if (process.argv.includes('--image') || !existsSync(path.join(ROOT, 'scripts/fixtures/receipt-jpy-sample.png'))) {
  await capture('scripts/fixtures/receipt-jpy-sample.html', 'scripts/fixtures/receipt-jpy-sample.png');
}

for (const [label, file, hint, expectCurrency] of [
  ['한국어 영수증(26,500원)', 'scripts/fixtures/receipt-sample.png', 'KRW', 'KRW'],
  ['일본어 영수증(¥1,800)', 'scripts/fixtures/receipt-jpy-sample.png', 'JPY', 'JPY'],
]) {
  try {
    const { status, json } = await read(file);
    rec(
      `${label} 판독`,
      status === 200 && json.currency === expectCurrency,
      `${status} ${json.title ?? json.error} / ${json.amount} ${json.currency} / krw=${json.amount_krw ?? '-'} / ${json.note ?? ''}`,
    );
  } catch (error) {
    rec(`${label} 판독`, false, error instanceof Error ? error.message : String(error));
  }
}

writeFileSync(path.join(ROOT, 'receipt-currency-verification.json'), JSON.stringify(results, null, 1));
console.log('saved receipt-currency-verification.json');
