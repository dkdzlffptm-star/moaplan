import sharp from 'sharp';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v23185-consult/raw');
const OUT = path.join(ROOT, 'qa-results/v23185-consult/1x-jpg');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const LIST = [
  ['c01-home-guest', 390],
  ['c02-plan-empty-390', 390],
  ['c05-share-sheet-390', 390],
  ['c06b-share-landing-top', 390],
  ['c07-checklist-390', 390],
  ['c08-checklist-added', 390],
  ['c10-split-empty-390', 390],
  ['c12b-split-demo-sample', 390],
  ['c12c-sample-report-05c', 390],
  ['c13-stash-390', 390],
  ['c16-guest-save-sheet-05', 390],
  ['c15-me-guest-banner-open', 390],
  ['c06c-share-landing-bottom', 390],
  ['c03-plan-one-place', 390],
];
for (const [id, w] of LIST) {
  const src = path.join(RAW, `${id}.png`);
  if (!existsSync(src)) { console.log('MISSING', id); continue; }
  const out = path.join(OUT, `${id}.jpg`);
  await sharp(src).resize({ width: w }).jpeg({ quality: 82 }).toFile(out);
  console.log('ok', id);
}
