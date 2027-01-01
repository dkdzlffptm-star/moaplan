import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
/* v23.185 — RAW 입력: v23182-live/raw(라이브 17장) + 데모 보조 3장(밤 '흐림' 390 · 낮 '흐림' 390 · '강한 비' 360 → 합 20장). 대표 1x 20장. */
const RAW = path.join(ROOT, 'qa-results/v23182-live/raw');
const ONE = path.join(ROOT, 'qa-results/v23182-live-1x');
const JPG = path.join(ROOT, 'qa-results/v23182-live-1x-jpg');
mkdirSync(ONE, { recursive: true }); mkdirSync(JPG, { recursive: true });
/* 평가 세트 20장 — 라이브 17장(0.8.185) + 데모 보조 3장(01-05h-night-cloudy-390 · 01-05h-day-cloudy-390 · 01-05h-heavy-rain-360). */
const S390 = [
  '00-home', '03d-multi-title-390', '05h-landmark-followup', '01-05h-night-cloudy-390', '01-05h-day-cloudy-390',
  '03-map-multi-390', '03-map-pin-selected-390', '03-map-leg-selected-390', '05b-paywall-example',
  '06a-me-top', '06-me-version', '05-guest-save-sheet', '05c-sample-report', '06b-me-guest-delete-live',
];
const S360 = ['05h-landmark-followup-360', '01-05h-heavy-rain-360', '03-map-multi-360', '03-map-leg-selected-360', '05b-paywall-360-top'];
const S320 = ['05b-paywall-320-expanded'];
/* 데모 보조 파일은 다른 폴더에 있다. */
const ALT = {
  '01-05h-night-cloudy-390': path.join(ROOT, 'qa-results/v23182/02-05h-night-cloudy-390.png'),
  '01-05h-day-cloudy-390': path.join(ROOT, 'qa-results/v23182/02-05h-day-cloudy-390.png'),
  '01-05h-heavy-rain-360': path.join(ROOT, 'qa-results/v23182/02-05h-heavy-rain-360.png'),
};
const srcOf = (name) => ALT[name] ?? path.join(RAW, `${name}.png`);
for (const name of S390) {
  const src = srcOf(name);
  if (!existsSync(src)) { console.log('MISSING', name, src); continue; }
  const dst = path.join(ONE, `${name}_390x844.png`);
  const info = await sharp(src).resize({ width: 390 }).png({ compressionLevel: 9 }).toFile(dst);
  await sharp(dst).jpeg({ quality: 82 }).toFile(path.join(JPG, `${name}_390x844.jpg`));
  console.log(name, info.width + 'x' + info.height, info.size);
}
for (const name of S360) {
  const src = srcOf(name);
  if (!existsSync(src)) { console.log('MISSING', name, src); continue; }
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
