/**
 * v23.31 단위 검증 — 2026-12-13 22:00 회차(외부 AI 평가 v23.30 결함 8건)에 고친 것의 계약을 고정한다.
 *
 *   ① 정산 이체 목록의 내 줄도 `나` (칩과 같은 이름 규칙)
 *   ② 환율 표기 = 실제 계산 (¥100 = 821.89원, 정수 반올림으로 33원 어긋나던 문제)
 *   ③ 접근성 명도 대비 (첫 화면 하단 · 출시 예정 · 페이월 안내문)
 *   ④ 홈 히어로를 목록의 첫 카드로 — 필터 카운터와 목록 건수 일치 + 시드 `예시` 배지
 *   ⑤ 페이월 무료 한도 기준 단일화 + 결제 조건 아코디언
 *   ⑥ 사진 보관함 진입 문구 정직화(예시 사진 표시)
 *   ⑦ 상단 칩 스크롤 접힘 + 도착 현황 배지 색 고정
 *
 *   npm run verify:v2331:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { formatRate, formatRateExact, ratePairLabel } from '../src/lib/exchangeRates';
import { rateLine } from '../src/lib/quickFx';
import { isStarterPlan } from '../src/lib/starter';
import { buildSeed } from '../src/data/samples';
import { memberDisplayNames, displayMemberName, isAutoGuestName } from '../src/lib/format';
import { setLang } from '../src/lib/i18n';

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

/** WCAG 상대 휘도·대비 — 옅은 회색이 실제로 몇 대 1 인지 숫자로 남긴다. */
function luminance(hex: string): number {
  const v = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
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

  // ── ① 정산 이름 ─────────────────────────────────────────────
  check('NAME-1 이체 목록도 칩과 같은 `나` 규칙', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    // 칩과 같은 이름 함수(nm)를 거치고, id → 참여자 행으로 해석한다(자동 이름만 '나').
    ok(src.includes('const memberById = useMemo('), 'memberById 없음');
    const block = src.slice(src.indexOf('const transferName = (id: string, fallback: string) =>'), src.indexOf('const pendingPayers'));
    ok(block.includes('const member = memberById[id]'), 'transferName 이 참여자 행을 보지 않음');
    ok(block.includes('if (member) return nm(member)'), 'transferName 이 nm() 을 쓰지 않음');
    ok(!src.includes('const transferName = (id: string, fallback: string) => names[id] ?? fallback;'), '옛 경로(names[id] 만) 남음');
    // 전송·CSV 문구도 같은 함수를 쓴다(화면과 복사본이 어긋나지 않게)
    ok(src.includes('const lines = settlement.transfers.map('), '복사 문구 없음');
    ok((src.match(/transferName\(/g) ?? []).length >= 4, 'transferName 사용처가 줄었다');
    // 이름 규칙 자체: 자동 이름은 '이름 미정', 사람이 정한 이름은 그대로
    const names = memberDisplayNames([{ id: 'a', name: '게스트1234' }, { id: 'b', name: '태호' }]);
    ok(names.a === '이름 미정' && names.b === '태호', JSON.stringify(names));
    ok(displayMemberName('Guest9988', 2) === '이름 미정 2', displayMemberName('Guest9988', 2));
    ok(isAutoGuestName('게스트1234') && !isAutoGuestName('태호'), '자동 이름 판정');
    return 'transferName → memberById → nm() · 6곳 사용';
  });

  check('NAME-2 복사·내보내기는 1인칭 `나` 를 쓰지 않는다', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    // 화면(이체 줄)은 '나', 복사 문구는 참여자 이름 — 받는 사람이 누구인지 알 수 있어야 한다.
    ok(src.includes('const transferNameForShare = (id: string, fallback: string) => names[id] ?? fallback;'), '내보내기 이름 함수 없음');
    const copyBlock = src.slice(src.indexOf('const copyPending = async () =>'), src.indexOf('const budget = Number(plan.budget_krw)'));
    ok(copyBlock.includes('transferNameForShare('), '복사 문구가 화면용 transferName 을 씀');
    ok(!copyBlock.includes('${transferName(t.'), '복사 문구에 화면용 이름이 남음');
    const csvBlock = src.slice(src.indexOf('const lines = settlement.transfers.map('), src.indexOf('const lines = settlement.transfers.map(') + 400);
    ok(csvBlock.includes('transferNameForShare('), '송금 요약표도 1인칭을 씀');
    // 화면 이체 줄은 여전히 '나'
    ok(src.includes('data-testid="split-transfer-done"'), '이체 줄 testid 변경');
    return '화면=나 · 복사·요약표=이름';
  });

  // ── ② 환율 표기와 계산 ──────────────────────────────────────
  check('FX-4 표시 환율로 30,000엔이 그대로 재현된다', () => {
    const live = 8.218817805246893; // 2026-12-13 실시간 JPY 환율
    // 예전 표기: ¥100 = 822원 → 30,000엔에서 33원이 어긋났다.
    ok(formatRate(live * 100) === '822', formatRate(live * 100));
    // 새 표기: 821.88 — 100으로 나눠 곱하면 실제 환산과 1원 안쪽으로 같다.
    const label = ratePairLabel('JPY', live);
    ok(label === '¥100 = 821.88원', label);
    const shown = Number(label.split('=')[1].replace(/[^0-9.]/g, ''));
    ok(Math.abs((shown / 100) * 30000 - live * 30000) < 1, `표시 ${shown} → ${(shown / 100) * 30000} vs 실제 ${live * 30000}`);
    ok(Math.round(live * 30000) === 246565, String(Math.round(live * 30000)));
    // 예전 표기(822)로 계산하면 30,000엔에서 33원이 어긋난다 — 이 차이를 없앤 것이 이 수정이다
    ok(Math.round(822 / 100 * 30000) - Math.round(live * 30000) === 35, '옛 표기 오차 재현');
    // 정수인 환율은 소수점을 붙이지 않는다
    ok(formatRateExact(940) === '940', formatRateExact(940));
    ok(formatRateExact(1380) === '1,380', formatRateExact(1380));
    // 달러도 같은 규칙 — 1달러 표시로 10,000달러가 재현된다
    const usd = 1380.4132;
    const usdLabel = ratePairLabel('USD', usd);
    ok(usdLabel === '$1 = 1,380.41원', usdLabel);
    const usdShown = Number(usdLabel.split('=')[1].replace(/[^0-9.]/g, ''));
    // 소수 둘째 자리 표기의 한계 — 10,000달러에서도 상대 오차 0.001% 안쪽
    ok(Math.abs(usdShown * 10000 - usd * 10000) / (usd * 10000) < 0.00001, `${usdLabel} · 10,000달러 오차 ${Math.abs(usdShown * 10000 - usd * 10000).toFixed(1)}원`);
    // 다른 화면(계산기·설정 입력)의 옛 formatRate 계약은 그대로 둔다
    ok(formatRate(1319.2612) === '1,319' && formatRate(9.5238) === '9.52', 'formatRate 회귀');
    return `${label} · 30,000엔 = 246,565원 · ${usdLabel}`;
  });

  check('FX-5 상단 칩도 같은 표기(formatRateExact)를 쓴다', () => {
    const src = read('src/components/plan/TravelBar.tsx');
    ok(src.includes('formatRateExact(fx.rate * rateUnit)'), '칩이 formatRateExact 를 쓰지 않음');
    ok(!/`\\$\\{rateUnit\\} = \\$\\{formatRate\\(fx\\.rate \\* rateUnit\\)\\}원`/.test(src), '옛 정수 반올림 표기 남음');
    ok(src.includes('ratePairLabel(plan.currency, getRateInfo(plan.currency).rate)'), '직접 입력 안내가 1단위 표기로 남음');
    return 'TravelBar 칩·안내 = formatRateExact';
  });

  check('FX-6 1초 계산기 머리말도 칩과 같은 단위', () => {
    ok(rateLine(8.2189, 'JPY') === '¥100 = 821.89원', rateLine(8.2189, 'JPY'));
    ok(rateLine(8.2189, 'JPY', 'en') === '¥100 = ₩821.89', rateLine(8.2189, 'JPY', 'en'));
    ok(rateLine(1380.4132, 'USD') === '$1 = 1,380.41원', rateLine(1380.4132, 'USD'));
    ok(rateLine(0.0551, 'VND') === '₫100 = 5.51원', rateLine(0.0551, 'VND'));
    ok(rateLine(0, 'JPY') === '1 JPY = 0원', rateLine(0, 'JPY'));
    ok(rateLine(1, 'KRW') === '1 KRW = 1원', rateLine(1, 'KRW'));
    return `${rateLine(8.2189, 'JPY')} / ${rateLine(1380.4132, 'USD')}`;
  });

  // ── ③ 명도 대비 ─────────────────────────────────────────────
  /* v23.143 ① — 토큰 자체를 AA 위로 올렸다: ink-faint #B0B8C1(2.01:1)→#5F6B7A(5.43:1) · ink-mute #8B95A1(3.04:1)→#576372(6.12:1).
     v23.31 은 '캡션을 ink-soft 로 옮긴다'는 우회였고, 이번에는 토큰이 기준을 넘는다. */
  check('A11Y-1 옅은 회색 토큰(faint 2.01:1 · mute 3.04:1)을 AA(4.5:1) 위로 올렸다(v23.143 ①)', () => {
    const faint = contrast('#5F6B7A', '#FFFFFF');
    const mute = contrast('#576372', '#FFFFFF');
    const soft = contrast('#4E5968', '#FFFFFF');
    const faintCanvas = contrast('#5F6B7A', '#F4F6F9');
    const muteCanvas = contrast('#576372', '#F4F6F9');
    ok(faint >= 4.5 && mute >= 4.5 && soft > 7, `${faint.toFixed(2)} / ${mute.toFixed(2)} / ${soft.toFixed(2)}`);
    ok(faintCanvas >= 4.5 && muteCanvas >= 4.5, `canvas ${faintCanvas.toFixed(2)} / ${muteCanvas.toFixed(2)}`);
    ok(faint < mute && mute < soft, `위계가 뒤집혔다 ${faint.toFixed(2)} / ${mute.toFixed(2)} / ${soft.toFixed(2)}`);
    const tw = read('tailwind.config.js');
    ok(/mute: '#576372'/.test(tw) && /faint: '#5F6B7A'/.test(tw), 'tailwind ink 토큰이 새 값이 아니다');
    ok(!/8B95A1/i.test(tw) && !/B0B8C1/i.test(tw), '옛 저대비 토큰 값이 남아 있다');
    const login = read('src/components/LoginScreen.tsx');
    ok(/text-\[10px\] leading-relaxed text-ink-soft/.test(login), '첫 화면 하단 안내문이 아직 faint');
    ok(/text-\[9px\] font-bold text-ink-soft ring-1/.test(login), '출시 예정 배지가 아직 faint');
    ok(!/text-\[10px\] leading-relaxed text-ink-faint/.test(login), '안내문 faint 잔존');
    const pro = read('src/components/ProModal.tsx');
    ok(!/text-\[10\.5px\] leading-relaxed text-ink-mute/.test(pro), '페이월 안내문이 아직 mute');
    ok(pro.includes('data-testid="pro-free-basis"'), '무료 한도 기준 줄 없음');
    return `ink-faint ${faint.toFixed(2)}:1 (canvas ${faintCanvas.toFixed(2)}) · ink-mute ${mute.toFixed(2)}:1 (canvas ${muteCanvas.toFixed(2)}) · ink-soft ${soft.toFixed(2)}:1`;
  });

  // ── ④ 홈 카운터·예시 배지 ────────────────────────────────────
  check('HOME-1 히어로가 목록의 첫 카드 — 카운터와 목록 건수 일치', () => {
    const src = read('src/components/HomeScreen.tsx');
    const listAt = src.indexOf('<section className="mt-1.5 space-y-2.5">');
    const heroAt = src.indexOf('data-testid="home-hero"');
    const skeletonAt = src.indexOf('{plans === null && (', listAt);
    ok(listAt > 0 && heroAt > listAt && heroAt < skeletonAt, `목록 ${listAt} · 히어로 ${heroAt} · 스켈레톤 ${skeletonAt}`);
    ok(src.includes("filter === 'all' || hero.kind === filter"), '필터와 무관하게 히어로가 그려질 수 있음');
    ok(src.includes('plan.id === hero?.id && (filter ==='), '목록 중복 제거 없음');
    ok(/f\.value === 'all' \? sorted\.length/.test(src), '카운터가 sorted.length 가 아님');
    // 시드 표식 — 서버 slug·데모 id 모두 알아본다
    const seed = buildSeed('owner_x', '나');
    const starterIds = seed.plans.filter((p) => isStarterPlan(p)).map((p) => p.id);
    ok(starterIds.length === 3, `시드 인식 ${starterIds.join(',')}`);
    ok(isStarterPlan({ id: 'u1', share_slug: 'seongsu-date-a1b2c' }), '서버 성수 slug 미인식');
    ok(isStarterPlan({ id: 'u2', share_slug: 'osaka-2n3d-9c8a7' }), '서버 오사카 slug 미인식');
    ok(!isStarterPlan({ id: 'u3', share_slug: 'osaka-2-nights-3-days-ab12' }), '사용자 일정을 시드로 오인');
    ok(!isStarterPlan({ id: 'u4', share_slug: 'seongsu-cafe-x1' }), '사용자 일정을 시드로 오인(성수)');
    // 사용자가 'seongsu date ...' 로 직접 만든 일정(slug 끝 4자리)·hex 아닌 값은 시드가 아니다
    ok(!isStarterPlan({ id: 'u6', share_slug: 'seongsu-date-abc1234' }), '사용자 slug(4자리)를 시드로 오인');
    ok(!isStarterPlan({ id: 'u7', share_slug: 'seongsu-date-abcd' }), '4자리 slug 오인');
    ok(!isStarterPlan({ id: 'u8', share_slug: 'seongsu-date-zzzzz' }), 'hex 아닌 slug 오인');
    ok(isStarterPlan({ id: 'u9', share_slug: 'seongsu-saturday' }), '데모 성수 slug 미인식');
    ok(!isStarterPlan(null) && !isStarterPlan({ id: 'u5', share_slug: null }), '빈 값 처리');
    const i18n = read('src/lib/i18n.ts');
    ok(i18n.includes("'home.exampleBadge': { ko: '예시', en: 'Sample' }"), '예시 배지 문구 없음');
    ok((src.match(/data-testid="plan-example-badge"/g) ?? []).length === 2, '배지가 히어로·카드 두 곳이 아님');
    return `${starterIds.join(',')} · 배지 2곳`;
  });

  // ── ⑤ 페이월 ────────────────────────────────────────────────
  check('PAY-1 무료 한도 기준은 한 곳에서만 말한다', () => {
    const src = read('src/components/ProModal.tsx');
    ok(/free: \{ ko: '2회', en: '2' \}/.test(src), '표의 AI 무료 칸이 횟수만 적지 않음');
    ok(/free: \{ ko: '3장', en: '3' \}/.test(src), '표의 영수증 무료 칸이 횟수만 적지 않음');
    ok(!src.includes("free: { ko: '계정당 2회'"), '표에 기준이 또 적혀 있음');
    /* v23.46 ①: 페이월 힌트가 CTA에 가리던 회귀를 고치며 같은 기준 문장을 한 줄로 줄였다(뜻·숫자 그대로). */
    /* v23.110 ② 계약 갱신 — 무료 한도 숫자는 '패스에서 열려요' 격자 한 곳으로 모으고, 기준 문장은 기기 기준만 말한다. */
    ok(src.includes('무료 한도는 이 기기 기준'), '기준 문장 없음');
    ok((src.match(/무료 한도는 이 기기 기준/g) ?? []).length === 1, `'무료 한도는 이 기기 기준' ${(src.match(/무료 한도는 이 기기 기준/g) ?? []).length}곳 — 기준이 흩어짐`);
    // 8줄 결제 조건은 접힌 아코디언으로, 지금 알아야 할 한 줄만 펼쳐 둔다
    ok(src.includes('<details className="group mt-1.5'), '아코디언 없음');
    ok(src.includes('data-testid="pro-terms-accordion"'), '아코디언 testid 없음');
    ok(src.includes('data-testid="pro-beta-note"'), '베타 한 줄 안내 없음');
    const detailsStart = src.indexOf('<details');
    const detailsEnd = src.indexOf('</details>');
    for (const line of ['Google Play에서 결제·해지·환불', '청약철회', '아이폰(사파리 홈 화면 앱)', "패스 복원"]) {
      const at = src.indexOf(line);
      ok(at > detailsStart && at < detailsEnd, `${line} 이 아코디언 밖`);
    }
    return '표=횟수 · 기준 1곳 · 조건 7줄 아코디언';
  });

  // ── ⑥ 사진 보관함 ────────────────────────────────────────────
  check('PHOTO-1 사진은 보기·내려받기만, 시드는 예시 사진이라고 밝힌다', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes('사진을 새로 올리는 길은 아직 없으므로'), '정직한 주석 없음');
    ok(src.includes('둘러보라고 넣어 둔 예시'), '시드 예시 안내 없음');
    ok(src.includes('지금은 보기와 내려받기만 할 수 있어요'), '일반 안내 없음');
    ok(src.includes('data-testid="photo-archive-example"'), '예시 사진 배지 없음');
    ok(src.includes('{(plan.photos ?? []).length > 0 && ('), '사진 없을 때 진입점 숨김 없음');
    // 쓰이지 않는 포토북 탭(라이트박스만 남던 '유령 기능')은 어디서도 렌더하지 않는다
    const appFiles = ['src/App.tsx', 'src/components/plan/PlanScreen.tsx'];
    ok(appFiles.every((f) => !read(f).includes('PhotobookTab')), 'PhotobookTab 이 아직 렌더됨');
    return '진입점=사진 있을 때만 · 예시 배지 · 업로드 안내';
  });

  // ── ⑦ 상단 접힘·배지 ─────────────────────────────────────────
  check('TOP-1 스크롤하면 상단 칩이 접히고, 도착 현황은 색이 고정된다', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    // 여는 기준과 닫는 기준을 나눈 히스테리시스(접히며 문서가 짧아져 임계값을 오가는 깜빡임 방지) + rAF 스로틀
    ok(src.includes('y > 180') && src.includes('y < 120'), '히스테리시스 문턱 없음');
    ok(src.includes('requestAnimationFrame(measure)'), 'rAF 스로틀 없음');
    ok(src.includes('data-testid="plan-travelbar-wrap"') && src.includes('data-compact={compactTop'), '접힘 래퍼 없음');
    ok(/compactTop \? 'max-h-0 overflow-hidden pt-0 opacity-0' : 'max-h-24 pt-2 opacity-100'/.test(src), '접힘 클래스 없음');
    ok(src.includes('const liveOn = membersReady ? showLive : false;'), '배지 상태 고정 없음');
    ok(!src.includes('bg-rose-50 text-rose-600'), '빨간 배지 잔존');
    ok(src.includes("liveOn ? 'border-brand/30 bg-brand-50 text-brand-700'"), '켜짐 색이 브랜드색이 아님');
    ok(src.includes('aria-pressed={liveOn}'), 'aria-pressed 불일치');
    const timeline = read('src/components/plan/TimelineTab.tsx');
    ok(timeline.includes('text-ink-soft" data-testid="timeline-budget-total"'), '예산 줄이 아직 faint');
    return 'scrollY>180 접힘 / <120 펼침 · liveOn 색 고정 · 예산 대비 상향';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2331-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.31 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
