import sharp from 'sharp';
import { mkdirSync, existsSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'qa-results/v23201-live/raw');
const DEMO = path.join(ROOT, 'qa-results/v23184');
const OUT = path.join(ROOT, 'qa-results/v23201-live-1x');
const JPG = path.join(ROOT, 'qa-results/v23201-live-1x-jpg');
rmSync(OUT, { recursive: true, force: true }); rmSync(JPG, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true }); mkdirSync(JPG, { recursive: true });

/*
 * v23.201 67탄 — **고정 20장 대표 평가 세트**(1차 10장 + 2차 10장 · v23.198 과 같은 20컷 재사용).
 * v23.201 개편: 누락 지적이 반복된 **06b 계정 삭제 확인 모달** · **05b 페이월 접힘 상태**를 포함하고,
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
  { n: 10, id: '06-me-version', w: 390, h: 844, src: 'live', file: '06-me-version.png', label: '06 마이 버전(0.8.201)' },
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
const manifest = { version: '0.8.201 (v23.201)', createdAt: new Date().toISOString(), total: out.length, phase1, phase2, unique: uniq.size, live: out.filter((o) => o.src === 'live').length, demo: out.filter((o) => o.src === 'demo').length, missingReq, items: out };
writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({ total: manifest.total, phase1, phase2, unique: manifest.unique, live: manifest.live, demo: manifest.demo, missingReq }));
for (const o of out) console.log(o.n, o.base, o.width + 'x' + o.height, o.src);

/* v23.201 68탄 변경 증빙 — ① 준비물 탭 상단 '0 / 7 완료' 잘림 해소(라이브 삭제 전/직후/복귀 + fresh + 데모 390·360 스크롤)
   ② 06a 백업 성공 토스트 상단 wrap 알약(라이브 390·360 + 데모 390·360) ③ 360px 06a 접힘/펼침(라이브·데모) */
const EV = [
  { id: 'ev1-checklist-before-delete-live-390', src: path.join(RAW, '28a-q4-checklist-before-delete-live.png'), w: 390 },
  { id: 'ev2-checklist-after-delete-undo-live-390', src: path.join(RAW, '28-q4-checklist-undo-live.png'), w: 390 },
  { id: 'ev3-checklist-undo-restored-live-390', src: path.join(RAW, '28b-q4-checklist-undo-restored-live.png'), w: 390 },
  { id: 'ev4-checklist-fresh-live-390', src: path.join(RAW, '27b-checklist-fresh-live.png'), w: 390 },
  { id: 'ev5-me-backup-top-toast-live-390', src: path.join(RAW, '39-me-backup-top-toast-live.png'), w: 390 },
  { id: 'ev6-me-collapsed-360-live', src: path.join(RAW, '06a-me-top-360.png'), w: 360 },
  { id: 'ev7-me-expanded-360-live', src: path.join(RAW, '06a-me-guest-banner-open-360.png'), w: 360 },
  { id: 'ev8-me-backup-top-toast-demo-390', src: path.join(ROOT, 'qa-results/v23201/e1-me-backup-top-toast-390.png'), w: 390 },
  { id: 'ev9-me-backup-top-toast-badge-demo-390', src: path.join(ROOT, 'qa-results/v23201/e2-me-backup-top-toast-badge-390.png'), w: 390 },
  { id: 'ev10-checklist-tab-switch-demo-390', src: path.join(ROOT, 'qa-results/v23201/e3-checklist-tab-switch-390.png'), w: 390 },
  { id: 'ev11-checklist-scrolled-before-demo-390', src: path.join(ROOT, 'qa-results/v23201/e4-checklist-scrolled-before-delete-390.png'), w: 390 },
  { id: 'ev12-checklist-after-delete-demo-390', src: path.join(ROOT, 'qa-results/v23201/e5-checklist-after-delete-390.png'), w: 390 },
  { id: 'ev13-checklist-undo-restored-demo-390', src: path.join(ROOT, 'qa-results/v23201/e6-checklist-after-undo-restored-390.png'), w: 390 },
  { id: 'ev14-me-collapsed-360-demo', src: path.join(ROOT, 'qa-results/v23201/e7-me-360-collapsed.png'), w: 360 },
  { id: 'ev15-me-expanded-360-demo', src: path.join(ROOT, 'qa-results/v23201/e8-me-360-expanded-pill.png'), w: 360 },
  { id: 'ev16-me-backup-top-toast-demo-360', src: path.join(ROOT, 'qa-results/v23201/e9-me-backup-top-toast-360.png'), w: 360 },
  { id: 'ev17-checklist-fresh-demo-360', src: path.join(ROOT, 'qa-results/v23201/e10-checklist-fresh-360.png'), w: 360 },
  { id: 'ev18-checklist-scrolled-demo-360', src: path.join(ROOT, 'qa-results/v23201/e11-checklist-scrolled-360.png'), w: 360 },
];
for (const e of EV) {
  if (!existsSync(e.src)) throw new Error('MISSING EV ' + e.id + ' ' + e.src);
  const info = await sharp(e.src).resize({ width: e.w ?? 390 }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${e.id}.png`));
  await sharp(path.join(OUT, `${e.id}.png`)).jpeg({ quality: 82 }).toFile(path.join(JPG, `${e.id}.jpg`));
  console.log('ev', e.id, info.width + 'x' + info.height);
}
if (out.length !== 20 || phase1 !== 10 || phase2 !== 10 || uniq.size !== 20 || missingReq.length) throw new Error('MANIFEST FAIL');
