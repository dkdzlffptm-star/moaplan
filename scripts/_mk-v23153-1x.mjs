import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v23153-live/raw');
const ONE = path.join(ROOT, 'qa-results/v23153-live-1x');
mkdirSync(ONE, { recursive: true });
/* v23.160 평가 전송용 1x 컷 — 직전 회차와 같은 핵심 세트 + 이번 회차 변경(지도 하단 단일 진입 · 페이월 다이어트 · 배지 대비):
   00-home · 05h-landmark-followup · 03-map-basic · 03-map-bottom-390 · 03-map-multi-390 · 05-paywall-boundary · 05b-paywall-example ·
   05d-paywall-terms-open · 06a-me-top · 05-guest-save-sheet · 05c-sample-report · 04b-home-backup-login · 04b-home-density · 06-me-version · demo-01/02 */
const SET = ['00-home', '05h-landmark-followup', '03-map-basic', '03-map-bottom-390', '03-map-multi-390', '05-paywall-boundary', '05b-paywall-example', '05d-paywall-terms-open', '06a-me-top', '05-guest-save-sheet', '05c-sample-report', '04b-home-backup-login', '04b-home-density', '06-me-version', 'demo-01-paywall-folded-390', 'demo-02-paywall-open-390'];
const S360 = ['05h-landmark-followup-360', '05b-paywall-360-top', 'demo-01-paywall-folded-360', '03-map-bottom-360'];
for (const name of SET) {
  const src = path.join(RAW, `${name}.png`);
  if (!existsSync(src)) { console.log('MISSING', name); continue; }
  const dst = path.join(ONE, `${name}_390x844.png`);
  const info = await sharp(src).resize({ width: 390 }).png({ compressionLevel: 9 }).toFile(dst);
  console.log(name, info.width + 'x' + info.height, info.size);
}
for (const name of S360) {
  const src = path.join(RAW, `${name}.png`);
  if (!existsSync(src)) { console.log('MISSING', name); continue; }
  const dst = path.join(ONE, `${name}_360x800.png`);
  const info = await sharp(src).resize({ width: 360 }).png({ compressionLevel: 9 }).toFile(dst);
  console.log(name, info.width + 'x' + info.height, info.size);
}
