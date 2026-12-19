import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v2384-live/raw');
const ONE = path.join(ROOT, 'qa-results/v2384-live-1x');
mkdirSync(ONE, { recursive: true });
const SET = ['00-home', '01-plan-empty', '03-map-basic', '03c-map-badges-open', '04b-home-density', '05-guest-save-sheet', '05-paywall-boundary', '05b-paywall-example', '05c-sample-report', '06-me-version'];
for (const name of SET) {
  const src = path.join(RAW, `${name}.png`);
  const dst = path.join(ONE, `${name}_390x844.png`);
  const info = await sharp(src).resize({ width: 390 }).png({ compressionLevel: 9 }).toFile(dst);
  console.log(name, info.width + 'x' + info.height, info.size);
}
