import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const JPG = path.join(ROOT, 'qa-results/v23195-live-1x-jpg');
const OUT = path.join(ROOT, 'qa-results/v23195-eval-sheets');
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
  ['S3-cuts-11-14.jpg', [11, 12, 13, 14], 2],
  ['S45-cuts-15-20.jpg', [15, 16, 17, 18, 19, 20], 3],
]) await sheet(name, byNum(nums), cols);
/* 변경 증빙 ev1~ev4: 360px 컷은 360px 원본 폭 그대로 배치 */
await sheet('E1-ev1-4.jpg', [
  { file: 'ev1-06a-360-banner-195.jpg', w: 360 },
  { file: 'ev2-06a-390-banner-195.jpg', w: 390 },
  { file: 'ev3-06a-390-top-195.jpg', w: 390 },
  { file: 'ev4-06a-360-top-195.jpg', w: 360 },
], 2);
/* 실증 캡처 ev5~ev8: 다통화 정산 리포트 · 오프라인 팩 저장 완료 · 오프라인 팩 열람 · AI 10초 코스 결과 */
await sheet('E2-ev5-8-evidence.jpg', [
  { file: 'ev5-report-multicurrency-195.jpg', w: 390 },
  { file: 'ev6-offline-saved-195.jpg', w: 390 },
  { file: 'ev7-offline-view-195.jpg', w: 390 },
  { file: 'ev8-ai-course-195.jpg', w: 390 },
], 2);
