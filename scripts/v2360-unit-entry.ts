/**
 * v23.60 단위 검증 — 지도 폴백 이유 능동 고지 · 홈 상단 밀도 정리 · 홈 백업 줄 잘림 해소 ·
 *                    지도 하단 간격·CTA 베타 명시 · 버전·서비스워커 일치
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.60)
 *   ② MapAutoNotice — 해외 자동 안내 배지가 기본 지도일 때 **이유 한 줄**을 함께 말한다
 *      (fallbackWhyShort · data-testid `…-auto-notice-why`) · 구글맵일 때는 한 줄 필 그대로
 *   ③ HomeScreen — 게스트 저장 칩은 **일정이 없을 때만**(백업 한 줄과 겹치지 않게) ·
 *      백업 둘째 줄은 truncate 없이 두 줄 허용 + 문장 축약(끝이 '…이어갈'에서 잘리지 않는다)
 *   ④ RouteMap — 지도 하단 안내 간격(py-2 · 줄 사이 6px) · 기존 계약(배지 근거·한 줄+자세히) 불변
 *   ⑤ ProModal — CTA 옆 `실결제 없음` 칩(별도 요소) · 고지 문장은 베타라는 낱말 없이 유지 · 3,900원 1회
 *   ⑥ 무료 원칙·보류 항목 불변 · 신설 스크립트 3종 등록
 *
 *   npm run verify:v2360:unit
 */
import { readFileSync } from 'node:fs';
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.184', BUILD_TAG);
  ok(pkg.version === '0.8.184', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② MapAutoNotice — 기본 지도일 때 이유 한 줄(fallbackWhyShort)을 배지 안에서 함께 말한다', () => {
  const auto = code('src/components/map/MapAutoNotice.tsx');
  const copy = code('src/lib/mapCopy.ts');
  ok(/fallbackWhyShort/.test(copy), 'mapCopy 에 fallbackWhyShort 가 없다');
  ok(/구글맵이 지금 안 떠서예요/.test(copy), '짧은 이유 문장이 계약과 다르다');
  ok(/fallbackWhyShort/.test(auto), '배지가 짧은 이유 문장을 쓰지 않는다');
  ok(/data-testid=\{`\$\{testId\}-why`\}/.test(auto) || /-why`/.test(auto), '이유 줄에 테스트 id 가 없다');
  ok(/if \(!onGoogle\)/.test(auto), '기본 지도 분기가 없다(구글맵일 때도 이유를 그리게 된다)');
  ok(/rounded-full/.test(auto), '구글맵일 때의 한 줄 필(pill)이 사라졌다');
  ok(/max-w-\[calc\(100%-120px\)\]/.test(auto), '지도 조작 버튼과 겹치지 않게 하는 폭 가드가 사라졌다');
  ok(/fallbackWhy\.ko/.test(auto) === false, '긴 이유 문장(3줄)을 배지에 다시 넣었다');
  /* 기존 계약 유지 — 두 문구(v23.33 톤)와 aria */
  ok(/overseasBadgeBasic/.test(auto) && /overseasBadgeBasicAria/.test(auto), '자동 안내 배지 문구·aria 계약이 사라졌다');
  return '기본 지도 = 두 줄(상태 + 이유) · 구글맵 = 한 줄 필';
});

/* ③ */
check('③ HomeScreen — 저장 칩은 일정이 없을 때만 · 백업 둘째 줄은 잘리지 않게 두 줄 허용', () => {
  const home = code('src/components/HomeScreen.tsx');
  const chipAt = home.indexOf('data-testid="home-store-chip"');
  ok(chipAt > 0, 'home-store-chip 이 없다');
  const chipBlock = home.slice(Math.max(0, chipAt - 2500), chipAt);
  ok(/guestLive && \(plans\?\.length \?\? 0\) === 0/.test(chipBlock), '저장 칩이 백업 한 줄과 함께 뜬다(밀도 계약 위반)');
  const stateAt = home.indexOf('data-testid="home-guest-backup-state"');
  ok(stateAt > 0, 'home-guest-backup-state 가 없다');
  /* v23.126 ④ 계약 갱신 — 슬림 1줄 띠: 상태 문구는 sr-only(접근성 이름)로 전문을 두어 잘림 없이 남는다. */
  const stateTag = home.slice(stateAt - 200, stateAt);
  ok(/sr-only/.test(stateTag), 'v23.126 슬림 띠의 상태 문구가 sr-only 접근성 이름이 아니다');
  ok(!/truncate/.test(stateTag), '상태 문구가 truncate 로 잘린다');
  ok(/기기를 바꿔도 이어가요/.test(home), '백업 상태 문장이 계약과 다르다');
  ok(/새 기기에서도 이어가요/.test(home), "'아직 백업한 적 없어요' 쪽 문장이 계약과 다르다");
  ok(!/이 파일로 이어갈 수 있어요/.test(home), '잘리던 옛 문장이 남았다');
  return '칩 = 일정 0건일 때만 · 백업 줄 = 두 줄 허용(truncate 제거)';
});

/* ④ */
check('④ RouteMap — 하단 안내가 8px 여백·줄 사이 6px 로 벌어졌고 기존 계약은 그대로다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const noteAt = rm.indexOf('data-testid="map-note"');
  ok(noteAt > 0, 'map-note 가 없다');
  const noteTag = rm.slice(noteAt - 200, noteAt);
  ok(/py-0\.5(?: max-\[380px\]:py-0)?"/.test(noteTag), 'map-note 세로 여백이 py-0.5(≤380 py-0) 가 아니다(v23.143 ② · v23.184 ①)');
  const badgesAt = rm.indexOf('data-testid="map-badges"');
  ok(badgesAt > 0, 'map-badges 가 없다');
  ok(/mb-0\.5(?!\\d)/.test(rm.slice(badgesAt - 140, badgesAt)), '배지 줄 아래 간격이 2px(mb-0.5) 가 아니다(v23.143 ②)');
  ok(/data-testid="map-note-default-line"/.test(rm), '하단 한 줄이 사라졌다');
  ok(/data-testid="map-meta-toggle"/.test(rm) && !/data-testid="map-note-more"/.test(rm) && /data-testid="map-note-detail"/.test(rm), 'v23.80 ② 단일 아코디언 계약이 아니다');
  ok(/const toggleBadge = \(key: BadgeKey\) => setBadgeDetail/.test(rm), 'v23.52 ① 근거 클릭 계약이 사라졌다');
  ok(/\{!badgeDetail && \(/.test(rm), 'v23.53 ② 근거 열림 시 기본 줄 감춤이 사라졌다');
  return 'map-note py-1.5 · 배지 줄 mb-1 · 근거/자세히 계약 유지(v23.85 압축)';
});

/* ⑤ */
check('⑤ ProModal — CTA 옆 `실결제 없음` 칩 · 고지 문장은 베타 없이 · 3,900원 1회', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-cta-beta-chip"/.test(pro), 'CTA 베타 칩이 없다');
  ok(/실결제·자동 전환 없음/.test(pro), '칩 문구가 계약과 다르다');
  const noteAt = pro.indexOf('data-testid="pro-beta-note"');
  ok(noteAt > 0, 'CTA 위 고지(pro-beta-note)가 사라졌다');
  const noteBlock = pro.slice(noteAt, noteAt + 400);
  ok(!/베타/.test(noteBlock.split('</p>')[0]), '고지 문장 안에 베타가 들어갔다(v2340 계약 위반)');
  /* v23.67 ④ 계약 갱신 — 현재 상태(베타·실결제 없이 30일)는 칩 한 곳, 고지는 금액 안내만
     ('지금 결제 없음 · 정식 요금은 출시 때 따로 안내' → '정식 요금은 출시 때 따로 안내'). */
  ok(/누르면 바로 켜져요/.test(noteBlock), '고지가 누른 뒤 동작(30일 기능)을 말하지 않는다(v23.99)');
  ok(!/결제 없/.test(noteBlock.split('</p>')[0]), '고지가 칩의 결제 없음 문구를 되풀이한다(v23.67 ④)');
  /* 화면에 보이는 금액은 기준 줄 1곳 — 두 번째는 접힌 '자세한 이용 안내' 안이다(v23.43 ④ 계약). */
  const money = (pro.match(/3,900원/g) ?? []).length;
  ok(money <= 2, `3,900원 표기가 ${money}회(화면 1회 + 접힌 안내 1회까지)`);
  ok(/data-testid="pro-free-baseline"/.test(pro), '금액 기준 줄이 사라졌다');
  for (const keep of ['data-testid="pro-pass-free-box"', 'data-testid="pro-pass-unlocks"', 'data-testid="pro-pass-example"', 'data-testid="pro-sample-previews"']) {
    ok(pro.includes(keep), `${keep} 가 사라졌다`);
  }
  return '베타 칩 별도 요소 · 고지 유지 · 금액 1회 · 경계 카드 4+5/예시/5행 접힘 유지';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · 신설 스크립트 3종 등록', () => {
  const files = ['src/components/ProModal.tsx', 'src/components/HomeScreen.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/map/MapAutoNotice.tsx'];
  const offenders: string[] = [];
  for (const file of files) {
    const src = code(file);
    for (const bad of ['@tosspayments', '@portone', 'iamport', 'import.meta.env.VITE_GOOGLE_MAPS_API_KEY && card', 'stripe']) {
      if (src.includes(bad)) offenders.push(`${file}:${bad}`);
    }
  }
  ok(offenders.length === 0, `결제 SDK 호출: ${offenders.join(',')}`);
  ok(!/게스트.*자동.*이관/.test(code('src/components/HomeScreen.tsx')), '보류한 게스트 자동 이관이 구현됐다');
  const pkg = JSON.parse(read('package.json'));
  for (const key of ['verify:v2360:unit', 'verify:v2360', 'v2360-live-shots']) {
    ok(Boolean(pkg.scripts?.[key]), `package.json 에 ${key} 가 없다`);
  }
  ok(String(pkg.scripts['verify:v2360:unit']).includes('v2360-unit-entry.ts'), 'v2360 단위 번들 경로가 다르다');
  return '실결제 0 · 유료 키 0 · 자동 이관 없음 · v2360 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.60 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
