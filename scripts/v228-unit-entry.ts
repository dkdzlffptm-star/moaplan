/**
 * v22.8 (0.7.8) 단위 테스트 — 실시간 환율 · 16일 예보 · 날씨 준비물 · 한국 공휴일 · 시간 입력.
 *
 *   node_modules/.bin/esbuild scripts/v228-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v228-unit.mjs
 *   node /tmp/v228-unit.mjs v228-unit-results.json
 *
 * 경계: ① 환율 API 두 곳의 응답 형식·역수 변환·이상 응답 거부·캐시 TTL·폴백
 *      ② 16일 예보 파싱·날짜 매칭·범위 밖 구분
 *      ③ 비/눈·추위·더위 임계값과 중복 제외
 *      ④ 2025~2028 공휴일·대체공휴일·연휴 길이·겹치는 공휴일
 *      ⑤ '9:00'·'09:00:00' 같은 시간 문자열 정규화(시간 수정이 안 되던 원인)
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

function near(area: string, name: string, actual: number, expected: number, tolerance: number) {
  const ok = Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance;
  return record(area, name, ok, `actual=${actual} expected≈${expected}±${tolerance}`);
}

/** open.er-api.com 응답 (KRW 1원 → 각 통화) */
const ER_PAYLOAD = {
  result: 'success',
  provider: 'https://www.exchangerate-api.com',
  base_code: 'KRW',
  time_last_update_unix: 1796428951,
  time_last_update_utc: 'Sat, 05 Dec 2026 00:02:31 +0000',
  rates: {
    KRW: 1,
    USD: 0.000758,
    JPY: 0.1219,
    EUR: 0.0007,
    PHP: 0.0486,
    THB: 0.0258,
    VND: 19.73,
    ...Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [`X${i}`, 0.01 + i / 1000]),
    ),
  },
};

/** currency-api(krw.json) 응답 (KRW 1원 → 각 통화) */
const CURRENCY_API_PAYLOAD = {
  date: '2026-12-04',
  krw: {
    krw: 1,
    usd: 0.000758,
    jpy: 0.1219,
    eur: 0.0007,
    php: 0.0486,
    ...Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`y${i}`, 0.02 + i / 1000])),
  },
};

function forecastPayload() {
  const time = Array.from({ length: 16 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 11, 5 + i));
    return d.toISOString().slice(0, 10);
  });
  return {
    current: { temperature_2m: 13.2, weather_code: 0 },
    daily: {
      time,
      weather_code: time.map((_, i) => (i === 1 ? 63 : i === 2 ? 71 : 0)),
      temperature_2m_max: time.map((_, i) => 16.6 - i * 0.4),
      temperature_2m_min: time.map((_, i) => 5.2 + i * 0.2),
      precipitation_probability_max: time.map((_, i) => (i === 1 ? 61 : i === 2 ? null : 6)),
    },
  };
}

async function main() {
  const rates = await import('../src/lib/exchangeRates');
  const weather = await import('../src/lib/weather');
  const packing = await import('../src/lib/packing');
  const holidays = await import('../src/data/krHolidays');
  const timeOrder = await import('../src/lib/timeOrder');

  // ===========================================================
  // 1. 실시간 환율 — 응답 파싱
  // ===========================================================
  const er = rates.parseErApi(ER_PAYLOAD);
  record('환율', 'er-api 정상 응답 파싱', Boolean(er), er ? '' : 'null');
  near('환율', 'er-api USD 역수 변환(1달러≈1,319원)', er?.rates.USD ?? 0, 1319.26, 0.5);
  near('환율', 'er-api JPY 역수 변환(1엔≈8.2원)', er?.rates.JPY ?? 0, 8.2, 0.05);
  eq('환율', 'er-api KRW 기준값 1', er?.rates.KRW, 1);
  eq('환율', 'er-api 기준일', er?.asOf, '2026-12-05');
  eq('환율', 'er-api source', er?.source, 'open.er-api.com');

  eq('환율', 'er-api 실패 응답은 null', rates.parseErApi({ result: 'error' }), null);
  eq('환율', 'er-api 통화 수 부족은 null', rates.parseErApi({ result: 'success', rates: { USD: 0.0007 } }), null);
  eq(
    '환율',
    'er-api 뒤집힌/이상 환율은 null (USD 1원 미만)',
    rates.parseErApi({ ...ER_PAYLOAD, rates: { ...ER_PAYLOAD.rates, USD: 10000 } }),
    null,
  );
  eq('환율', 'er-api JPY 비상식 값은 null', rates.parseErApi({ ...ER_PAYLOAD, rates: { ...ER_PAYLOAD.rates, JPY: 500 } }), null);
  eq('환율', 'er-api 잘못된 base 는 null', rates.parseErApi({ ...ER_PAYLOAD, base_code: 'USD' }), null);

  const ca = rates.parseCurrencyApi(CURRENCY_API_PAYLOAD);
  record('환율', 'currency-api 정상 응답 파싱', Boolean(ca), ca ? '' : 'null');
  near('환율', 'currency-api JPY 역수 변환', ca?.rates.JPY ?? 0, 8.2, 0.05);
  eq('환율', 'currency-api 기준일', ca?.asOf, '2026-12-04');
  eq('환율', 'currency-api 통화 없음은 null', rates.parseCurrencyApi({ date: '2026-12-04' }), null);

  // 고정 환율 폴백 / 실시간 반영
  rates.resetRatesForTest();
  eq('환율', '스냅샷 없을 때 고정 환율(JPY 9.4)', rates.getRate('JPY'), 9.4);
  eq('환율', '스냅샷 없을 때 출처 fixed', rates.getRateInfo('PHP').source, 'fixed');
  rates.applySnapshotForTest(er);
  near('환율', '스냅샷이 있으면 실시간 환율', rates.getRate('JPY'), 8.2, 0.05);
  eq('환율', '스냅샷이 있으면 live 표시', rates.getRateInfo('JPY').live, true);
  eq('환율', '원화는 언제나 1', rates.getRate('KRW'), 1);

  const planAuto = { id: 'plan-1', currency: 'JPY', exchange_rate: 9.4 };
  const autoRate = rates.rateForPlan(planAuto);
  eq('환율', '일정 환율에 실시간 적용', autoRate.live, true);
  near('환율', '일정 환율 값 = 실시간', autoRate.rate, 8.2, 0.05);

  rates.setManualRate(planAuto.id, 'JPY', 9.75);
  const manualRate = rates.rateForPlan(planAuto);
  eq('환율', '직접 입력하면 manual', manualRate.manual, true);
  eq('환율', '직접 입력값 유지(실시간보다 우선)', manualRate.rate, 9.75);
  rates.clearManualRate(planAuto.id, 'JPY');
  eq('환율', '되돌리면 다시 실시간', rates.rateForPlan(planAuto).source, 'live');

  const planNoLive = { id: 'plan-2', currency: 'XYZ', exchange_rate: 123 };
  eq('환율', '실시간에 없는 통화는 일정 저장값', rates.rateForPlan(planNoLive).rate, 123);

  eq('환율', '표기 1,000 이상 반올림', rates.formatRate(1319.2612), '1,319');
  eq('환율', '표기 1~100 두 자리', rates.formatRate(9.5238), '9.52');
  eq('환율', '표기 0.01~1 네 자리', rates.formatRate(0.0551), '0.0551');
  eq('환율', '기준일 표기', rates.rateDateLabel('2026-12-05'), '12월 5일');

  eq('환율', '12시간 이내 캐시는 신선', rates.isFresh(er, Date.parse(er!.fetchedAt) + 60_000), true);
  eq('환율', '12시간 지나면 만료', rates.isFresh(er, Date.parse(er!.fetchedAt) + 13 * 60 * 60 * 1000), false);

  // 네트워크: 첫 소스 실패 → 둘째 소스 성공
  rates.resetRatesForTest();
  let calls: string[] = [];
  (globalThis as any).fetch = async (url: string) => {
    calls.push(String(url));
    if (String(url).includes('open.er-api.com')) return { ok: false, json: async () => ({}) } as any;
    return { ok: true, json: async () => CURRENCY_API_PAYLOAD } as any;
  };
  const fetched = await rates.ensureRates(true);
  eq('환율', '첫 API 실패 시 둘째 API로 폴백', fetched?.source, 'currency-api (jsdelivr)');
  eq('환율', '두 API를 차례로 호출', calls.length, 2);
  eq('환율', '받은 환율이 저장됨', Boolean(store.getItem('moaplan:fx:v1')), true);

  // 캐시가 살아 있으면 네트워크를 쓰지 않는다
  calls = [];
  const cached = await rates.ensureRates();
  eq('환율', '12시간 캐시면 재호출 없음', calls.length, 0);
  eq('환율', '캐시에서 같은 값', cached?.source, 'currency-api (jsdelivr)');

  // 둘 다 실패하면 기존 스냅샷 유지
  rates.resetRatesForTest();
  (globalThis as any).fetch = async () => {
    throw new Error('offline');
  };
  const failed = await rates.ensureRates(true);
  eq('환율', '두 API 모두 실패해도 예외 없이 null', failed, null);
  eq('환율', '실패 후에도 고정 환율로 동작', rates.getRate('USD'), 1380);

  // ===========================================================
  // 2. 16일 예보
  // ===========================================================
  const fc = weather.parseOpenMeteo(forecastPayload(), '도쿄');
  record('날씨', 'Open-Meteo daily 파싱', Boolean(fc), fc ? '' : 'null');
  eq('날씨', '예보 16일', fc?.days.length, 16);
  eq('날씨', '첫 날짜', fc?.days[0]?.date, '2026-12-05');
  eq('날씨', '최고·최저 기온', [fc?.days[0]?.tMax, fc?.days[0]?.tMin], [17, 5]);
  eq('날씨', '강수확률', fc?.days[1]?.precip, 61);
  eq('날씨', '강수확률 null 은 0', fc?.days[2]?.precip, 0);
  eq('날씨', '비 코드 이모지', fc?.days[1]?.emoji, '🌧️');
  eq('날씨', '눈 코드 이모지', fc?.days[2]?.emoji, '🌨️');
  eq('날씨', '현재 날씨', [fc?.current?.temp, fc?.current?.emoji], [13, '☀️']);
  eq('날씨', '예보 출처 live', fc?.source, 'live');

  eq('날씨', 'daily 없으면 null', weather.parseOpenMeteo({ current: { temperature_2m: 3 } }, '도쿄'), null);
  eq('날씨', '빈 time 은 null', weather.parseOpenMeteo({ daily: { time: [] } }, '도쿄'), null);
  eq(
    '날씨',
    '기온이 빠진 날은 건너뜀',
    weather.parseOpenMeteo(
      { daily: { time: ['2026-12-05', '2026-12-06'], temperature_2m_max: [10, null], temperature_2m_min: [1, 2] } },
      '도쿄',
    )?.days.length,
    1,
  );

  eq('날씨', '날짜 매칭', weather.forecastForDate(fc, '2026-12-06')?.precip, 61);
  eq('날씨', '예보 범위 밖은 null', weather.forecastForDate(fc, '2027-01-20'), null);
  eq('날씨', '예보 범위 안 판정', weather.isForecastDate(fc, '2026-12-20'), true);
  eq('날씨', '예보 범위 밖 판정', weather.isForecastDate(fc, '2026-12-21'), false);
  eq('날씨', '기온 표기 5°/-1°', weather.tempRange({ date: 'x', code: 0, text: '', emoji: '', tMax: 5, tMin: -1, precip: 0 }), '5°/-1°');
  eq('날씨', '모르는 코드 기본값', weather.weatherMeta(999).emoji, '☀️');
  eq('날씨', '도쿄 좌표·이름', [Math.round((weather.destinationCoord('도쿄')?.lat ?? 0) * 10) / 10, weather.destinationCoord('도쿄')?.label], [35.7, '도쿄']);
  eq('날씨', '모르는 목적지는 null', weather.destinationCoord(''), null);

  // 네트워크: 정상 → 캐시 → 실패 시 추정값
  (globalThis as any).fetch = async () => ({ ok: true, json: async () => forecastPayload() }) as any;
  const liveForecast = await weather.fetchForecast('도쿄');
  eq('날씨', 'fetchForecast 실시간 16일', liveForecast?.days.length, 16);
  let weatherCalls = 0;
  (globalThis as any).fetch = async () => {
    weatherCalls += 1;
    return { ok: true, json: async () => forecastPayload() } as any;
  };
  await weather.fetchForecast('도쿄');
  eq('날씨', '30분 캐시면 재호출 없음', weatherCalls, 0);

  (globalThis as any).fetch = async () => {
    throw new Error('offline');
  };
  const estimated = await weather.fetchForecast('오사카');
  eq('날씨', 'API 실패 시 추정 현재 날씨', estimated?.source, 'estimate');
  eq('날씨', 'API 실패 시 예보 없음', estimated?.days.length, 0);
  record('날씨', 'API 실패해도 현재 날씨 추정값', typeof estimated?.current?.temp === 'number');

  // ===========================================================
  // 3. 날씨 맞춤 준비물
  // ===========================================================
  const day = (tMin: number, tMax: number, precip = 0, code = 0) => ({ tMin, tMax, precip, code });
  const ids = (groups: { id: string }[]) => groups.map((g) => g.id);

  eq('준비물', '강수확률 40%면 비 대비', ids(packing.recommendPacking([day(10, 20, 40, 3)])), ['rain']);
  eq('준비물', '39%는 비 대비 없음', ids(packing.recommendPacking([day(10, 20, 39, 3)])), []);
  eq('준비물', '비 코드면 강수확률 0이어도 비 대비', ids(packing.recommendPacking([day(10, 20, 0, 61)])), ['rain']);
  eq('준비물', '눈 코드도 비·눈 대비', ids(packing.recommendPacking([day(-3, 2, 0, 71)])), ['rain', 'cold']);
  eq('준비물', '최저 8°C는 추위 대비', ids(packing.recommendPacking([day(8, 15)])), ['cold']);
  eq('준비물', '최저 8.4°C는 추위 대비 없음', ids(packing.recommendPacking([day(8.4, 15)])), []);
  eq('준비물', '최고 26°C는 더위 대비', ids(packing.recommendPacking([day(18, 26)])), ['hot']);
  eq('준비물', '최고 25.9°C는 더위 대비 없음', ids(packing.recommendPacking([day(18, 25.9)])), []);
  eq('준비물', '비+추위+더위 모두', ids(packing.recommendPacking([day(5, 27, 80, 63)])), ['rain', 'cold', 'hot']);

  const rainGroups = packing.recommendPacking([day(10, 20, 70, 63)], ['우산']);
  eq('준비물', "'우산'이 있으면 접이식 우산 제외", rainGroups[0]?.items.map((i) => i.ko), ['방수 겉옷/우비']);
  const warmGroups = packing.recommendPacking([day(0, 5)], ['패딩', '목도리', '립밤']);
  eq('준비물', '패딩·목도리·립밤이 있으면 추위 묶음 비움', warmGroups.length, 0);
  const hotGroups = packing.recommendPacking([day(20, 31)], ['선크림']);
  eq('준비물', '선크림이 있으면 나머지만', hotGroups[0]?.items.map((i) => i.ko), ['선글라스·모자', '휴대용 선풍기·쿨링시트']);
  eq('준비물', '빈 날씨는 추천 없음', packing.recommendPacking([]), []);
  eq('준비물', '추천 개수 합', packing.packingCount(packing.recommendPacking([day(5, 27, 80, 63)])), 8);
  record('준비물', '추위 이유에 최저 기온', /최저 -3°/.test(packing.recommendPacking([day(-3, 2)])[0]?.reasonKo ?? ''), packing.recommendPacking([day(-3, 2)])[0]?.reasonKo);
  record('준비물', '비 이유에 강수확률', /70%/.test(packing.recommendPacking([day(10, 20, 70, 63)])[0]?.reasonKo ?? ''), '');
  eq('준비물', '유사 키워드 정규화', packing.normalizeItemText('접이식 우산 '), '접이식우산');

  // ===========================================================
  // 4. 한국 공휴일
  // ===========================================================
  eq('공휴일', '2026-12-25 성탄절', holidays.holidayOn('2026-12-25')?.name, '성탄절');
  eq('공휴일', '2026-01-01 신정', holidays.holidayOn('2026-01-01')?.name, '신정');
  eq('공휴일', '2026-02-17 설날', holidays.holidayOn('2026-02-17')?.name, '설날');
  eq('공휴일', '2026-03-02 삼일절 대체공휴일', holidays.holidayOn('2026-03-02')?.name, '삼일절 대체공휴일');
  eq('공휴일', '2026-05-01 노동절(2026 신규)', holidays.holidayOn('2026-05-01')?.name, '노동절');
  eq('공휴일', '2026-07-17 제헌절(2026 신규)', holidays.holidayOn('2026-07-17')?.name, '제헌절');
  eq('공휴일', '2026-06-03 지방선거일', holidays.holidayOn('2026-06-03')?.kind, 'election');
  eq('공휴일', '2026-09-25 추석', holidays.holidayOn('2026-09-25')?.name, '추석');
  eq('공휴일', '2026 추석 연휴는 토요일과 겹쳐도 대체 없음(9/28)', holidays.isHoliday('2026-09-28'), false);
  eq('공휴일', '2026-10-05 개천절 대체', holidays.holidayOn('2026-10-05')?.base, '개천절');
  eq('공휴일', '2025-01-27 임시공휴일', holidays.holidayOn('2025-01-27')?.kind, 'temporary');
  eq('공휴일', '2025-05-06 어린이날·부처님 대체', holidays.holidayOn('2025-05-06')?.kind, 'substitute');
  eq('공휴일', '2025-10-08 추석 대체', holidays.holidayOn('2025-10-08')?.base, '추석');
  eq('공휴일', '2027-02-09 설날 대체', holidays.holidayOn('2027-02-09')?.base, '설날');
  eq('공휴일', '2027-12-27 성탄절 대체', holidays.holidayOn('2027-12-27')?.base, '성탄절');
  eq('공휴일', '2028-01-27 설날', holidays.holidayOn('2028-01-27')?.name, '설날');
  eq('공휴일', '2028-04-12 국회의원선거일', holidays.holidayOn('2028-04-12')?.kind, 'election');
  eq('공휴일', '2028-10-05 추석·개천절 대체', holidays.holidayOn('2028-10-05')?.kind, 'substitute');
  eq('공휴일', '2028-10-03 겹치는 공휴일 2개', holidays.holidaysOn('2028-10-03').length, 2);
  eq('공휴일', '2028-10-03 짧은 이름', holidays.holidayShortOn('2028-10-03'), '추석·개천절');

  eq('공휴일', '기간 안 공휴일 찾기(12/24~12/26)', holidays.holidaysInRange('2026-12-24', '2026-12-26').length, 1);
  eq('공휴일', '기간 안 공휴일 없음(12/7~12/9)', holidays.holidaysInRange('2026-12-07', '2026-12-09').length, 0);
  eq('공휴일', '주말도 쉬는 날', holidays.isRestDay('2026-12-05'), true);
  eq('공휴일', '평일은 쉬는 날 아님', holidays.isRestDay('2026-12-07'), false);

  const xmas = holidays.describeRange('2026-12-24', '2026-12-26');
  eq('공휴일', '성탄절 포함 안내', xmas?.names, ['성탄절']);
  eq('공휴일', '성탄절 3일 연휴', xmas?.breakDays, 3);
  const seollal = holidays.describeRange('2026-02-16', '2026-02-18');
  eq('공휴일', '설날 포함 안내', seollal?.names, ['설날']);
  eq('공휴일', '설날 5일 연휴(주말 포함)', seollal?.breakDays, 5);
  const chuseok = holidays.describeRange('2026-09-24', '2026-09-26');
  eq('공휴일', '추석 포함 안내', chuseok?.names, ['추석']);
  eq('공휴일', '추석은 4일 연휴(목~일)', chuseok?.breakDays, 4);
  eq('공휴일', '평일만 있으면 안내 없음', holidays.describeRange('2026-12-08', '2026-12-09'), null);
  eq('공휴일', '토·일 이틀은 연휴 안내 없음', holidays.describeRange('2026-12-12', '2026-12-13'), null);
  const weekend = holidays.describeRange('2026-12-26', '2026-12-27');
  eq('공휴일', '주말 + 성탄절로 이어지는 3일 연휴 안내', [weekend?.kind, weekend?.breakDays], ['weekend', 3]);
  const nextXmas = holidays.describeRange('2027-12-24', '2027-12-26');
  eq('공휴일', '2027 성탄절(토) 대체 포함 연휴 3일', [nextXmas?.names, nextXmas?.breakDays], [['성탄절'], 3]);
  eq('공휴일', '연속 휴일 구간 계산', holidays.breakAround('2026-02-17').days, 5);
  eq('공휴일', '대체공휴일은 다음 평일', holidays.holidayOn('2026-08-17')?.base, '광복절');

  // ===========================================================
  // 5. 시간 입력 정규화 (시간 수정이 안 되던 원인)
  // ===========================================================
  eq('시간', "'9:00' → '09:00'", timeOrder.toTimeInputValue('9:00'), '09:00');
  eq('시간', "'09:00:00' → '09:00'", timeOrder.toTimeInputValue('09:00:00'), '09:00');
  eq('시간', "빈 값 → ''", timeOrder.toTimeInputValue(''), '');
  eq('시간', "미정(공백) → ''", timeOrder.toTimeInputValue('   '), '');
  eq('시간', "잘못된 25:00 → ''", timeOrder.toTimeInputValue('25:00'), '');
  eq('시간', "잘못된 12:75 → ''", timeOrder.toTimeInputValue('12:75'), '');
  eq('시간', "'오후 2시' → ''", timeOrder.toTimeInputValue('오후 2시'), '');
  eq('시간', '시간 있음 판정', [timeOrder.hasClockTime('09:00'), timeOrder.hasClockTime(''), timeOrder.hasClockTime(null)], [true, false, false]);

  const dayRows = [
    { id: 'a', time: '09:00' },
    { id: 'b', time: '11:00' },
    { id: 'c', time: '' },
  ];
  eq(
    '시간',
    '시간을 바꾸면 그 시간 자리로 이동',
    timeOrder.orderWithTimePlacement(dayRows, 'b', '07:30').map((r) => r.id),
    ['b', 'a', 'c'],
  );
  eq(
    '시간',
    '시간 미정으로 바꾸면 맨 뒤로',
    timeOrder.orderWithTimePlacement(dayRows, 'a', '').map((r) => r.id),
    ['b', 'c', 'a'],
  );
  eq(
    '시간',
    '같은 시간이면 기존 항목 뒤에',
    timeOrder.orderWithTimePlacement(dayRows, 'b', '09:00').map((r) => r.id),
    ['a', 'b', 'c'],
  );

  const out = {
    version: 'v22.8',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'v228-unit-results.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
