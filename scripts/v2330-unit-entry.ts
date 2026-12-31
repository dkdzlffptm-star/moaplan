/**
 * v23.30 단위 검증 — 2026-12-13 20:00 회차에 고친 것의 계약을 고정한다.
 *
 *   ① 지출 카드의 환율 스냅샷 표기(`작성 시점 ¥100 = 940원`)와 시드 지출의 원본 값
 *   ② 구간 거리 표기의 '도심 도보 범위'(`직선 약 450m · 도심 도보 약 7~8분`)
 *   ③ 안전 영역(safe-area) 하단 여백 — 시트·라이트박스·로그인 푸터
 *   ④ 라이트박스 터치 스와이프 배선
 *
 *   npm run verify:v2330:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { ratePairLabel } from '../src/lib/exchangeRates';
import { distanceLabel } from '../src/lib/geo';
import { buildSeed } from '../src/data/samples';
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

function main() {
  setLang('ko');

  // VER-1 — 버전 한 곳(화면·백업·SW·package.json) 일치
  check('VER-1 버전 0.8.33 (v23.33) 일치', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양·세 곳 일치만 본다(지난 회차 정책).
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  // FX-1 — 환율 문구는 상단 칩과 같은 단위 규칙. 엔·동은 100단위, 달러는 1단위.
  check('FX-1 환율 스냅샷 문구(칩과 같은 단위)', () => {
    ok(ratePairLabel('JPY', 9.4) === '¥100 = 940원', ratePairLabel('JPY', 9.4));
    ok(ratePairLabel('JPY', 9.4, true) === '¥100 = ₩940', ratePairLabel('JPY', 9.4, true));
    ok(ratePairLabel('USD', 1380) === '$1 = 1,380원', ratePairLabel('USD', 1380));
    ok(ratePairLabel('VND', 0.055) === '₫100 = 5.5원', ratePairLabel('VND', 0.055));
    ok(ratePairLabel('JPY', 0) === '' && ratePairLabel('JPY', Number.NaN) === '', '0·NaN 이 빈 문구가 아님');
    return `${ratePairLabel('JPY', 9.4)} / ${ratePairLabel('USD', 1380)}`;
  });

  // FX-2 — 오사카 시드 지출은 '결제 당시 값'을 함께 남긴다(8,000 × 9.40 = 75,200).
  check('FX-2 시드 지출의 현지 금액·환율 스냅샷', () => {
    const seed = buildSeed('owner_x', '나');
    const exp = seed.expenses.find((e) => e.id === 'exp_o4');
    ok(Boolean(exp), 'exp_o4 없음');
    ok(exp!.original_amount === 8000 && exp!.original_currency === 'JPY', `원본 ${exp!.original_amount} ${exp![`original_currency`]}`);
    ok(exp!.applied_rate === 9.4, `환율 ${exp!.applied_rate}`);
    ok(Math.round((exp!.original_amount ?? 0) * (exp!.applied_rate ?? 0)) === exp!.amount, '원본×환율 ≠ 원화 금액');
    ok(exp!.amount === 75200, `금액 ${exp!.amount}`);
    // 현지 금액은 제목이 말하고, 카드의 환율 줄은 '그때 환율'만 적는다(중복 없음)
    ok(exp!.title.includes('¥8,000'), `제목에 현지 금액 없음: ${exp!.title}`);
    return `${exp!.title} · ${ratePairLabel('JPY', exp!.applied_rate!)} → ${exp!.amount.toLocaleString()}원`;
  });

  // FX-3 — 카드에는 '작성 시점' 표기 + 2% 이상 차이날 때만 '지금' 한 줄.
  check('FX-3 지출 카드의 스냅샷 표기·현재 환율 병기', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    ok(src.includes('data-testid="expense-fx"'), 'expense-fx 없음');
    ok(src.includes("tr('작성 시점 환율', 'rate at entry')"), '작성 시점 문구 없음');
    ok(src.includes('data-testid="expense-fx-now"'), '현재 환율 줄 없음');
    ok(src.includes('ratePairLabel(snapshotCurrency, snapshotRate)'), '스냅샷 환율 표기 없음');
    ok(/\/ snapshotRate >= 0\.02/.test(src), '2% 문턱 없음');
    ok(src.includes("snapshotCurrency !== 'KRW'"), '원화(KRW) 예외 가드 없음');
    ok(src.includes('기록한 날 환율로 계산'), '계산 기준 안내 없음');
    return 'expense-fx + expense-fx-now(2% 이상)';
  });

  // DIST-2 — 1.5km 안쪽은 '도심 도보' 기준 + 범위. 453m 는 7~8분.
  check('DIST-2 도심 도보 범위 표기', () => {
    ok(distanceLabel(0.453) === '직선 약 450m · 도심 도보 약 7~8분', distanceLabel(0.453));
    ok(distanceLabel(0.42) === '직선 약 420m · 도심 도보 약 6~7분', distanceLabel(0.42));
    ok(distanceLabel(0.15) === '직선 약 150m · 도심 도보 약 2~3분', distanceLabel(0.15));
    ok(distanceLabel(1.4).includes('도심 도보 약 21~25분'), distanceLabel(1.4));
    // 같은 '1.5km' 가 도보·차로 두 갈래로 갈라지지 않는다(화면에 찍히는 값으로 분기)
    ok(distanceLabel(1.48).includes('도심 도보') && distanceLabel(1.51).includes('도심 도보'), `1.48 ${distanceLabel(1.48)} / 1.51 ${distanceLabel(1.51)}`);
    ok(distanceLabel(1.56) === '직선 약 1.6km · 차로 환산 약 5분', distanceLabel(1.56));
    // 1.5km 이상은 그대로(차로·대중교통·장거리)
    ok(distanceLabel(2.4) === '직선 약 2.4km · 차로 환산 약 8분', distanceLabel(2.4));
    ok(distanceLabel(150) === '직선 약 150.0km · 장거리 이동', distanceLabel(150));
    ok(distanceLabel(0.005) === '직선 약 5m · 걸어서 바로', distanceLabel(0.005));
    setLang('en');
    ok(distanceLabel(0.453) === 'Straight ~450m · ~7–8 min walk in the city', distanceLabel(0.453));
    setLang('ko');
    return `${distanceLabel(0.453)} / ${distanceLabel(2.4)}`;
  });

  // SAFE-1 — safe-bottom 과 pb-* 를 같이 쓰면 유틸리티가 inset 을 덮는다 → 한 클래스로 계산.
  check('SAFE-1 하단 안전 영역이 유틸리티에 덮이지 않는다', () => {
    const clashes: string[] = [];
    for (const file of ['src/components/LoginScreen.tsx', 'src/components/plan/PlanScreen.tsx', 'src/components/ui/Sheet.tsx']) {
      const src = read(file);
      // 한 className 안에 safe-bottom 과 pb-<숫자> 가 같이 있으면 pb 가 이긴다
      const re = /className="[^"]*safe-bottom[^"]*\bpb-\d+[^"]*"/g;
      const hit = src.match(re);
      if (hit) clashes.push(`${file}: ${hit[0]}`);
    }
    ok(clashes.length === 0, clashes.join(' | '));
    ok(read('src/components/ui/Sheet.tsx').includes("'pb-[calc(env(safe-area-inset-bottom,0px)+20px)]'"), '시트(푸터 없음) 하단 여백 없음');
    ok(read('src/components/plan/PlanScreen.tsx').includes('pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 text-white'), '라이트박스 하단 여백 없음');
    ok(read('src/components/LoginScreen.tsx').includes('pb-[calc(env(safe-area-inset-bottom,0px)+12px)] text-center'), '로그인 푸터 하단 여백 없음');
    return 'safe-bottom+pb-* 충돌 0 · 시트 20px · 라이트박스·로그인 12px';
  });

  // SWIPE-1 — 라이트박스는 가로 40px·세로 대비 1.4배 넘게 밀면 이전/다음, 그 직후 탭은 닫기 아님.
  check('SWIPE-1 라이트박스 터치 스와이프 배선', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes('onTouchStart={onLightboxTouchStart}') && src.includes('onTouchEnd={onLightboxTouchEnd}'), '터치 핸들러 미연결');
    ok(src.includes('Math.abs(dx) < 40'), '가로 40px 문턱 없음');
    ok(src.includes('Math.abs(dx) < Math.abs(dy) * 1.4'), '세로 스크롤 구분 없음');
    ok(src.includes('photoSwipedAt.current = Date.now()'), '스와이프 뒤 탭 삼킴 없음');
    ok(src.includes('Date.now() - photoSwipedAt.current < 350'), '탭 무시 시간 없음');
    // 사진이 1장이어도 가로 스와이프면 click 을 삼켜야 한다(닫히면 안 됨) — 시각 기록이 조기 반환보다 앞
    const endBlock = src.slice(src.indexOf('const onLightboxTouchEnd'), src.indexOf('const onLightboxBackdropClick'));
    ok(endBlock.indexOf('photoSwipedAt.current = Date.now()') < endBlock.indexOf('archivePhotos.length < 2'), '1장 스와이프가 닫기로 샘');
    ok(endBlock.includes('event.touches.length !== 1') === false && src.slice(src.indexOf('const onLightboxTouchStart'), src.indexOf('const onLightboxTouchEnd')).includes('event.touches.length !== 1'), '멀티터치 가드 없음');
    ok(endBlock.includes('event.touches.length > 0'), '두 번째 손가락이 남은 상태 처리 없음');
    ok(src.includes('touch-pan-y'), '가로 제스처와 브라우저 뒤로가기 충돌 방지(touch-pan-y) 없음');
    ok(src.includes('data-testid="photo-lightbox-stage"'), '스테이지 testid 없음');
    ok(src.includes('data-testid="photo-lightbox-hint"'), '스와이프 힌트 없음');
    return '40px · 1.4배 · 350ms 가드 · 1장·멀티터치 방어 · 힌트';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2330-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.30 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
