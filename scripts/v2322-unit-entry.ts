/**
 * v23.22 단위 검증 — 이번 회차에 바꾼 순수 로직.
 *
 *   node_modules/.bin/esbuild scripts/v2322-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2322-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2322-unit.mjs qa-results/v2322-unit.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { analyzeItemTitle, resolveItemPlaces } from '../src/lib/itemPlaceResolve';
import { limitToDestination, type OverseasHit } from '../src/lib/overseasSearch';
import { formatRate } from '../src/lib/exchangeRates';
import { categoryFromOsm, categoryOfPlace, guessCategory } from '../src/lib/placeCategory';
import { orderWithTimePlacement } from '../src/lib/timeOrder';
import { parseDayHint } from '../src/components/AiPlanModal';
import { APP_VERSION, BUILD_TAG, APP_VERSION_LABEL } from '../src/lib/version';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string | Promise<string>) {
  return Promise.resolve()
    .then(fn)
    .then((detail) => {
      results.push({ name, ok: true, detail });
      console.log(`PASS · ${name} — ${detail}`);
    })
    .catch((error) => {
      const detail = error instanceof Error ? error.message : String(error);
      results.push({ name, ok: false, detail });
      console.log(`FAIL · ${name} — ${detail}`);
    });
}
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}

async function main() {
  // 버전은 회차마다 올라간다 — 고정 문자열 대신 화면·패키지·서비스워커가 같은 값을 쓰는지 본다(v23.23).
  await check('VER-1 화면·패키지·서비스워커 버전 일치', () => {
    const root = process.cwd();
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };
    const sw = readFileSync(path.join(root, 'public/sw.js'), 'utf8');
    eq(pkg.version, APP_VERSION, 'package.json');
    eq(APP_VERSION_LABEL, `${APP_VERSION} (${BUILD_TAG})`, '라벨');
    ok(sw.includes(`moaplan-${BUILD_TAG}`), 'sw.js 캐시 버전 불일치');
    return APP_VERSION_LABEL;
  });

  // ①-2 AI 코스 좌표 — 행위·일반명사는 핀을 찍지 않는다
  await check('AI-1 보고된 네 문장 — 핀 금지 또는 핵심어만', () => {
    const cases: { title: string; pin: boolean; query: string }[] = [
      { title: '난바역으로 이동', pin: true, query: '난바역' },
      { title: '호텔 체크인 및 짐 보관', pin: false, query: '' },
      { title: '우메다 근처 저녁 식사', pin: true, query: '우메다' },
      { title: '오사카성 관람 및 공원 산책', pin: true, query: '오사카성' },
    ];
    const rows = cases.map((row) => {
      const got = analyzeItemTitle(row.title);
      eq(got.pinAllowed, row.pin, `${row.title} pinAllowed`);
      if (row.pin) eq(got.query, row.query, `${row.title} query`);
      return `${row.title}→${got.pinAllowed ? got.query : '좌표없음'}`;
    });
    return rows.join(' · ');
  });

  await check('AI-2 진짜 장소 이름은 그대로 찾는다', () => {
    const keep = ['도톤보리', '이치란 라멘', '구로몬 시장 먹거리 투어', '스시로', '시부야 스카이 전망대'];
    for (const title of keep) {
      ok(analyzeItemTitle(title).pinAllowed, `${title} 가 핀 금지로 판정됨`);
    }
    eq(analyzeItemTitle('스시로').query, '스시로', '조사 제거가 상호를 망가뜨리지 않는다');
    return keep.join(' · ');
  });

  await check('AI-3 일반명사만 있는 제목은 핀 없음', () => {
    for (const title of ['공항 도착', '저녁 식사', '호텔 체크인', '자유시간', '시장 구경']) {
      ok(!analyzeItemTitle(title).pinAllowed, `${title} 가 핀 허용으로 판정됨`);
    }
    return '5건 모두 좌표 없이 저장';
  });

  await check('AI-4 네트워크 없이 끝난다 — 행위 항목은 지도 조회를 건너뛴다', async () => {
    const progress: string[] = [];
    const started = Date.now();
    const out = await resolveItemPlaces(
      ['호텔 체크인 및 짐 보관', '짐 보관', '공항 도착'],
      { plan: { destination: '오사카' }, destination: '오사카' },
      { onProgress: (done, total) => progress.push(`${done}/${total}`) },
    );
    const ms = Date.now() - started;
    eq(out.found.size, 0, '찾은 개수');
    eq(out.unresolved.length, 3, '미해결 개수');
    ok(ms < 1500, `너무 오래 걸림 ${ms}ms`);
    ok(progress.length >= 3, `진행률 콜백 ${progress.join(',')}`);
    return `${ms}ms · 진행률 ${progress.at(-1)}`;
  });

  // 검색 오염 — 도시 밖 결과 억제
  await check('SRCH-1 오사카 150km 밖·한국 결과는 솎아 낸다', () => {
    const osaka = { lat: 34.6937, lng: 135.5023 };
    const row = (name: string, lat: number, lng: number, cc: string): OverseasHit => ({
      id: name,
      name,
      address: name,
      lat,
      lng,
      source: 'photon',
      countryCode: cc,
    });
    const rows: OverseasHit[] = [
      row('Ichiran Dotonbori', 34.6687, 135.5013, 'JP'),
      row('Ichiran Namba', 34.6659, 135.501, 'JP'),
      row('Ramen Kuromon', 34.665, 135.506, 'JP'),
      row('Ichiran Hakata', 33.5898, 130.4207, 'JP'), // 후쿠오카 480km
      row('부천 라멘집', 37.5035, 126.766, 'KR'),
    ];
    const kept = limitToDestination(rows, osaka, 'JP');
    eq(kept.map((r) => r.name), ['Ichiran Dotonbori', 'Ichiran Namba', 'Ramen Kuromon'], '남은 결과');
    return `${rows.length}건 → ${kept.length}건 (후쿠오카·부천 제외)`;
  });

  await check('SRCH-2 근처 결과가 적으면 먼 곳도 살려 둔다(뉴욕→LA)', () => {
    const ny = { lat: 40.7128, lng: -74.006 };
    const la: OverseasHit = { id: 'la', name: 'Los Angeles', address: 'LA', lat: 34.05, lng: -118.24, source: 'photon', countryCode: 'US' };
    const nyc: OverseasHit = { id: 'nyc', name: 'New York', address: 'NY', lat: 40.75, lng: -73.99, source: 'photon', countryCode: 'US' };
    const kept = limitToDestination([nyc, la], ny, 'US');
    eq(kept.length, 2, '장거리 결과 유지');
    return '2건 유지';
  });

  await check('SRCH-3 해외 결과 카테고리 — 이름·OSM 태그로 식당/카페/숙소를 가른다', () => {
    eq(guessCategory('一蘭 ラーメン'), 'food', '일본어 라멘');
    eq(guessCategory('Starbucks Coffee Shibuya'), 'cafe', '영문 카페');
    eq(categoryFromOsm('amenity', 'restaurant'), 'food', 'amenity=restaurant');
    eq(categoryFromOsm('tourism', 'hotel'), 'stay', 'tourism=hotel');
    eq(categoryFromOsm('railway', 'station'), 'move', 'railway=station');
    eq(categoryOfPlace('Kuromon Ichiba', { osmKey: 'shop', osmValue: 'seafood' }), 'food', '시장 상점');
    eq(categoryOfPlace('難波駅', { osmKey: 'railway', osmValue: 'station' }), 'move', '일본어 역');
    return 'ラーメン→식당 · Starbucks→카페 · tourism=hotel→숙소';
  });

  // 환율 표기
  await check('FX-1 환율 부동소수점을 깔끔하게 표기', () => {
    eq(formatRate(8.218817805246893), '8.22', 'JPY');
    eq(formatRate(1380.4132), '1,380', 'USD');
    eq(formatRate(0.0551234), '0.0551', 'VND');
    return `8.218817805246893 → ${formatRate(8.218817805246893)}원`;
  });

  // 시간 미정 순서
  await check('TIME-1 시간 미정 항목은 그날 맨 뒤에 붙고, 지정된 시간 항목의 순서는 흔들리지 않는다', () => {
    const rows = [
      { id: 'a', time: '10:00' },
      { id: 'b', time: '' },
      { id: 'c', time: '12:00' },
      { id: 'new', time: '' },
    ];
    const next = orderWithTimePlacement(rows, 'new', '');
    eq(next.at(-1)?.id, 'new', '미정 항목이 맨 뒤');
    eq(
      next.filter((r) => r.time).map((r) => r.id),
      ['a', 'c'],
      '시간 지정 항목은 순서 유지',
    );
    // 11:00 을 새로 넣으면 10:00 과 12:00 사이로 — 미정 항목을 사이에 끼우지 않는다.
    const timed = orderWithTimePlacement([...next, { id: 't', time: '11:00' }], 't', '11:00');
    eq(timed.filter((r) => r.time).map((r) => r.id), ['a', 't', 'c'], '11:00 끼워 넣기');
    return next.map((r) => `${r.id}${r.time ? `@${r.time}` : '@미정'}`).join(' → ');
  });

  // Day 지정
  await check('DAY-1 요청 문장에서 Day를 읽는다', () => {
    eq(parseDayHint('오사카 둘째 날 먹방'), 2, '둘째 날');
    eq(parseDayHint('2일차는 유니버설'), 2, '2일차');
    eq(parseDayHint('Day 3 비 오는 날 실내'), 3, 'Day 3');
    eq(parseDayHint('오사카 2박 3일 먹방 여행'), null, '2박3일은 Day 지정이 아니다');
    return '둘째 날→2 · 2일차→2 · Day 3→3 · 2박3일→없음';
  });

  const failed = results.filter((r) => !r.ok).length;
  const out = process.argv[2] ?? 'qa-results/v2322-unit.json';
  writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), total: results.length, passed: results.length - failed, failed, results }, null, 1));
  console.log(`\n${results.length - failed}/${results.length} 통과 → ${out}`);
  if (failed > 0) process.exitCode = 1;
}

await main();
