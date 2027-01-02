import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const JPG = path.join(ROOT, 'qa-results/v23206-live-1x-jpg');
const OUT = path.join(ROOT, 'qa-results/v23206-eval-sheets');
mkdirSync(OUT, { recursive: true });
const files = readdirSync(JPG).filter((f) => f.endsWith('.jpg')).sort();
const pick = (n) => files.find((f) => f.startsWith(String(n).padStart(2, '0') + '-'));
const CELL_W = 390, CELL_H = 844, PAD = 8, GAP = 10;
async function sheet(name, items, cols) {
  /* items: [{file, w?}] — w 생략 시 390. 360px 컷은 360 그대로(1px도 줄이지 않음) */
  const rows = Math.ceil(items.length / cols);
  const W = PAD * 2 + cols * CELL_W + (cols - 1) * GAP;
  const H = PAD * 2 + rows * CELL_H + (rows - 1) * GAP;
  const comps = [];
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    const r = Math.floor(i / cols), c = i % cols;
    const left = PAD + c * (CELL_W + GAP), top = PAD + r * (CELL_H + GAP);
    let buf = await sharp(path.join(JPG, it.file)).resize({ width: it.w ?? 390 }).toBuffer();
    const meta = await sharp(buf).metadata();
    if ((meta.width ?? 0) > CELL_W || (meta.height ?? 0) > CELL_H) buf = await sharp(buf).resize({ width: CELL_W, height: CELL_H, fit: 'inside' }).toBuffer();
    comps.push({ input: buf, left, top });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: { r: 255, g: 255, b: 255 } } }).composite(comps).jpeg({ quality: 84 }).toFile(path.join(OUT, name));
  console.log(name, W + 'x' + H, items.map((it) => it.file).join(' | '));
}
const byNum = (nums, w) => nums.map((n) => ({ file: pick(n), w }));
for (const [name, nums, cols] of [
  ['S1-cuts-1-4.jpg', [1, 2, 3, 4], 2],
  ['S2-cuts-5-8.jpg', [5, 6, 7, 8], 2],
  ['S3-cuts-9-12.jpg', [9, 10, 11, 12], 2],
  ['S45-cuts-13-20.jpg', [13, 14, 15, 16, 17, 18, 19, 20], 4],
]) await sheet(name, byNum(nums), cols);
/* v23.206 73탄 변경 증빙 — 고해상도 2×2 시트 4장(칸당 390/360px 원본 크기) — 고해상도 2×2 시트 3장(칸당 390/360px 원본 크기 = 글씨 선명) */
const evFile = (id, ext = 'jpg') => `${id}.${ext}`;
await sheet('E_new-2x2.jpg', [
  { file: evFile('ev1-me-backup-notice-live-390'), w: 390 },
  { file: evFile('ev2-me-backup-rebackup-live-390'), w: 390 },
  { file: evFile('ev3-me-restore-error-live-390'), w: 390 },
  { file: evFile('ev15-me-badge-live-390'), w: 390 },
], 2);
await sheet('E_new2-2x2.jpg', [
  { file: evFile('ev4-me-backup-notice-demo-390'), w: 390 },
  { file: evFile('ev5-me-backup-again-demo-390'), w: 390 },
  { file: evFile('ev6-me-backup-third-demo-390'), w: 390 },
  { file: evFile('ev16-me-backup-autohide-demo-390'), w: 390 },
], 2);
await sheet('E_new3-2x2.jpg', [
  { file: evFile('ev7-me-restore-error-parse-demo-390'), w: 390 },
  { file: evFile('ev8-me-restore-error-invalid-demo-390'), w: 390 },
  { file: evFile('ev9-me-backup-notice-demo-360'), w: 360 },
  { file: evFile('ev10-me-backup-third-demo-360'), w: 360 },
], 2);
await sheet('E_new4-2x2.jpg', [
  { file: evFile('ev11-me-collapsed-360-live'), w: 360 },
  { file: evFile('ev12-me-expanded-360-live'), w: 360 },
  { file: evFile('ev13-checklist-scrolled-360-live'), w: 360 },
  { file: evFile('ev14-me-backup-notice-live-360'), w: 360 },
], 2);
