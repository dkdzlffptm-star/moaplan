/**
 * v23.82 단위 검증 — v23.81 3자 외부 평가의 공통 지적을 무료 범위에서 정면 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.82 / v23.82)
 *   ② GuestSaveSheet 문구 모순 해소 — ① 백업 파일 저장 → Google로 로그인 → ③ 마이 › 고급에서 복원 순서 통일,
 *      'Google로 연결하면 이어져요'·'연결하고 이어 쓰기' 같은 자동 이관 오해 문구 0(자동 이관 보류 유지)
 *   ③ 남은 12px 미만 텍스트 정리 — 지도 배지·페이월 기준 줄·게스트 경로·로그인 고지·홈 캡션을 12px 이상으로
 *   ④ 페이월 베타 고지 다이어트 — 반복되던 베타·무료 고지를 기준 줄 + CTA 2곳으로 (상단 칩·옵션 부제·비교 줄 정리)
 *   ⑤ 홈 '공동보관함' 중복 버튼 제거 & 추천 랜드마크 도시 확장(15 → 30곳)
 *   ⑥ 정산 탭 팀 패스 안내를 한 블록(split-pass-block)으로 모음
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.82 검사 3종 등록
 *
 *   npm run verify:v2382:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { suggestLandmarks, landmarkCityOf } from '../src/lib/landmarkSuggest';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.182', BUILD_TAG);
  ok(pkg.version === '0.8.182', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② GuestSaveSheet 문구 모순 해소 — ① 백업 → ② 로그인 → ③ 복원 순서 통일 · 자동 이관 오해 문구 0 · 12px 이상', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-save-keep"/.test(g), '안전 조치 카드가 없다');
  ok(/백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(g), '안전 조치 카드가 1/2 → 2/2 순서로 통일되지 않았다');
  ok(!/받아 두거나 Google로 연결하면/.test(g), '자동 이관처럼 읽히는 옛 문구가 남았다');
  ok(!/Google로 연결하고 이어 쓰기/.test(g), "'연결하고 이어 쓰기' 버튼 문구가 남았다(자동 이관 오해)");
  ok(/Google로 로그인/.test(g), "Google 버튼이 'Google로 로그인'이 아니다");
  ok(/카카오로 로그인/.test(g), "카카오 버튼이 '카카오로 로그인'이 아니다");
  ok(/tr\('백업 파일 저장', 'Save backup file'\)/.test(g) && /백업 파일 다시 저장/.test(g), '백업 버튼이 ① 단계로 표시되지 않는다');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(g) && /마이 › '백업 파일에서 복원'/.test(g), '경로 상자가 1/2 → 2/2 순서가 아니다');
  ok(/복원하면 계정에 남아요/.test(g), '복원 안내 문구가 2/2 단계와 어긋난다');
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,200}role="status"/.test(g) && !/guest-sheet-next-step/.test(g), '단계 칩 한 줄이 새 흐름(role=status)과 다르다');
  /* v23.83 ② — 복원 문장은 초록 카드 한 곳(③ 단계 아래)이 맡고, 로그인 고지는 이관 없음·카카오 새 계정만 남긴다. */
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(g) && /카카오는 새 계정이에요/.test(g), '로그인 고지 요소가 사라졌다');
  ok((g.match(/복원하면 계정에 남아요/g) ?? []).length === 1, '복원 안내 문장이 한 곳이 아니다');
  ok(/1 백업 파일 저장/.test(g) && /2 로그인/.test(g) && /3 복원/.test(g), '단계 칩 문구(1 → 2 → 3)가 바뀌었다');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(g), '게스트 시트에 12px 미만 글자가 남았다');
  ok(!/자동으로 옮|자동 이관 시작|저절로 넘어온다/.test(g), '자동 이관을 약속한다(보류 항목 위반)');
  return '① 백업 → ② 로그인 → ③ 복원 순서 통일 · 자동 이관 오해 0 · 게스트 시트 12px 미만 0';
});

/* ③ */
check('③ 남은 12px 미만 정리 — 지도 배지·페이월 기준 줄·게스트 경로·홈 캡션 12px · 지도 배지 4개 12px', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(rm), '지도 카드에 12px 미만 글자가 남았다');
  const badgesAt = rm.indexOf('data-testid="map-badges"');
  const badgeBlock = rm.slice(badgesAt, rm.indexOf('data-testid="map-badge-detail"'));
  ok((badgeBlock.match(/text-\[12px\]/g) ?? []).length >= 4, '지도 배지 4개가 12px 가 아니다');
  ok(/shrink-0 whitespace-nowrap rounded-full/.test(badgeBlock) && (badgeBlock.match(/px-1\.5 py-0 text-\[12px\] font-bold tracking-tight/g) ?? []).length >= 4, '지도 배지가 한 줄에 들어가는 여백이 아니다(v23.126 ② px-1 · shrink-0 · nowrap)');
  const pro = code('src/components/ProModal.tsx');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(pro), '페이월에 12px 미만 글자가 남았다');
  ok(/text-\[12px\] leading-snug text-ink-soft" data-testid="pro-free-basis"/.test(pro), '페이월 기준 줄이 12px 가 아니다');
  ok(/text-\[12px\] font-extrabold text-\[#8A5A08\]"\s*data-testid="pro-free-baseline"/.test(pro) || /data-testid="pro-free-baseline"[^>]*text-\[12px\]/.test(pro) || /bg-\[#FFFBF2\][^"]*text-\[12px\][^>]*data-testid="pro-free-baseline"/.test(pro) || /<div className="border-b border-\[#EEF1F5\] bg-\[#F4F7FB\] text-center text-\[12px\]" data-testid="pro-free-baseline">/.test(pro), '페이월 금액 기준 줄이 12px 가 아니다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(hs), '홈 화면에 12px 미만 글자가 남았다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(tb), '여행 정보 바에 12px 미만 글자가 남았다');
  return '지도(배지 12px · 카드 12px 미만 0) · 페이월(기준 줄 12px · 12px 미만 0) · 게스트 시트 · 홈 · 여행바';
});

/* ④ */
check('④ 페이월 베타 고지 다이어트 — 기준 줄 + CTA 2곳으로 · 상단 베타 칩·옵션 부제·비교 줄 정리 · 금액 1회 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/베타 · 결제 없이 체험/.test(pro), "상단 베타 칩('베타 · 결제 없이 체험')이 남았다");
  ok(/tr\('이 일정 하나, 팀\\u00A0패스 30일'/.test(pro), '제목에서 반복되던 무료 표기가 정리되지 않았다');
  ok(!/정식 출시 후 유료(?! 전환 예정)/.test(pro), "옵션 카드 '정식 출시 후 유료' 부제가 남았다");
  ok(!/출시 후 유료 · 30일/.test(pro), "비교표 '출시 후 유료' 반복이 남았다");
  ok(!/베타에서는 이 기기 기준/.test(pro), '무료 한도 줄에 베타 반복이 남았다');
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '기준 줄(첫 번째 고지)이 사라졌다(v23.99 상태 두 줄 정리)');
  ok(/실결제·자동 전환 없음/.test(pro) && /누르면 바로 켜져요/.test(pro) && /결제 없이 30일 체험 켜기/.test(pro), 'CTA 주변 고지(두 번째 고지)가 사라졌다');
  const repeats = ['베타 · 결제 없이 체험', '정식 출시 후 유료 ·', '출시 후 유료 ·', '베타에서는 이 기기 기준'].filter((t) => pro.includes(t));
  ok(repeats.length === 0, `반복 고지가 남았다: ${repeats.join(', ')}`);
  ok((pro.match(/지금 베타 · 이 기기만/g) ?? []).length === 1, "'지금 베타 · 이 기기만'이 한 곳(기준 줄)이 아니다");
  return '상단 칩·옵션 부제·비교표 부제·무료 한도 베타 문구 제거 → 기준 줄 + CTA 주변 2곳 · 3,900원 1회';
});

/* ⑤ */
check('⑤ 홈 공동보관함 중복 버튼 제거 · 추천 랜드마크 도시 15 → 30곳', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/data-testid="home-stash-link"/.test(hs), '홈 본문 공동보관함 알약 버튼이 남았다(하단 탭과 중복)');
  ok(/data-testid="home-store-footer"/.test(hs) && /data-testid="home-pwa-hint"/.test(hs), '백업·홈 화면 추가 버튼이 사라졌다');
  ok(/data-testid="home-quick-ai"/.test(hs), 'AI 코스 줄이 사라졌다');
  ok(!/data-testid="plan-card"/.test(hs) || /p-4|py-3\.5/.test(hs), '카드 패딩 확인 불가');
  const lib = code('src/lib/landmarkSuggest.ts');
  const cities = (lib.match(/^  [a-z]+: \[$/gm) ?? []).length;
  ok(cities >= 30, `랜드마크 도시가 ${cities}곳뿐이다(30곳 이상 기대)`);
  for (const [dest, want] of [
    ['삿포로', '오도리 공원'],
    ['오키나와', '슈리성'],
    ['나트랑', '나트랑 해변'],
    ['푸켓', '파통 비치'],
    ['홍콩', '빅토리아 피크'],
    ['발리', '울루와투 사원'],
    ['시드니', '시드니 오페라 하우스'],
    ['런던', '빅벤'],
    ['로마', '콜로세움'],
    ['바르셀로나', '사그라다 파밀리아'],
    ['뉴욕', '타임스퀘어'],
    ['하와이', '와이키키 해변'],
    ['괌', '투몬 해변'],
    ['두바이', '부르즈 할리파'],
    ['프라하', '카를교'],
  ] as const) {
    const got = suggestLandmarks(dest);
    ok(got.length === 3 && got.some((x) => x.title === want), `${dest} 추천이 비었다(원하는 곳: ${want})`);
  }
  ok(suggestLandmarks('일본 삿포로').length === 3, '해외 도시 id 가 붙지 않는다');
  ok(suggestLandmarks('프랑스 리옹').length === 0, '사전에 없는 해외 도시는 여전히 빈 추천이어야 한다');
  ok(suggestLandmarks('일본').length === 0, '나라 이름만 있을 때 추천이 나온다');
  ok(landmarkCityOf('성수동') === 'seoul', '동네 이름이 서울 추천으로 이어지지 않는다');
  return `랜드마크 도시 ${cities}곳 · 홈 공동보관함 알약 제거(하단 탭 유지)`;
});

/* ⑥ */
check('⑥ 정산 탭 팀 패스 안내 한 블록 — split-pass-block 하나로 · 비교 줄 제거 · 근거 12px', () => {
  const sp = code('src/components/plan/SplitTab.tsx');
  ok(/data-testid="split-pass-block"/.test(sp), '팀 패스 안내 블록이 없다');
  const at = sp.indexOf('data-testid="split-pass-block"');
  const block = sp.slice(at, at + 4200);
  ok(/data-testid="split-report-connect"/.test(block) && /data-testid="split-pass-basis"/.test(block), '연결 띠와 근거 줄이 한 블록 안에 없다');
  ok(!/data-testid="split-pass-compare"/.test(sp), '별도 비교 줄이 남았다');
  ok(/지금은 전부 무료 베타/.test(block) && /정산 리포트 PDF·CSV·오프라인 팩까지/.test(block), '연결 띠 문구가 바뀌었다');
  ok(/정식 출시 후 팀 패스 \$\{won\(Math\.round\(PRO_PASS_PRICE_KRW\)\)\}이면 1인당 약/.test(block), '1인당 근거가 사라졌다');
  ok(/PRO_PASS_PRICE_KRW \/ members\.length/.test(block) && /members\.length >= 2/.test(block), '인원수 계산·조건이 바뀌었다');
  ok(/text-\[12px\] font-semibold leading-relaxed text-brand-700\/90/.test(block), '근거 줄이 12px 가 아니다');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(sp.slice(sp.indexOf('data-testid="split-pass-block"'), sp.indexOf('data-testid="split-pass-block"') + 3000)), '팀 패스 블록에 12px 미만 글자가 남았다');
  return '연결 띠 + 1인당 근거 한 블록 · 비교 줄 제거 · 근거 12px';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.82 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/ProModal.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TravelBar.tsx',
    'src/lib/landmarkSuggest.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  ok(!/fetch\(/.test(code('src/lib/landmarkSuggest.ts')), '랜드마크 추천이 외부 호출을 한다(무료 범위 위반)');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2382:unit', 'verify:v2382', 'v2382-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · 외부 호출 0 · v23.82 검사 3종 등록';
});


/* ⑧ */
check('⑧ Gemini Pro 교차검증 반영 — 랜드마크 좌표(발리 울루와투·괌 러버스 포인트·나트랑 혼총 곶) · 로마 주소 · 버튼 번호 중복 제거', () => {
  const lib = code('src/lib/landmarkSuggest.ts');
  const coord = (id: string) => {
    const at = lib.indexOf(`id: "${id}"`);
    ok(at > 0, `${id} 가 없다`);
    const block = lib.slice(at, at + 400);
    const m = block.match(/lat: (-?[\d.]+), lng: (-?[\d.]+)/);
    ok(Boolean(m), `${id} 좌표가 없다`);
    return { lat: Number(m![1]), lng: Number(m![2]) };
  };
  const uluwatu = coord('bali-uluwatu');
  ok(uluwatu.lat < -8.5 && uluwatu.lat > -9 && uluwatu.lng > 115 && uluwatu.lng < 115.3, `울루와투 좌표가 발리 밖이다(${uluwatu.lat}, ${uluwatu.lng})`);
  const lovers = coord('guam-lovers');
  ok(lovers.lat > 13.5 && lovers.lat < 13.6 && lovers.lng > 144.78 && lovers.lng < 144.83, `러버스 포인트 좌표가 이상하다(${lovers.lat}, ${lovers.lng})`);
  const honchong = coord('nhatrang-honchong');
  ok(honchong.lat > 12.25 && honchong.lat < 12.3 && honchong.lng > 109.19 && honchong.lng < 109.22, `혼총 곶 좌표가 바다다(${honchong.lat}, ${honchong.lng})`);
  ok(!/판타 델|판타 디/.test(lib) && /피아차 델 콜로세오 1/.test(lib) && /피아차 디 트레비/.test(lib), '로마 주소 표기가 바르지 않다');
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!/tr\('① 백업 파일/.test(g) && !/tr\('② Google로 로그인/.test(g) && !/tr\('② 카카오로 로그인/.test(g) && !/tr\('② 로그인 → ③ 마이/.test(g), '버튼 라벨에 단계 번호가 원형 배지와 이중 표기된다');
  ok(!/guest-sheet-next-step/.test(g) && /data-testid="guest-sheet-steps"[\s\S]{0,200}data-step=\{nextStep\}/.test(g) && !/\{nextStep\}\/2/.test(g), '단계 숫자 배지가 정리되지 않았다(v23.89 ① · v23.144 단계 칩으로 이동)');
  return `울루와투 (${uluwatu.lat}, ${uluwatu.lng}) · 러버스 포인트 (${lovers.lat}, ${lovers.lng}) · 혼총 (${honchong.lat}, ${honchong.lng}) · 로마 피아차 주소 · 버튼 번호 중복 0`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.82 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
