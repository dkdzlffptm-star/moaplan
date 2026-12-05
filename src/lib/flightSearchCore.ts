/**
 * 그날 운항편 — 서버 응답 정규화와 화면 표기 도우미(순수 함수).
 *
 * Supabase·브라우저에 기대지 않아 단위 테스트로 그대로 검증할 수 있다.
 * (네트워크 호출은 `lib/flightSearch.ts`)
 */
import { findAirport } from './airports';

export interface LiveFlight {
  flight_no: string;
  airline: string;
  dep_airport: string;
  arr_airport: string;
  /** 'HH:MM' — 그 공항 현지 시각 */
  dep_time: string;
  arr_time: string;
  dep_date: string;
  arr_date: string;
  terminal: string;
  gate: string;
  check_in: string;
  /** master = 실제 운항편, codeshare = 공동운항편 */
  codeshare: '' | 'master' | 'codeshare';
  master_flight_no: string;
  /** '지연' · '결항' 등 */
  status: string;
  /** 시각이 API 값이 아니라 거리로 추정된 값인가 */
  estimated_dep: boolean;
  estimated_arr: boolean;
  source: string;
}

export interface FlightSearchSuccess {
  ok: true;
  origin: string;
  destination: string;
  date: string;
  source: string;
  source_label: string;
  terminal_available: boolean;
  note: string;
  count: number;
  flights: LiveFlight[];
}

export interface FlightSearchFailure {
  ok: false;
  code: string;
  message: string;
}

export type FlightSearchResult = FlightSearchSuccess | FlightSearchFailure;

const TIME_RE = /^\d{2}:\d{2}$/;

/** 서버가 준 한 건을 화면이 믿을 수 있는 형태로 다듬는다. 편명이 없으면 버린다. */
export function cleanFlight(raw: unknown): LiveFlight | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (value: unknown, max = 40) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const flightNo = text(r.flight_no, 10).toUpperCase();
  if (!flightNo) return null;
  const codeshare = r.codeshare === 'master' || r.codeshare === 'codeshare' ? r.codeshare : '';
  const time = (value: unknown) => {
    const s = String(value ?? '').trim();
    return TIME_RE.test(s) ? s : '';
  };
  return {
    flight_no: flightNo,
    airline: text(r.airline, 30),
    dep_airport: text(r.dep_airport, 4).toUpperCase(),
    arr_airport: text(r.arr_airport, 4).toUpperCase(),
    dep_time: time(r.dep_time),
    arr_time: time(r.arr_time),
    dep_date: text(r.dep_date, 10),
    arr_date: text(r.arr_date, 10),
    terminal: text(r.terminal, 10),
    gate: text(r.gate, 10),
    check_in: text(r.check_in, 20),
    codeshare,
    master_flight_no: text(r.master_flight_no, 10).toUpperCase(),
    status: text(r.status, 10),
    estimated_dep: Boolean(r.estimated_dep),
    estimated_arr: Boolean(r.estimated_arr),
    source: text(r.source, 20),
  };
}

/** Edge Function 응답(성공·실패 모두)을 화면이 쓸 형태로 바꾼다. */
export function normalizeFlightSearch(raw: unknown): FlightSearchResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, code: 'bad_response', message: '운항편 정보를 읽지 못했어요.' };
  }
  const data = raw as Record<string, unknown>;
  if (data.ok !== true) {
    return {
      ok: false,
      code: typeof data.code === 'string' ? data.code : 'unknown',
      message: typeof data.message === 'string' ? data.message : '운항편을 불러오지 못했어요.',
    };
  }
  const flights = (Array.isArray(data.flights) ? data.flights : [])
    .map(cleanFlight)
    .filter((f): f is LiveFlight => Boolean(f));
  return {
    ok: true,
    origin: String(data.origin ?? '').toUpperCase(),
    destination: String(data.destination ?? '').toUpperCase(),
    date: String(data.date ?? ''),
    source: String(data.source ?? ''),
    source_label: String(data.source_label ?? ''),
    terminal_available: Boolean(data.terminal_available),
    note: String(data.note ?? ''),
    count: flights.length,
    flights,
  };
}

/** 'ICN 인천 T1' 처럼 카드·입력칸에 넣을 짧은 공항 표기 */
export function airportText(code: string, terminal?: string): string {
  const airport = findAirport(code);
  if (!airport) return `${code}${terminal ? ` ${terminal}` : ''}`.trim();
  return `${code} ${airport.name.replace(/(국제)?공항$/, '')}${terminal ? ` ${terminal}` : ''}`.trim();
}

/** 한국공항공사·인천공항공사가 다루는 한국 공항 (해외↔해외 판정에도 쓴다) */
export const KOREAN_AIRPORT_CODES = new Set([
  'ICN', 'GMP', 'PUS', 'CJU', 'CJJ', 'TAE', 'KWJ', 'YNY', 'RSU', 'USN', 'HIN', 'KPO', 'KUV', 'WJU', 'MWX',
]);

/** 한국 공항인가 — 귀국편 판정에 쓴다. */
export function isKoreanAirport(code: string): boolean {
  return KOREAN_AIRPORT_CODES.has((code ?? '').trim().toUpperCase());
}

const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

/** '2026-12-05' → '12월 5일 (토)' */
export function dateLabelKo(dateISO: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return dateISO;
  const [y, m, d] = dateISO.split('-').map(Number);
  const weekday = WEEKDAY_KO[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}월 ${d}일 (${weekday})`;
}
