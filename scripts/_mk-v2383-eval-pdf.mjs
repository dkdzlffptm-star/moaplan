/** v23.83 평가 요청서(텍스트)를 Duck.ai 첨부용 PDF 로 렌더한다. */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const md = readFileSync(path.join(ROOT, '.v2383_eval_prompt.md'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
body{font-family:'Noto Sans KR',sans-serif;font-size:10.5pt;line-height:1.5;white-space:pre-wrap;padding:24px}
</style></head><body>${esc(md)}</body></html>`;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
const out = path.join('/workspace/downloads', 'v2383_eval_prompt.pdf');
await page.pdf({ path: out, format: 'A4', margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' } });
console.log('pdf', out);
await browser.close();
