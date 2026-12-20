import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, PencilLine, PlaneTakeoff, RefreshCw, Search } from 'lucide-react';
import type { LiveFlight } from '../../lib/flightSearchCore';
import { dateLabelKo } from '../../lib/flightSearchCore';
// 카드 채우기에 쓰는 공항 표기는 기존 import 경로('./FlightPicker')를 유지하려고 다시 내보낸다.
export { airportText } from '../../lib/flightSearchCore';
import { searchFlights } from '../../lib/flightSearch';
import { AIRPORTS, findAirport, flightRouteKind } from '../../lib/airports';
import { useTranslate } from '../../lib/i18n';
import { AirportField } from './AirportField';

/** 출발지로 자주 쓰는 한국 공항 — 칩으로 바로 고른다. */
const KOREAN_ORIGINS = ['ICN', 'GMP', 'PUS', 'CJU'];
/** 자주 가는 여행지 공항 — 도착 칩 */
const POPULAR_DESTS = ['NRT', 'KIX', 'FUK', 'CTS', 'BKK', 'DAD', 'SGN', 'SIN', 'TPE', 'HKG', 'CDG', 'LHR'];

/** 같은 도시의 다른 공항(도쿄 → NRT·HND, 오사카 → KIX·ITM) */
function siblingAirports(code: string): string[] {
  const airport = findAirport(code);
  if (!airport) return [];
  return AIRPORTS.filter((a) => a.city === airport.city && a.code !== airport.code).map((a) => a.code).slice(0, 2);
}

/**
 * 그날 실제 운항편 선택기.
 *
 * 일정 날짜(출국일·귀국일) + 출발/도착 공항으로 공공데이터 API 를 조회해
 * 시간순 카드로 보여 주고, 한 번 누르면 부모의 항공편 입력칸을 채운다.
 *
 * - 한국 출도착 노선: 인천·한국공항공사 운항 목록을 그대로 쓴다.
 * - **해외 출발 ↔ 해외 도착**(예: NRT→CTS, CDG→LHR): 국내 API 가 다루지 않는 노선이므로
 *   조회 대신 '직접 입력' 안내와 함께 입력칸을 바로 채워 준다(10초 등록).
 */
export function FlightPicker({
  date,
  dateLabel,
  origin,
  destination,
  onOriginChange,
  onDestinationChange,
  onPick,
  onManualFill,
}: {
  /** 조회 기준 날짜 (YYYY-MM-DD) — 출국일 또는 귀국일 */
  date: string;
  /** '출국일' · '귀국일' */
  dateLabel: string;
  origin: string;
  destination: string;
  onOriginChange: (code: string) => void;
  onDestinationChange: (code: string) => void;
  onPick: (flight: LiveFlight) => void;
  /** 해외↔해외 노선 — 고른 공항으로 직접 입력 칸을 채워 준다 */
  onManualFill?: (origin: string, destination: string) => void;
}) {
  const tr = useTranslate();
  const [loading, setLoading] = useState(false);
  const [flights, setFlights] = useState<LiveFlight[] | null>(null);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState<{ label: string; note: string; date?: string } | null>(null);
  const [manualOrigin, setManualOrigin] = useState('');
  const [manualDest, setManualDest] = useState('');
  const [showManual, setShowManual] = useState(false);
  const lastQuery = useRef('');

  // 노선·날짜가 바뀌면 이전 결과는 지운다(다른 날 목록을 잘못 고르지 않게).
  useEffect(() => {
    setFlights(null);
    setError('');
    setMeta(null);
    lastQuery.current = '';
  }, [origin, destination, date]);

  const destOptions = useMemo(() => {
    const list = [destination, ...siblingAirports(destination)].filter(Boolean);
    return [...new Set(list.filter((code) => /^[A-Z]{3}$/.test(code)))];
  }, [destination]);

  const routeKind = flightRouteKind(origin, destination);
  const foreignRoute = routeKind === 'foreign';

  /** 검색어로 공항을 고를 때 — 앞 3자리 코드를 바로 넘긴다. */
  const pickAirport = (raw: string, which: 'origin' | 'destination') => {
    const match = raw.trim().match(/^([A-Za-z]{3})\b/);
    const code = match ? match[1].toUpperCase() : '';
    if (!code) return;
    if (which === 'origin') onOriginChange(code);
    else onDestinationChange(code);
  };

  const codeText = (code: string) => {
    const airport = findAirport(code);
    return airport ? `${airport.code} ${airport.name}` : code;
  };

  const run = async () => {
    if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
      setError(tr('출발·도착 공항 코드를 3자리로 골라 주세요.', 'Pick 3-letter airport codes first.'));
      return;
    }
    if (origin === destination) {
      setError(tr('출발 공항과 도착 공항이 같아요.', 'Departure and arrival airports are the same.'));
      return;
    }
    if (routeKind === 'foreign') {
      // 해외↔해외는 공공데이터 API 범위 밖 — 조회 대신 직접 입력으로 넘긴다.
      setError('');
      onManualFill?.(origin, destination);
      return;
    }
    setLoading(true);
    setError('');
    setFlights(null);
    lastQuery.current = `${origin}-${destination}-${date}`;
    const result = await searchFlights(origin, destination, date);
    // 조회 중에 조건이 바뀌었으면 늦게 온 응답은 버린다.
    if (lastQuery.current !== `${origin}-${destination}-${date}`) {
      setLoading(false);
      return;
    }
    if (result.ok) {
      setFlights(result.flights);
      setMeta({ label: result.source_label, note: result.note, date: result.date });
      if (result.flights.length === 0) {
        setError(
          tr(
            '이 날짜에는 조회된 운항편이 없어요. 시즌 스케줄이 아직 공개되지 않은 날짜일 수 있으니 편명을 직접 입력해 주세요.',
            'No flights found for this date — the season schedule may not be published yet. Enter the flight number yourself.',
          ),
        );
      }
    } else {
      setError(result.message);
    }
    setLoading(false);
  };

  const applyManual = (value: string, kind: 'origin' | 'destination') => {
    const code = value.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (kind === 'origin') {
      setManualOrigin(code);
      if (code.length === 3) {
        onOriginChange(code);
        setManualOrigin('');
      }
    } else {
      setManualDest(code);
      if (code.length === 3) {
        onDestinationChange(code);
        setManualDest('');
      }
    }
  };

  const chip = (code: string, active: boolean, onClick: () => void, key: string) => {
    const airport = findAirport(code);
    const label = airport ? `${code} ${airport.city}` : code;
    return (
      <button
        key={key}
        type="button"
        onClick={onClick}
        data-testid={`flight-chip-${key}`}
        className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
          active ? 'border-brand bg-brand text-white' : 'border-brand-200 bg-white text-ink-soft'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="rounded-2xl border border-brand-100 bg-[#F6F9FF] p-3" data-testid="flight-picker">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11.5px] font-extrabold text-brand">
          <PlaneTakeoff size={13} /> {tr('그날 실제 운항편에서 고르기', 'Pick from real flights that day')}
        </span>
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="text-[10.5px] font-bold text-brand/80 underline underline-offset-2"
          data-testid="flight-picker-manual-toggle"
        >
          {tr('공항 코드 직접 입력', 'Enter airport code')}
        </button>
      </div>

      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <AirportField
            value={origin ? codeText(origin) : ''}
            onChange={(next) => pickAirport(next, 'origin')}
            label={tr('출발 공항', 'Departure airport')}
            placeholder={tr('출발 (도시·코드)', 'From (city or code)')}
            testid="flight-picker-origin"
          />
          <AirportField
            value={destination ? codeText(destination) : ''}
            onChange={(next) => pickAirport(next, 'destination')}
            label={tr('도착 공항', 'Arrival airport')}
            placeholder={tr('도착 (도시·코드)', 'To (city or code)')}
            testid="flight-picker-dest"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-8 shrink-0 text-[10.5px] font-bold text-ink-mute">{tr('출발', 'From')}</span>
          <div className="flex flex-1 flex-wrap gap-1 pb-0.5">
            {KOREAN_ORIGINS.map((code) => chip(code, origin === code, () => onOriginChange(code), `origin-${code}`))}
            {!KOREAN_ORIGINS.includes(origin) && origin && chip(origin, true, () => undefined, `origin-${origin}`)}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-8 shrink-0 text-[10.5px] font-bold text-ink-mute">{tr('도착', 'To')}</span>
          <div className="flex flex-1 flex-wrap gap-1 pb-0.5">
            {[...new Set([...destOptions, ...POPULAR_DESTS])].slice(0, 8).map((code) =>
              chip(code, destination === code, () => onDestinationChange(code), `dest-${code}`),
            )}
          </div>
        </div>
        {showManual && (
          <div className="flex gap-1.5 pt-0.5">
            <input
              className="input flex-1 py-1.5 font-mono text-[12px] uppercase"
              placeholder={tr('출발 코드 (예: ICN)', 'From code (e.g. ICN)')}
              value={manualOrigin}
              maxLength={3}
              aria-label={tr('출발 공항 코드', 'Departure airport code')}
              data-testid="flight-picker-origin-code"
              onChange={(e) => applyManual(e.target.value, 'origin')}
            />
            <input
              className="input flex-1 py-1.5 font-mono text-[12px] uppercase"
              placeholder={tr('도착 코드 (예: KIX)', 'To code (e.g. KIX)')}
              value={manualDest}
              maxLength={3}
              aria-label={tr('도착 공항 코드', 'Arrival airport code')}
              data-testid="flight-picker-dest-code"
              onChange={(e) => applyManual(e.target.value, 'destination')}
            />
          </div>
        )}
        {foreignRoute && (
          <div
            className="rounded-xl border border-[#F5DFA8] bg-[#FFF9EC] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#7A5A12]"
            data-testid="flight-picker-foreign-hint"
          >
            <p className="font-extrabold">
              {tr('해외 출발 → 해외 도착 노선이에요', 'This route is outside Korea')}
            </p>
            <p className="mt-0.5">
              {tr(
                '실시간 운항 목록은 인천·한국공항 기준이라 이 노선은 없어요. 아래에 편명과 현지 출발·도착 시각만 넣으면 10초면 등록돼요.',
                'Live lists cover Korean airports only. Enter the flight number and local times below — it takes about 10 seconds.',
              )}
            </p>
            <button
              type="button"
              onClick={() => onManualFill?.(origin, destination)}
              className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#7A5A12] px-2.5 py-1.5 text-[10.5px] font-bold text-white"
              data-testid="flight-picker-manual-fill"
            >
              <PencilLine size={11} /> {tr('이 공항으로 직접 입력하기', 'Fill these airports in')}
            </button>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[10.5px] text-ink-mute" data-testid="flight-picker-date">
          {dateLabel} {dateLabelKo(date)} · {origin || '—'} → {destination || '—'}
        </span>
        <button
          type="button"
          onClick={foreignRoute ? () => onManualFill?.(origin, destination) : run}
          disabled={loading}
          data-testid="flight-picker-run"
          className="flex shrink-0 items-center gap-1 rounded-xl bg-brand px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-50"
        >
          {loading ? (
            <Loader2 size={12} className="animate-spin motion-reduce:animate-none" />
          ) : foreignRoute ? (
            <PencilLine size={12} />
          ) : flights ? (
            <RefreshCw size={12} />
          ) : (
            <Search size={12} />
          )}
          {loading
            ? tr('조회 중…', 'Loading…')
            : foreignRoute
              ? tr('직접 입력으로', 'Enter manually')
              : flights
                ? tr('다시 조회', 'Reload')
                : tr('운항편 불러오기', 'Load flights')}
        </button>
      </div>

      {error && (
        <p className="mt-2 rounded-xl bg-white px-2.5 py-2 text-[10.5px] leading-relaxed text-[#B4453B]" data-testid="flight-picker-error">
          {error}
        </p>
      )}

      {flights && flights.length > 0 && (
        <div className="mt-2">
          <div className="mb-1 flex items-center justify-between text-[9.5px] text-ink-faint">
            <span data-testid="flight-picker-count">
              {tr(`${flights.length}편 · 시간순`, `${flights.length} flights · by time`)}
            </span>
            {meta?.label && <span className="max-w-[55%] truncate text-right">{meta.label}</span>}
          </div>
          <div className="max-h-[248px] space-y-1 overflow-y-auto pr-0.5" data-testid="flight-picker-list">
            {flights.map((flight) => (
              <button
                key={`${flight.flight_no}-${flight.dep_time || flight.arr_time}`}
                type="button"
                onClick={() => onPick(flight)}
                data-testid={`flight-option-${flight.flight_no}`}
                className="flex w-full items-center gap-2 rounded-xl border border-[#E3EBF7] bg-white px-2.5 py-2 text-left active:bg-brand-50"
              >
                <span className="w-[38px] shrink-0 font-mono text-[12px] font-extrabold text-ink">
                  {flight.dep_time || flight.arr_time}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1">
                    <span className="shrink-0 font-mono text-[11.5px] font-bold text-brand">{flight.flight_no}</span>
                    <span className="truncate text-[10.5px] text-ink-soft">{flight.airline}</span>
                    {flight.codeshare === 'codeshare' && (
                      <span className="shrink-0 rounded bg-[#EEF2F8] px-1 text-[8.5px] font-bold text-ink-mute">
                        {tr('공동운항', 'Codeshare')}
                      </span>
                    )}
                    {flight.status && (
                      <span className="shrink-0 rounded bg-[#FDECEA] px-1 text-[8.5px] font-bold text-[#B4453B]">{flight.status}</span>
                    )}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-[9.5px] text-ink-mute">
                    <span>
                      {flight.dep_airport} {flight.dep_time}
                    </span>
                    <span className="text-ink-faint">→</span>
                    <span>
                      {flight.arr_airport} {flight.arr_time}
                      {flight.estimated_arr && <span className="text-ink-faint">({tr('추정', 'est.')})</span>}
                      {flight.estimated_dep && <span className="text-ink-faint">({tr('추정', 'est.')})</span>}
                    </span>
                    {flight.terminal && <span className="rounded bg-brand-50 px-1 font-bold text-brand">{flight.terminal}</span>}
                    {flight.gate && <span>{tr('게이트', 'Gate')} {flight.gate}</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {meta?.note && <p className="mt-1 text-[9px] leading-relaxed text-ink-faint">{meta.note}</p>}
        </div>
      )}
    </div>
  );
}
