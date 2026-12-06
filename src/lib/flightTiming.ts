import type { Plan } from '../types';
import { airportItemsForFlight, findAirport, flightArrivalDayOffset } from './airports';
import { dayCount } from './date';
import { timeToMinutes } from './format';

/**
 * 항공편 도착·출발 시각을 기준으로 "이 시간에 이런 일정을 잡아도 되나?" 를 알려 준다.
 *
 * - 도착 기준: 그날 항공편이 10:50 에 도착하면 그 전 시간에 장소를 넣으면 이동이 어렵다.
 * - 출발 기준: 여행지에서 떠나는 편(귀국편, 또는 출발 공항이 목적지인 편)이 12:00 이면 그 뒤는 무리다.
 *
 * 저장을 막지는 않는다 — 사용자가 공항에서 바로 근처를 들르는 등 예외가 있으므로 소프트 경고만 한다.
 */
export interface FlightTimeBasis {
  kind: 'arr' | 'dep';
  /** '10:50' */
  time: string;
  minutes: number;
  /** 'KE723' */
  code: string;
  /** 도착/출발 공항 도시 (예: 오사카) */
  city: string;
}

function clean(value: string): string {
  return (value ?? '').replace(/\s+/g, '');
}

function basesForDay(plan: Plan, dayIndex: number, skipFlightId?: string | null) {
  const days = Math.max(1, dayCount(plan.start_date, plan.end_date));
  const rows = (plan.flights ?? []).flatMap((flight) => {
    // 기간을 넘겨 도착하는 편(1일 일정 23:50 출발 → 다음 날 01:20 도착)은
    // 마지막 Day 에 표시만 될 뿐, 그날 일정을 제한하지 않는다.
    const baseDay = flight.leg === '귀국편' ? days : 1;
    const beyondPlan = baseDay + flightArrivalDayOffset(plan, flight, baseDay) > days;
    return airportItemsForFlight(plan, flight)
      .filter(
        (row) =>
          row.day_index === dayIndex &&
          row.time &&
          (!skipFlightId || flight.id !== skipFlightId) &&
          !(row.flight_leg === 'arr' && beyondPlan),
      )
      .map((row) => ({ row, flight }));
  });
  const arrivals = rows
    .filter(({ row }) => row.flight_leg === 'arr')
    .map<FlightTimeBasis>(({ row, flight }) => ({
      kind: 'arr',
      time: row.time,
      minutes: timeToMinutes(row.time),
      code: flight.code,
      city: findAirport(flight.arr_airport)?.city ?? '',
    }))
    // 이른 도착부터. 같은 날 여러 번 내리면 '그 시각까지 도착한 가장 늦은 편'을 기준으로 고른다.
    .sort((a, b) => a.minutes - b.minutes);
  const destination = clean(plan.destination ?? '');
  const departures = rows
    .filter(({ row, flight }) => {
      if (row.flight_leg !== 'dep') return false;
      if (flight.leg === '귀국편') return true;
      const city = clean(findAirport(flight.dep_airport)?.city ?? '');
      return Boolean(city && destination && destination.includes(city));
    })
    .map<FlightTimeBasis>(({ row, flight }) => ({
      kind: 'dep',
      time: row.time,
      minutes: timeToMinutes(row.time),
      code: flight.code,
      city: findAirport(flight.dep_airport)?.city ?? '',
    }))
    .sort((a, b) => a.minutes - b.minutes);
  return { arrivals, departures };
}

/** 그날의 도착·출발 기준 시각 (없으면 null). */
export function flightTimeBases(plan: Plan, dayIndex: number, skipFlightId?: string | null) {
  const { arrivals, departures } = basesForDay(plan, dayIndex, skipFlightId);
  return { arrival: arrivals[0] ?? null, departure: departures[0] ?? null };
}

/**
 * 이 시간에 일정을 넣으면 걸리는 기준을 돌려준다(없으면 null).
 * `skipFlightId` 는 지금 수정 중인 항공편 카드 — 그 항공편 자체의 공항 일정은 경고하지 않는다.
 */
export function flightTimingWarning(
  plan: Plan | null | undefined,
  dayIndex: number,
  time: string,
  skipFlightId?: string | null,
): FlightTimeBasis | null {
  if (!plan || !time) return null;
  const minutes = timeToMinutes(time);
  if (!Number.isFinite(minutes)) return null;
  const { arrivals, departures } = basesForDay(plan, dayIndex, skipFlightId);
  // 그 시각까지 이미 내렸으면 도착 경고는 없다. 아직 내리지 않았다면 가장 가까운(이른) 도착을 알린다.
  const arrival = arrivals.filter((row) => row.minutes <= minutes).pop() ?? arrivals[0];
  if (arrival && minutes < arrival.minutes) return arrival;
  const departure = departures[0];
  if (departure && minutes >= departure.minutes) return departure;
  return null;
}

/** 경고 문구 — 화면·토스트가 같은 말을 쓰도록 한곳에 둔다. */
export function flightTimingMessage(basis: FlightTimeBasis, lang: 'ko' | 'en'): string {
  if (basis.kind === 'arr') {
    return lang === 'ko'
      ? `✈️ ${basis.time} 도착 예정이라 그 전에는 이동이 어려울 수 있어요`
      : `✈️ The flight lands at ${basis.time} — travelling before that may be tight`;
  }
  return lang === 'ko'
    ? `✈️ ${basis.time} 출발편이 있어 그 뒤에는 일정을 잡기 어려울 수 있어요`
    : `✈️ The flight leaves at ${basis.time} — later plans may not fit`;
}
