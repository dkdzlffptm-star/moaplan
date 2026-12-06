export interface FlightPreset {
  airline: string;
  leg: '출국편' | '귀국편' | '경유편';
  dep_airport: string;
  dep_time: string;
  arr_airport: string;
  arr_time: string;
  duration: string;
  gate: string;
  seat: string;
  baggage: string;
}

/** 편명 번호로 조회되는 항공편 정보 (오프라인 데모용 사전) */
export const FLIGHT_PRESETS: Record<string, FlightPreset> = {
  KE723: {
    airline: '대한항공',
    leg: '출국편',
    dep_airport: 'ICN 인천 T2',
    dep_time: '09:00',
    arr_airport: 'KIX 간사이 T1',
    arr_time: '10:50',
    duration: '1시간 50분',
    gate: '248',
    seat: '32A',
    baggage: '위탁 23kg · 기내 10kg',
  },
  KE724: {
    airline: '대한항공',
    leg: '귀국편',
    dep_airport: 'KIX 간사이 T1',
    dep_time: '12:00',
    arr_airport: 'ICN 인천 T2',
    arr_time: '14:00',
    duration: '2시간 00분',
    gate: '17',
    seat: '32A',
    baggage: '위탁 23kg · 기내 10kg',
  },
  OZ112: {
    airline: '아시아나항공',
    leg: '출국편',
    dep_airport: 'ICN 인천 T1',
    dep_time: '07:55',
    arr_airport: 'KIX 간사이 T1',
    arr_time: '09:40',
    duration: '1시간 45분',
    gate: '34',
    seat: '18C',
    baggage: '위탁 23kg · 기내 10kg',
  },
  '7C1302': {
    airline: '제주항공',
    leg: '출국편',
    dep_airport: 'ICN 인천 T1',
    dep_time: '08:15',
    arr_airport: 'KIX 간사이 T2',
    arr_time: '10:05',
    duration: '1시간 50분',
    gate: '112',
    seat: '14F',
    baggage: '위탁 15kg · 기내 10kg',
  },
  KE703: {
    airline: '대한항공',
    leg: '출국편',
    dep_airport: 'ICN 인천 T2',
    dep_time: '09:55',
    arr_airport: 'NRT 나리타 T1',
    arr_time: '12:20',
    duration: '2시간 25분',
    gate: '253',
    seat: '29B',
    baggage: '위탁 23kg · 기내 10kg',
  },
  TW281: {
    airline: '티웨이항공',
    leg: '출국편',
    dep_airport: 'ICN 인천 T1',
    dep_time: '07:45',
    arr_airport: 'KIX 간사이 T1',
    arr_time: '09:35',
    duration: '1시간 50분',
    gate: '118',
    seat: '21D',
    baggage: '위탁 15kg · 기내 10kg',
  },
};

export const QUICK_FLIGHTS = ['KE723', 'KE724', 'OZ112', '7C1302', 'KE703', 'TW281'];

export function guessAirline(code: string): string {
  if (code.startsWith('KE')) return '대한항공';
  if (code.startsWith('OZ')) return '아시아나항공';
  if (code.startsWith('7C')) return '제주항공';
  if (code.startsWith('TW')) return '티웨이항공';
  if (code.startsWith('LJ')) return '진에어';
  if (code.startsWith('BX')) return '에어부산';
  if (code.startsWith('JL')) return '일본항공';
  if (code.startsWith('NH')) return '전일본공수';
  return '';
}

/**
 * 편명 정리 — 공백·특수문자를 지우고 영문·숫자·하이픈만 남긴다(최대 10자).
 * `KE 723`, `ke723!`, `KE723	` 모두 `KE723` 으로 저장해, 자동 공항 일정의 메모 표식이
 * 깨지거나 같은 항공편이 다른 편명으로 두 번 들어가지 않게 한다.
 */
export function normalizeFlightCode(raw: string): string {
  return String(raw ?? '')
    .replace(/\s+/g, '')
    .replace(/[^A-Za-z0-9-]/g, '')
    .toUpperCase()
    .slice(0, 10);
}
