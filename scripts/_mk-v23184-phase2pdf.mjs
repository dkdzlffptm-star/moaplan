import { chromium } from 'playwright';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const DIR = path.join(ROOT, 'qa-results/v23184-live-1x-jpg');
const files = readdirSync(DIR).filter((f) => /^(1[1-9]|20)-/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
if (files.length !== 10) throw new Error('need 10 files, got ' + files.length);
const pages = files.map((f) => {
  const b64 = readFileSync(path.join(DIR, f)).toString('base64');
  return `<div class="page"><div class="cap">${f}</div><img src="data:image/jpeg;base64,${b64}"></div>`;
}).join('');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: 500px 1000px; margin: 0 }
body { margin: 0; font-family: sans-serif }
.page { width: 500px; height: 1000px; page-break-after: always; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 4px; padding: 8px; box-sizing: border-box }
.cap { font-size: 12px; font-weight: 700 }
img { width: 480px; height: auto; }
</style></head><body>${pages}</body></html>`;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
const out = path.join(ROOT, 'qa-results/.v23184_phase2_images.pdf');
await page.pdf({ path: out, width: '500px', height: '1000px', printBackground: true, margin: { top: '0', bottom: '0', left: '0', right: '0' } });
console.log('pdf', out, files.join(', '));
await browser.close();
