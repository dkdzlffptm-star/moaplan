/**
 * v22.7 (0.7.7) 단위 테스트 — 그날 실제 운항편 선택기.
 *
 *   node_modules/.bin/esbuild scripts/v227-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v227-unit.mjs
 *   node /tmp/v227-unit.mjs v227-unit-results.json
 *
 * 경계: ① 서버 응답 정규화(편명 없는 행·잘못된 시각·코드쉐어 값)
 *      ② 실패 응답·비정상 응답이 화면을 깨뜨리지 않는가
 *      ③ 공항 표기·날짜 표기(카드에 그대로 들어간다)
 *      ④ 공항 사전 회귀(새 지방 공항 8곳 포함)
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

async function main() {
  const core = await import('../src/lib/flightSearchCore');
  const airports = await import('../src/lib/airports');

  // ===========================================================
  // 1. 정상 응답 정규화
  // ===========================================================
  const okPayload = {
    ok: true,
    origin: 'icn',
    destination: 'kix',
    date: '2026-12-06',
    source: 'icn-schedule+weekly',
    source_label: '인천국제공항공사 정기운항편 + 주간 운항 현황',
    terminal_available: true,
    note: '터미널·게이트는 인천공항 주간 운항 현황(오늘부터 6일)에서 가져왔어요.',
    count: 3,
    flights: [
      {
        flight_no: '7c1301',
        airline: '제주항공',
        dep_airport: 'icn',
        arr_airport: 'kix',
        dep_time: '07:00',
        arr_time: '08:35',
        dep_date: '2026-12-06',
        arr_date: '2026-12-06',
        terminal: 'T1',
        gate: '37',
        check_in: 'L13-L36',
        codeshare: 'master',
        master_flight_no: '',
        status: '',
        estimated_dep: false,
        estimated_arr: true,
        source: 'icn-schedule',
      },
    ],
  };
  const normalized = core.normalizeFlightSearch(okPayload);
  record('정규화', '성공 응답은 ok:true', normalized.ok === true, JSON.stringify(normalized).slice(0, 120));
  if (normalized.ok) {
    eq('정규화', '편명·공항 코드는 대문자로 통일', [normalized.flights[0].flight_no, normalized.flights[0].dep_airport, normalized.flights[0].arr_airport], ['7C1301', 'ICN', 'KIX']);
    eq('정규화', '추정 도착 표시가 살아 있음', normalized.flights[0].estimated_arr, true);
    eq('정규화', '터미널·게이트·체크인 유지', [normalized.flights[0].terminal, normalized.flights[0].gate, normalized.flights[0].check_in], ['T1', '37', 'L13-L36']);
    eq('정규화', 'origin/destination 대문자', [normalized.origin, normalized.destination], ['ICN', 'KIX']);
    eq('정규화', 'count 는 실제 남은 편수', normalized.count, 1);
  }

  // ===========================================================
  // 2. 비정상 행은 버린다 — 화면에 'undefined 편'이 뜨면 안 된다
  // ===========================================================
  const messy = core.normalizeFlightSearch({
    ok: true,
    origin: 'ICN',
    destination: 'KIX',
    date: '2026-12-06',
    flights: [
      { flight_no: '', dep_time: '07:00' },
      { flight_no: 'OZ112', dep_time: '7:0', arr_time: '1200' },
      { flight_no: 'KE723', dep_time: '08:50', arr_time: '10:25', codeshare: 'Slave' },
      null,
      'not-an-object',
    ],
  });
  record('정규화', '편명 없는 행은 버림', messy.ok && messy.flights.every((f) => f.flight_no !== ''), messy.ok ? String(messy.count) : 'fail');
  if (messy.ok) {
    eq('정규화', '형식이 틀린 시각은 빈 값으로', [messy.flights[0].dep_time, messy.flights[0].arr_time], ['', '']);
    eq('정규화', '모르는 코드쉐어 값은 빈 값', messy.flights[1].codeshare, '');
    eq('정규화', '버린 행을 뺀 편수', messy.count, 2);
  }

  // ===========================================================
  // 3. 실패 응답
  // ===========================================================
  const fail = core.normalizeFlightSearch({ ok: false, code: 'unsupported_route', message: '한국 공항이 없는 노선은 실시간 운항편을 제공하지 않아요.' });
  record('실패', '실패 응답은 ok:false + 안내 문구', fail.ok === false && fail.code === 'unsupported_route' && fail.message.includes('한국 공항'), JSON.stringify(fail));
  const broken = core.normalizeFlightSearch(null);
  record('실패', '응답이 없으면 bad_response', broken.ok === false && broken.code === 'bad_response', JSON.stringify(broken));
  const noFlights = core.normalizeFlightSearch({ ok: true, origin: 'ICN', destination: 'KIX', date: '2026-12-06', flights: 'nope' });
  record('실패', 'flights 가 배열이 아니면 빈 목록', noFlights.ok === true && noFlights.count === 0, JSON.stringify(noFlights).slice(0, 160));

  // ===========================================================
  // 4. 표기 — 카드·입력칸에 그대로 들어간다
  // ===========================================================
  eq('표기', '출국일 날짜 표기(2026-12-05 토)', core.dateLabelKo('2026-12-05'), '12월 5일 (토)');
  eq('표기', '귀국일 날짜 표기(2026-12-28 월)', core.dateLabelKo('2026-12-28'), '12월 28일 (월)');
  eq('표기', '날짜 형식이 아니면 그대로', core.dateLabelKo('12/05'), '12/05');
  eq('표기', '공항 표기(터미널 포함)', core.airportText('ICN', 'T1'), 'ICN 인천 T1');
  eq('표기', '공항 표기(터미널 없음)', core.airportText('KIX'), 'KIX 간사이');
  eq('표기', '모르는 공항은 코드 그대로', core.airportText('ZZZ', 'T9'), 'ZZZ T9');

  // ===========================================================
  // 5. 공항 사전 회귀 — 새 지방 공항 + 기존 조회
  // ===========================================================
  eq('공항 사전', '무안(MWX) 추가', airports.findAirport('무안')?.code, 'MWX');
  eq('공항 사전', '양양(YNY) 추가', airports.findAirport('양양공항')?.code, 'YNY');
  eq('공항 사전', '인천 표기에서 코드 추출', airports.findAirport('ICN 인천 T2')?.code, 'ICN');
  eq('공항 사전', '간사이 표기에서 코드 추출', airports.findAirport('KIX 간사이 T1')?.code, 'KIX');
  const codes = airports.AIRPORTS.map((a) => a.code);
  eq('공항 사전', '공항 코드 중복 없음', codes.length, new Set(codes).size);
  record('공항 사전', '한국공항공사 14개 공항이 모두 사전에 있음', ['GMP', 'PUS', 'CJU', 'CJJ', 'TAE', 'KWJ', 'YNY', 'RSU', 'USN', 'HIN', 'KPO', 'KUV', 'WJU', 'MWX'].every((c) => Boolean(airports.findAirport(c))), '');

  const out = {
    version: 'v22.7',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  const file = process.argv[2] ?? 'v227-unit-results.json';
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`\n단위 검사 ${out.total}건 중 ${out.passed} 통과 / ${out.failed} 실패 → ${file}`);
  if (out.failed) process.exit(1);
}

main().catch((error) => {
  console.error('v227 unit crashed', error);
  process.exit(1);
});
