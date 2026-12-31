/**
 * v23.28 단위 검증 — 이번 회차에 다듬은 것(지난 사진 보관함 크게 보기·전체 내려받기·Day 정렬,
 * 구간 길찾기 32px)의 계약을 고정한다.
 *
 *   npm run verify:v2328:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { dataUrlToBytes, makeZip, sortPhotosForArchive } from '../src/lib/albumExport';
import { distanceLabel } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';
import type { PlanPhoto } from '../src/types';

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

function photo(id: string, day: number, createdAt: string): PlanPhoto {
  return {
    id,
    item_id: null,
    place_name: `장소 ${id}`,
    day_index: day,
    uploader: '나',
    caption: '',
    orig_kb: 3000,
    comp_kb: 200,
    saved_pct: 93,
    width: 1200,
    height: 900,
    data_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    created_at: createdAt,
  };
}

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

  // PHOTO-SORT-1 — 올린 순서가 아니라 Day → 올린 시각 순. 원본 배열은 그대로.
  check('PHOTO-SORT-1 보관함은 Day·시각 순으로 정렬한다', () => {
    const input = [photo('c', 2, '2026-12-12T09:00:00Z'), photo('a', 1, '2026-12-12T08:00:00Z'), photo('b', 1, '2026-12-12T07:00:00Z'), photo('d', 2, '2026-12-12T06:00:00Z')];
    const out = sortPhotosForArchive(input).map((p) => p.id).join('');
    ok(out === 'badc', `정렬 결과 ${out}`);
    ok(input.map((p) => p.id).join('') === 'cabd', '원본 배열이 바뀌었다');
    ok(sortPhotosForArchive([]).length === 0, '빈 목록');
    // day_index 가 비어 있으면 Day 1 로 본다(손상 데이터 방어)
    const broken = { ...photo('x', 0, '') } as PlanPhoto;
    ok(sortPhotosForArchive([broken]).length === 1, '빈 day_index 방어');
    return out;
  });

  // PHOTO-ZIP-1 — 전체 내려받기는 라이브러리 없이 만든 ZIP(PK 시그니처)이고, data URL 을 바이트로 푼다.
  check('PHOTO-ZIP-1 전체 내려받기 ZIP 생성', () => {
    const bytes = dataUrlToBytes('data:image/jpeg;base64,/9j/4AAQ');
    ok(bytes.length === 6, `바이트 ${bytes.length}`);
    const blob = makeZip([{ name: 'photos/01-도톤보리.jpg', bytes }, { name: 'captions.txt', bytes: new TextEncoder().encode('1. [Day 1] 도톤보리') }]);
    ok(blob.type === 'application/zip', `type ${blob.type}`);
    ok(blob.size > bytes.length, `size ${blob.size}`);
    return `${blob.size} bytes · application/zip`;
  });

  // PHOTO-UI-1 — 보관함: 사진 탭 → 크게 보기, 카드 내려받기 32px, 전체 내려받기 36px.
  check('PHOTO-UI-1 보관함 UI 계약(크게 보기·내려받기)', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes('data-testid="photo-archive-open"'), '크게 보기 버튼 없음');
    ok(src.includes('data-testid="photo-lightbox"'), '라이트박스 없음');
    ok(src.includes('data-testid="photo-archive-zip"'), '전체 내려받기 없음');
    ok(src.includes('data-testid="photo-archive-download"'), '카드 내려받기 없음');
    ok(/photo-archive-download[\s\S]{0,200}min-h-\[32px\]/.test(src) || /min-h-\[32px\][\s\S]{0,300}photo-archive-download/.test(src), '카드 내려받기 32px 아님');
    ok(src.includes('min-h-[36px] items-center gap-1.5 rounded-full border border-[#DCE7F7]'), '전체 내려받기 36px 아님');
    ok(src.includes('min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-white/15'), '라이트박스 내려받기 40px 아님');
    // 예전의 작은 밑줄 링크(36×16)가 남아 있으면 터치가 안 된다.
    ok(!src.includes('className="mt-1 inline-block text-[10.5px] font-bold text-brand underline"'), '옛 작은 내려받기 링크 잔존');
    ok(src.includes('sortPhotosForArchive(plan?.photos ?? [])'), '정렬 헬퍼 미사용');
    return 'open · lightbox · zip · download 32/36/40px';
  });

  // PHOTO-UI-2 — 라이트박스는 원본 비율(object-contain)로 보여 주고, 이전/다음·닫기 44px.
  check('PHOTO-UI-2 라이트박스 원본 비율·44px 버튼', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes('className="max-h-full max-w-full object-contain"'), 'object-contain 아님');
    ok(src.includes('data-testid="photo-lightbox-prev"') && src.includes('data-testid="photo-lightbox-next"'), '이전/다음 없음');
    const close = /data-testid="photo-lightbox-close"/.test(src);
    ok(close, '닫기 없음');
    ok((src.match(/h-11 w-11/g) ?? []).length >= 3, 'h-11(44px) 버튼 부족');
    ok(src.includes('data-testid="photo-lightbox-caption"'), '캡션 없음');
    return 'object-contain · h-11 ×3 (닫기·이전·다음)';
  });

  // TAP-1 — 일정 카드 구간 길찾기(route-go)가 30×24 였다 → 32px 높이·36px 폭.
  check('TAP-1 구간 길찾기 32px', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    ok(src.includes('inline-flex min-h-[32px] min-w-[32px] items-center justify-center gap-0.5 rounded-full border border-brand-200 bg-white px-2'), 'route-go 32px 아님');
    ok(!src.includes('min-h-[24px] items-center gap-0.5 rounded-full border border-brand-200'), '옛 24px 링크 잔존');
    // v23.29: 카드 '길 찾기'의 나침반과 겹쳐 보여 구간은 화살표 아이콘으로 바뀌었다.
    ok(src.includes('<CornerUpRight size={12} />'), '아이콘 12px 아님');
    return 'route-go 36×32';
  });

  // MAP-1 — 지도 핀 번호 30px 은 지도 관례이자 pinSpread(중심 32px) 계약과 묶여 있어 그대로 둔다.
  check('MAP-1 지도 핀 30px·흩뿌리기 반지름 유지', () => {
    const css = read('src/index.css');
    ok(/\.mp-pin \{[^}]*width: 30px;[^}]*height: 30px;/s.test(css), '핀 30px 아님');
    const spread = read('src/components/map/LeafletMap.tsx') + read('src/lib/pinSpread.ts');
    ok(/19/.test(spread), 'pinSpread 반지름 19px 흔적 없음');
    return '30px 핀 · 19px 흩뿌리기(중심 간격 32px)';
  });

  // PHOTO-UI-3 — 라이트박스도 시트처럼 오버레이 스택에 등록해 뒤로가기·Escape 가 이것만 닫는다.
  check('PHOTO-UI-3 라이트박스 뒤로가기·Escape 처리', () => {
    const src = read('src/components/plan/PlanScreen.tsx');
    ok(src.includes("import { registerOverlay } from '../../lib/overlay';"), 'registerOverlay 미사용');
    ok(/photoOpen[\s\S]{0,900}registerOverlay\(\(\) => setPhotoView\(null\)\)/.test(src), '라이트박스 오버레이 등록 없음');
    ok(src.includes("window.addEventListener('keydown', onKey, true)"), 'Escape 캡처 단계 처리 없음');
    ok(src.includes("event.key === 'ArrowLeft'") && src.includes("event.key === 'ArrowRight'"), '키보드 이전/다음 없음');
    return 'registerOverlay + Escape/←/→';
  });

  // PHOTO-ZIP-2 — iOS Safari 는 blob: + download 를 무시하므로 파일 공유 시트로 먼저 넘긴다(실패 시 앵커 폴백).
  check('PHOTO-ZIP-2 iOS 공유 시트 폴백', () => {
    const src = read('src/lib/albumExport.ts');
    ok(src.includes('/iPad|iPhone|iPod/'), 'iOS 판별 없음');
    ok(src.includes('nav.canShare?.({ files: [file] })'), 'canShare 판별 없음');
    ok(src.includes('saveBlob(blob, filename)'), '앵커 폴백 없음');
    return 'iOS → share(files) → 실패 시 download';
  });

  // PAY-1 — 스토어 미출시인데 있던 'Google Play 구독 관리' 링크, 단일 옵션의 '추천' 배지, 무제한 vs 무제한 행을 정리.
  check('PAY-1 팀 패스 화면 정리(링크·배지·중복행)', () => {
    const src = read('src/components/ProModal.tsx');
    ok(!src.includes('Google Play 구독 관리') && !src.includes('store/account/subscriptions'), 'Google Play 구독 관리 링크 잔존');
    ok(!src.includes("tr('추천', 'Best')"), '추천 배지 잔존');
    ok(!/free: \{ ko: '무제한'[^}]*\}, pro: \{ ko: '무제한'/.test(src), '무제한 vs 무제한 행 잔존');
    ok(src.includes('data-testid="pro-free-note"'), '무료 무제한 안내 한 줄 없음');
    ok(!src.includes('결제와 환불은 Google Play에서 처리되며'), '베타에 결제가 있는 것처럼 읽히는 문구');
    return '구독관리 0 · 추천 0 · 중복행 0 · 무료 안내 1줄';
  });

  // DIST-1 — 직선거리·어림 시간임이 드러나게. 453m 를 450m 로 어림하고 '직선 약'을 붙인다.
  check('DIST-1 거리 표기 직선·도심 도보 범위', () => {
    // v23.30: 실측처럼 읽히지 않게 '도심' 기준임을 밝히고 분을 범위로 적는다.
    ok(distanceLabel(0.453) === '직선 약 450m · 도심 도보 약 7~8분', distanceLabel(0.453));
    ok(/도심 도보 약 \d+~\d+분/.test(distanceLabel(0.453)), '도보 시간이 범위가 아니다');
    ok(distanceLabel(0.005) === '직선 약 5m · 걸어서 바로', distanceLabel(0.005));
    ok(distanceLabel(2.4) === '직선 약 2.4km · 차로 환산 약 8분', distanceLabel(2.4));
    ok(distanceLabel(150) === '직선 약 150.0km · 장거리 이동', distanceLabel(150));
    ok(distanceLabel(0) === '바로 인접', distanceLabel(0));
    return `${distanceLabel(0.453)} / ${distanceLabel(2.4)}`;
  });

  // LOGIN-1 — 카카오·Apple '출시 예정' 버튼은 원색 대신 옅은 회색 톤.
  check('LOGIN-1 미출시 로그인 버튼 비활성 톤', () => {
    const src = read('src/components/LoginScreen.tsx');
    // v23.29: 글자는 ink-soft, 아이콘은 75% — 흰 Apple 아이콘이 연회색에 묻히지 않게.
    ok(src.includes("ready ? p.className : 'border border-[#E8EBEF] bg-[#F5F6F8] text-ink-soft'"), '비활성 톤 클래스 없음');
    ok(src.includes('data-provider-ready'), 'data-provider-ready 없음');
    ok(src.includes("ready ? '' : 'opacity-75 grayscale'"), '아이콘 톤 없음');
    return 'F5F6F8 + opacity-75 grayscale';
  });

  // HOME-1 — 홈 우상단 톱니와 하단 '마이' 탭의 중복 해소(헤더 아이콘 제거).
  check('HOME-1 홈 헤더 설정 톱니 제거', () => {
    const src = read('src/components/HomeScreen.tsx');
    ok(!src.includes("aria-label={t('home.settings')}"), '홈 헤더 톱니 잔존');
    ok(!src.includes('onOpenSettings'), 'onOpenSettings 프롭 잔존');
    ok(read('src/components/BottomNav.tsx').includes("labelKey: 'nav.me'"), '마이 탭이 사라짐');
    return '헤더 톱니 0 · 하단 마이 유지';
  });

  // SPLIT-1 — 1인당(반올림 평균)과 실제 송금액의 1~2원 차이를 안내.
  check('SPLIT-1 정산 1인당 반올림 안내', () => {
    const src = read('src/components/plan/SplitTab.tsx');
    ok(src.includes('data-testid="split-rounding-note"'), '안내 없음');
    ok(src.includes('원 단위로 반올림한 평균'), '문구 없음');
    ok(/1인당 약 \$\{won\(settlement\.per_person\)\}/.test(src), '복사 문구의 1인당 약 누락');
    return 'split-rounding-note · 복사문 1인당 약';
  });

  // CHIP-1 — 환율·날씨 칩 줄은 가로 스크롤인데 힌트가 없었다 → 오른쪽 페이드.
  /* v23.83 ① 계약 갱신 — 가로 스크롤·페이드 대신 칩 줄이 줄바꿈(flex-wrap)으로 넘치는 칩을 둘째 줄로 내린다. */
  check('CHIP-1 칩 줄은 잘리지 않게 줄바꿈(flex-wrap)으로 넘긴다', () => {
    const src = read('src/components/plan/TravelBar.tsx');
    ok(src.includes('data-testid="travelbar-row"'), '칩 줄 testid 없음');
    ok(/className="flex flex-wrap items-center gap-x-1\.5 gap-y-1"/.test(src), '줄바꿈(flex-wrap) 레이아웃이 아님');
    ok(!src.includes('overflow-x-auto'), '가로 스크롤이 남아 있음');
    ok(!src.includes('data-testid="travelbar-fade"'), '사문화된 페이드 요소가 남음');
    return 'travelbar-row + flex-wrap(잘림 0)';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync('qa-results/v2328-unit.json', JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n==== v23.28 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

main();
