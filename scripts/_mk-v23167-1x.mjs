import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
/* v23.168 — RAW 입력 경로 고정: v23167-live/raw (24장 = 라이브 23 + 데모 04d 1 · 대표 20장 전달: 05b-paywall-360-top 대신 가져오기 띠 04d 포함) */
const RAW = path.join(ROOT, 'qa-results/v23167-live/raw');
const ONE = path.join(ROOT, 'qa-results/v23167-live-1x');
const JPG = path.join(ROOT, 'qa-results/v23167-live-1x-jpg');
mkdirSync(ONE, { recursive: true });
mkdirSync(JPG, { recursive: true });
const S390 = [
  '00-home', '05h-landmark-followup', '03-map-basic', '03d-multi-title-390', '03-map-multi-390',
  '05-paywall-boundary', '05b-paywall-example', '06a-me-top', '06a-me-guest-banner-open', '05-guest-save-sheet',
  '05c-sample-report', '04b-home-density', '04b-home-backup-login', '06-me-version', '06b-me-guest-delete-live', '06b-me-guest-delete-step2-live',
  '04d-home-import-restored',
];
const S360 = ['05h-landmark-followup-360', '03-map-multi-360'];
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
/* 320px 초소형 폭 컷(05b-paywall-320) — 1x 320x568 */
{
  const name = '05b-paywall-320';
  const src = path.join(RAW, `${name}.png`);
  if (existsSync(src)) {
    const dst = path.join(ONE, `${name}_320x568.png`);
    const info = await sharp(src).resize({ width: 320 }).png({ compressionLevel: 9 }).toFile(dst);
    await sharp(dst).jpeg({ quality: 82 }).toFile(path.join(JPG, `${name}_320x568.jpg`));
    console.log(name, info.width + 'x' + info.height, info.size);
  } else console.log('MISSING', name);
}
