import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v2385-live/raw');
const ONE = path.join(ROOT, 'qa-results/v2385-live-1x');
mkdirSync(ONE, { recursive: true });
/* 평가 전송용 10장(390px 1x) — ⑧ 은 마이 상단(백업·복원 카드가 보이는 06a-me-top).
   버전 화면(06-me-version)은 1x 로도 함께 남겨 둔다(평가 전송 세트에는 넣지 않음). */
const SET = ['00-home', '01-plan-empty', '03-map-basic', '03c-map-badges-open', '04b-home-density', '05-paywall-boundary', '05b-paywall-example', '06a-me-top', '05-guest-save-sheet', '05c-sample-report'];
const EXTRA = ['06-me-version'];
for (const name of [...SET, ...EXTRA]) {
  let src = path.join(RAW, `${name}.png`);
  if (!existsSync(src) && name === '03-map-basic') src = path.join(RAW, '03-map-google.png');
  if (!existsSync(src)) {
    console.log('MISSING', name);
    continue;
  }
  const dst = path.join(ONE, `${name}_390x844.png`);
  const info = await sharp(src).resize({ width: 390 }).png({ compressionLevel: 9 }).toFile(dst);
  console.log(name, info.width + 'x' + info.height, info.size);
}
