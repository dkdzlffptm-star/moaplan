/**
 * v22.3 정밀 단위 테스트 — 일정 안 도시 선택·장소에서 도시 자동 추정.
 *
 *   node_modules/.bin/esbuild scripts/v223-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v223-unit.mjs
 *   node /tmp/v223-unit.mjs v223-unit-results.json
 *
 * 경계: 국내 주소·국내 좌표는 제안하지 않는다 / 해외 주소·별칭·좌표(150km) / 사전에 없는 먼 곳 /
 *      여러 장소가 섞였을 때 다수결 / 닫은 제안의 기억 / 저장 패치(통화·환율·여행 모드·종류).
 */

// --- 브라우저 API 최소 폴리필 (localStorage를 쓰는 모듈을 node에서 돌리기 위해) ---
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

function truthy(area: string, name: string, value: unknown) {
  return record(area, name, Boolean(value), `actual=${JSON.stringify(value)}`);
}

async function main() {
  const guess = await import('../src/lib/destinationGuess');
  const tz = await import('../src/lib/timezone');
  const placeData = await import('../src/data/places');
  const dests = await import('../src/data/destinations');

  /** 장소 주소 하나로 추정한 도시 id (해외가 아니면 null). */
  const idFrom = (address: string, title = '', lat?: number, lng?: number) => {
    const dest = guess.guessDestinationFromPlace({ address, title, lat, lng });
    return dest && dest.scope === 'overseas' ? dest.id : null;
  };

  // ---------- 1. 주소로 도시 추정 (한국어 주소) ----------
  eq('주소', '일본 오사카 도톤보리', idFrom('일본 오사카시 주오구 도톤보리 1-4-15'), 'osaka');
  eq('주소', '일본 도쿄 시부야', idFrom('일본 도쿄도 시부야구 시부야 2-24-12'), 'tokyo');
  eq('주소', '프랑스 파리 샹드마르스', idFrom('프랑스 파리 7구 샹 드 마르스 5'), 'paris');
  eq('주소', '미국 뉴욕 맨해튼', idFrom('미국 뉴욕주 뉴욕 맨해튼 5번가'), 'newyork');
  eq('주소', '태국 방콕 왕나', idFrom('태국 방콕 왕나 왓아룬'), 'bangkok');
  // '미국 워싱턴주'는 주 이름이 도시 이름(워싱턴 DC)과 겹친다 — 앱은 장소를 고를 때 좌표를 함께 받으므로 좌표로 확정된다.
  eq('주소', '미국 시애틀 파이크플레이스(좌표 함께)', idFrom('미국 워싱턴주 시애틀 파이크 스트리트 85', '', 47.6097, -122.3425), 'seattle');
  eq('주소', '미국 워싱턴 dc', idFrom('미국 워싱턴 dc 펜실베이니아 애비뉴'), 'washington');
  eq('주소', '주소만으로 워싱턴주는 도시가 겹침(좌표 없음)', idFrom('미국 워싱턴주 시애틀 파이크 스트리트 85'), 'washington');
  eq('주소', '대만 타이베이', idFrom('대만 타이베이시 중정구'), 'taipei');
  eq('주소', '미국 하와이 호놀룰루', idFrom('미국 하와이 호놀룰루 칼라카우아 애비뉴 2335'), 'hawaii');
  eq('주소', '베트남 다낭', idFrom('베트남 다낭 하이쩌우군'), 'danang');
  eq('주소', '일본 후쿠오카 하카타', idFrom('일본 후쿠오카시 하카타구 하카타에키마에 1-1'), 'fukuoka');
  eq('주소', '영문 Paris', idFrom('5 Avenue Anatole France, Paris, France'), 'paris');
  eq('주소', '영문 Tokyo', idFrom('2 Chome-24-12 Shibuya, Tokyo, Japan'), 'tokyo');
  eq('주소', '프랑스 니스(사전에 없음) — 국가만', idFrom('프랑스 니스 앙글레 대로'), null);

  // ---------- 2. 국내 주소는 제안하지 않는다 ----------
  eq('국내', '서울 성수 카페', idFrom('서울 성동구 아차산로9길 8'), null);
  eq('국내', '부산 해운대', idFrom('부산 해운대구 우동 1414'), null);
  eq('국내', '제주 협재', idFrom('제주 제주시 한림읍 협재리 526'), null);
  eq('국내', '경주 황리단길', idFrom('경북 경주시 황남동 100'), null);
  eq('국내', '인천공항', idFrom('인천 중구 공항대로 272'), null);
  eq('국내', '빈 주소·좌표 없음', guess.guessDestinationFromPlace({ address: '', title: '숙소' }), null);
  eq('국내', 'null 입력', guess.guessDestinationFromPlace(null), null);

  // ---------- 3. 주소 없이 장소명만 ----------
  eq('장소명', '장소명 도톤보리(별칭)', idFrom('', '도톤보리 라멘'), 'osaka');
  eq('장소명', '장소명 시부야 스카이', idFrom('', '시부야 스카이'), 'tokyo');
  eq('장소명', '장소명 에펠탑(사전 밖 별칭)', idFrom('', '에펠탑'), null);
  // '광장시장'은 사전 매칭도 좌표도 없으므로 null — 제안하지 않는 것이 맞다.
  eq('장소명', '장소명만 있고 사전에 없음', idFrom('', '광장시장'), null);
  eq('장소명', '제목이 오사카지만 주소는 서울', idFrom('서울 마포구 와우산로 21', '오사카 라멘'), null);

  // ---------- 4. 좌표로 도시 추정 ----------
  const coord = (lat: number, lng: number) => {
    const dest = guess.guessDestinationFromPlace({ lat, lng });
    return dest && dest.scope === 'overseas' ? dest.id : null;
  };
  eq('좌표', '에펠탑 48.8584,2.2945', coord(48.8584, 2.2945), 'paris');
  eq('좌표', '도톤보리 34.6687,135.5013', coord(34.6687, 135.5013), 'osaka');
  eq('좌표', '시부야 35.6583,139.7016', coord(35.6583, 139.7016), 'tokyo');
  eq('좌표', '방콕 왓아룬 13.7437,100.4889', coord(13.7437, 100.4889), 'bangkok');
  eq('좌표', '뉴욕 센트럴파크 40.7829,-73.9654', coord(40.7829, -73.9654), 'newyork');
  eq('좌표', '시애틀 47.6205,-122.3493', coord(47.6205, -122.3493), 'seattle');
  eq('좌표', '서울 경복궁', coord(37.5796, 126.977), null);
  eq('좌표', '제주 성산', coord(33.4587, 126.9423), null);
  eq('좌표', '태평양 한가운데 0,0', coord(0, 0), null);
  eq('좌표', '오사카 교외 100km(인정)', coord(34.9167, 135.5), 'osaka');
  eq('좌표', '시드니', coord(-33.8688, 151.2093), 'sydney');
  eq('좌표', '괌', coord(13.4443, 144.7937), 'guam');
  eq('좌표', '잘못된 좌표(NaN)', coord(Number.NaN, 135), null);

  // ---------- 5. 거리 함수 ----------
  truthy('거리', '서울-부산 대략 325km', Math.abs(guess.distanceKm(37.5665, 126.978, 35.1796, 129.0756) - 325) < 12);
  truthy('거리', '같은 좌표 0km', guess.distanceKm(35, 139, 35, 139) === 0);
  const near = guess.nearestDestination(48.8584, 2.2945);
  eq('거리', '에펠탑 최근접 도시 파리', near?.dest.id, 'paris');
  truthy('거리', '에펠탑-파리 10km 이내', (near?.km ?? 999) < 10);

  // ---------- 6. 여러 장소 → 다수결 ----------
  const mixed = guess.guessOverseasDestinationFromItems([
    { title: '도톤보리', address: '일본 오사카시 주오구' },
    { title: '파리 에펠탑', address: '프랑스 파리 7구' },
    { title: '구로몬 시장', address: '일본 오사카시 주오구 니혼바시' },
  ]);
  eq('여러 장소', '오사카 2 : 파리 1 → 오사카', mixed?.dest.id, 'osaka');
  const tie = guess.guessOverseasDestinationFromItems([
    { title: '파리 에펠탑', address: '프랑스 파리 7구' },
    { title: '도톤보리', address: '일본 오사카시 주오구' },
  ]);
  eq('여러 장소', '동률이면 나중 장소(오사카)', tie?.dest.id, 'osaka');
  eq('여러 장소', '국내 장소만 → 제안 없음', guess.guessOverseasDestinationFromItems([
    { title: '서울숲', address: '서울 성동구 뚝섬로 273' },
    { title: '광안리', address: '부산 수영구 광안해변로' },
  ]), null);
  eq('여러 장소', '빈 목록', guess.guessOverseasDestinationFromItems([]), null);

  // ---------- 7. 제안 노출 조건·닫기 기억 ----------
  store.clear();
  const plan = { id: 'plan_test_1', destination: '' };
  const items = [{ title: '도톤보리', address: '일본 오사카시 주오구 도톤보리' }];
  eq('제안', '목적지 미정 + 오사카 장소 → 제안', guess.shouldSuggestDestination(plan, items)?.dest.id, 'osaka');
  eq('제안', '목적지가 있으면 제안 없음', guess.shouldSuggestDestination({ id: 'p2', destination: '일본 오사카' }, items), null);
  eq('제안', '목적지가 공백뿐이면 제안', guess.shouldSuggestDestination({ id: 'p3', destination: '   ' }, items)?.dest.id, 'osaka');
  eq('제안', '국내 장소만이면 제안 없음', guess.shouldSuggestDestination(plan, [{ title: '서울숲', address: '서울 성동구' }]), null);
  eq('제안', '장소 없음', guess.shouldSuggestDestination(plan, []), null);
  eq('제안', '일정 없음', guess.shouldSuggestDestination(null, items), null);
  guess.dismissSuggestion('plan_test_1', 'osaka');
  eq('제안', '닫은 뒤 같은 도시는 다시 제안하지 않음', guess.shouldSuggestDestination(plan, items), null);
  eq('제안', '닫은 도시 기억값', guess.readDismissedDestination('plan_test_1'), 'osaka');
  const otherCity = [{ title: '파리 에펠탑', address: '프랑스 파리 7구' }];
  eq('제안', '다른 도시는 여전히 제안', guess.shouldSuggestDestination(plan, otherCity)?.dest.id, 'paris');
  eq('제안', '다른 일정에는 영향 없음', guess.shouldSuggestDestination({ id: 'plan_other', destination: '' }, items)?.dest.id, 'osaka');
  store.clear();

  // ---------- 8. 저장 패치 — 통화·환율·여행 모드·종류 ----------
  const osaka = dests.findDestination('일본 오사카')!;
  const paris = dests.findDestination('프랑스 파리')!;
  const busan = dests.findDestination('부산')!;
  const pOsaka = guess.destinationPatch(osaka);
  eq('패치', '해외: 목적지 라벨', pOsaka.destination, '일본 오사카');
  eq('패치', '해외: 통화 JPY', pOsaka.currency, 'JPY');
  eq('패치', '해외: 기본 환율 9.4', pOsaka.exchange_rate, 9.4);
  eq('패치', '해외: 여행 모드 켬', pOsaka.travel_mode, true);
  eq('패치', '해외: 종류 여행', pOsaka.kind, 'travel');
  const pParis = guess.destinationPatch(paris);
  eq('패치', '파리: EUR', [pParis.currency, pParis.exchange_rate], ['EUR', 1490]);
  const pBusan = guess.destinationPatch(busan);
  eq('패치', '국내: 목적지 부산', pBusan.destination, '부산');
  eq('패치', '국내: KRW·환율 1·여행 모드 끔', [pBusan.currency, pBusan.exchange_rate, pBusan.travel_mode], ['KRW', 1, false]);
  eq('패치', '국내: 종류는 바꾸지 않음', pBusan.kind, undefined);
  eq('패치', '미정: 목적지만 비움', guess.destinationPatch(null), { destination: '' });

  // ---------- 9. 패치가 시간대를 실제로 바꾸는가(연동) ----------
  const before = tz.planTimezone({ destination: '' });
  const after = tz.planTimezone({ destination: String(pOsaka.destination) });
  eq('연동', '미정 일정 시간대 = 한국', before, 'Asia/Seoul');
  eq('연동', '오사카로 바꾸면 Asia/Tokyo', after, 'Asia/Tokyo');
  eq('연동', '파리로 바꾸면 Europe/Paris', tz.planTimezone({ destination: String(pParis.destination) }), 'Europe/Paris');
  eq('연동', '부산은 한국 시간', tz.planTimezone({ destination: String(pBusan.destination) }), 'Asia/Seoul');
  truthy('연동', '미정 일정은 현지 배지 대상 아님', !tz.isOverseasPlan({ destination: '' }));
  truthy('연동', '오사카 일정은 현지 배지 대상', tz.isOverseasPlan({ destination: '일본 오사카' }));
  eq('연동', '현지 시각 배지용 도시명', tz.destinationCityLabel('프랑스 파리'), '파리');

  // ---------- 10. 사전 회귀 — 모든 목적지에 시간대가 있다 ----------
  eq('회귀', '시간대 빠진 목적지 0개', tz.destinationsWithoutTimezone(), []);
  const placeRows = placeData.PLACES;
  const wrongOverseas = placeRows.filter((row) => {
    const dest = guess.guessDestinationFromPlace(row);
    const korea = row.lat >= 33 && row.lat <= 38.7 && row.lng >= 124.5 && row.lng <= 131.9;
    return korea ? dest !== null && dest.scope === 'overseas' : dest === null;
  });
  eq('회귀', '샘플 장소 64곳의 국내/해외 추정 불일치 0', wrongOverseas.map((row) => row.name), []);
  const sample = placeData.PLACES.find((row) => row.name === '도톤보리')!;
  eq('회귀', '샘플 도톤보리 → 오사카', guess.guessDestinationFromPlace(sample)?.id, 'osaka');
  const eiffel = placeData.PLACES.find((row) => row.name === '파리 에펠탑')!;
  eq('회귀', '샘플 파리 에펠탑 → 파리', guess.guessDestinationFromPlace(eiffel)?.id, 'paris');
  const seoulForest = placeData.PLACES.find((row) => row.name === '서울숲')!;
  eq('회귀', '샘플 서울숲 → 국내(서울)', guess.guessDestinationFromPlace(seoulForest)?.scope, 'domestic');

  // ---------- 11. 같은 장소가 여러 번 담겨도 한 도시로 ----------
  const dup = guess.guessOverseasDestinationFromItems([
    { title: '도톤보리', address: '일본 오사카시 주오구 도톤보리' },
    { title: '도톤보리', address: '일본 오사카시 주오구 도톤보리' },
    { title: '파리 에펠탑', address: '프랑스 파리 7구' },
  ]);
  eq('여러 장소', '중복 담긴 도시도 다수결', dup?.dest.id, 'osaka');

  const out = process.argv[2] ?? 'v223-unit-results.json';
  const fs = await import('node:fs');
  const failures = results.filter((r) => !r.ok);
  fs.writeFileSync(
    out,
    JSON.stringify({ total: results.length, passed: results.length - failures.length, failed: failures.length, results }, null, 1),
  );
  console.log(`\n단위 테스트 ${results.length}건 중 ${results.length - failures.length} 통과 / ${failures.length} 실패 → ${out}`);
  if (failures.length) console.log(failures.map((f) => `- ${f.id} ${f.area} · ${f.name} (${f.detail})`).join('\n'));
  process.exit(0);
}

main().catch((error) => {
  console.error('unit runner crashed', error);
  process.exit(1);
});
