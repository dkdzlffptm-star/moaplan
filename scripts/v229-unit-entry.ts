/**
 * v22.9 (0.7.9) 단위 테스트 — 장소 검색 컨텍스트(여행 도시·그날 일정·한국 위주) + 새 일정 도시 선택.
 *
 *   node_modules/.bin/esbuild scripts/v229-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v229-unit.mjs
 *   node /tmp/v229-unit.mjs v229-unit-results.json
 *
 * 경계:
 *  ① 여행 도시만 / 그날 일정만 / 둘 다 / 아무것도 없음 → 검색 기준(scope·center·힌트)
 *  ② 해외 도시의 나라 코드(사전·destination_meta) — 다른 나라 결과 차단의 근거
 *  ③ 그날 일정이 여행 도시에서 너무 멀면(800km 초과) 여행 도시 기준으로 되돌아감
 *  ④ 명시적 지역명 토큰('서대문구') 인식 — 바이어스가 다른 구 결과를 가리지 않게
 *  ⑤ 카카오 결과 정렬 — 가까운 곳 우선 + 지역명이 맞는 결과 우선
 */

// --- 브라우저 API 최소 폴리필 ---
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
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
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
  const ok = Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance;
  return record(area, name, ok, `actual=${actual} expected≈${expected}±${tolerance}`);
}

async function main() {
  const { resolvePlaceSearchContext, domesticRegionTokens } = await import('../src/lib/placeSearchContext');
  const { rankKakaoResults } = await import('../src/lib/geocode');

  // 좌표 — 실제 장소 근처
  const SEONGSU = { lat: 37.5445, lng: 127.0557 }; // 성수동
  const GANGNAM = { lat: 37.4979, lng: 127.0276 };
  const SEODAEMUN = { lat: 37.5791, lng: 126.9368 };
  const HAEUNDAE = { lat: 35.1587, lng: 129.1604 };
  const DOTONBORI = { lat: 34.6687, lng: 135.5013 };
  const SHIBUYA = { lat: 35.658, lng: 139.7016 };

  // ── ① 여행 도시만 있고 그날 일정이 비었을 때 ────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({ destination: '일본 오사카', destinationMeta: null, dayItems: [], dayNumber: 1 });
    eq('컨텍스트', '오사카(빈 Day) → 해외', ctx.scope, 'overseas');
    eq('컨텍스트', '오사카(빈 Day) → 도시명', ctx.city, '오사카');
    eq('컨텍스트', '오사카(빈 Day) → 나라 코드 JP', ctx.countryCode, 'JP');
    eq('컨텍스트', '오사카(빈 Day) → 여행 도시 기준', ctx.basis, 'destination');
    near('컨텍스트', '오사카(빈 Day) → 중심 위도', ctx.center?.lat ?? NaN, 34.6937, 0.02);
    near('컨텍스트', '오사카(빈 Day) → 중심 경도', ctx.center?.lng ?? NaN, 135.5023, 0.02);
    eq('컨텍스트', '오사카(빈 Day) → 힌트', ctx.hint, '📍 오사카 주변 우선');
    eq('컨텍스트', '오사카(빈 Day) → 영문 힌트', ctx.hintEn, '📍 Near Osaka first');
  }

  // ── ② 국내 여행 도시 + 그날 일정 ───────────────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({
      destination: '서울',
      dayItems: [SEONGSU, { lat: 37.5448, lng: 127.0561 }, { lat: NaN, lng: 0 }],
      dayNumber: 1,
    });
    eq('컨텍스트', '서울 + 성수 일정 → 국내', ctx.scope, 'domestic');
    eq('컨텍스트', '서울 + 성수 일정 → 그날 일정 기준', ctx.basis, 'day');
    eq('컨텍스트', '좌표 없는 항목은 세지 않음', ctx.dayPlaceCount, 2);
    near('컨텍스트', '서울 + 성수 일정 → 중심(성수)', ctx.center?.lat ?? NaN, 37.54465, 0.005);
    eq('컨텍스트', '서울 + 성수 일정 → 힌트', ctx.hint, '📍 서울 · 1일차 일정 주변 우선');
  }
  {
    const ctx = resolvePlaceSearchContext({ destination: '부산', dayItems: [], dayNumber: 2 });
    eq('컨텍스트', '부산(빈 Day) → 힌트', ctx.hint, '📍 부산 주변 우선');
    eq('컨텍스트', '부산(빈 Day) → 국내', ctx.scope, 'domestic');
  }

  // ── ③ 여행 도시가 없고 그날 일정만 있을 때 ────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({ destination: '', dayItems: [DOTONBORI], dayNumber: 1 });
    eq('추론', '도시 미정 + 도톤보리 → 해외', ctx.scope, 'overseas');
    eq('추론', '도시 미정 + 도톤보리 → 오사카로 이름 붙음', ctx.city, '오사카');
    eq('추론', '도시 미정 + 도톤보리 → 그날 일정 기준', ctx.basis, 'day');
    eq('추론', '도시 미정 + 도톤보리 → 힌트', ctx.hint, '📍 오사카 · 1일차 일정 주변 우선');
  }
  {
    const ctx = resolvePlaceSearchContext({ destination: '', dayItems: [SEONGSU], dayNumber: 3 });
    eq('추론', '도시 미정 + 성수 → 국내', ctx.scope, 'domestic');
    eq('추론', '도시 미정 + 성수 → 서울로 이름 붙음', ctx.city, '서울');
    eq('추론', '도시 미정 + 성수 → 3일차 힌트', ctx.hint, '📍 서울 · 3일차 일정 주변 우선');
  }

  // ── ④ 아무것도 없을 때 → 한국 위주 ───────────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({ destination: '', dayItems: [], dayNumber: 1 });
    eq('한국', '아무 정보 없음 → korea', ctx.scope, 'korea');
    eq('한국', '아무 정보 없음 → 바이어스 없음', ctx.center, null);
    eq('한국', '아무 정보 없음 → 힌트', ctx.hint, '🇰🇷 한국 위주 검색');
    eq('한국', '아무 정보 없음 → 영문 힌트', ctx.hintEn, '🇰🇷 Korea first');
  }

  // ── ⑤ 전 세계 검색으로 고른 도시(meta) ──────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({
      destination: '필리핀 코론',
      destinationMeta: {
        city: '코론',
        cityEn: 'Coron',
        country: '필리핀',
        countryEn: 'Philippines',
        cc: 'PH',
        flag: '🇵🇭',
        lat: 12.0014,
        lng: 120.2055,
        tz: 'Asia/Manila',
        currency: 'PHP',
        dynamic: true,
      },
      dayItems: [],
      dayNumber: 1,
    });
    eq('전 세계', '코론 → 해외', ctx.scope, 'overseas');
    eq('전 세계', '코론 → 나라 코드 PH', ctx.countryCode, 'PH');
    eq('전 세계', '코론 → 도시명', ctx.city, '코론');
    near('전 세계', '코론 → meta 좌표', ctx.center?.lat ?? NaN, 12.0014, 0.001);
  }

  // ── ⑥ 그날 일정이 여행 도시에서 너무 멀면 여행 도시 기준 ─────────────
  {
    const ctx = resolvePlaceSearchContext({ destination: '서울', dayItems: [SHIBUYA], dayNumber: 1 });
    eq('거리', '서울 + 도쿄 일정 → 국내 유지', ctx.scope, 'domestic');
    eq('거리', '서울 + 도쿄 일정 → 여행 도시 기준', ctx.basis, 'destination');
    near('거리', '서울 + 도쿄 일정 → 중심 서울', ctx.center?.lat ?? NaN, 37.5665, 0.02);
  }

  // ── ⑦ 보관함 보드 힌트(일정 없음) ────────────────────────────────────
  {
    const ctx = resolvePlaceSearchContext({
      destination: '',
      dayItems: [],
      anchor: { label: '오사카', lat: 34.6937, lng: 135.5023 },
      dayNumber: 1,
    });
    eq('보관함', '보드 힌트 오사카 → 해외', ctx.scope, 'overseas');
    eq('보관함', '보드 힌트 오사카 → 힌트', ctx.hint, '📍 오사카 주변 우선');
  }

  // ── ⑧ 명시적 지역명 토큰 ─────────────────────────────────────────────
  eq('지역명', "'서대문구 나오스시' → 지역명 인식", domesticRegionTokens('서대문구 나오스시'), ['서대문구']);
  eq('지역명', "'나오스시' → 지역명 없음", domesticRegionTokens('나오스시'), []);
  eq('지역명', "'스시 맛집' → 음식말은 지역명 아님", domesticRegionTokens('스시 맛집'), []);
  eq('지역명', "'성수 카페' → 동네 이름 인식", domesticRegionTokens('성수 카페'), ['성수']);
  eq('지역명', "'강남역 치킨' → 역 이름 인식", domesticRegionTokens('강남역 치킨'), ['강남역']);
  eq('지역명', "'오사카 라멘' → 국내 지역명 아님", domesticRegionTokens('오사카 라멘'), []);

  // ── ⑨ 카카오 결과 정렬 ───────────────────────────────────────────────
  const seodaemunRow = {
    id: 'kakao_sd',
    name: '나오스시',
    address: '서울특별시 서대문구 연희로 12',
    lat: SEODAEMUN.lat,
    lng: SEODAEMUN.lng,
    source: 'kakao' as const,
  };
  const haeundaeRow = {
    id: 'kakao_hd',
    name: '나오스시',
    address: '부산광역시 해운대구 구남로 8',
    lat: HAEUNDAE.lat,
    lng: HAEUNDAE.lng,
    source: 'kakao' as const,
  };
  {
    const ranked = rankKakaoResults([seodaemunRow, haeundaeRow], '나오스시', HAEUNDAE, new Set(['kakao_hd']));
    eq('정렬', '부산 일정 + 나오스시 → 부산 먼저', ranked[0].id, 'kakao_hd');
  }
  {
    const ranked = rankKakaoResults([haeundaeRow, seodaemunRow], '나오스시', SEONGSU, new Set(['kakao_sd']));
    eq('정렬', '서울 일정 + 나오스시 → 서대문 먼저', ranked[0].id, 'kakao_sd');
  }
  {
    // 부산 일정이어도 '서대문구'라고 콕 집으면 서대문구 지점이 위로.
    const ranked = rankKakaoResults([haeundaeRow, seodaemunRow], '서대문구 나오스시', HAEUNDAE, new Set());
    eq('정렬', '지역명 명시 검색 → 지역 일치 결과 우선', ranked[0].id, 'kakao_sd');
  }
  {
    // 이름이 검색어 그대로인 결과가 거리보다 우선한다.
    const other = {
      id: 'kakao_other',
      name: '스시로',
      address: '부산광역시 해운대구 센텀로 1',
      lat: HAEUNDAE.lat,
      lng: HAEUNDAE.lng,
      source: 'kakao' as const,
    };
    const ranked = rankKakaoResults([other, seodaemunRow], '나오스시', HAEUNDAE, new Set(['kakao_other']));
    eq('정렬', '이름 일치가 주변 후보보다 우선', ranked[0].id, 'kakao_sd');
  }

  // ── ⑩ 새 일정 도시 선택: 인기 도시 칩 데이터 ─────────────────────────
  {
    const { popularDestinations } = await import('../src/data/destinations');
    const ids = (scope: 'domestic' | 'overseas') => popularDestinations(scope).map((dest) => dest.id);
    record('도시선택', '인기 국내 칩에 서울·부산·제주', ['seoul', 'busan', 'jeju'].every((id) => ids('domestic').includes(id)), ids('domestic').join(','));
    record('도시선택', '인기 해외 칩에 도쿄·오사카', ['tokyo', 'osaka'].every((id) => ids('overseas').includes(id)), ids('overseas').join(','));
    const seoul = popularDestinations('domestic').find((d) => d.id === 'seoul');
    const osaka = popularDestinations('overseas').find((d) => d.id === 'osaka');
    eq('도시선택', '서울은 국내·원화', [seoul?.scope, seoul?.currency], ['domestic', 'KRW']);
    eq('도시선택', '오사카는 해외·엔화·KIX', [osaka?.scope, osaka?.currency, osaka?.airport], ['overseas', 'JPY', 'KIX']);
  }

  // ── ⑪ 도시를 고른 뒤 검색 기준이 그 도시로 바뀐다 ─────────────────────
  {
    const before = resolvePlaceSearchContext({ destination: '', dayItems: [], dayNumber: 1 });
    const after = resolvePlaceSearchContext({ destination: '일본 오사카', dayItems: [], dayNumber: 1 });
    eq('연동', '도시 미정 → 한국 위주', before.scope, 'korea');
    eq('연동', '오사카 선택 → 해외 기준', after.scope, 'overseas');
    eq('연동', '오사카 선택 → 나라 코드', after.countryCode, 'JP');
  }

  const out = {
    version: 'v22.9',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'v229-unit-results.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
