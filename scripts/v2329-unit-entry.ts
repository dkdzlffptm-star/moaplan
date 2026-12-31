/**
 * v23.29 단위 검증 — 2026-12-13 17:00 회차에 다듬은 것의 계약을 고정한다.
 *   ① 이름 없는 게스트(`게스트8983`) → 화면 `이름 미정`(데이터는 그대로)
 *   ② 페이월 자기모순 제거('팀 전체 해제' 없음) · iOS 안내 · '패스 복원'
 *   ③ 무료 한도 문구 기준 통일(계정 2회 · 일정 3장 + 베타 기기 기준 한 줄)
 *   ④ Apple 아이콘 대비 · 환율 칩 100단위 표기 · 상단 도시명 반복 제거
 *   ⑤ 동선 지도 fitBounds 픽셀 여백 · '지도에서 추가'
 *
 *   npm run verify:v2329:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { displayMemberName, isAutoGuestName, memberDisplayNames } from '../src/lib/format';
import { settleExpenses } from '../src/lib/settlement';
import { setLang } from '../src/lib/i18n';
import type { Expense, Member } from '../src/types';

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

function member(id: string, name: string, isMe = false): Member {
  return { id, plan_id: 'p1', name, role: 'member', is_me: isMe } as Member;
}

function main() {
  setLang('ko');

  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  // GUEST-1 — 자동 게스트 이름 판별
  check('GUEST-1 자동 게스트 이름만 골라낸다', () => {
    ok(isAutoGuestName('게스트8983'), '게스트8983 미탐지');
    ok(isAutoGuestName('Guest1024'), 'Guest1024 미탐지');
    ok(isAutoGuestName('  게스트1024  '), '앞뒤 공백 미탐지');
    ok(isAutoGuestName('　Guest8899　'), '전각 공백 미탐지');
    ok(!isAutoGuestName('게스트'), '이름 없는 게스트는 자동 이름이 아니다');
    ok(!isAutoGuestName('태호'), '사람 이름을 자동 이름으로 봤다');
    ok(!isAutoGuestName('김게스트1234'), '앞에 글자가 붙은 이름을 자동 이름으로 봤다');
    ok(!isAutoGuestName('게스트하우스'), '게스트하우스를 자동 이름으로 봤다');
    return '게스트/Guest + 3~4자리만';
  });

  // GUEST-2 — 화면용 이름(여러 명이면 번호)
  check('GUEST-2 화면에는 이름 미정(여러 명이면 번호)', () => {
    ok(displayMemberName('게스트8983') === '이름 미정', displayMemberName('게스트8983'));
    ok(displayMemberName('게스트8983', 2) === '이름 미정 2', displayMemberName('게스트8983', 2));
    ok(displayMemberName('태호') === '태호', '사람 이름이 바뀌었다');
    setLang('en');
    ok(displayMemberName('게스트8983') === 'Unnamed', displayMemberName('게스트8983'));
    ok(displayMemberName('게스트8983', 3) === 'Unnamed 3', displayMemberName('게스트8983', 3));
    setLang('ko');
    const map = memberDisplayNames([
      { id: 'a', name: '나' },
      { id: 'b', name: '게스트1111' },
      { id: 'c', name: '지민' },
      { id: 'd', name: '게스트2222' },
    ]);
    ok(map.a === '나' && map.c === '지민', '사람 이름 보존 실패');
    ok(map.b === '이름 미정' && map.d === '이름 미정 2', `자동 이름 매핑 ${JSON.stringify(map)}`);
    return JSON.stringify(map);
  });

  // GUEST-3 — 데이터(정산 계산)의 이름은 그대로 — 보여 줄 때만 다듬는다
  check('GUEST-3 정산 계산의 이름은 원본 유지', () => {
    const members = [member('a', '나', true), member('b', '게스트8983')];
    const expenses: Expense[] = [
      {
        id: 'e1',
        plan_id: 'p1',
        title: '호텔',
        amount: 100000,
        currency: 'KRW',
        payer_id: 'a',
        participant_ids: ['a', 'b'],
        category: 'stay',
        spent_on: '2026-12-13',
      } as Expense,
    ];
    const settlement = settleExpenses(expenses, members);
    ok(settlement.transfers.length === 1, `이체 ${settlement.transfers.length}건`);
    ok(settlement.transfers[0].from_name === '게스트8983', `원본 이름 ${settlement.transfers[0].from_name}`);
    ok(settlement.transfers[0].amount === 50000, `금액 ${settlement.transfers[0].amount}`);
    // 화면에서만 이름 미정으로
    const map = memberDisplayNames(members);
    ok(settlement.transfers[0].from_name !== map.b, '표시용 이름이 계산 결과를 덮어썼다');
    return `${settlement.transfers[0].from_name} → ${settlement.transfers[0].to_name} ${settlement.transfers[0].amount}`;
  });

  // SPLIT-1 — 정산·리포트 화면이 표시용 이름을 쓴다
  check('SPLIT-1 정산·리포트가 표시용 이름을 쓴다', () => {
    const split = read('src/components/plan/SplitTab.tsx');
    ok(split.includes('memberDisplayNames(members)'), 'SplitTab 표시용 이름 없음');
    ok(split.includes('data-testid="split-unnamed-hint"'), '이름 미정 안내 없음');
    ok(split.includes('transferName(t.from_id, t.from_name)'), '송금 줄 이름 미적용');
    const report = read('src/components/plan/SettlementReportSheet.tsx');
    ok(report.includes('memberDisplayNames(members)'), '리포트 이름 미적용');
    return 'split + report';
  });

  // GUEST-4 — 내 줄은 '이름 미정'이 아니라 '나'
  check('GUEST-4 내 줄은 이름 미정이 아니라 나', () => {
    const split = read('src/components/plan/SplitTab.tsx');
    ok(split.includes("m.is_me && isAutoGuestName(m.name) ? tr('나', 'Me')"), 'SplitTab 내 줄 처리 없음');
    ok(split.includes('isAutoGuestName(m.name) && !m.is_me'), '안내문이 내 줄까지 센다');
    const report = read('src/components/plan/SettlementReportSheet.tsx');
    ok(report.includes("if (m.is_me && isAutoGuestName(m.name)) map[m.id] = tr('나', 'Me')"), '리포트 내 줄 처리 없음');
    return 'split + report';
  });

  // PAYWALL-1 — 자기모순 문구 제거
  check('PAYWALL-1 페이월에 팀 전체 해제 약속이 없다', () => {
    const src = read('src/components/ProModal.tsx');
    ok(!src.includes('3,900원으로 팀 전체 해제'), '헤드라인 모순 잔존');
    ok(!src.includes('모두 해제돼요'), '카드 안내 모순 잔존');
    /* v23.43 ②: 헤드라인이 '지금은 무료'로 바뀌어 '팀 패스 30일' 표현은 유지하되 금액은 카드로 내렸다. */
    ok(src.includes('팀\\u00A0패스 30일') || src.includes('팀 패스 30일'), '새 헤드라인 없음');
    ok(src.includes('기기 1대'), '베타 기기 1대 안내 없음');
    ok(src.includes('패스 복원') && !src.includes('구매 복원'), '복원 명칭 미정리');
    ok(/아이폰|iPhone/.test(src), 'iOS 안내 없음');
    ok(read('src/lib/i18n.ts').includes("'me.restore': { ko: '패스 복원'"), '설정 복원 명칭');
    return '헤드라인·카드·복원·iOS';
  });

  // LIMIT-1 — 무료 한도 문구 기준 통일
  check('LIMIT-1 무료 한도는 계정 2회·일정 3장 + 베타 기기 기준 안내', () => {
    const pro = read('src/components/ProModal.tsx');
    ok(pro.includes('계정당 2회') && pro.includes('일정당 3장'), '비교표 기준 미정리');
    ok(!pro.includes('기기당 2회') && !pro.includes('기기당 3장'), '비교표에 기기당 잔존');
    ok(pro.includes('베타에서는 이 기기 기준'), '베타 기기 기준 안내 없음');
    ok(pro.includes('data-testid="pro-free-basis"'), '무료 한도 기준 한 곳');
    // v23.37: 카드의 혜택 4줄은 바로 위 비교표와 같은 말이라 없앴다 — 표에 남아 있는지로 본다.
    ok(/영수증 AI 스캔[\s\S]{0,200}무제한/.test(pro), '혜택 문구 미정리');
    const receipt = read('src/components/plan/ReceiptScanSheet.tsx');
    ok(receipt.includes('이 일정 무료 스캔'), '영수증 시트 문구 미정리');
    ok(receipt.includes('베타: 기기 기준'), '영수증 시트 베타 표기 없음');
    const settings = read('src/components/SettingsScreen.tsx');
    ok(settings.includes('베타에서는 기기 기준'), '설정 한도 안내 없음');
    return 'ProModal · ReceiptScanSheet · SettingsScreen';
  });

  // LOGIN-1 — Apple 아이콘 대비
  check('LOGIN-1 Apple 아이콘이 배경에 묻히지 않는다', () => {
    const src = read('src/components/LoginScreen.tsx');
    ok(/function AppleIcon\(\)[\s\S]*?fill="currentColor"/.test(src), 'Apple 아이콘이 currentColor 가 아님');
    ok(!src.includes("fill=\"#fff\" aria-hidden"), 'Apple 아이콘 흰색 고정 잔존');
    ok(!src.includes("'opacity-40 grayscale'"), '아이콘 투명도 40% 잔존');
    ok(src.includes("'opacity-75 grayscale'"), '완화된 아이콘 톤 없음');
    return 'currentColor · opacity 75%';
  });

  // CHIP-1 — 환율 칩 100단위·도시명 반복 제거·페이드 재계산
  check('CHIP-1 환율 칩은 100단위로 짧게, 도시명은 한 번만', () => {
    const src = read('src/components/plan/TravelBar.tsx');
    ok(src.includes('const rateUnit =') && src.includes('fx.rate < 20 ? 100 : 1'), '100단위 규칙 없음');
    ok(!/\{cityLabel\} \{tr\('현지', 'local'\)\}/.test(src), '현지 시각 칩에 도시명 잔존');
    ok(src.includes('dataText(weather.location) !== cityLabel'), '날씨 위치 중복 제거 없음');
    ok(src.includes('MutationObserver'), '칩 늘어날 때 페이드 재계산 없음');
    ok(src.includes('w-4 rounded-r-2xl'), '페이드 폭 미조정');
    return 'rateUnit 100 · 현지 시각 · 날씨 위치 · MutationObserver';
  });

  // MAP-1 — fitBounds 픽셀 여백·지도 버튼 문구
  check('MAP-1 동선 지도 여백은 픽셀 기준, 버튼은 지도에서 추가', () => {
    const leaflet = read('src/components/map/LeafletMap.tsx');
    /* v23.46 ④: 지도 위 전환 탭·해외 배지를 피하려고 위 여백이 prop 이 됐다(기본 36 — v23.29 값 그대로). */
    ok(leaflet.includes('paddingTopLeft: [28, fitPaddingTop]') && leaflet.includes('fitPaddingTop = 36'), 'Leaflet 여백 미적용');
    ok(leaflet.includes('paddingBottomRight: [56, 48 + hiddenBottom]'), 'Leaflet 아래·오른쪽 여백 미적용');
    ok(!leaflet.includes('bounds.pad(0.18)'), '비율 여백 잔존');
    ok(read('src/components/map/GoogleMapView.tsx').includes('bottom: 52'), 'Google 여백 미적용');
    ok(read('src/components/map/KakaoMapView.tsx').includes('setBounds(bounds, fitPaddingTop, 56, 52 + hiddenBottom, 28)'), 'Kakao 여백 미적용');
    ok(read('src/components/plan/RouteMap.tsx').includes("'지도에서 추가'"), '지도 버튼 문구 미정리');
    return 'Leaflet·Google·Kakao · 지도에서 추가';
  });

  // TIMELINE-1 — 구간 줄은 화살표만(카드 길 찾기와 중복 없음)
  check('TIMELINE-1 구간 줄은 화살표 아이콘만', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    const block = src.slice(src.indexOf('data-testid="route-go"') - 600, src.indexOf('data-testid="route-go"') + 900);
    ok(block.includes('CornerUpRight'), '구간 아이콘이 화살표가 아님');
    ok(!/<Compass size=\{12\} \/>\s*<span aria-hidden="true"/.test(block), '구간 줄에 나침반 잔존');
    return 'CornerUpRight + ›';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2329-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.29 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
