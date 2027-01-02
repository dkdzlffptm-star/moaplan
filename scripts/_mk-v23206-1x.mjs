import sharp from 'sharp';
import { mkdirSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v23206-live/raw');
const DEMO = path.join(ROOT, 'qa-results/v23184');
const OUT = path.join(ROOT, 'qa-results/v23206-live-1x');
const JPG = path.join(ROOT, 'qa-results/v23206-live-1x-jpg');
rmSync(OUT, { recursive: true, force: true }); rmSync(JPG, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true }); mkdirSync(JPG, { recursive: true });

/*
 * v23.206 70탄 — **고정 20장 대표 평가 세트**(1차 10장 + 2차 10장 · v23.198 과 같은 20컷 재사용).
 * v23.206 개편: 누락 지적이 반복된 **06b 계정 삭제 확인 모달** · **05b 페이월 접힘 상태**를 포함하고,
 * 이번 회차 변경 증빙으로 **06a 펼침 배너(펼침)**를 넣는다(비슷한 03-map-leg-selected 390/360 2장을 뺐다).
 * 필수 포함: 05c-sample-report · 06a-me-top · 03-map-12places-390 · 04b-home-density · 05b-paywall-collapsed · 06b-me-delete-modal · 05h 라이브 컷(390/360).
 * 라이브 17장(v23193-live/raw) + 데모 보조 3장(날씨 야간 '흐림' · 비 '강한 비' · 장소 12곳) = 20장.
 */
const MANIFEST = [
  /* ── 1차 10장 (390 기본 화면) ── */
  { n: 1, id: '00-home', w: 390, h: 844, src: 'live', file: '00-home.png', label: '홈 첫 방문(게스트)' },
  { n: 2, id: '04b-home-density', w: 390, h: 844, src: 'live', file: '04b-home-density.png', label: '홈 밀도(내 일정 생긴 게스트)' },
  { n: 3, id: '03d-multi-title-390', w: 390, h: 844, src: 'live', file: '03d-multi-title-390.png', label: '빈 Day + 여행 띠(2줄 제목)' },
  { n: 4, id: '05h-landmark-followup', w: 390, h: 844, src: 'live', file: '05h-landmark-followup.png', label: '05h 슬림 띠+랜드마크 카드(라이브)' },
  { n: 5, id: '05-guest-save-sheet', w: 390, h: 844, src: 'live', file: '05-guest-save-sheet.png', label: '05 게스트 저장 시트(로그인 그룹 항상 표시)' },
  { n: 6, id: '05b-paywall-example', w: 390, h: 844, src: 'live', file: '05b-paywall-example.png', label: '05b 페이월 약관 펼침' },
  { n: 7, id: '05b-paywall-collapsed', w: 390, h: 844, src: 'live', file: '05-paywall-boundary.png', label: '05b 페이월 접힘 상태' },
  { n: 8, id: '05c-sample-report', w: 390, h: 844, src: 'live', file: '05c-sample-report.png', label: '05c 정산 리포트 견본' },
  { n: 9, id: '06a-me-top', w: 390, h: 844, src: 'live', file: '06a-me-top.png', label: '06a 마이 상단' },
  { n: 10, id: '06-me-version', w: 390, h: 844, src: 'live', file: '06-me-version.png', label: '06 마이 버전(0.8.206)' },
  /* ── 2차 10장 (지도·360·320·날씨 대비·06b) ── */
  { n: 11, id: '03-map-multi-390', w: 390, h: 844, src: 'live', file: '03-map-multi-390.png', label: '03 지도 다구간(맨 아래 · 잔상 0)' },
  { n: 12, id: '03-map-pin-selected-390', w: 390, h: 844, src: 'live', file: '03-map-pin-selected-390.png', label: '03 핀 선택 말풍선' },
  { n: 13, id: '06b-me-delete-modal', w: 390, h: 844, src: 'live', file: '06b-me-guest-delete-live.png', label: '06b 계정 삭제 확인 모달(1단계 비활성 계속)' },
  { n: 14, id: '03-map-12places-390', w: 390, h: 844, src: 'demo', file: '03-map-12places-390.png', label: '03 장소 12곳(11곳 경유지)' },
  { n: 15, id: '05h-landmark-followup-360', w: 360, h: 800, src: 'live', file: '05h-landmark-followup-360.png', label: '05h 슬림 띠 360' },
  { n: 16, id: '03-map-multi-360', w: 360, h: 800, src: 'live', file: '03-map-multi-360.png', label: '03 지도 다구간 360(맨 아래 · 헤더 날짜 줄 말줄임 0)' },
  { n: 17, id: '06a-me-banner-open', w: 390, h: 844, src: 'live', file: '06a-me-guest-banner-open.png', label: '06a 게스트 배너 펼침(390)' },
  { n: 18, id: '05b-paywall-320-expanded', w: 320, h: 568, src: 'live', file: '05b-paywall-320-expanded.png', label: '05b 320 힌트 펼침(기준 문단 참고)' },
  { n: 19, id: '05h-night-cloudy-390', w: 390, h: 844, src: 'demo', file: '02-05h-night-cloudy-390.png', label: '05h 밤 흐림(데모 픽스처)' },
  { n: 20, id: '05h-heavy-rain-390', w: 390, h: 844, src: 'demo', file: '02-05h-heavy-rain-390.png', label: '05h 낮 강한 비(데모 픽스처)' },
];

const out = [];
for (const m of MANIFEST) {
  const src = m.src === 'live' ? path.join(RAW, m.file ?? `${m.id}.png`) : path.join(DEMO, m.file);
  if (!existsSync(src)) throw new Error(`MISSING ${m.n} ${m.id} ${src}`);
  const base = `${String(m.n).padStart(2, '0')}-${m.id}_${m.w}x${m.h}`;
  const png = path.join(OUT, `${base}.png`);
  const info = await sharp(src).resize({ width: m.w }).png({ compressionLevel: 9 }).toFile(png);
  await sharp(png).jpeg({ quality: 82 }).toFile(path.join(JPG, `${base}.jpg`));
  out.push({ ...m, base, width: info.width, height: info.height });
}
const ids = out.map((o) => o.id);
const uniq = new Set(ids);
const phase1 = out.filter((o) => o.n <= 10).length;
const phase2 = out.filter((o) => o.n > 10).length;
const required = ['05c-sample-report', '06a-me-top', '03-map-12places-390', '04b-home-density', '05b-paywall-collapsed', '06b-me-delete-modal', '06a-me-banner-open', '05h-landmark-followup', '05h-landmark-followup-360'];
const missingReq = required.filter((r) => !ids.includes(r));
const manifest = { version: '0.8.206 (v23.206)', createdAt: new Date().toISOString(), total: out.length, phase1, phase2, unique: uniq.size, live: out.filter((o) => o.src === 'live').length, demo: out.filter((o) => o.src === 'demo').length, missingReq, items: out };
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({ total: manifest.total, phase1, phase2, unique: manifest.unique, live: manifest.live, demo: manifest.demo, missingReq }));
for (const o of out) console.log(o.n, o.base, o.width + 'x' + o.height, o.src);

/* v23.206 73탄 변경 증빙 — ① 세 번째 백업 권유 한 줄(2줄 48px 유지) ② 탭바 위 스크롤 페이드 ③ 복원 실패 원인별 인라인 경고(라이브 parse · 데모 parse/invalid) — 라이브 재백업(2회 알약+시각) ev2 · 데모 ev4~ev10/ev16/ev17 */
const EV = [
  { id: 'ev1-me-backup-notice-live-390', src: path.join(RAW, '39-me-backup-inline-notice-live.png'), w: 390 },
  { id: 'ev2-me-backup-rebackup-live-390', src: path.join(RAW, '39b-me-backup-rebackup-live.png'), w: 390 },
  { id: 'ev3-me-restore-error-live-390', src: path.join(RAW, '39c-me-restore-error-live.png'), w: 390 },
  { id: 'ev4-me-backup-notice-demo-390', src: path.join(ROOT, 'qa-results/v23206/e1-me-backup-inline-notice-390.png'), w: 390 },
  { id: 'ev5-me-backup-again-demo-390', src: path.join(ROOT, 'qa-results/v23206/e2b-me-backup-notice-again-390.png'), w: 390 },
  { id: 'ev6-me-backup-third-demo-390', src: path.join(ROOT, 'qa-results/v23206/e2d-me-backup-third-390.png'), w: 390 },
  { id: 'ev7-me-restore-error-parse-demo-390', src: path.join(ROOT, 'qa-results/v23206/e3a-me-restore-error-parse-390.png'), w: 390 },
  { id: 'ev8-me-restore-error-invalid-demo-390', src: path.join(ROOT, 'qa-results/v23206/e3b-me-restore-error-invalid-390.png'), w: 390 },
  { id: 'ev9-me-backup-notice-demo-360', src: path.join(ROOT, 'qa-results/v23206/e9-me-backup-inline-notice-360.png'), w: 360 },
  { id: 'ev10-me-backup-third-demo-360', src: path.join(ROOT, 'qa-results/v23206/e9c-me-backup-third-360.png'), w: 360 },
  { id: 'ev11-me-collapsed-360-live', src: path.join(RAW, '06a-me-top-360.png'), w: 360 },
  { id: 'ev12-me-expanded-360-live', src: path.join(RAW, '06a-me-guest-banner-open-360.png'), w: 360 },
  { id: 'ev13-checklist-scrolled-360-live', src: path.join(RAW, '41-checklist-scrolled-360-live.png'), w: 360 },
  { id: 'ev14-me-backup-notice-live-360', src: path.join(RAW, '40-me-backup-inline-notice-360-live.png'), w: 360 },
  { id: 'ev15-me-badge-live-390', src: path.join(RAW, '34-me-last-backup-badge-live.png'), w: 390 },
  { id: 'ev16-me-backup-autohide-demo-390', src: path.join(ROOT, 'qa-results/v23206/e2c-me-backup-autohide-390.png'), w: 390 },
  { id: 'ev17-me-backup-again-demo-360', src: path.join(ROOT, 'qa-results/v23206/e9b-me-backup-again-360.png'), w: 360 },
  { id: 'ev18-checklist-undo-restored-demo-390', src: path.join(ROOT, 'qa-results/v23206/e6-checklist-after-undo-restored-390.png'), w: 390 },
];
for (const e of EV) {
  if (!existsSync(e.src)) throw new Error('MISSING EV ' + e.id + ' ' + e.src);
  const info = await sharp(e.src).resize({ width: e.w ?? 390 }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${e.id}.png`));
  await sharp(path.join(OUT, `${e.id}.png`)).jpeg({ quality: 82 }).toFile(path.join(JPG, `${e.id}.jpg`));
  console.log('ev', e.id, info.width + 'x' + info.height);
}
if (out.length !== 20 || phase1 !== 10 || phase2 !== 10 || uniq.size !== 20 || missingReq.length) throw new Error('MANIFEST FAIL');
