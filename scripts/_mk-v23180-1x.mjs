import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
/* v23.198 — RAW 입력: v23180-live/raw (라이브 18 + 데모 보조 2 = 20장). 대표 1x 20장. */
const RAW = path.join(ROOT, 'qa-results/v23180-live/raw');
const ONE = path.join(ROOT, 'qa-results/v23180-live-1x');
const JPG = path.join(ROOT, 'qa-results/v23180-live-1x-jpg');
mkdirSync(ONE, { recursive: true }); mkdirSync(JPG, { recursive: true });
/* v23.198 평가 세트 20장 — 라이브 18장(0.8.198) + 데모 보조 2장(05h 긴 날씨 '구름 조금' 픽스처 390/360 · 03-map-12places). */
const S390 = [
  '00-home', '03d-multi-title-390', '05h-landmark-followup', '01-05h-cloudy-390', '03-map-multi-390',
  '03-map-12places-390', '03-map-pin-selected-390', '03-map-leg-selected-390', '05b-paywall-example',
  '06a-me-top', '06-me-version', '05-guest-save-sheet', '05c-sample-report', '06b-me-guest-delete-live',
];
const S360 = ['05h-landmark-followup-360', '01-05h-cloudy-360', '03-map-multi-360', '05b-paywall-360-top'];
const S320 = ['05b-paywall-320', '05b-paywall-320-expanded'];
for (const name of S390) {
  const src = path.join(RAW, `${name}.png`);
  if (!existsSync(src)) { console.log('MISSING', name); continue; }
  const dst = path.join(ONE, `${name}_390x844.png`);
  const info = await sharp(src).resize({ width: 390 }).png({ compressionLevel: 9 }).toFile(dst);
  await sharp(dst).jpeg({ quality: 82 }).toFile(path.join(JPG, `${name}_390x844.jpg`));
  console.log(name, info.width + 'x' + info.height, info.size);
}
for (const name of S360) {
  const src = path.join(RAW, `${name}.png`);
  if (!existsSync(src)) { console.log('MISSING', name); continue; }
  const dst = path.join(ONE, `${name}_360x800.png`);
  const info = await sharp(src).resize({ width: 360 }).png({ compressionLevel: 9 }).toFile(dst);
  await sharp(dst).jpeg({ quality: 82 }).toFile(path.join(JPG, `${name}_360x800.jpg`));
  console.log(name, info.width + 'x' + info.height, info.size);
}
for (const name of S320) {
  const src = path.join(RAW, `${name}.png`);
  if (!existsSync(src)) { console.log('MISSING', name); continue; }
  const dst = path.join(ONE, `${name}_320x568.png`);
  const info = await sharp(src).resize({ width: 320 }).png({ compressionLevel: 9 }).toFile(dst);
  await sharp(dst).jpeg({ quality: 82 }).toFile(path.join(JPG, `${name}_320x568.jpg`));
  console.log(name, info.width + 'x' + info.height, info.size);
}
