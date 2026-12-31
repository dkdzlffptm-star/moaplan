/**
 * v23.46 단위 검증 — v23.45 후속(페이월 힌트 가림 회귀·정산 탭 스크롤·지도 핀 가림) 및 390×844 마감
 *   ① 버전·서비스워커 표기 일치(0.8.46 / v23.46 · 세 곳)
 *   ② 페이월 옵션 카드 힌트가 고정 CTA 에 가리지 않는다(소개 3줄·무료 한도 한 문단) — v23.45 회귀
 *   ③ 정산 탭 전환 시 본문 스크롤을 맨 위로(상단 '지출 현황' 카드가 잘리지 않는다)
 *   ④ 지도 자동 전체보기의 위 여백이 지도 위 컨트롤(전환 탭·해외 배지)을 피한다(1번 핀 가림)
 *   ⑤ 마이 › 데모 안내는 한 줄(같은 말 반복·2줄 상자 제거)
 *   ⑥ 무료 원칙 불변 — 이번 변경이 새 유료 게이트/결제를 만들지 않았다
 *
 *   npm run verify:v2346:unit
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
check('① 버전·서비스워커 표기 일치(세 곳)', () => {
  /* v23.47 — 회차마다 이 줄을 고치지 않게 'package.json 과 같은가'로 계약을 바꾼다(v23.45 ④ 와 같은 방식). */
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 페이월 힌트가 CTA에 가리지 않는다(소개 3줄·무료 한도 한 문단)', () => {
  const pro = code('src/components/ProModal.tsx');
  /* 소개 문단은 두 축('링크 하나로'·'일행과 함께')을 유지한 채 한 줄 줄었다 */
  const posAt = pro.indexOf('data-testid="pro-positioning"');
  ok(posAt > 0, 'pro-positioning 없음');
  const pos = pro.slice(posAt, posAt + 900);
  ok(/링크 하나로/.test(pos) && /일행과 함께/.test(pos), '포지셔닝 두 축이 사라졌다');
  /* 무료 한도 구역은 한 문단 — 두 문단이면 다시 3줄이 되어 카드가 밀린다 */
  const noteAt = pro.indexOf('data-testid="pro-free-note"');
  ok(noteAt > 0, 'pro-free-note 없음');
  /* v23.47 ② — 무료 한도 줄은 비교표 섹션에서 빠져 카드 위 한 줄 상자가 됐다(boundary: 가장 가까운 닫는 태그). */
  const noteEnd = Math.min(
    ...['</div>', '</section>'].map((tag) => {
      const at = pro.indexOf(tag, noteAt);
      return at < 0 ? Number.MAX_SAFE_INTEGER : at;
    }),
  );
  const note = pro.slice(noteAt, noteEnd);
  const paras = (note.match(/<p[\s>]/g) ?? []).length;
  ok(paras === 1, `무료 한도 구역의 문단이 ${paras}개 — 1개여야 한다`);
  ok(/data-testid="pro-free-basis"/.test(note), 'pro-free-basis 없음');
  ok(/무료 한도는 이 기기 기준/.test(note), '기기 기준 문장이 사라졌다(v23.82 ④ 베타 반복 제거 · v23.110 ② 표로 통합)');
  /* v23.150 ① 계약 갱신 — '위 표'로 문구(항목별 한도는 위 표). */
  ok(/아래 표|위 표/.test(note), '무료 한도 숫자를 표로 모은다는 안내가 사라졌다');
  /* 옵션 카드 힌트는 한 줄 그대로 */
  /* v23.92 ② 계약 갱신 — 옵션 카드 힌트는 베타 기간 / 출시 후 두 줄. */
  ok(!/ko: '베타 기간/.test(pro) && /tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)/.test(pro) && /tr\('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10'\)/.test(pro), '기준 줄 문구가 바뀌었다');
  /* v23.84 ④ — 접힌 비교표는 2열 경계 격자로 통합(5칸 · 포토북 포함) */
  const gridStart = pro.indexOf('data-testid="pro-pass-unlocks"');
  const grid = pro.slice(gridStart, pro.indexOf('data-testid="pro-sample-previews"'));
  ok((grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '경계 격자 칸 수가 5가 아니다');
  return '소개 3줄 · 무료 한도 1문단(2줄) · 힌트 그대로';
});

/* ③ */
check('③ 정산 탭 전환은 본문 스크롤을 맨 위로 되돌린다', () => {
  const plan = code('src/components/plan/PlanScreen.tsx');
  const at = plan.indexOf('const setSubTab = (next: SubTab) => {');
  ok(at > 0, 'setSubTab 래퍼가 없다');
  const body = plan.slice(at, at + 320);
  ok(/if \(next === subTab\) return;/.test(body), '같은 탭일 때 조기 반환 없음');
  ok(/setSubTabRaw\(next\)/.test(body), '상태를 바꾸지 않는다');
  ok(/window\.scrollTo\(\{ top: 0/.test(body), '스크롤 리셋이 없다');
  /* 모든 탭 진입 경로가 래퍼를 쓴다 — 원시 setter 직접 호출 금지 */
  const raw = (plan.match(/setSubTabRaw\(/g) ?? []).length;
  ok(raw === 1, `setSubTabRaw 호출이 ${raw}곳 — 래퍼 안 1곳이어야 한다`);
  ok(/const \[subTab, setSubTabRaw\] = useState<SubTab>\('timeline'\)/.test(plan), '원시 setter 선언이 바뀌었다');
  ok(/onClick=\{\(\) => setSubTab\(tab\.value\)\}/.test(plan), '하단 탭이 래퍼를 쓰지 않는다');
  ok(/onOpenBudget=\{\(\) => setSubTab\('split'\)\}/.test(plan), '예산 칩→정산 이동이 래퍼를 쓰지 않는다');
  return 'setSubTab 래퍼 · window.scrollTo(0) · 진입 경로 2곳';
});

/* ④ */
check('④ 지도 위 컨트롤이 1번 핀을 덮지 않는다(국내=지도 위 줄 · 해외=위 여백 64px)', () => {
  const route = code('src/components/plan/RouteMap.tsx');
  /* 국내: 전환 탭은 지도 위 흐름 줄에 있다(오버레이 금지) */
  ok(/data-testid="map-switch-row"/.test(route), '지도 위 전환 탭 줄이 없다');
  ok(!/absolute left-2 top-2 z-\[500\]" overseas=\{overseas\}/.test(route), '전환 탭이 다시 지도 위에 얹혔다');
  /* 해외: 자동 안내 배지는 지도 위에 남고, 그만큼 위 여백을 준다 */
  ok(/const fitTopPadding = canSwitchMap && overseas \? 64 : undefined;/.test(route), 'RouteMap 이 해외 여백을 정하지 않는다');
  ok(/fitPaddingTop=\{fitTopPadding\}/.test(route), 'MapView 에 여백을 넘기지 않는다');
  const leaflet = code('src/components/map/LeafletMap.tsx');
  ok(/fitPaddingTop\?: number;/.test(leaflet), 'LeafletMap 에 여백 prop 이 없다');
  ok(/paddingTopLeft: \[28, fitPaddingTop\]/.test(leaflet), 'Leaflet 이 위 여백을 쓰지 않는다');
  /* 오른쪽 +/− 확대 버튼(44px) 자리를 비워 둔다 — 비우지 않으면 아래쪽 핀이 버튼 뒤로 들어간다. */
  ok(/paddingBottomRight: \[56, 48 \+ hiddenBottom\]/.test(leaflet), 'Leaflet 이 오른쪽 여백을 비우지 않는다');
  const google = code('src/components/map/GoogleMapView.tsx');
  ok(/top: fitPaddingTop/.test(google), '구글맵이 여백을 쓰지 않는다');
  const kakao = code('src/components/map/KakaoMapView.tsx');
  ok(/map\.setBounds\(bounds, fitPaddingTop, 56, 52 \+ hiddenBottom, 28\)/.test(kakao), '카카오맵이 오른쪽 여백을 쓰지 않는다');
  /* 스위처 pill 은 36px(위 8 + 높이 34)이라 74px 면 핀 머리(점 위 30px)까지 비켜 간다 */
  const sw = code('src/components/map/MapProviderSwitch.tsx');
  ok(/min-h-\[32px\]/.test(sw), '스위처 탭 높이가 바뀌었다 — 여백 계산을 다시 하라');
  return '국내=지도 위 줄 · 해외=64px · Leaflet/구글/카카오 반영';
});

/* ⑤ */
check('⑤ 마이 › 데모 안내는 한 줄', () => {
  const me = code('src/components/SettingsScreen.tsx');
  const at = me.indexOf('data-testid="guest-link-demo-note"');
  ok(at > 0, 'guest-link-demo-note 없음');
  /* 이 <p> 태그 자체가 흰 상자였는지 본다(옆의 '나중에' 버튼은 테두리가 있어도 된다) */
  const tagStart = me.lastIndexOf('<p', at);
  const tag = me.slice(tagStart, at + 40);
  ok(/데모에서는 계정 연결이 꺼져 있어요/.test(me.slice(at, at + 400)), '한 줄 안내 문구가 없다');
  ok(!/ring-1|bg-white/.test(tag), `흰 상자(테두리·배경)가 남아 있다: ${tag.replace(/\s+/g, ' ')}`);
  /* 바로 위 본문이 이미 Google 연결·카카오 새 계정을 말한다 — 되풀이 금지 */
  /* v23.182 ② — 배너 본문은 경고 한 문장, 1→2→3 흐름은 배너 버튼(guest-warn-next) 한 곳에만. */
  ok(me.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), '본문 안내가 사라졌다');
  return '데모 전용 사실 한 줄 · 본문과 중복 제거';
});

/* ⑥ */
check('⑥ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/card_number|cardNumber|CVC|orderId|requestPayment|imp_uid/.test(pro), '결제 수단 코드가 생겼다');
  const map = code('src/components/plan/RouteMap.tsx');
  ok(!/usePro|requirePro|paywall/i.test(map), '동선 지도가 유료 게이트를 건다');
  /* 정산 탭의 패스 게이트는 v23.17부터 '정산 리포트(CSV·PDF)' 한 곳뿐이다 — 그 자리가 늘지 않았는지 본다. */
  const split = code('src/components/plan/SplitTab.tsx');
  ok((split.match(/pro \?/g) ?? []).length === 1, '정산 탭의 패스 분기가 늘었다');
  return '페이월·지도·정산 모두 무료 범위 그대로';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2346 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
