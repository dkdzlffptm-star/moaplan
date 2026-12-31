import { findDestination } from '../data/destinations';

export interface PlaceCoord {
  label: string;
  lat: number;
  lng: number;
  climate: 'temperate' | 'subtropical' | 'tropical' | 'cold';
}

export interface WeatherInfo {
  temp: number;
  text: string;
  emoji: string;
  location: string;
  source: 'live' | 'estimate';
  /** v23.175 ① — 지금(현지)이 밤(is_day=0)인지. 밤 아이콘 대비(그림자)·밤 표시에 쓴다. */
  night?: boolean;
}

/** 여행 날짜별 예보 한 줄 — Open-Meteo daily 응답을 우리 날짜(YYYY-MM-DD)로 옮긴 것. */
export interface DailyForecast {
  /** YYYY-MM-DD (여행지 현지 날짜) */
  date: string;
  /** WMO weather code */
  code: number;
  text: string;
  emoji: string;
  /** 최고 기온 (°C) */
  tMax: number;
  /** 최저 기온 (°C) */
  tMin: number;
  /** 최대 강수확률 (%) — API가 안 주면 0 */
  precip: number;
}

export interface ForecastInfo {
  location: string;
  /** 지금(현지) 날씨 — 예보와 별개로 늘 함께 보여 준다 */
  current: WeatherInfo | null;
  /** 오늘부터 16일치 */
  days: DailyForecast[];
  source: 'live' | 'estimate';
  /**
   * v23.99 ② — 무료 날씨 API(Open-Meteo) 한도·실패로 **추정값 대체 폴백**을 보여 주는 중인지.
   * true 이면 준비물 탭은 추정 날씨 카드 대신 '날씨를 잠시 불러올 수 없어요 · 다시 시도' 폴백을 띄운다.
   * 캐시에는 저장하지 않는다(다음 방문·재시도에서 다시 살아 있는 날씨를 받기 위해).
   */
  failed?: boolean;
  /**
   * v23.101 ② — 실패해도 남아 있는 **마지막 성공 값**과 갱신 시각.
   * 30분 TTL 이 지난 캐시까지(최대 7일) 되살려 "2시간 전 기준 · 맑음 18°" 처럼 연속성을 보여 준다.
   */
  lastGood?: LastGoodWeather | null;
  fetchedAt: string;
}

/** 마지막 성공 응답에서 남겨 두는 최소 정보(폴백 화면용). */
export interface LastGoodWeather {
  /** 마지막 성공 응답 시각(ISO) */
  at: string;
  temp: number;
  text: string;
  emoji: string;
}

const PLACES: { keys: string[]; coord: PlaceCoord }[] = [
  { keys: ['오사카', '교토', '난바'], coord: { label: '오사카', lat: 34.6937, lng: 135.5023, climate: 'temperate' } },
  { keys: ['도쿄', '신주쿠', '시부야'], coord: { label: '도쿄', lat: 35.6762, lng: 139.6503, climate: 'temperate' } },
  { keys: ['후쿠오카', '규슈'], coord: { label: '후쿠오카', lat: 33.5904, lng: 130.4017, climate: 'temperate' } },
  { keys: ['제주', '서귀포'], coord: { label: '제주', lat: 33.4996, lng: 126.5312, climate: 'subtropical' } },
  { keys: ['부산'], coord: { label: '부산', lat: 35.1796, lng: 129.0756, climate: 'temperate' } },
  { keys: ['강릉'], coord: { label: '강릉', lat: 37.7519, lng: 128.8761, climate: 'temperate' } },
  { keys: ['다낭', '호이안'], coord: { label: '다낭', lat: 16.0544, lng: 108.2022, climate: 'tropical' } },
  { keys: ['방콕', '태국'], coord: { label: '방콕', lat: 13.7563, lng: 100.5018, climate: 'tropical' } },
  { keys: ['타이베이', '대만'], coord: { label: '타이베이', lat: 25.033, lng: 121.5654, climate: 'subtropical' } },
  { keys: ['홍콩'], coord: { label: '홍콩', lat: 22.3193, lng: 114.1694, climate: 'subtropical' } },
  { keys: ['파리'], coord: { label: '파리', lat: 48.8566, lng: 2.3522, climate: 'temperate' } },
  { keys: ['뉴욕'], coord: { label: '뉴욕', lat: 40.7128, lng: -74.006, climate: 'cold' } },
  { keys: ['서울', '성수', '홍대', '여의도', '한강'], coord: { label: '서울', lat: 37.5665, lng: 126.978, climate: 'temperate' } },
];

export function destinationCoord(destination: string): PlaceCoord | null {
  // 나라·도시 사전에 있으면 그 좌표를 그대로 — 보홀·엘니도·칸쿤처럼 새로 추가된 곳도 날씨가 나온다.
  const known = findDestination(destination);
  if (known) {
    const abs = Math.abs(known.lat);
    const climate: PlaceCoord['climate'] =
      abs < 23.5 ? 'tropical' : abs < 35 ? 'subtropical' : abs < 50 ? 'temperate' : 'cold';
    return { label: known.city, lat: known.lat, lng: known.lng, climate };
  }
  const t = (destination || '').toLowerCase();
  for (const p of PLACES) {
    if (p.keys.some((k) => t.includes(k.toLowerCase()))) return p.coord;
  }
  return null;
}

const WEATHER_CODE: Record<number, { text: string; emoji: string }> = {
  0: { text: '맑음', emoji: '☀️' },
  1: { text: '대체로 맑음', emoji: '🌤️' },
  2: { text: '구름 조금', emoji: '⛅' },
  3: { text: '흐림', emoji: '☁️' },
  45: { text: '안개', emoji: '🌫️' },
  48: { text: '안개', emoji: '🌫️' },
  51: { text: '이슬비', emoji: '🌦️' },
  53: { text: '이슬비', emoji: '🌦️' },
  55: { text: '이슬비', emoji: '🌦️' },
  61: { text: '비', emoji: '🌧️' },
  63: { text: '비', emoji: '🌧️' },
  65: { text: '강한 비', emoji: '🌧️' },
  71: { text: '눈', emoji: '🌨️' },
  73: { text: '눈', emoji: '🌨️' },
  75: { text: '많은 눈', emoji: '❄️' },
  80: { text: '소나기', emoji: '🌦️' },
  81: { text: '소나기', emoji: '🌦️' },
  82: { text: '강한 소나기', emoji: '⛈️' },
  95: { text: '천둥번개', emoji: '⛈️' },
};

export function weatherMeta(code: number): { text: string; emoji: string } {
  return WEATHER_CODE[code] ?? { text: '맑음', emoji: '☀️' };
}

/**
 * v23.180 ① — 05h 슬림 띠(한 줄, 360px) 전용 **짧은 상태 문구**.
 * 슬림 띠에 시각·'현재'·날씨·'예보 밖' 알약·환율(참고·계산기)이 모두 한 줄에 들어가야 해서
 * 4자 이상 상태 문구('구름 조금'·'대체로 맑음' 등)가 오면 날씨→환율 여백이 8px 아래로 줄고
 * 360px 에서 상태 문구가 1px 잘렸다(실측: v23179 '구름 조금' 360 여백 4px · '대체로 맑음' 2px + 4px 말줄임).
 * 슬림 띠에서는 수식어를 덜어 핵심 낱말만 보여 주고('구름 조금'→'구름' · '대체로 맑음'→'맑음'),
 * 전체 문구는 title·aria-label 에 그대로 남겨 정보는 잃지 않는다. 3자 이하('이슬비'·'맑음'·'흐림')는 그대로 둔다.
 */
const SLIM_WEATHER_TEXT: Record<string, string> = {
  천둥번개: '천둥',
  /* v23.183 ② — 강도 정보가 사라지던 지적(Haiku: '강한 비'→'비'): '강한 비'·'많은 눈' 을 줄여 강도를 남긴다.
     v23.183 ③ — '강한비'·'많은눈' 붙여쓰기가 어색하다는 지적(Haiku) → 띄어쓰기를 되살린다('강한 비'·'많은 눈' — 공백 제외 3자 이하 계약 유지). 390·360 여백 실측 ≥8px.
     '강한 소나기'(5자)는 슬림 띠 폭을 넘어 기존처럼 '소나기'로 두고 전체 문구를 title·aria-label 에 남긴다. */
  '강한 비': '강한 비',
  '많은 눈': '많은 눈',
  '강한 소나기': '소나기',
  'Mostly clear': 'Clear',
  'Partly cloudy': 'Cloudy',
  'Mostly cloudy': 'Cloudy',
  'Heavy rain': 'Rain',
  'Heavy snow': 'Snow',
  'Heavy showers': 'Showers',
};

export function slimWeatherText(text: string): string {
  const t = (text ?? '').trim();
  if (!t) return t;
  if (SLIM_WEATHER_TEXT[t]) return SLIM_WEATHER_TEXT[t];
  if (/\s/.test(t)) {
    const short = t.replace(/^(대체로|강한|많은)\s+/, '').replace(/\s*조금$/, '').trim();
    if (short && short !== t) return short;
  }
  return t;
}

/**
 * v23.172 ② — 지금(현지)이 밤이면 해가 들어간 낮 아이콘(☀️·🌤️·⛅·🌦️)을 밤 아이콘으로 바꾼다(Gemini: 05h 야간 해 아이콘).
 * 00:43 오사카 맑음이 ☀️로 보이던 것을 🌙로 — 비·소나기 아이콘에 남은 해도 비구름(🌧️)으로.
 * 구름·안개·눈·천둥은 원래 해가 없어 그대로 둔다.
 */
export function nightWeatherEmoji(code: number, dayEmoji: string): string {
  if (code === 0 || code === 1) return '🌙';
  /* v23.175 ① — 구름 조금(2)도 밤에는 달(🌙)로 보여 준다. v23.172 는 ☁️ 를 그대로 써서 밤인지 분간이 어렵고
     흰 배경에 회색 구름 대비가 약했다(Gemini). 구름 정보는 바로 옆 상태 문구('구름 조금')가 맡는다. */
  if (code === 2) return '🌙';
  if (code === 51 || code === 53 || code === 55 || code === 80 || code === 81) return '🌧️';
  return dayEmoji;
}

function estimateWeather(climate: PlaceCoord['climate'], month: number): WeatherInfo {
  // 위도·계절 기반의 현실적인 추정값 (API 실패 시 표시)
  const seasonal: Record<string, number[]> = {
    temperate: [1, 3, 9, 16, 21, 25, 28, 29, 24, 18, 10, 3],
    subtropical: [6, 8, 12, 17, 21, 25, 29, 30, 26, 21, 15, 9],
    tropical: [24, 25, 27, 29, 30, 30, 30, 30, 29, 27, 26, 24],
    cold: [0, 1, 6, 12, 18, 23, 26, 25, 21, 14, 8, 3],
  };
  const arr = seasonal[climate];
  const temp = arr[Math.max(0, Math.min(11, month - 1))];
  return {
    temp,
    text: climate === 'tropical' ? '대체로 맑음' : '구름 조금',
    emoji: climate === 'tropical' ? '🌤️' : '⛅',
    location: '',
    source: 'estimate',
  };
}

/** Open-Meteo 응답(current + daily) → 우리 예보 구조. 형식이 어긋나면 null. */
export function parseOpenMeteo(payload: unknown, location: string): ForecastInfo | null {
  const data = payload as {
    current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: (number | null)[];
    };
  } | null;
  const daily = data?.daily;
  if (!daily || !Array.isArray(daily.time) || daily.time.length === 0) return null;

  const days: DailyForecast[] = [];
  for (let i = 0; i < daily.time.length; i += 1) {
    const date = String(daily.time[i] ?? '');
    const rawMax = daily.temperature_2m_max?.[i];
    const rawMin = daily.temperature_2m_min?.[i];
    if (rawMax == null || rawMin == null) continue;
    const tMax = Number(rawMax);
    const tMin = Number(rawMin);
    const code = Number(daily.weather_code?.[i]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!Number.isFinite(tMax) || !Number.isFinite(tMin)) continue;
    const rawPrecip = daily.precipitation_probability_max?.[i];
    const precipValue = rawPrecip == null ? NaN : Number(rawPrecip);
    const meta = weatherMeta(Number.isFinite(code) ? code : 0);
    days.push({
      date,
      code: Number.isFinite(code) ? code : 0,
      text: meta.text,
      emoji: meta.emoji,
      tMax: Math.round(tMax),
      tMin: Math.round(tMin),
      precip: Number.isFinite(precipValue) ? Math.max(0, Math.min(100, Math.round(precipValue))) : 0,
    });
  }
  if (days.length === 0) return null;

  const temp = Number(data?.current?.temperature_2m);
  const currentCode = Number(data?.current?.weather_code);
  /* v23.172 ② — Open-Meteo current.is_day(0=밤 · 1=낮)로 지금 날씨 아이콘을 밤·낮에 맞춘다.
     is_day 가 없는 응답(옛 캐시·모의 값)은 지금까지처럼 낮 아이콘이다. */
  const nightNow = data?.current?.is_day === 0 || data?.current?.is_day === 1 ? data.current.is_day === 0 : false;
  const curMeta = weatherMeta(Number.isFinite(currentCode) ? currentCode : days[0].code);
  const current: WeatherInfo | null = Number.isFinite(temp)
    ? {
        temp: Math.round(temp),
        text: curMeta.text,
        emoji: nightNow ? nightWeatherEmoji(Number.isFinite(currentCode) ? currentCode : days[0].code, curMeta.emoji) : curMeta.emoji,
        location,
        source: 'live',
        night: nightNow,
      }
    : null;

  return { location, current, days, source: 'live', fetchedAt: new Date().toISOString() };
}

/** 그 날짜의 예보. 16일 범위 밖이면 null(먼 미래 일정은 현재 날씨만 보여 준다). */
export function forecastForDate(info: ForecastInfo | null, date: string): DailyForecast | null {
  if (!info || !date) return null;
  return info.days.find((day) => day.date === date) ?? null;
}

/** 예보 범위(오늘~+15일)에 그 날짜가 들어오는가. */
export function isForecastDate(info: ForecastInfo | null, date: string): boolean {
  return Boolean(forecastForDate(info, date));
}

const CACHE_KEY = 'moaplan:weather:v1';
const CACHE_TTL_MS = 30 * 60 * 1000;
/** 마지막 성공 값 폴백으로 보여 줄 최대 나이(지난 계절 값이 '지금'처럼 보이지 않게). */
const STALE_MAX_MS = 7 * 24 * 60 * 60 * 1000;

function cacheKey(destination: string) {
  return destination.trim().toLowerCase();
}

/**
 * v23.101 ② — 30분 캐시(TTL)와 별개로, 캐시 맵에 남아 있는 **마지막 성공 값**을 되살린다.
 * 실패 폴백에서 "N시간 전 기준 · 맑음 18°" 를 보여 주기 위한 것이며, 실패 결과·7일 초과 값은 쓰지 않는다.
 */
export function readLastGood(destination: string, now = Date.now()): LastGoodWeather | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ForecastInfo>;
    const hit = map[cacheKey(destination)];
    if (!hit || !hit.current || hit.failed) return null;
    const fetched = Date.parse(hit.fetchedAt);
    /* v23.101 교차검증 [하] — 기기 시계 오차(5분)보다 미래인 캐시는 버린다(24시간 허용은 너무 느슨). */
    if (!Number.isFinite(fetched) || now - fetched > STALE_MAX_MS || now < fetched - 5 * 60 * 1000) return null;
    return { at: hit.fetchedAt, temp: hit.current.temp, text: hit.current.text, emoji: hit.current.emoji };
  } catch {
    return null;
  }
}

/** "2시간 전" · "35분 전" — 마지막 성공 값이 언제 기준인지. */
export function weatherStaleAgo(at: string, now = Date.now(), en = false): string {
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.floor((now - t) / 60000));
  if (mins < 1) return en ? 'just now' : '방금 전';
  if (mins < 60) return en ? `${mins} min ago` : `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return en ? `${hours} h ago` : `${hours}시간 전`;
  const days = Math.floor(hours / 24);
  return en ? `${days} d ago` : `${days}일 전`;
}

/** "2시간 전 기준 · 맑음 18°" — 실패 폴백에 붙는 마지막 성공 값 한 줄. */
export function weatherStaleLabel(g: LastGoodWeather, now = Date.now(), en = false): string {
  const ago = weatherStaleAgo(g.at, now, en);
  return en ? `${ago} · ${g.text} ${g.temp}°` : `${ago} 기준 · ${g.text} ${g.temp}°`;
}

function readCache(destination: string): ForecastInfo | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ForecastInfo>;
    const hit = map[cacheKey(destination)];
    if (!hit || !Array.isArray(hit.days)) return null;
    const fetched = Date.parse(hit.fetchedAt);
    if (!Number.isFinite(fetched) || Date.now() - fetched > CACHE_TTL_MS) return null;
    return hit;
  } catch {
    return null;
  }
}

function writeCache(destination: string, info: ForecastInfo) {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(CACHE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, ForecastInfo>) : {};
    map[cacheKey(destination)] = info;
    // 오래된 도시 캐시는 버린다(최대 12곳).
    const entries = Object.entries(map).sort(
      (a, b) => Date.parse(b[1].fetchedAt) - Date.parse(a[1].fetchedAt),
    );
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries.slice(0, 12))));
  } catch {
    /* ignore */
  }
}

const memory = new Map<string, ForecastInfo>();
/**
 * v23.103 ⑤ — 외부 무료 API(Open-Meteo) 호출 간격 · 중복 요청 묶기.
 *   · 같은 여행지 요청이 동시에 두 번 들어오면(in-flight) 하나의 요청을 함께 쓴다.
 *   · 실패(429 · 오프라인 · 형식 오류)는 30초 동안 기억해, 화면을 다시 열 때마다 곧바로 같은 요청을
 *     되풀이하지 않는다. '다시 시도'(force=true)는 이 간격과 캐시를 건너뛰고 곧바로 다시 받는다.
 *   · 성공 값은 기존 30분 캐시(TTL)를 그대로 쓴다.
 */
const FAIL_RETRY_MS = 30 * 1000;
const inflight = new Map<string, Promise<ForecastInfo | null>>();
const failedAt = new Map<string, number>();

/**
 * 여행지의 현재 날씨 + 16일 예보를 한 번에 받아 온다.
 * 30분 캐시 — 일정 화면(환율 바·준비물 탭)이 같은 값을 함께 쓴다.
 */
export async function fetchForecast(destination: string, force = false): Promise<ForecastInfo | null> {
  const coord = destinationCoord(destination);
  if (!coord) return null;
  const key = cacheKey(destination);

  const fallback = (): ForecastInfo => ({
    location: coord.label,
    current: { ...estimateWeather(coord.climate, new Date().getMonth() + 1), location: coord.label },
    days: [],
    source: 'estimate',
    /* v23.99 ② — 실시간 실패(HTTP 429/오프라인/형식 오류)라서 '추정'이 아니라 '실패'로 표시한다. */
    failed: true,
    /* v23.101 ② — TTL 이 지난 캐시라도 마지막 성공 값이 있으면 함께 넘겨 준다. */
    lastGood: readLastGood(destination),
    fetchedAt: new Date().toISOString(),
  });

  if (!force) {
    const cached = memory.get(key) ?? readCache(destination);
    if (cached) {
      memory.set(key, cached);
      return cached;
    }
    const shared = inflight.get(key);
    if (shared) return shared;
    const failAt = failedAt.get(key);
    if (failAt !== undefined && Date.now() - failAt < FAIL_RETRY_MS) return fallback();
  }

  const run = (async (): Promise<ForecastInfo> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat}&longitude=${coord.lng}` +
        '&current=temperature_2m,weather_code,is_day' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&forecast_days=16&timezone=auto';
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        failedAt.set(key, Date.now());
        return fallback();
      }
      const parsed = parseOpenMeteo(await res.json(), coord.label);
      if (!parsed) {
        failedAt.set(key, Date.now());
        return fallback();
      }
      /* v23.103 교차검증 [중] — 저장소 쓰기가 실패해도(사파리 프라이빗 등) 이미 받은 값을 버리지 않는다. */
      memory.set(key, parsed);
      writeCache(destination, parsed);
      failedAt.delete(key);
      return parsed;
    } catch {
      failedAt.set(key, Date.now());
      return fallback();
    } finally {
      /* v23.103 교차검증 [중] — fetch 가 예외로 끝나도 4.5초 타이머가 남지 않는다. */
      clearTimeout(timer);
    }
  })();

  /* force 가 아니면 같은 요청을 함께 쓰고, 실패로 끝났으면 30초간 기억한다. */
  if (!force) inflight.set(key, run);
  try {
    return await run;
  } finally {
    if (inflight.get(key) === run) inflight.delete(key);
  }
}

/** 지금 날씨만 필요한 곳(기존 호출부)을 위한 얇은 래퍼. */
export async function fetchWeather(destination: string): Promise<WeatherInfo | null> {
  const info = await fetchForecast(destination);
  if (info?.current) return info.current;
  const coord = destinationCoord(destination);
  if (!coord) return null;
  return { ...estimateWeather(coord.climate, new Date().getMonth() + 1), location: coord.label };
}

/** 기온 범위를 '5°/-1°' 처럼. */
export function tempRange(day: DailyForecast): string {
  return `${day.tMax}°/${day.tMin}°`;
}
