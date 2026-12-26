/**
 * v23.135 단위 검증 — 디자인·UI 개편 3탄 (직전 v23.134 평가 후보 반영 · 무료·웹 범위).
 *   ① 05b 페이월 구분 카드 다이어트 — 요약 칩 행(pro-terms-chips) · 구분 카드 3장(#F4F7FB·12px 곡률·py-[3px]·브랜드 막대) · 12px/17px 본문 · 12사실 유지
 *   ② 05 하단 요약 상자 — 옅은 회색 카드(#F6F8FB·ring #E4EAF2) · 실결제 없음·30일 자동 복귀 문구 유지
 *   ③ 03 지도 상단 툴바 다이어트 — 헤더 제목 13px · 거리/곳 수 배지 박스 제거(가운뎃점 글씨) · '지도에서 추가' 브랜드 틴트 알약 · controls bar pt-1
 *   ④ 05h 위치 공유 알약 — 켜짐 브랜드 채움(bg-brand-600·흰 글씨) / 꺼짐 흰 알약 계약 유지 · 기능·안전 계약 불변
 *   ⑤ 버전·SW 일치(0.8.135 / v23.135) · 검사 3종 등록
 *
 *   npm run verify:v23135:unit
 */
import { readFileSync, existsSync } from 'node:fs';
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
check('① 05b 페이월 구분 카드 다이어트 — 요약 칩 3개 한 줄 · 구분 카드 3장(#F4F7FB·12px·py-[3px]·브랜드 막대) · 12px/17px · 12사실 유지 · h ≤ 450', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-terms-chips"/.test(pro), '요약 칩 행(pro-terms-chips)이 없다');
  const chipsAt = pro.indexOf('data-testid="pro-terms-chips"');
  const chips = pro.slice(chipsAt, pro.indexOf('data-testid="pro-terms-groups"'));
  for (const t of ["'30일 체험'", "'자동 갱신 없음'", "'환불 7일'"]) ok(chips.includes(t), `요약 칩이 빠졌다: ${t}`);
  ok((chips.match(/rounded-full bg-\[#EEF4FF\] px-1\.5 py-\[1px\] text-\[12px\] font-bold leading-4 text-brand-700/g) ?? []).length === 3, '요약 칩 3개 스타일이 다르다');
  const start = pro.indexOf('data-testid="pro-terms-groups"');
  ok(start > 0, 'pro-terms-groups 가 없다');
  const block = pro.slice(start - 200, pro.indexOf('</details>', start));
  ok((block.match(/rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]/g) ?? []).length === 3, '구분 카드 3장 스타일이 아니다');
  ok((block.match(/h-3 w-\[3px\] shrink-0 rounded-full bg-brand/g) ?? []).length === 3, '묶음 제목 브랜드 막대 3개가 아니다');
  ok((block.match(/<li>/g) ?? []).length === 12, '불릿 12개가 아니다');
  ok(/leading-\[17px\] text-ink"/.test(pro) && !/text-\[12px\] leading-\[18px\] text-ink/.test(pro), '본문 12px/17px 규격이 아니다');
  ok(!/border-t border-\[#EEF1F5\] pt-1\.5/.test(block), '옛 구분선 방식이 남았다');
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신 없음',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제가 아직 없어요.',
    '일정 1건 3,900원 · 30일 · 자동 갱신 없음.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '안드로이드: Google Play에서 결제·해지·환불 처리',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스 필요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ]) ok(block.includes(fact), `약관 사실이 빠졌다: ${fact}`);
  return 'chips 3 · 카드 3(#F4F7FB·r12·py3·막대3) · 12불릿 · 12/17px · 사실 12문장';
});

/* ② */
check('② 05 하단 요약 상자 — 옅은 회색 카드(#F6F8FB·ring #E4EAF2) · 실결제 없음·누르면 바로 켜져요·30일 뒤 무료 복귀 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/className="mt-1\.5 rounded-\[14px\] bg-\[#F6F8FB\] px-2 py-1 ring-1 ring-\[#E4EAF2\] text-center"\s*\n?\s*data-testid="pro-cta-note-row"/.test(pro), '하단 요약 상자가 옅은 회색 카드가 아니다');
  ok(!/bg-\[#FFF9EC\] px-2 py-1 ring-1 ring-\[#FBE7B5\]/.test(pro), '옛 노란 상자가 남았다');
  ok(pro.includes("'실결제 없음'") && pro.includes("'누르면 바로 켜져요'") && pro.includes("'30일 뒤 자동으로 무료 플랜으로 돌아가요'"), '요약 상자 문구가 바뀌었다');
  return 'pro-cta-note-row #F6F8FB ring #E4EAF2 · 실결제 없음 · 누르면 바로 켜져요 · 30일 뒤 무료 복귀';
});

/* ③ */
check('③ 03 지도 상단 툴바 다이어트 — 제목 13px · 거리/곳 수 배지 박스 제거(가운뎃점 글씨) · 지도에서 추가 브랜드 틴트 알약 · controls bar pt-1', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/className="truncate text-\[13px\] font-extrabold tracking-tight text-ink"/.test(rm), '동선 지도 제목이 13px 이 아니다');
  ok(/className="shrink-0 whitespace-nowrap text-\[12px\] font-bold text-ink-soft before:mr-1 before:text-ink-faint before:content-\['·'\]"/.test(rm), '거리/곳 수가 가운뎃점 작은 글씨가 아니다');
  ok(!/rounded-full bg-brand-50 px-2 py-0\.5 text-\[12px\] font-bold text-brand/.test(rm), '옛 거리 배지 박스가 남았다');
  ok(/rounded-full bg-brand-50 px-2\.5 text-\[12px\] font-bold leading-none text-brand-700 ring-1 ring-\[#CFE0FF\] active:bg-brand-100/.test(rm), "'지도에서 추가'가 브랜드 틴트 알약이 아니다");
  ok(/border-t border-\[#F2F4F6\] px-2\.5 pb-1\.5 pt-1"/.test(rm), '지도 controls bar 여백이 다르다');
  const sw = code('src/components/map/MapProviderSwitch.tsx');
  ok(/rounded-full bg-\[#EEF2F7\] ring-1 ring-\[#E1E7EF\]/.test(sw), '제공자 탭 컨테이너 톤이 바뀌지 않았다');
  return 'title 13px · km 가운뎃점 글씨 · add 브랜드 틴트 알약 · bar pt-1 · switch 톤';
});

/* ④ */
check('④ 05h 위치 공유 알약 — 켜짐 브랜드 채움(bg-brand-600·흰 글씨) ↔ 꺼짐 흰 알약 · 기능·안전 계약 불변', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const anchor = ps.indexOf('data-testid="plan-top-controls"');
  const block = ps.slice(Math.max(0, anchor - 1200), anchor + 4200);
  ok(/liveOn\s*\?\s*'bg-brand-600 text-white ring-brand-600[^']*'\s*:\s*'bg-white text-ink-soft ring-\[#E5E8EB\]'/.test(block), '위치 공유 알약 켜짐/꺼짐 색이 바뀌지 않았다');
  ok(/\[&_\[data-testid=plan-live-toggle-state\]\]:text-white/.test(block) && /\[&_\[data-testid=plan-live-state-icon\]\]:text-white/.test(block), '켜짐 흰 글씨 규칙이 없다');
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft/.test(block) && /text-\[12px\] font-bold leading-\[13px\]/.test(block), '두 줄 라벨 12px 규격이 바뀌었다');
  ok(/<UserCheck\s+size=\{8\}\s+strokeWidth=\{2\.25\}/.test(block), '사람 체크 8px 계약이 바뀌었다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), '읽기 이름이 바뀌었다');
  const links = code('src/lib/mapLinks.ts');
  ok(/export function directionsUrl/.test(links) && /export function directionUrlForApp/.test(links), '길찾기 딥링크 함수가 사라졌다');
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-terms-accordion"/.test(pro) && /<details className="group mt-1 overflow-hidden rounded-\[16px\]/.test(pro), '아코디언 기본 접힘(details) 구조가 바뀌었다');
  return '켜짐 brand-600 흰 글씨 · 꺼짐 흰 알약 · UserCheck 8px · 링크·아코디언 유지';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.135 (v23.135) · 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.135$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.135', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23135"/.test(scripts) && /"verify:v23135:unit"/.test(scripts) && /"v23135-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23135-live-shots.mjs'), 'v23135-live-shots 스크립트 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.135 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
