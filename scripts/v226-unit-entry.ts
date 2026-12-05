/**
 * v22.6 (0.7.6) 단위 테스트 — 제미나이 교차검증으로 찾은 논리 결함의 수정 확인.
 *
 *   node_modules/.bin/esbuild scripts/v226-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v226-unit.mjs
 *   node /tmp/v226-unit.mjs v226-unit-results.json
 *
 * 경계: ① '주변 추천 스팟'이 목적지와 무관한 다른 도시(파리 에펠탑 등)를 띄우지 않는가(반경 필터)
 *      ② 공유 링크 스냅샷이 목적지 메타(시간대·통화)를 실어 나르는가
 *      ③ 그 메타로 링크를 받은 화면의 현지 시각이 맞는가
 *      ④ 기존 목적지 사전·시간대 계산 회귀
 */

// --- 브라우저 API 최소 폴리필 (localStorage·window 를 쓰는 모듈을 node에서 돌리기 위해) ---
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).window = {
  localStorage: store,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '' },
  navigator: { language: 'ko-KR' },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};

const results: { id: string; area: string; name: string; ok: boolean; detail: string }[] = [];
let seq = 0;

function record(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  const id = `U-${String(seq).padStart(3, '0')}`;
  results.push({ id, area, name, ok, detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL ${id} · ${name} — ${String(detail).slice(0, 300)}`);
  return ok;
}

function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  return record(area, name, a === e, `actual=${a} expected=${e}`);
}

function near(area: string, name: string, actual: number, expected: number, tolerance: number) {
  return record(area, name, Math.abs(actual - expected) <= tolerance, `actual=${actual} expected=${expected}±${tolerance}`);
}

async function main() {
  const places = await import('../src/data/places');
  const timezone = await import('../src/lib/timezone');
  const share = await import('../src/lib/sharePayload');
  const destData = await import('../src/data/destinations');
  const types = await import('../src/types');

  // ===========================================================
  // 1. 지도 '주변 추천 스팟' — 목적지와 무관한 다른 도시 금지
  // ===========================================================
  const reykjavik = places.nearbyPlaces(64.1466, -21.9426, 5);
  eq('주변 추천', '레이캬비크 지도에서 파리·방콕·연남동이 뜨지 않음', reykjavik.map((p) => p.name), []);
  const coron = places.nearbyPlaces(12.0, 120.2, 5);
  eq('주변 추천', '코론 지도에서 엉뚱한 도시 스팟 0', coron.length, 0);
  const perth = places.nearbyPlaces(-31.95, 115.86, 5);
  eq('주변 추천', '퍼스 지도에서 엉뚱한 도시 스팟 0', perth.length, 0);

  const seongsu = places.nearbyPlaces(37.5446, 127.0557, 5);
  record('주변 추천', '서울 성수에서는 가까운 국내 스팟을 보여 줌', seongsu.length > 0 && seongsu.length <= 5, JSON.stringify(seongsu.map((p) => p.name)));
  record('주변 추천', '성수 첫 추천이 성수·서울 권역', seongsu[0]?.area === '성수' || seongsu[0]?.area === '서울', seongsu[0]?.name ?? 'none');
  const allInside = seongsu.every((p) => places.distanceKm(37.5446, 127.0557, p.lat, p.lng) <= 40);
  record('주변 추천', '추천 스팟은 모두 40km 안', allInside, seongsu.map((p) => Math.round(places.distanceKm(37.5446, 127.0557, p.lat, p.lng))).join(','));

  const tokyo = places.nearbyPlaces(35.6812, 139.7671, 5);
  record('주변 추천', '도쿄에서는 도쿄 스팟만', tokyo.length > 0 && tokyo.every((p) => p.area === '도쿄'), JSON.stringify(tokyo.map((p) => p.name)));
  const paris = places.nearbyPlaces(48.8566, 2.3522, 5);
  eq('주변 추천', '파리에서는 에펠탑 1곳', paris.map((p) => p.name), ['파리 에펠탑']);

  near('주변 추천', '서울–도쿄 거리(하버사인) ≈ 1160km', places.distanceKm(37.5665, 126.978, 35.6812, 139.7671), 1160, 30);
  near('주변 추천', '같은 좌표 거리 0km', places.distanceKm(37.5, 127, 37.5, 127), 0, 0.001);

  // ===========================================================
  // 2. 공유 링크 스냅샷 — 목적지 메타(현지 시간대·통화)를 실어 나른다
  // ===========================================================
  const meta = {
    city: '레이캬비크',
    cityEn: 'Reykjavik',
    country: '아이슬란드',
    countryEn: 'Iceland',
    cc: 'IS',
    flag: '🇮🇸',
    lat: 64.1466,
    lng: -21.9426,
    tz: 'Atlantic/Reykjavik',
    currency: 'ISK',
    dynamic: true,
  } as unknown as import('../src/types').DestinationMeta;
  const plan = {
    id: 'p1',
    owner_id: 'u1',
    title: '레이캬비크 3박 4일',
    kind: 'travel',
    start_date: '2026-12-26',
    end_date: '2026-12-28',
    destination: '아이슬란드 레이캬비크',
    destination_meta: meta,
    memo: '',
    emoji: '✈️',
    share_slug: 'x',
    is_public: true,
    travel_mode: true,
    currency: 'ISK',
    exchange_rate: 9.8,
    checklist: [],
    budget_krw: 0,
    flights: [],
    pinned_info: [],
    polls: [],
    photos: [],
    live_status: {},
    share_guests: [],
    is_public_template: false,
    clones_count: 0,
    created_at: '2026-12-05T00:00:00Z',
    updated_at: '2026-12-05T00:00:00Z',
  } as unknown as import('../src/types').Plan;
  const items = [
    {
      id: 'i1',
      plan_id: 'p1',
      day_index: 1,
      sort_order: 0,
      time: '10:00',
      title: '할그림스키르카 교회',
      category: 'sight',
      memo: '',
      address: '',
      cost: 0,
      likes: 0,
      lat: 64.1466,
      lng: -21.9426,
      open_hours: '',
      closed_day: '연중무휴',
      voucher: null,
    },
  ] as unknown as import('../src/types').PlanItem[];

  const code = await share.encodeShareSnapshot(plan, items);
  record('공유 스냅샷', '링크 코드가 만들어짐', code.length > 10, `len=${code.length}`);
  record('공유 스냅샷', '카톡 한도를 넘지 않음(1800자)', code.length <= share.SHARE_URL_LIMIT, `len=${code.length}`);
  const decoded = await share.decodeShareSnapshot(code, 'slug');
  eq('공유 스냅샷', '링크를 열면 목적지 메타가 살아 있음', decoded?.plan.destination_meta?.tz, 'Atlantic/Reykjavik');
  eq('공유 스냅샷', '링크를 열면 통화 ISK', decoded?.plan.destination_meta?.currency, 'ISK');
  eq('공유 스냅샷', '링크를 연 화면의 현지 시간대', timezone.planTimezone(decoded?.plan), 'Atlantic/Reykjavik');
  eq('공유 스냅샷', '링크를 연 화면의 해외 판정', timezone.isOverseasPlan(decoded?.plan), true);
  eq('공유 스냅샷', '장소도 그대로', decoded?.items.length, 1);
  eq('공유 스냅샷', '숙소 비번 등 민감정보는 담지 않음', decoded?.plan.pinned_info, []);

  // 메타가 없는 옛 일정·사전 도시 — 링크가 깨지지 않는다
  const plain = { ...plan, destination: '제주', destination_meta: null, currency: 'KRW', kind: 'travel' } as unknown as import('../src/types').Plan;
  const plainCode = await share.encodeShareSnapshot(plain, items);
  const plainDecoded = await share.decodeShareSnapshot(plainCode, 'slug2');
  eq('공유 스냅샷', '메타 없는 국내 일정도 열림', plainDecoded?.plan.destination, '제주');
  eq('공유 스냅샷', '메타 없는 국내 일정은 메타 null', plainDecoded?.plan.destination_meta ?? null, null);
  eq('공유 스냅샷', '국내 일정 현지 시간대는 한국', timezone.planTimezone(plainDecoded?.plan), 'Asia/Seoul');

  // 메타가 없어도 사전에 있는 해외 도시는 문자열로 시간대를 찾는다(회귀)
  eq('공유 스냅샷', '사전 도시(도쿄)는 메타 없이도 Asia/Tokyo', timezone.planTimezone({ destination: '일본 도쿄' }), 'Asia/Tokyo');

  // 링크 길이 단계(level 1·2)에서도 메타가 유지된다 — 긴 일정
  const manyItems = Array.from({ length: 12 }, (_, i) => ({
    ...items[0],
    id: `i${i + 2}`,
    sort_order: i,
    time: `${String(9 + (i % 10)).padStart(2, '0')}:00`,
    title: `장소 후보 ${i + 1} — 이름이 조금 긴 현지 명소`,
    memo: i % 2 ? '메모도 조금 길게 적어 둔 경우입니다' : '',
  })) as unknown as import('../src/types').PlanItem[];
  const longCode = await share.encodeShareSnapshot(plan, manyItems);
  record('공유 스냅샷', '장소 12곳 링크도 한도 안', longCode.length <= share.SHARE_URL_LIMIT, `len=${longCode.length}`);
  const longDecoded = await share.decodeShareSnapshot(longCode, 'slug3');
  eq('공유 스냅샷', '길이를 줄여도 현지 시간대 유지', timezone.planTimezone(longDecoded?.plan), 'Atlantic/Reykjavik');

  // ===========================================================
  // 3. 회귀 — 목적지 사전·시간대·통화
  // ===========================================================
  eq('회귀', '레이캬비크는 사전에 없다(전 세계 검색 도시)', destData.findDestination('레이캬비크') ?? null, null);
  eq('회귀', '나라 이름만으로도 레이캬비크 시간대는 찾는다', timezone.planTimezone({ destination: '아이슬란드 레이캬비크' }), 'Atlantic/Reykjavik');
  // 다중 시간대 나라는 나라 이름만으로는 틀린다 — 메타(좌표로 확정한 시간대)가 이겨야 한다.
  eq(
    '공유 스냅샷',
    '다중 시간대 나라는 메타 시간대가 이긴다(테네리페=카나리아)',
    timezone.planTimezone({ destination: '스페인 테네리페', destination_meta: { tz: 'Atlantic/Canary' } }),
    'Atlantic/Canary',
  );
  record(
    '공유 스냅샷',
    '메타가 없으면 테네리페가 마드리드로 계산된다(1시간 오차) — 메타를 링크에 싣는 이유',
    timezone.planTimezone({ destination: '스페인 테네리페' }) === 'Europe/Madrid',
    timezone.planTimezone({ destination: '스페인 테네리페' }),
  );
  const canaryMeta = { ...meta, city: '테네리페', cityEn: 'Tenerife', tz: 'Atlantic/Canary', currency: 'EUR' } as unknown as import('../src/types').DestinationMeta;
  const canaryPlan = { ...plan, destination: '스페인 테네리페', destination_meta: canaryMeta, currency: 'EUR', exchange_rate: 1460 } as unknown as import('../src/types').Plan;
  const canaryCode = await share.encodeShareSnapshot(canaryPlan, items);
  const canaryDecoded = await share.decodeShareSnapshot(canaryCode, 'slug4');
  eq('공유 스냅샷', '링크로도 테네리페 현지 시간대 유지', timezone.planTimezone(canaryDecoded?.plan), 'Atlantic/Canary');
  eq('공유 스냅샷', '링크로도 통화 EUR 유지', canaryDecoded?.plan.currency, 'EUR');
  eq('회귀', '도쿄 Asia/Tokyo', timezone.timezoneForDestination('일본 도쿄'), 'Asia/Tokyo');
  eq('회귀', '제주는 국내(현지 배지 없음)', timezone.isOverseasPlan({ destination: '제주' }), false);
  record('회귀', '통화 표에 ISK 있음', Boolean(types.CURRENCY_RATES.ISK), JSON.stringify(types.CURRENCY_RATES.ISK ?? null));

  const out = {
    version: 'v22.6',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  const file = process.argv[2] ?? 'v226-unit-results.json';
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`\n단위 검사 ${out.total}건 중 ${out.passed} 통과 / ${out.failed} 실패 → ${file}`);
  if (out.failed) process.exit(1);
}

main().catch((error) => {
  console.error('v226 unit crashed', error);
  process.exit(1);
});
