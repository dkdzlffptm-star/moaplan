/**
 * v23.134 단위 검증 — 사용자 지시(2026-12-26 05:28) "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" 전면 디자인·UI 개편.
 *   ① 디자인 토큰 — 카드 22px · 히어로 26px · 박스/버튼 16px · 히어로 그라데이션 워시 · 세그먼트 알약 · btn-primary 그라데이션
 *   ② 00-home — 히어로·타일·제목 17px·h1 24px · AI 코스 그라데이션 · 초대 알약 흰 바탕 브랜드 · 하단 탭 선택 알약
 *   ③ 03-map — 길찾기 도크(map-directions-dock) · 외부 지도 길찾기 brand-600 채움(흰 글씨) · 앱 링크 흰 알약
 *   ④ 05h 타임라인 — 장소 카드 20px 곡률·테두리 · 제목 15px · '길 찾기' brand-600 채움 · '지도' 회색 알약
 *   ⑤ 06a 마이 — 브랜드 그라데이션 프로필 헤더 · card 클래스 유지 · 흰 통계 타일
 *   ⑥ TravelBar — 둥근 18px 카드 + 테두리 · 현지 시각 칩 #EEF5FF
 *   ⑦ 기능·안전 계약 불변 — verify:directions(directionsUrl 등) · 무료 원칙 · 보류 항목
 *   ⑧ 버전·SW 일치(0.8.134 / v23.134) · 라이브·1x 등록(v23133-live 경로)
 *
 *   npm run verify:v23133:unit
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 디자인 토큰 — 카드 22px · 히어로 26px · 박스/버튼 16px · 히어로 그라데이션 · 세그먼트 알약 · btn-primary 그라데이션', () => {
  const tw = read('tailwind.config.js');
  ok(/hero: '26px'/.test(tw) && /card: '22px'/.test(tw) && /box: '16px'/.test(tw) && /btn: '16px'/.test(tw), '곡률 토큰이 개편값이 아니다');
  ok(/hero: '0 10px 28px rgba\(49, 134, 255, 0\.13\)'/.test(tw), '히어로 그림자 토큰이 아니다');
  const css = read('src/index.css');
  ok(/\.hero-card \{[\s\S]*?linear-gradient\(158deg, #e9f3ff 0%, #f4f0ff 30%, #ffffff 68%\)/.test(css), '히어로 그라데이션 워시가 없다');
  ok(/\.seg \{[\s\S]*?rounded-full border border-transparent bg-\[#E9EDF3\]/.test(css), '세그먼트가 알약형이 아니다');
  ok(/\.btn-primary \{[\s\S]*?background-image: linear-gradient\(180deg, #2468e4 0%, #175fd6 100%\)/.test(css), '주 버튼 그라데이션이 없다');
  ok(/\.list-card \{[\s\S]*?rounded-card border border-\[#E9EDF2\]/.test(css), '일정 카드 테두리 토큰이 아니다');
  return 'hero 26 · card 22 · box/btn 16 · hero wash · seg pill · btn gradient';
});

/* ② */
check('② 00-home — 히어로 타일 56px·제목 19px · h1 24px · AI 코스 그라데이션 · 초대 알약 흰 바탕(brand-700) · 하단 탭 선택 알약', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/text-\[24px\] font-extrabold leading-\[32px\] tracking-\[-0\.03em\]/.test(hs), 'h1 24px 타이포가 없다');
  ok(/h-\[56px\] w-\[56px\] shrink-0 items-center justify-center overflow-hidden rounded-\[20px\] bg-white text-\[30px\]/.test(hs), '히어로 타일이 개편값이 아니다');
  ok(/text-\[19px\] font-extrabold leading-snug tracking-\[-0\.025em\]/.test(hs), '히어로 제목 19px 이 아니다');
  ok(/min-h-\[34px\] items-center gap-1 rounded-full border border-brand-200\/70 bg-white px-3 text-\[12px\] font-bold text-brand-700/.test(hs), '일행 초대 알약이 흰 바탕 브랜드 링크 스타일이 아니다');
  ok(/rounded-card border border-brand-100 bg-gradient-to-r from-\[#EEF5FF\] via-\[#F4F2FF\] to-white/.test(hs), 'AI 코스 배너 그라데이션이 없다');
  ok(/h-\[54px\] w-\[54px\].*rounded-\[18px\].*text-\[27px\]/.test(hs), '목록 카드 타일이 54px·18px 곡률이 아니다');
  ok(/text-\[17px\] font-bold leading-snug tracking-\[-0\.02em\]/.test(hs), '목록 카드 제목 17px 이 아니다');
  const nav = code('src/components/BottomNav.tsx');
  ok(/rounded-\[16px\] py-1\.5 text-\[11px\] font-bold transition-colors \$\{\s*on \? 'bg-brand-50 text-brand'/.test(nav), '하단 탭 선택 알약이 없다');
  return 'h1 24 · hero tile 56/19 · invite white/brand-700 · AI gradient · list tile 54 · nav pill 11px';
});

/* ③ */
check('③ 03-map 길찾기 도크 — map-directions-dock 안 각주·앱 링크 · 외부 지도 길찾기 brand-600 채움·흰 글씨·36px · 앱 링크 흰 알약', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-directions-dock"/.test(rm), 'map-directions-dock 이 없다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  const extSlice = rm.slice(extAt - 600, extAt + 5600);
  ok(extAt > 0 && /bg-brand-600 text-white/.test(extSlice) && /bg-white text-brand-700 ring-1 ring-\[#D6E4FA\]/.test(extSlice), '외부 지도 길찾기가 브랜드 채움 흰 글씨 / 1곳 보조 톤 분기가 아니다(v23.195 ①)');
  ok(/min-h-\[36px\] shrink-0 items-center gap-0\.5 rounded-full px-2\.5 py-\[4px\] text-\[12px\] font-bold/.test(rm), '외부 지도 길찾기 36px 알약이 아니다');
  ok(/rounded-full bg-white px-2\.5 py-\[2px\] text-\[12px\] font-bold leading-none text-brand-700 ring-1 ring-\[#D6E4FA\]/.test(rm), '앱 링크가 흰 알약이 아니다');
  const dockAt = rm.indexOf('data-testid="map-directions-dock"');
  const footAt = rm.indexOf('data-testid="map-note-footnotes"');
  const appsAt = rm.indexOf('data-testid="map-directions-apps"');
  ok(dockAt > 0 && footAt > dockAt && appsAt > footAt, '도크 안에 각주·앱 링크가 함께 있지 않다');
  ok(/mt-0 rounded-\[14px\] bg-\[#F4F9FF\] px-1 pb-0 pt-0 ring-1 ring-inset ring-\[#E3EDFB\]/.test(rm), '도크 스타일이 다르다');
  return 'dock + ext brand-600/white 36px + apps white pill';
});

/* ④ */
check('④ 05h 타임라인 장소 카드 — 20px 곡률·연한 테두리·여백 · 제목 15px · 길 찾기 brand-600 채움 36px 알약 · 지도 회색 알약', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/rounded-\[20px\] border border-\[#EAEEF4\] px-3 py-2\.5 shadow-card/.test(tl), '장소 카드 곡률·테두리·여백이 아니다');
  ok(/text-\[15px\] font-bold leading-snug tracking-\[-0\.02em\] text-ink/.test(tl), '장소 카드 제목이 15px 이 아니다');
  const dirAt = tl.indexOf('data-testid="item-directions"');
  ok(dirAt > 0 && /rounded-full bg-brand-600 px-3 text-\[12px\] font-bold text-white/.test(tl.slice(dirAt - 700, dirAt + 300)), '길 찾기 버튼이 브랜드 채움 알약이 아니다');
  const mapAt = tl.indexOf('data-testid="item-map-open"');
  ok(mapAt > 0 && /rounded-full bg-\[#F2F5F9\] px-3 text-\[12px\] font-bold text-ink-soft/.test(tl.slice(mapAt - 500, mapAt + 300)), '지도 버튼이 회색 알약이 아니다');
  return 'card 20px · title 15 · dir brand-600/white · map #F2F5F9';
});

/* ⑤ */
check('⑤ 06a 마이 — 프로필 카드 card 클래스 유지 · 브랜드 그라데이션 헤더(흰 글씨) · 흰 통계 타일(#F4F7FB)', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/<section className="card overflow-hidden" data-testid="me-profile-card">/.test(me), '프로필 카드에 card 클래스가 없다');
  ok(/bg-\[#175FD6\] bg-gradient-to-br from-\[#175FD6\] via-\[#2B57DE\] to-\[#5B46D6\]/.test(me), '브랜드 그라데이션 헤더가 없다');
  ok(/text-\[18px\] font-extrabold tracking-\[-0\.02em\] text-white/.test(me), '헤더 이름이 흰 글씨 18px 이 아니다');
  ok(/rounded-\[16px\] bg-\[#F4F7FB\] px-3 py-2\.5/.test(me), '통계 타일이 없다');
  return 'card + gradient header + stats #F4F7FB';
});

/* ⑥ */
check('⑥ TravelBar — 18px 둥근 카드·테두리 · 현지 시각 칩 #EEF5FF · 환율 칩 #F2F5F9', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/mx-4 mb-2 rounded-\[18px\] border border-\[#E9EDF2\] bg-white px-2 py-1\.5 shadow-card/.test(tb), 'TravelBar 카드 스타일이 아니다');
  ok(/rounded-full bg-\[#EEF5FF\] px-2\.5 py-1 text-\[12px\] text-ink-soft/.test(tb), '현지 시각 칩이 아니다');
  ok(/rounded-full bg-\[#F2F5F9\] pl-1\.5/.test(tb), '환율 칩 배경이 아니다');
  return '18px card · localTime #EEF5FF · fx #F2F5F9';
});

/* ⑦ */
check('⑦ 기능·안전 계약 불변 — 길찾기 딥링크 함수 유지 · 무료 원칙(실결제 없음) · 보류 항목(게스트 자동 이관 0)', () => {
  const links = code('src/lib/mapLinks.ts');
  ok(/export function directionsUrl/.test(links) && /export function directionUrlForApp/.test(links) && /export function googleRouteUrl/.test(links), '길찾기 딥링크 함수가 사라졌다');
  const pm = code('src/components/ProModal.tsx');
  ok(/실결제 없음|beta-chip|pro-cta-beta-chip/.test(pm), '페이월 실결제 없음 표기가 사라졌다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/자동으로 옮|자동 이관/.test(hs), '자동 이관 약속이 생겼다');
  return 'directionsUrl/directionUrlForApp/googleRouteUrl 유지 · 실결제 없음 · 자동 이관 0';
});

/* ⑧ */
check('⑧ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · 0.8.134 (v23.134)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.195$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.195', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23133"/.test(scripts) && /"verify:v23133:unit"/.test(scripts) && /"v23133-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23133-live-shots.mjs'), 'v23133-live-shots 스크립트 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.134 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
