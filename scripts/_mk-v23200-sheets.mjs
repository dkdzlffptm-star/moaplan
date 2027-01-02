import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const JPG = path.join(ROOT, 'qa-results/v23200-live-1x-jpg');
const OUT = path.join(ROOT, 'qa-results/v23200-eval-sheets');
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
/* v23.202 67탄 변경 증빙 — 고해상도 2×2 시트 3장(칸당 390px 원본 크기 = 글씨 선명) */
const evFile = (id, ext = 'jpg') => `${id}.${ext}`;
await sheet('E_new-2x2.jpg', [
  { file: evFile('ev3-stash-undo-toast-dot-live-390-200'), w: 390 },
  { file: evFile('ev1-me-last-backup-badge-live-200'), w: 390 },
  { file: evFile('ev5-stash-slack-bottom-live-360-200'), w: 360 },
  { file: evFile('ev7-checklist-undo-restored-live-200'), w: 390 },
], 2);
await sheet('E_new2-2x2.jpg', [
  { file: evFile('ev4-stash-undo-toast-dot-live-360-200'), w: 360 },
  { file: evFile('ev8-modal-open-badge-outside-live-200'), w: 390 },
  { file: evFile('ev2-me-last-backup-after-restore-live-200'), w: 390 },
  { file: evFile('ev6-stash-undo-restored-live-360-200'), w: 360 },
], 2);
await sheet('E_new3-2x2.jpg', [
  { file: evFile('ev11-stash-undo-toast-dot-demo-390-200'), w: 390 },
  { file: evFile('ev9-me-badge-demo-390-200'), w: 390 },
  { file: evFile('ev10-me-badge-today-demo-390-200'), w: 390 },
  { file: evFile('ev13-stash-undo-toast-dot-demo-360-200'), w: 360 },
], 2);
