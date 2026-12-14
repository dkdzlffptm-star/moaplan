// =====================================================================
// 모아플랜 · 그날 실제 운항편 조회 Edge Function
// 배포: node scripts/deploy-function.mjs search-flights
//
// 공공데이터포털(data.go.kr) 무료 오픈 API 3종을 묶어 "그 날짜에 실제로
// 운항하는 여객기 목록"을 돌려준다. 일정에 항공편을 넣을 때 편명을 직접
// 외우지 않아도 되도록, 시간순 카드에서 1탭으로 고르게 하는 것이 목적.
//
//  1) 인천국제공항공사_여객기 정기운항편 일정 정보 (B551177/PaxFltSched)
//     - getPaxFltSchedDepartures : 인천 출발편 (airport=<상대 공항>)
//     - getPaxFltSchedArrivals   : 인천 도착편
//     - 시즌 정기 스케줄(항공사·편명·출발/도착 시각·운항 시작/종료일·요일)
//  2) 인천국제공항공사_여객편 주간 운항 현황 (B551177/StatusOfPassengerFlightsDSOdp)
//     - D+0~D+6 실제 운항편. 터미널·게이트·예정/변경 시각·코드쉐어(Master/Slave)
//     - 정기 스케줄에 없는 증편·전세기도 여기에만 있을 수 있어 병합한다.
//  3) 한국공항공사_항공기 운항 스케줄 (B551178/flight-schedule)
//     - /int : 김포·김해·제주 등 14개 공항의 국제선 (schDate 로 그날 운항편만)
//     - /dom : 국내선 (출발·도착 시각을 모두 준다)
//
// 보안: 인증키는 Supabase Secret(DATA_GO_KR_API_KEY)으로만 보관하고
//       클라이언트 번들·git 에는 절대 넣지 않는다.
// =====================================================================

/**
 * CORS — 앱이 배포된 오리진에서만 브라우저가 응답을 읽을 수 있다.
 * (비브라우저 클라이언트는 Origin 을 보내지 않으므로 이 설정과 무관하다. 남용은 아래 레이트리밋이 막는다.)
 * 2026-12-14: Vercel 무료 호스팅(moaplan-app.vercel.app)을 병행 서비스하면서 허용 오리진을 목록으로 관리한다.
 *   GitHub Pages(github.io) 오리진은 그대로 유지한다.
 */
const DEFAULT_CORS_ORIGIN = 'https://dkdzlffptm-star.github.io';
const ALLOWED_CORS_ORIGINS = new Set([
  DEFAULT_CORS_ORIGIN,
  'https://moaplan-app.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
]);

/** 요청 Origin 이 허용 목록에 있으면 그대로, 아니면 기본(github.io) 오리진을 돌려준다. */
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_CORS_ORIGINS.has(origin) ? origin : DEFAULT_CORS_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

// ── 남용 방어: IP + 함수 버킷 기준 레이트리밋 (Postgres RPC) ──────────────
// 공개 함수(verify_jwt=false)라 누구나 호출할 수 있으므로, 한 사람이 Gemini·공공데이터
// 한도를 통째로 태워 다른 사용자가 못 쓰게 만드는 일을 막는다.
const RL_URL = Deno.env.get('SUPABASE_URL') ?? '';
const RL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

async function bumpRate(key: string, windowSec: number, limit: number): Promise<boolean> {
  if (!RL_URL || !RL_KEY) return true; // 시크릿이 없으면 기능을 막지 않는다(가용성 우선).
  try {
    const res = await fetch(`${RL_URL}/rest/v1/rpc/bump_rate_limit`, {
      method: 'POST',
      headers: { apikey: RL_KEY, Authorization: `Bearer ${RL_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_bucket: 'search-flights', p_subject: key, p_window_seconds: windowSec, p_limit: limit }),
    });
    if (!res.ok) return true;
    return (await res.json()) !== false;
  } catch {
    return true;
  }
}

/** 같은 IP 의 분당·시간당 호출 수를 함께 본다. */
async function rateLimited(req: Request): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (!(await bumpRate(`${ip}:m`, 60, 30))) return true;
  if (!(await bumpRate(`${ip}:h`, 3600, 300))) return true;
  return false;
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/** 공항 좌표·시간대 — 도착/출발 시각 추정과 현지 시각 계산에 쓴다(lib/airports.ts 와 같은 값). */
type AirportMeta = { lat: number; lng: number; tz: string };
const AIRPORT_TABLE: Array<[string, number, number, string]> = [
  ["ICN", 37.4602, 126.4407, "Asia/Seoul"], ["GMP", 37.5583, 126.7906, "Asia/Seoul"], ["PUS", 35.1796, 128.9382, "Asia/Seoul"], ["CJU", 33.5113, 126.493, "Asia/Seoul"],
  ["CJJ", 36.7166, 127.4991, "Asia/Seoul"], ["TAE", 35.8941, 128.6589, "Asia/Seoul"], ["KWJ", 35.1264, 126.8089, "Asia/Seoul"], ["YNY", 38.0613, 128.6692, "Asia/Seoul"],
  ["RSU", 34.8423, 127.6169, "Asia/Seoul"], ["USN", 35.5935, 129.3522, "Asia/Seoul"], ["HIN", 35.0885, 128.0704, "Asia/Seoul"], ["KPO", 35.9879, 129.4204, "Asia/Seoul"],
  ["KUV", 35.9038, 126.616, "Asia/Seoul"], ["WJU", 37.4381, 127.9604, "Asia/Seoul"], ["MWX", 34.9914, 126.3828, "Asia/Seoul"],
  ["NRT", 35.772, 140.3929, "Asia/Tokyo"], ["HND", 35.5494, 139.7798, "Asia/Tokyo"], ["KIX", 34.4347, 135.244, "Asia/Tokyo"], ["ITM", 34.7855, 135.4382, "Asia/Tokyo"],
  ["FUK", 33.5859, 130.4506, "Asia/Tokyo"], ["OKA", 26.1958, 127.6459, "Asia/Tokyo"], ["CTS", 42.7752, 141.6923, "Asia/Tokyo"], ["KMQ", 36.3946, 136.4075, "Asia/Tokyo"],
  ["HIJ", 34.4361, 132.9194, "Asia/Tokyo"], ["NGO", 34.8584, 136.8054, "Asia/Tokyo"], ["BKK", 13.69, 100.7509, "Asia/Bangkok"], ["DMK", 13.9126, 100.6068, "Asia/Bangkok"],
  ["CNX", 18.7669, 98.9626, "Asia/Bangkok"], ["HKT", 8.1132, 98.3169, "Asia/Bangkok"], ["DAD", 16.0439, 108.1994, "Asia/Ho_Chi_Minh"], ["SGN", 10.8188, 106.652, "Asia/Ho_Chi_Minh"],
  ["HAN", 21.2212, 105.8072, "Asia/Ho_Chi_Minh"], ["CXR", 11.9982, 109.2194, "Asia/Ho_Chi_Minh"], ["PQC", 10.1698, 103.9931, "Asia/Ho_Chi_Minh"], ["SIN", 1.3644, 103.9915, "Asia/Singapore"],
  ["TPE", 25.0777, 121.2328, "Asia/Taipei"], ["KHH", 22.5771, 120.3499, "Asia/Taipei"], ["HKG", 22.308, 113.9185, "Asia/Hong_Kong"], ["MFM", 22.1496, 113.5916, "Asia/Macau"],
  ["CEB", 10.3075, 123.9794, "Asia/Manila"], ["MPH", 11.6794, 122.3756, "Asia/Manila"], ["MNL", 14.5086, 121.0196, "Asia/Manila"], ["TAG", 9.5735, 123.771, "Asia/Manila"],
  ["ENI", 11.2022, 119.4172, "Asia/Manila"], ["GUM", 13.4834, 144.7959, "Pacific/Guam"], ["SPN", 15.119, 145.729, "Pacific/Saipan"], ["DPS", -8.7482, 115.1672, "Asia/Makassar"],
  ["BKI", 5.9372, 116.051, "Asia/Kuala_Lumpur"], ["KUL", 2.7456, 101.7099, "Asia/Kuala_Lumpur"], ["JFK", 40.6413, -73.7781, "America/New_York"], ["LAX", 33.9416, -118.4085, "America/Los_Angeles"],
  ["SFO", 37.6213, -122.379, "America/Los_Angeles"], ["CDG", 49.0097, 2.5479, "Europe/Paris"], ["LHR", 51.47, -0.4543, "Europe/London"], ["FCO", 41.8003, 12.2389, "Europe/Rome"],
  ["BCN", 41.2974, 2.0833, "Europe/Madrid"], ["IST", 41.2753, 28.7519, "Europe/Istanbul"], ["DXB", 25.2532, 55.3657, "Asia/Dubai"], ["SYD", -33.9399, 151.1753, "Australia/Sydney"],
  ["AKL", -37.0082, 174.7850, "Pacific/Auckland"], ["SEA", 47.4502, -122.3088, "America/Los_Angeles"], ["BOS", 42.3662, -71.0621, "America/New_York"], ["IAD", 38.9531, -77.4565, "America/New_York"],
  ["ORD", 41.9742, -87.9073, "America/Chicago"], ["MIA", 25.7959, -80.2870, "America/New_York"], ["CUN", 21.0365, -86.8771, "America/Cancun"], ["MEX", 19.4361, -99.0719, "America/Mexico_City"],
  ["MAD", 40.4983, -3.5676, "Europe/Madrid"], ["MXP", 45.6306, 8.7281, "Europe/Rome"], ["MUC", 48.3538, 11.7861, "Europe/Berlin"], ["FRA", 50.0379, 8.5622, "Europe/Berlin"],
  ["OSL", 60.1976, 11.1004, "Europe/Oslo"], ["HEL", 60.3172, 24.9633, "Europe/Helsinki"], ["CAI", 30.1219, 31.4056, "Africa/Cairo"], ["ZAG", 45.7429, 16.0688, "Europe/Zagreb"],
];

const AIRPORTS = new Map<string, AirportMeta>(
  AIRPORT_TABLE.map(([code, lat, lng, tz]) => [code, { lat, lng, tz }]),
);

/** 인천국제공항공사가 직접 운영(정기운항편·주간 현황)하는 공항 */
const ICN = 'ICN';
/** 한국공항공사가 운영하는 14개 공항 */
const KAC_AIRPORTS = new Set([
  'GMP', 'PUS', 'CJU', 'CJJ', 'TAE', 'KWJ', 'YNY', 'RSU', 'USN', 'HIN', 'KPO', 'KUV', 'WJU', 'MWX',
]);

const KOREAN_AIRPORTS = new Set([ICN, ...KAC_AIRPORTS]);

interface FlightRow {
  flight_no: string;
  airline: string;
  dep_airport: string;
  arr_airport: string;
  /** 'HH:MM' 현지 시각 */
  dep_time: string;
  arr_time: string;
  /** 출발·도착 현지 날짜 (도착이 자정을 넘기면 다른 날짜) */
  dep_date: string;
  arr_date: string;
  terminal: string;
  gate: string;
  check_in: string;
  /** Master = 실제 운항편, codeshare = 공동운항편 */
  codeshare: '' | 'master' | 'codeshare';
  master_flight_no: string;
  /** 공항 현황(출발/도착/지연/결항) */
  status: string;
  /** 시각을 API 값이 아니라 추정으로 채웠는가 */
  estimated_dep: boolean;
  estimated_arr: boolean;
  source: string;
}

// ─────────────────────────── 공통 유틸 ───────────────────────────

/** 'YYYY-MM-DD' → 'YYYYMMDD' */
function compact(dateISO: string): string {
  return dateISO.replace(/-/g, '');
}

/** 'YYYY-MM-DD' 를 하루 더한다(UTC 기준 — 날짜 문자열만 다룬다). */
function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 한국 시간 기준 오늘 */
function todayKST(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 0=일 … 6=토 */
function weekdayIndex(dateISO: string): number {
  return new Date(`${dateISO}T00:00:00Z`).getUTCDay();
}

const WEEKDAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** '0945' / '09:45' / '202612050700' → '09:45' */
function hhmm(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d{12}$/.test(s)) return `${s.slice(8, 10)}:${s.slice(10, 12)}`;
  if (/^\d{4}$/.test(s)) return `${s.slice(0, 2)}:${s.slice(2, 4)}`;
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
  return '';
}

function minutes(time: string): number {
  const m = time.match(/^(\d{2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

function toTime(min: number): string {
  const wrapped = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** 시간대의 UTC 오프셋(분) — 서머타임은 그 날짜 기준으로 계산된다. */
function tzOffsetMinutes(tz: string, at: Date): number {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts: Record<string, string> = {};
    for (const p of fmt.formatToParts(at)) parts[p.type] = p.value;
    const asUTC = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour) % 24,
      Number(parts.minute),
      Number(parts.second),
    );
    return Math.round((asUTC - at.getTime()) / 60_000);
  } catch {
    return 0;
  }
}

/** 현지 벽시계(dateISO + 'HH:MM', tz) → UTC Date */
function wallToUtc(dateISO: string, time: string, tz: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  // 서머타임 경계에서 오프셋이 달라질 수 있어 두 번 보정한다.
  let offset = tzOffsetMinutes(tz, new Date(naive));
  offset = tzOffsetMinutes(tz, new Date(naive - offset * 60_000));
  return new Date(naive - offset * 60_000);
}

/** UTC Date → 현지 벽시계 { dateISO, time } */
function utcToWall(at: Date, tz: string): { dateISO: string; time: string } {
  const offset = tzOffsetMinutes(tz, at);
  const shifted = new Date(at.getTime() + offset * 60_000);
  const iso = shifted.toISOString();
  return { dateISO: iso.slice(0, 10), time: iso.slice(11, 16) };
}

function distanceKm(a: AirportMeta, b: AirportMeta): number {
  const R = 6371;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * 비행 시간(분) 추정 — 직선거리 기반. 정밀 운항 시간표가 아니라
 * "몇 시에 도착하는지 대략" 채우기 위한 값이며 화면에는 추정으로 표시한다.
 * (약 750km/h + 이륙·착륙 25분, 5분 단위 반올림)
 */
function estimateBlockMinutes(dep: string, arr: string): number {
  const a = AIRPORTS.get(dep);
  const b = AIRPORTS.get(arr);
  if (!a || !b) return 120;
  const km = distanceKm(a, b);
  const raw = 25 + km / 12.5;
  return Math.max(35, Math.round(raw / 5) * 5);
}

/** 출발 시각이 주어졌을 때 도착 현지 시각을 추정한다. */
function estimateArrival(
  depAirport: string,
  arrAirport: string,
  depDateISO: string,
  depTime: string,
): { arr_time: string; arr_date: string } | null {
  const a = AIRPORTS.get(depAirport);
  const b = AIRPORTS.get(arrAirport);
  if (!a || !b || !depTime) return null;
  const depUtc = wallToUtc(depDateISO, depTime, a.tz);
  const arrUtc = new Date(depUtc.getTime() + estimateBlockMinutes(depAirport, arrAirport) * 60_000);
  const wall = utcToWall(arrUtc, b.tz);
  return { arr_time: wall.time, arr_date: wall.dateISO };
}

/** 도착 시각이 주어졌을 때 출발 현지 시각을 추정한다(귀국편). */
function estimateDeparture(
  depAirport: string,
  arrAirport: string,
  arrDateISO: string,
  arrTime: string,
): { dep_time: string; dep_date: string } | null {
  const a = AIRPORTS.get(depAirport);
  const b = AIRPORTS.get(arrAirport);
  if (!a || !b || !arrTime) return null;
  const arrUtc = wallToUtc(arrDateISO, arrTime, b.tz);
  const depUtc = new Date(arrUtc.getTime() - estimateBlockMinutes(depAirport, arrAirport) * 60_000);
  const wall = utcToWall(depUtc, a.tz);
  return { dep_time: wall.time, dep_date: wall.dateISO };
}

// 인천공항 주간 현황 문서 기준: P01 제1터미널 · P02 탑승동 · P03 제2터미널 (C01~ 화물)
const TERMINAL_LABEL: Record<string, string> = { P01: 'T1', P02: '탑승동', P03: 'T2', C01: '화물', C02: '화물', C03: '화물' };

// ─────────────────────────── data.go.kr 호출 ───────────────────────────

let lastDebug: unknown = null;

const cache = new Map<string, { at: number; value: unknown }>();
const CACHE_TTL = 10 * 60_000;
const TRAFFIC_TTL = 60 * 60_000;

/** 같은 요청이 반복될 때(같은 인스턴스가 살아 있는 동안) 트래픽을 아낀다. */
function cacheGet<T>(key: string, ttl: number): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > ttl) {
    cache.delete(key);
    return null;
  }
  return hit.value as T;
}

function cacheSet(key: string, value: unknown) {
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 200) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 50);
    for (const [k] of oldest) cache.delete(k);
  }
}

/** 공공데이터포털 오픈 API 호출 — 실패 시 throw 하지 않고 오류 코드를 돌려준다. */
async function callDataGoKr(
  url: string,
  key: string,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; code: string; message: string }> {
  const cached = cacheGet<{ ok: true; body: Record<string, unknown> }>(url, CACHE_TTL);
  if (cached) return cached;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
      const text = await res.text();
      clearTimeout(timer);

      let parsed: unknown = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        // XML 오류 응답에서 코드만 뽑아낸다.
        const code = text.match(/<returnReasonCode>([^<]+)<\/returnReasonCode>/)?.[1] ?? '';
        const msg = text.match(/<returnAuthMsg>([^<]+)<\/returnAuthMsg>/)?.[1] ?? text.slice(0, 120);
        return { ok: false, code: code || `HTTP_${res.status}`, message: msg };
      }

      const root = parsed as Record<string, unknown>;
      // 정상: { response: { header, body } } · 오류: { OpenAPI_ServiceResponse: { cmmMsgHeader } }
      const header = (root?.response as { header?: Record<string, string> })?.header;
      if (header) {
        const code = String(header.resultCode ?? '');
        if (code === '00') {
          const value = { ok: true as const, body: ((root.response as { body?: Record<string, unknown> })?.body ?? {}) };
          cacheSet(url, value);
          return value;
        }
        if (code === '05' && attempt < 2) {
          // 서비스 연결실패(SERVICETIMEOUT_ERROR) — 잠깐 쉬었다 한 번만 더.
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return { ok: false, code, message: String(header.resultMsg ?? '') };
      }
      const errHeader = (root?.OpenAPI_ServiceResponse as { cmmMsgHeader?: Record<string, string> })?.cmmMsgHeader;
      if (errHeader) {
        return {
          ok: false,
          code: String(errHeader.returnReasonCode ?? ''),
          message: String(errHeader.returnAuthMsg ?? errHeader.errMsg ?? ''),
        };
      }
      return { ok: false, code: 'PARSE_ERROR', message: '응답 형식을 이해하지 못했어요.' };
    } catch (error) {
      clearTimeout(timer);
      const name = (error as Error).name;
      if (attempt < 2 && name === 'AbortError') continue;
      return { ok: false, code: name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', message: (error as Error).message };
    }
  }
  return { ok: false, code: 'TIMEOUT', message: '공공데이터포털 응답이 느려요.' };
}

const PAGE_ROWS = 100;

/**
 * 한 페이지 100건씩 넘겨 가며 모은다.
 * (이 두 API 는 numOfRows 상한이 낮고 큰 요청은 SERVICETIMEOUT_ERROR 가 잦다)
 */
async function fetchPaged(
  buildUrl: (page: number) => string,
  key: string,
  maxPages = 4,
): Promise<{ ok: true; items: Array<Record<string, unknown>> } | { ok: false; code: string; message: string }> {
  const items: Array<Record<string, unknown>> = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await callDataGoKr(buildUrl(page), key);
    if (!res.ok) {
      // 첫 페이지부터 실패하면 오류, 뒤 페이지 실패는 모은 것만 쓴다.
      if (page === 1) return res;
      break;
    }
    const rows = itemsOf(res.body);
    items.push(...rows);
    const total = Number(res.body?.totalCount ?? 0);
    if (rows.length < PAGE_ROWS) break;
    if (total && items.length >= total) break;
  }
  return { ok: true, items };
}

/** body.items 가 배열/단일 객체 어느 쪽이어도 배열로 돌려준다. */
function itemsOf(body: Record<string, unknown>): Array<Record<string, unknown>> {
  const raw = (body?.items as { item?: unknown })?.item ?? (body?.items as unknown);
  if (!raw) return [];
  if (Array.isArray(raw)) return raw as Array<Record<string, unknown>>;
  if (typeof raw === 'object') return [raw as Record<string, unknown>];
  return [];
}

// ─────────────────────── ① 인천 정기운항편 ───────────────────────

interface IcnSchedule {
  ok: boolean;
  rows: FlightRow[];
  error?: { code: string; message: string };
}

async function fetchIcnSchedule(
  key: string,
  origin: string,
  destination: string,
  dateISO: string,
): Promise<IcnSchedule> {
  const inbound = destination === ICN; // 상대 공항 → 인천 (도착편)
  const other = inbound ? origin : destination;
  const op = inbound ? 'getPaxFltSchedArrivals' : 'getPaxFltSchedDepartures';
  const ymd = compact(dateISO);
  const weekday = WEEKDAY_KEYS[weekdayIndex(dateISO)];
  const buildUrl = (page: number) =>
    `https://apis.data.go.kr/B551177/PaxFltSched/${op}` +
    `?serviceKey=${encodeURIComponent(key)}&type=json&numOfRows=${PAGE_ROWS}&pageNo=${page}&airport=${encodeURIComponent(other)}`;

  const res = await fetchPaged(buildUrl, key, 4);
  if (!res.ok) return { ok: false, rows: [], error: { code: res.code, message: res.message } };
  lastDebug = { url: buildUrl(1).replace(/serviceKey=[^&]+/, 'serviceKey=***'), fetched: res.items.length, sample: res.items[0] ?? null };

  const byFlight = new Map<string, Record<string, unknown>>();
  for (const row of res.items) {
    const flight = String(row.flightid ?? '').trim().toUpperCase();
    if (!flight) continue;
    if (String(row[weekday] ?? '').toUpperCase() !== 'Y') continue;
    const from = String(row.firstdate ?? '');
    const to = String(row.lastdate ?? '');
    if (from && ymd < from) continue;
    if (to && ymd > to) continue;
    // 같은 편명이 시즌 경계에서 두 줄로 올 수 있다 — 운항 기간이 넓은 쪽을 남긴다.
    const prev = byFlight.get(flight);
    if (prev) {
      const span = (r: Record<string, unknown>) =>
        Number(String(r.lastdate ?? 0)) - Number(String(r.firstdate ?? 0));
      if (span(prev) >= span(row)) continue;
    }
    byFlight.set(flight, row);
  }

  const rows: FlightRow[] = [];
  for (const [flight, row] of byFlight) {
    const time = hhmm(row.st);
    if (!time) continue;
    rows.push({
      flight_no: flight,
      airline: String(row.airline ?? ''),
      dep_airport: inbound ? other : ICN,
      arr_airport: inbound ? ICN : other,
      // 정기운항편은 한쪽 시각만 준다 — 반대쪽은 거리로 추정한다.
      dep_time: inbound ? '' : time,
      arr_time: inbound ? time : '',
      dep_date: dateISO,
      arr_date: dateISO,
      terminal: '',
      gate: '',
      check_in: '',
      codeshare: '',
      master_flight_no: '',
      status: '',
      estimated_dep: false,
      estimated_arr: false,
      source: 'icn-schedule',
    });
  }
  return { ok: true, rows };
}

// ─────────────── ② 인천 주간 운항 현황 (D+0~D+6) ───────────────

interface IcnStatusRow {
  flight_no: string;
  airline: string;
  time: string;
  est_time: string;
  terminal: string;
  gate: string;
  check_in: string;
  codeshare: '' | 'master' | 'codeshare';
  master_flight_no: string;
  status: string;
}

async function fetchIcnStatus(
  key: string,
  origin: string,
  destination: string,
  dateISO: string,
): Promise<IcnStatusRow[]> {
  const today = todayKST();
  if (dateISO < today || dateISO > addDaysISO(today, 6)) return [];
  const inbound = destination === ICN;
  const other = inbound ? origin : destination;
  const op = inbound ? 'getPassengerArrivalsDSOdp' : 'getPassengerDeparturesDSOdp';
  const url =
    `https://apis.data.go.kr/B551177/StatusOfPassengerFlightsDSOdp/${op}` +
    `?serviceKey=${encodeURIComponent(key)}&type=json&pageNo=1&airport_code=${encodeURIComponent(other)}`;

  const res = await callDataGoKr(url, key);
  if (!res.ok) return [];
  const ymd = compact(dateISO);
  const rows: IcnStatusRow[] = [];
  for (const row of itemsOf(res.body)) {
    /* 주간 현황은 한 번에 전부(약 500건) 돌려준다 */
    const scheduled = String(row.scheduleDateTime ?? '');
    if (!scheduled.startsWith(ymd)) continue;
    const flight = String(row.flightId ?? '').trim().toUpperCase();
    if (!flight) continue;
    const remark = String(row.remark ?? '');
    rows.push({
      flight_no: flight,
      airline: String(row.airline ?? ''),
      time: hhmm(scheduled),
      est_time: hhmm(row.estimatedDateTime),
      terminal: TERMINAL_LABEL[String(row.terminalid ?? '')] ?? String(row.terminalid ?? ''),
      gate: String(row.gatenumber ?? ''),
      check_in: String(row.chkinrange ?? ''),
      codeshare: String(row.codeshare ?? '').toLowerCase() === 'slave' ? 'codeshare' : 'master',
      master_flight_no: String(row.masterflightid ?? '').toUpperCase(),
      status: remark,
    });
  }
  return rows;
}

// ─────────────── ③ 한국공항공사 운항 스케줄 ───────────────

async function fetchKacSchedule(
  key: string,
  origin: string,
  destination: string,
  dateISO: string,
): Promise<IcnSchedule> {
  const domestic = KOREAN_AIRPORTS.has(origin) && KOREAN_AIRPORTS.has(destination) && origin !== ICN && destination !== ICN;
  const op = domestic ? 'dom' : 'int';
  const ymd = compact(dateISO);
  const buildUrl = (page: number) =>
    `https://apis.data.go.kr/B551178/flight-schedule/${op}` +
    `?serviceKey=${encodeURIComponent(key)}&type=json&numOfRows=${PAGE_ROWS}&pageNo=${page}` +
    `&schDeptCityCode=${encodeURIComponent(origin)}&schArrvCityCode=${encodeURIComponent(destination)}&schDate=${ymd}`;

  const res = await fetchPaged(buildUrl, key, 4);
  if (!res.ok) return { ok: false, rows: [], error: { code: res.code, message: res.message } };
  lastDebug = { url: buildUrl(1).replace(/serviceKey=[^&]+/, 'serviceKey=***'), fetched: res.items.length, sample: res.items[0] ?? null };

  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][weekdayIndex(dateISO)];
  const rows: FlightRow[] = [];
  const seen = new Set<string>();
  for (const row of res.items) {
    const flight = String((domestic ? row.domesticNum : row.internationalNum) ?? '').trim().toUpperCase();
    if (!flight || seen.has(flight)) continue;
    const startDate = String((domestic ? row.domesticStdate : row.internationalStdate) ?? '').slice(0, 10);
    const endDate = String((domestic ? row.domesticEddate : row.internationalEddate) ?? '').slice(0, 10);
    if (startDate && dateISO < startDate) continue;
    if (endDate && dateISO > endDate) continue;
    const dayFlag = String(row[`${domestic ? 'domestic' : 'international'}${weekday}`] ?? '').toUpperCase();
    if (dayFlag && dayFlag !== 'Y') continue;

    const startTime = hhmm(domestic ? row.domesticStartTime : row.internationalTime);
    const endTime = domestic ? hhmm(row.domesticArrivalTime) : '';
    // 국제선은 한쪽 시각만 준다: OUT 이면 출발, IN 이면 도착 시각이다.
    const ioType = String(row.internationalIoType ?? '').toUpperCase();
    const isArrivalOnly = !domestic && ioType === 'IN';
    if (!startTime && !endTime) continue;
    seen.add(flight);
    rows.push({
      flight_no: flight,
      airline: String(row.airlineKorean ?? ''),
      dep_airport: origin,
      arr_airport: destination,
      dep_time: isArrivalOnly ? '' : startTime,
      arr_time: domestic ? endTime : isArrivalOnly ? startTime : '',
      dep_date: dateISO,
      arr_date: dateISO,
      terminal: '',
      gate: '',
      check_in: '',
      codeshare: '',
      master_flight_no: '',
      status: '',
      estimated_dep: false,
      estimated_arr: false,
      source: domestic ? 'kac-dom' : 'kac-int',
    });
  }
  return { ok: true, rows };
}

// ─────────────────────────── 병합·정리 ───────────────────────────

/** 인천 정기운항편 + 주간 현황을 합친다(터미널·게이트·코드쉐어·증편). */
function mergeIcn(schedule: FlightRow[], status: IcnStatusRow[], inbound: boolean, dateISO: string): FlightRow[] {
  const byNo = new Map<string, FlightRow>();
  for (const row of schedule) byNo.set(row.flight_no, { ...row });

  const statusNumbers = new Set(status.map((s) => s.flight_no));
  // 주간 현황이 공동운항(Slave)으로 알려 준 편명은 실제 운항편만 남긴다 — 목록이 짧아진다.
  for (const st of status) {
    if (st.codeshare === 'codeshare' && st.master_flight_no && (byNo.has(st.master_flight_no) || statusNumbers.has(st.master_flight_no))) {
      byNo.delete(st.flight_no);
    }
  }
  for (const st of status) {
    // 공동운항편(Slave)은 실제 운항편이 함께 있으면 접어 둔다 — 목록을 짧게.
    if (st.codeshare === 'codeshare' && st.master_flight_no && statusNumbers.has(st.master_flight_no)) continue;
    const existing = byNo.get(st.flight_no);
    const statusNote = /지연/.test(st.status) ? '지연' : /결항/.test(st.status) ? '결항' : '';
    if (existing) {
      existing.terminal = st.terminal || existing.terminal;
      existing.gate = st.gate;
      existing.check_in = st.check_in;
      existing.codeshare = st.codeshare;
      existing.master_flight_no = st.master_flight_no;
      existing.status = statusNote;
      // 이미 지난/진행 중인 편은 변경된 예정 시각을 쓴다.
      if (st.est_time && st.est_time !== st.time && statusNote === '지연') {
        if (existing.dep_time) existing.dep_time = st.est_time;
        else if (existing.arr_time) existing.arr_time = st.est_time;
      }
      continue;
    }
    // 정기 스케줄에 없는 편(증편·전세기) — 주간 현황에만 있다.
    byNo.set(st.flight_no, {
      flight_no: st.flight_no,
      airline: st.airline,
      dep_airport: '',
      arr_airport: '',
      dep_time: inbound ? '' : st.time,
      arr_time: inbound ? st.time : '',
      dep_date: inbound ? '' : dateISO,
      arr_date: inbound ? dateISO : '',
      terminal: st.terminal,
      gate: st.gate,
      check_in: st.check_in,
      codeshare: st.codeshare,
      master_flight_no: st.master_flight_no,
      status: statusNote,
      estimated_dep: false,
      estimated_arr: false,
      source: 'icn-weekly',
    });
  }
  return [...byNo.values()];
}

/** 한쪽 시각만 있는 편의 반대쪽 시각을 추정해 채운다. */
function fillEstimatedTimes(row: FlightRow): FlightRow {
  const next = { ...row };
  if (!next.dep_date) next.dep_date = '';
  if (!next.arr_date) next.arr_date = '';
  if (next.dep_time && !next.arr_time) {
    const est = estimateArrival(next.dep_airport, next.arr_airport, next.dep_date || todayKST(), next.dep_time);
    if (est) {
      next.arr_time = est.arr_time;
      next.arr_date = est.arr_date;
      next.estimated_arr = true;
    }
  } else if (!next.dep_time && next.arr_time) {
    const est = estimateDeparture(next.dep_airport, next.arr_airport, next.arr_date || todayKST(), next.arr_time);
    if (est) {
      next.dep_time = est.dep_time;
      next.dep_date = est.dep_date;
      next.estimated_dep = true;
    }
  }
  return next;
}

// ─────────────────────────── 핸들러 ───────────────────────────

interface RequestBody {
  origin?: string;
  destination?: string;
  date?: string;
  leg?: string;
  /** 진단용 — 받아온 원본 행 수와 키를 함께 돌려준다(개발 확인용) */
  debug?: boolean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (await rateLimited(req)) {
    return json(req, { ok: false, code: 'rate_limited', message: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.' }, 429);
  }
  if (req.method !== 'POST') return json(req, { ok: false, code: 'method_not_allowed', message: 'POST 로 요청해 주세요.' }, 405);

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return json(req, { ok: false, code: 'bad_request', message: 'JSON 본문이 필요해요.' }, 400);
  }

  const origin = String(body.origin ?? '').trim().toUpperCase();
  const destination = String(body.destination ?? '').trim().toUpperCase();
  const dateISO = String(body.date ?? '').trim();
  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
    return json(req, { ok: false, code: 'bad_request', message: '출발·도착 공항의 IATA 3자리 코드가 필요해요.' }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    return json(req, { ok: false, code: 'bad_request', message: '날짜는 YYYY-MM-DD 형식이어야 해요.' }, 400);
  }
  if (origin === destination) {
    return json(req, { ok: false, code: 'bad_request', message: '출발 공항과 도착 공항이 같아요.' }, 400);
  }

  // 해외 ↔ 해외 노선은 이 API 들이 다루지 않는다.
  if (!KOREAN_AIRPORTS.has(origin) && !KOREAN_AIRPORTS.has(destination)) {
    return json(req, {
      ok: false,
      code: 'unsupported_route',
      message: '한국 공항이 없는 노선은 실시간 운항편을 제공하지 않아요. 편명을 직접 입력해 주세요.',
    });
  }

  const key = Deno.env.get('DATA_GO_KR_API_KEY') ?? '';
  if (!key) {
    return json(req, { ok: false, code: 'no_key', message: '항공편 API 인증키가 서버에 설정되지 않았어요.' }, 500);
  }

  try {
    const useIcn = origin === ICN || destination === ICN;
    if (useIcn) {
      const [schedule, status] = await Promise.all([
        fetchIcnSchedule(key, origin, destination, dateISO),
        fetchIcnStatus(key, origin, destination, dateISO).catch(() => [] as IcnStatusRow[]),
      ]);
      if (!schedule.ok) {
        return json(req, {
          ok: false,
          code: schedule.error?.code === 'SERVICE_KEY_IS_NOT_REGISTERED_ERROR' ? 'key_pending' : 'upstream_error',
          message: '인천공항 운항편 정보를 받아오지 못했어요. 잠시 후 다시 시도해 주세요.',
          detail: schedule.error,
        }, 502);
      }
      const merged = mergeIcn(schedule.rows, status, destination === ICN, dateISO).map((row) => {
        const withRoute = {
          ...row,
          dep_airport: row.dep_airport || (destination === ICN ? origin : ICN),
          arr_airport: row.arr_airport || (destination === ICN ? ICN : destination),
          dep_date: row.dep_date || dateISO,
          arr_date: row.arr_date || dateISO,
        };
        return fillEstimatedTimes(withRoute);
      });
      const flights = sortFlights(merged, dateISO);
      return json(req, {
        ok: true,
        origin,
        destination,
        date: dateISO,
        source: status.length > 0 ? 'icn-schedule+weekly' : 'icn-schedule',
        source_label: status.length > 0
          ? '인천국제공항공사 정기운항편 + 주간 운항 현황'
          : '인천국제공항공사 여객기 정기운항편',
        terminal_available: status.length > 0,
        note: status.length > 0
          ? '터미널·게이트는 인천공항 주간 운항 현황(오늘부터 6일)에서 가져왔어요.'
          : '터미널·게이트는 출발 6일 전부터 제공돼요.',
        count: flights.length,
        flights,
      });
    }

    const kac = await fetchKacSchedule(key, origin, destination, dateISO);
    if (!kac.ok) {
      return json(req, {
        ok: false,
        code: 'upstream_error',
        message: '한국공항공사 운항 스케줄을 받아오지 못했어요. 잠시 후 다시 시도해 주세요.',
        detail: kac.error,
      }, 502);
    }
    const flights = sortFlights(kac.rows.map(fillEstimatedTimes), dateISO);
    return json(req, {
      ok: true,
      origin,
      destination,
      date: dateISO,
      source: kac.rows[0]?.source ?? (KOREAN_AIRPORTS.has(origin) && KOREAN_AIRPORTS.has(destination) && origin !== ICN && destination !== ICN ? 'kac-dom' : 'kac-int'),
      source_label: kac.rows[0]?.source === 'kac-dom'
        ? '한국공항공사 국내선 운항 스케줄'
        : '한국공항공사 국제선 운항 스케줄',
      terminal_available: false,
      note: '터미널·게이트 정보는 이 공항 스케줄에는 없어요.',
      count: flights.length,
      flights,
      ...(body.debug ? { debug_info: lastDebug, raw_rows: kac.rows.length } : {}),
    });
  } catch (error) {
    return json(req, { ok: false, code: 'server_error', message: (error as Error).message }, 500);
  }
});

/** 출발 시각(없으면 도착 시각) 순으로 정렬하고 빈 목록은 그대로 돌려준다. */
function sortFlights(rows: FlightRow[], dateISO: string): FlightRow[] {
  for (const row of rows) {
    if (!row.dep_date) row.dep_date = dateISO;
    if (!row.arr_date) row.arr_date = dateISO;
  }
  return rows
    .filter((row) => row.flight_no && (row.dep_time || row.arr_time))
    .sort((a, b) => {
      const am = minutes(a.dep_time || a.arr_time);
      const bm = minutes(b.dep_time || b.arr_time);
      return (Number.isNaN(am) ? 9999 : am) - (Number.isNaN(bm) ? 9999 : bm);
    });
}
