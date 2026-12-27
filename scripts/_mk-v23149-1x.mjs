import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v23149-live/raw');
const ONE = path.join(ROOT, 'qa-results/v23149-live-1x');
mkdirSync(ONE, { recursive: true });
/* 평가 전송용 10장(390px 1x) — v23.98: 10장 고정 세트는 v23.95 와 같은 10장(직전 대비 일관성 유지).
   보조 확인 컷 EXTRA: 07-place-search(장소 검색 예시) · 07b-place-manual(직접 입력 예시) · 08-restore-preview(복원 전 미리보기 모달) ·
   09-place-detail(장소 상세 시트 출처) · 02-guest-strip(게스트 저장 띠 복귀) · 08-faq-toast(FAQ 토스트 문답) —
   10장 세트 밖에서 함께 첨부한다(v23.98 ⑤).
   v23.142 ②③ — 03-map-segs-hint(첫 방문 '옆으로 넘겨 보기' 힌트 + 페이드) · 03-map-segs-after-tap(누른 뒤) ·
   03-map-immersive-on('크게 보기' 켜짐) · 03c-map-tokens(토큰 상향 뒤 회색 캡션)을 보조 컷에 더한다. */
const SET = ['00-home', '05h-landmark-followup', '03-map-basic', '03c-map-badges-open', '04b-home-density', '05-paywall-boundary', '05b-paywall-example', '06a-me-top', '05-guest-save-sheet', '05c-sample-report', '01b-plan-seongsu-note-v23149-390', '01c-data-note-open-v23149-390', '04d-home-stress-demo'];
const EXTRA = ['01b-plan-seongsu-note-v23149-390', '01c-est-badge-first-only-v23149-390', '01c-data-note-open-v23149-390', '02-osaka-osm-card-link-v23149', '02-osaka-note-open-v23149-390', '03c-map-guide-autoclose', '03c-map-eta-open', '03c-map-badges-open', '04d-home-badges-v23149-390', '00-home-390-bottom', '07-place-search', '07b-place-manual', '08-restore-preview', '09-place-detail', '02-guest-strip', '08-faq-toast', '06-me-version', '01-plan-empty', '10-share-guest-transfer', '04c-home-ended-fab-mid-390', '10b-share-summary', '11-weather-fallback', '12-estimate-meaning', '13-weather-stale-fallback', '14-weather-retry-failed', '06b-me-login-restore-hint', '06b-guest-restore-prompt', '11b-weather-normal', '05i-guest-sheet-login-open', '06-receipt-limit', '06-receipt-limit-soon', '07-ai-limit-soon', '03c-map-eta-open', '06b-restore-complete-me', '02f-live-status-toast', '06c-me-guest-logout-note', '06c-me-pro-beta-note', '07b-ai-limit-beta', 'login-guest-backup-note', '07-second-plan-nudge', '03c-map-guide-autoclose', '03c-map-open-360', '06a-me-top-360', '06d-guest-logout-guard', '03c-popup-autoplace', '04c-home-ended-fab-390', '03-map-segs-hint', '03-map-segs-after-tap', '03-map-segs-end', '01-plan-header-v23149-390', '06a-me-top-save-primary-v23149-390', '06a-me-top-restore-primary-v23149-390'];
const S360 = ['00-home-360', '00-home-360-bottom', '05b-paywall-example-360', '05b-paywall-360-top', '11b-weather-normal-360', '03c-popup-attribution-360', '04c-home-ended-fab-360', '04c-home-ended-fab-mid-360'];
for (const name of [...SET, ...EXTRA]) {
  let src = path.join(RAW, `${name}.png`);
  if (name === '04d-home-stress-demo') src = path.join(ROOT, 'qa-results/v23149/04d-home-stress-390.png');
  if (!existsSync(src) && name === '03-map-basic') src = path.join(RAW, '03-map-google.png');
  if (!existsSync(src)) {
    console.log('MISSING', name);
    continue;
  }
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
