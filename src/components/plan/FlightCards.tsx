import { useEffect, useState } from 'react';
import { Copy, Plane, X } from 'lucide-react';
import type { FlightCard, Plan } from '../../types';
import { FLIGHT_PRESETS, QUICK_FLIGHTS, guessAirline } from '../../lib/flights';
import { FlightPicker, airportText } from './FlightPicker';
import { AirportField } from './AirportField';
import { isKoreanAirport } from '../../lib/flightSearchCore';
import type { LiveFlight } from '../../lib/flightSearch';
import {
  airportDisplay,
  findAirport,
  flightArrivalDayOffset,
  flightDurationMinutes,
  flightTimezones,
} from '../../lib/airports';
import { findDestination } from '../../data/destinations';
import { formatMinutes, parseDurationMinutes, utcOffsetLabel, zonedDateTimeToInstant } from '../../lib/timezone';
import { copyText, uid } from '../../lib/format';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { dataText, useTranslate } from '../../lib/i18n';
import { useSubmitLock } from '../../hooks/useSubmitLock';

export function FlightCards({
  plan,
  onAdd,
  onDelete,
  onCopy,
  hideWhenEmpty = false,
}: {
  plan: Plan;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onCopy: (text: string) => void;
  /** 비어 있으면 아무것도 그리지 않는다(타임라인이 1줄 칩으로 대신 안내) */
  hideWhenEmpty?: boolean;
}) {
  const tr = useTranslate();
  const flights = plan.flights ?? [];
  if (hideWhenEmpty && flights.length === 0) return null;
  return (
    <section className="space-y-2" aria-label={tr('항공편 번호 카드', 'Flight cards')}>
      <div className="flex items-center justify-between px-0.5">
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-ink">
          <Plane size={14} className="text-brand" /> {tr('항공편 번호 카드', 'Flight cards')} ({flights.length})
        </span>
        <button type="button" onClick={onAdd} className="inline-flex min-h-[32px] items-center rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand">
          + {tr('편명 번호로 추가', 'Add by flight no.')}
        </button>
      </div>

      {flights.length === 0 ? (
        <button
          type="button"
          onClick={onAdd}
          className="w-full rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 py-3 text-[12px] font-bold text-brand"
        >
          + {tr('항공편 번호(예: KE723, OZ112)를 입력해 자동 등록하기', 'Enter a flight number (e.g. KE723) to add it')}
        </button>
      ) : (
        flights.map((fl) => {
          // 항공편 시각은 공항 현지 시각이다. 출발·도착 공항의 시간대를 함께 보여 주고,
          // 시차 때문에 날짜가 넘어가는편(+1일)은 도착 시각 옆에 표시한다.
          const zones = flightTimezones(fl);
          const dayDelta = flightArrivalDayOffset(plan, fl);
          // 귀국편은 여행 마지막 날, 나머지는 첫날 기준으로 그날의 서머타임까지 반영한다.
          const flightDate = fl.leg === '귀국편' ? plan.end_date : plan.start_date;
          const depInstant = zones && fl.dep_time
            ? zonedDateTimeToInstant(flightDate, fl.dep_time, zones.dep)
            : null;
          const arrInstant = zones && fl.arr_time
            ? zonedDateTimeToInstant(flightDate, fl.arr_time, zones.arr)
            : null;
          const computed = flightDurationMinutes(plan, fl);
          const durationLabel = parseDurationMinutes(fl.duration) != null
            ? tr(fl.duration, FLIGHT_DURATION_EN[fl.duration] ?? dataText(fl.duration))
            : computed != null
              ? tr(`비행 ${formatMinutes(computed)}`, `${formatMinutes(computed, 'en')} flight`)
              : fl.duration
                ? tr(fl.duration, FLIGHT_DURATION_EN[fl.duration] ?? dataText(fl.duration))
                : tr('직항', 'Direct');
          return (
          <div key={fl.id} className="rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#132B52] p-3.5 text-white shadow-card" data-testid="flight-card">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 rounded-full bg-brand-500/30 px-2 py-0.5 text-[10px] font-bold text-brand-100">
                  {tr(fl.leg, FLIGHT_LEG_EN[fl.leg] ?? fl.leg)}
                </span>
                <span className="shrink-0 font-mono text-[12px] font-bold">{fl.code}</span>
                <span className="truncate text-[11px] text-white/70">{dataText(fl.airline)}</span>
              </div>
              <button
                type="button"
                onClick={() => onDelete(fl.id)}
                className="-m-2 shrink-0 rounded p-2 text-white/50 active:bg-white/10"
                aria-label={tr(`${fl.code} 항공편 카드 삭제`, `Delete flight card ${fl.code}`)}
              >
                <X size={13} />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[14px] font-extrabold" data-testid="flight-dep-time">
                  {fl.dep_time}
                  {zones && (
                    <span className="ml-1 align-middle text-[9px] font-semibold text-white/55">
                      {utcOffsetLabel(zones.dep, depInstant ?? undefined)}
                    </span>
                  )}
                </p>
                <p className="truncate text-[10.5px] text-white/70">{dataText(fl.dep_airport)}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-center px-1">
                <span className="text-[9.5px] text-brand-100">{durationLabel}</span>
                <span className="my-1 w-full border-t border-dashed border-brand-200/60" />
                <span className="truncate text-[9.5px] text-white/70">{fl.baggage ? dataText(fl.baggage) : tr('수하물', 'Baggage')}</span>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-[14px] font-extrabold" data-testid="flight-arr-time">
                  {dayDelta > 0 && (
                    <span className="mr-1 rounded bg-white/20 px-1 py-0.5 align-middle text-[9px] font-bold text-white" data-testid="flight-arr-next-day">
                      +{dayDelta}{tr('일', 'd')}
                    </span>
                  )}
                  {fl.arr_time}
                  {fl.estimated_arr && (
                    <span className="ml-1 align-middle text-[8.5px] font-semibold text-white/50" data-testid="flight-arr-estimated">
                      {tr('추정', 'est.')}
                    </span>
                  )}
                  {zones && (
                    <span className="ml-1 align-middle text-[9px] font-semibold text-white/55">
                      {utcOffsetLabel(zones.arr, arrInstant ?? undefined)}
                    </span>
                  )}
                </p>
                <p className="truncate text-[10.5px] text-white/70">{dataText(fl.arr_airport)}</p>
              </div>
            </div>
            {zones && (
              <p className="mt-1.5 text-[9px] leading-relaxed text-white/45" data-testid="flight-local-time-note">
                {tr('현지 시각 기준 · 출발·도착 공항 시간대(서머타임 포함)를 반영해요', 'Local airport times · daylight saving included')}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-white/70">
              <div className="flex min-w-0 items-center gap-2.5">
                {fl.gate && (
                  <span>
                    {tr('게이트', 'Gate')} <strong className="text-white">{fl.gate}</strong>
                  </span>
                )}
                {fl.seat && (
                  <span>
                    {tr('좌석', 'Seat')} <strong className="text-white">{fl.seat}</strong>
                  </span>
                )}
              </div>
              {fl.ref && (
                <button
                  type="button"
                  onClick={() => onCopy(fl.ref)}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono text-white"
                >
                  <Copy size={9} /> PNR {fl.ref}
                </button>
              )}
            </div>
          </div>
          );
        })
      )}
    </section>
  );
}

export function FlightSheet({
  open,
  plan,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  onClose: () => void;
  onSaved: (flights: FlightCard[]) => Promise<void> | void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [lookup, setLookup] = useState('');
  const [leg, setLeg] = useState<FlightCard['leg']>('출국편');
  const [airline, setAirline] = useState('');
  const [depAirport, setDepAirport] = useState('');
  const [depTime, setDepTime] = useState('09:00');
  const [arrAirport, setArrAirport] = useState('');
  const [arrTime, setArrTime] = useState('10:50');
  const [duration, setDuration] = useState('직항');
  const [gate, setGate] = useState('');
  const [seat, setSeat] = useState('');
  const [ref, setRef] = useState('');
  const [baggage, setBaggage] = useState('');
  const [saving, setSaving] = useState(false);
  /** 등록 버튼 연타 — 같은 항공편 카드가 두 번 저장되지 않게 한다. */
  const submitLock = useSubmitLock();
  /** 그날 운항편 조회의 방향 — 여행지↔한국. leg 를 바꾸면 뒤집힌다. */
  const [pickFrom, setPickFrom] = useState('ICN');
  const [pickTo, setPickTo] = useState('');
  const [estimatedArr, setEstimatedArr] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setLookup('');
    setLeg('출국편');
    setAirline('');
    setDepAirport('');
    setDepTime('09:00');
    setArrAirport('');
    setArrTime('10:50');
    setDuration('직항');
    setGate('');
    setSeat('');
    setRef('');
    setBaggage('');
    setEstimatedArr(false);
    setPickFrom('ICN');
    setPickTo('');
  }, [open]);

  // 여는 순간의 계획(목적지)에서 조회 방향을 잡아 둔다.
  // (입력칸 상태는 같은 렌더에서 비워지므로 plan 의 목적지 사전을 먼저 본다.)
  useEffect(() => {
    if (!open) return;
    const first = (plan.flights ?? [])[0];
    const home = first && first.leg !== '귀국편' ? findAirport(first.dep_airport)?.code ?? 'ICN' : 'ICN';
    const away =
      findDestination(plan.destination ?? '')?.airport ??
      findAirport(plan.destination ?? '')?.code ??
      (first ? findAirport(first.arr_airport)?.code ?? '' : '');
    setPickFrom(home);
    setPickTo(away);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** 그날 운항편을 1탭 선택하면 편명·항공사·공항·시각·게이트가 한 번에 채워진다. */
  const pickFlight = (flight: LiveFlight) => {
    // 해외 → 한국으로 들어오는 편을 골랐으면 귀국편으로 표시한다.
    if (leg !== '귀국편' && isKoreanAirport(flight.arr_airport) && !isKoreanAirport(flight.dep_airport)) setLeg('귀국편');
    setCode(flight.flight_no);
    setLookup(flight.flight_no);
    setAirline(flight.airline);
    setDepAirport(airportText(flight.dep_airport, flight.terminal));
    setDepTime(flight.dep_time || depTime);
    setArrAirport(airportText(flight.arr_airport));
    setArrTime(flight.arr_time || arrTime);
    setGate(flight.gate);
    setEstimatedArr(flight.estimated_arr);
    toast.show(
      tr(`${flight.flight_no} ${flight.dep_time || flight.arr_time} 운항편으로 채웠어요.`, `Filled in ${flight.flight_no} at ${flight.dep_time || flight.arr_time}.`),
      'success',
    );
  };

  /** 해외 출발↔해외 도착처럼 공공데이터에 없는 노선 — 고른 공항을 입력칸에 그대로 채운다. */
  const manualFill = (from: string, to: string) => {
    if (from) setDepAirport(airportDisplay(from));
    if (to) setArrAirport(airportDisplay(to));
    setPickFrom(from || pickFrom);
    setPickTo(to || pickTo);
    // 편명 칸으로 바로 넘어가 10초 안에 끝낼 수 있게 한다.
    window.setTimeout(() => document.getElementById('fl-lookup')?.focus(), 120);
    toast.show(tr('공항을 채웠어요. 편명과 현지 출발·도착 시각만 넣어 주세요.', 'Airports filled in — add the flight number and local times.'), 'success');
  };

  const fill = (raw: string) => {
    const next = raw.trim().toUpperCase();
    if (!next) return;
    setLookup(next);
    setCode(next);
    const preset = FLIGHT_PRESETS[next];
    if (preset) {
      setLeg(preset.leg);
      setAirline(preset.airline);
      setDepAirport(preset.dep_airport);
      setDepTime(preset.dep_time);
      setArrAirport(preset.arr_airport);
      setArrTime(preset.arr_time);
      setDuration(preset.duration);
      setGate(preset.gate);
      setSeat(preset.seat);
      setBaggage(preset.baggage);
      toast.show(tr(`${next} (${preset.airline}) 정보를 자동 입력했어요.`, `Filled in the details for ${next} (${preset.airline}).`), 'success');
    } else {
      setAirline(guessAirline(next));
      toast.show(tr(`${next} 편명을 입력했어요. 출도착 정보를 확인해 주세요.`, `${next} added — please check the departure and arrival details.`));
    }
  };

  const submit = async () => {
    // 같은 프레임에서 두 번 눌려도 한 번만 저장한다(상태 saving 은 다음 렌더에야 반영된다).
    if (!submitLock.tryEnter()) return;
    try {
      // 번호 조회를 누르지 않고 편명만 적고 등록하는 경우도 있다 — 적어 둔 편명을 그대로 쓴다.
      // 편명은 영문·숫자·하이픈만 남긴다(공백·특수문자가 자동 일정 메모를 깨뜨리지 않게).
      const finalCode = (code.trim() || lookup.trim())
        .replace(/\s+/g, '')
        .replace(/[^A-Za-z0-9-]/g, '')
        .toUpperCase()
        .slice(0, 10);
      if (!finalCode || !depAirport.trim() || !arrAirport.trim()) {
        toast.show(tr('편명과 출발·도착 공항을 입력해 주세요.', 'Enter the flight number and both airports.'), 'error');
        return;
      }
      const depCode = findAirport(depAirport)?.code ?? '';
      const arrCode = findAirport(arrAirport)?.code ?? '';
      if (depCode && arrCode && depCode === arrCode) {
        toast.show(
          tr(`${depCode}에서 다시 ${arrCode}로 가는 항공편은 등록할 수 없어요. 출발·도착 공항을 다르게 골라 주세요.`, `A flight can't leave and arrive at the same airport (${depCode}). Pick different airports.`),
          'error',
        );
        return;
      }
      setSaving(true);
      const preset = FLIGHT_PRESETS[finalCode];
      const flight: FlightCard = {
        id: uid('fl'),
        code: finalCode,
        leg,
        airline: airline.trim(),
        dep_airport: depAirport.trim(),
        dep_time: depTime,
        arr_airport: arrAirport.trim(),
        arr_time: arrTime,
        duration: duration || preset?.duration || '직항',
        gate: gate.trim(),
        seat: seat.trim(),
        baggage: baggage.trim() || preset?.baggage || '',
        ref: ref.trim().toUpperCase(),
        estimated_arr: estimatedArr || undefined,
      };
      await onSaved([...(plan.flights ?? []), flight]);
      toast.show(
        depCode && arrCode
          ? tr(`${finalCode} 항공편 카드를 추가했어요.`, `Added a flight card for ${finalCode}.`)
          : tr(
              `${finalCode} 항공편 카드를 추가했어요. 공항을 찾지 못해 타임라인 자동 일정은 넣지 않았어요.`,
              `Added ${finalCode}. We couldn't match an airport, so no airport stops were added.`,
            ),
        'success',
      );
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
      submitLock.release();
    }
  };

  /** 입력한 출도착 공항·시각으로 비행시간과 날짜 변경을 미리 계산한다. */
  const preview: FlightCard = {
    id: 'preview',
    code: code.trim() || '___',
    airline,
    leg,
    dep_airport: depAirport,
    dep_time: depTime,
    arr_airport: arrAirport,
    arr_time: arrTime,
    duration,
    gate: '',
    seat: '',
    baggage: '',
    ref: '',
  };
  const previewMinutes = depAirport && arrAirport ? flightDurationMinutes(plan, preview) : null;
  const previewOffset = depAirport && arrAirport ? flightArrivalDayOffset(plan, preview) : 0;
  const previewZones = depAirport && arrAirport ? flightTimezones(preview) : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('항공편 번호 조회 · 카드 추가', 'Look up a flight and add a card')}
      subtitle={tr('편명을 조회하면 항공사·터미널·시간·수하물이 자동으로 채워져요.', 'The airline, terminal, times and baggage fill in automatically.')}
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={submit}>
          {saving ? tr('저장 중…', 'Saving…') : tr('항공편 번호 카드 등록', 'Add flight card')}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <div className="rounded-2xl border border-brand-100 bg-brand-50/70 p-3">
          <label className="mb-1.5 block text-[11px] font-bold text-brand" htmlFor="fl-lookup">
            {tr('편명 번호 입력 시 출도착·터미널 자동 완성', 'Enter a flight number to auto-fill times and terminal')}
          </label>
          <div className="flex gap-1.5">
            <input
              id="fl-lookup"
              className="input flex-1 py-2 font-mono uppercase"
              placeholder={tr('예: KE723, OZ112, 7C1302', 'e.g. KE723, OZ112, 7C1302')}
              value={lookup}
              autoFocus
              onChange={(e) => setLookup(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  fill(lookup);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fill(lookup)}
              className="shrink-0 rounded-xl bg-brand px-3 py-2 text-[12px] font-bold text-white"
            >
              {tr('번호 조회', 'Look up')}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK_FLIGHTS.map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => fill(quick)}
                className="rounded-full border border-brand-200 bg-white px-2 py-1 text-[10px] font-bold text-ink-soft"
              >
                {quick}
              </button>
            ))}
          </div>
        </div>

        <FlightPicker
          date={leg === '귀국편' ? plan.end_date : plan.start_date}
          dateLabel={leg === '귀국편' ? tr('귀국일', 'Return day') : tr('출국일', 'Departure day')}
          origin={pickFrom}
          destination={pickTo}
          onOriginChange={setPickFrom}
          onDestinationChange={setPickTo}
          onPick={pickFlight}
          onManualFill={manualFill}
        />

        <div className="grid grid-cols-3 gap-2">
          <select
            className="input px-2 py-2.5 text-[13px]"
            value={leg}
            onChange={(e) => {
              const next = e.target.value as FlightCard['leg'];
              setLeg(next);
              // 출국↔귀국으로 바뀌면 조회 방향도 뒤집는다(귀국편은 도착지→한국).
              setPickFrom(pickTo);
              setPickTo(pickFrom);
            }}
            aria-label={tr('구간', 'Leg')}
            data-testid="flight-leg"
          >
            <option value="출국편">{tr('출국편', 'Outbound')}</option>
            <option value="귀국편">{tr('귀국편', 'Return')}</option>
            <option value="경유편">{tr('경유편', 'Connection')}</option>
          </select>
          <input className="input py-2.5 font-mono uppercase" placeholder={tr('편명', 'Flight no.')} value={code} onChange={(e) => setCode(e.target.value)} aria-label={tr('편명', 'Flight number')} />
          <input className="input py-2.5" placeholder={tr('항공사', 'Airline')} value={airline} onChange={(e) => setAirline(e.target.value)} aria-label={tr('항공사', 'Airline')} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <AirportField
            value={depAirport}
            onChange={setDepAirport}
            label={tr('출발 공항', 'Departure airport')}
            placeholder={tr('출발 공항·터미널', 'Departure airport')}
            testid="flight-dep-airport"
          />
          <input type="time" className="input py-2.5" data-testid="flight-dep-time" value={depTime} onChange={(e) => setDepTime(e.target.value)} aria-label={tr('출발 시간', 'Departure time')} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <AirportField
            value={arrAirport}
            onChange={setArrAirport}
            label={tr('도착 공항', 'Arrival airport')}
            placeholder={tr('도착 공항·터미널', 'Arrival airport')}
            testid="flight-arr-airport"
          />
          <input type="time" className="input py-2.5" data-testid="flight-arr-time" value={arrTime} onChange={(e) => setArrTime(e.target.value)} aria-label={tr('도착 시간', 'Arrival time')} />
        </div>
        {previewMinutes != null && (
          <p
            className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-[#F2F7FF] px-2.5 py-2 text-[10.5px] font-semibold leading-relaxed text-[#1B6BE8]"
            data-testid="flight-preview-note"
          >
            <span>
              {tr('현지 시각 기준', 'Local times')} · {findAirport(depAirport)?.code ?? depAirport} → {findAirport(arrAirport)?.code ?? arrAirport}
            </span>
            <span className="font-extrabold">{tr(`비행 ${formatMinutes(previewMinutes)}`, `${formatMinutes(previewMinutes, 'en')} flight`)}</span>
            <span data-testid="flight-preview-offset">
              {previewOffset > 0
                ? tr(`도착 +${previewOffset}일`, `arrives +${previewOffset}d`)
                : previewOffset < 0
                  ? tr(`도착 ${previewOffset}일`, `arrives ${previewOffset}d`)
                  : tr('도착 같은 날', 'same day arrival')}
            </span>
            {previewZones && (
              <span className="font-normal text-[#4B77B8]">
                {previewZones.dep.replace(/_/g, ' ')} / {previewZones.arr.replace(/_/g, ' ')}
              </span>
            )}
          </p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <input className="input py-2.5" placeholder={tr('게이트', 'Gate')} value={gate} onChange={(e) => setGate(e.target.value)} aria-label={tr('게이트', 'Gate')} />
          <input className="input py-2.5" placeholder={tr('좌석', 'Seat')} value={seat} onChange={(e) => setSeat(e.target.value)} aria-label={tr('좌석', 'Seat')} />
          <input className="input py-2.5 font-mono uppercase" placeholder="PNR" value={ref} onChange={(e) => setRef(e.target.value)} aria-label={tr('예약번호', 'Booking reference')} />
        </div>
        <input className="input py-2.5" placeholder={tr('수하물 (예: 위탁 23kg · 기내 10kg)', 'Baggage (e.g. 23kg checked · 10kg cabin)')} value={baggage} onChange={(e) => setBaggage(e.target.value)} aria-label={tr('수하물', 'Baggage')} />
        <input className="input py-2.5" placeholder={tr('비행 시간 (예: 1시간 50분)', 'Flight time (e.g. 1h 50m)')} value={duration} onChange={(e) => setDuration(e.target.value)} aria-label={tr('비행 시간', 'Flight time')} />
      </div>
    </Sheet>
  );
}

export function PinnedInfoCard({
  plan,
  onEdit,
  onCopy,
  hideWhenEmpty = false,
}: {
  plan: Plan;
  onEdit: () => void;
  onCopy: (value: string) => void;
  /** 비어 있으면 아무것도 그리지 않는다(타임라인이 1줄 칩으로 대신 안내) */
  hideWhenEmpty?: boolean;
}) {
  const tr = useTranslate();
  const list = plan.pinned_info ?? [];
  if (hideWhenEmpty && list.length === 0) return null;
  return (
    <section className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3" aria-label={tr('고정 공용 정보', 'Pinned shared info')}>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-amber-900">
          📌 {tr('고정 공용 정보 (탭해 복사)', 'Pinned info (tap to copy)')}
        </span>
        <button type="button" onClick={onEdit} className="text-[11px] font-bold text-amber-700 underline-offset-2 active:underline">
          + {tr('편집', 'Edit')}
        </button>
      </div>
      {list.length === 0 ? (
        <p className="text-[11px] text-amber-700/70">
          {tr('숙소 비번, 와이파이, 주차 정보를 고정해 두세요.', 'Pin the lodging password, Wi-Fi or parking info.')}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((pi) => (
            <button
              key={pi.id}
              type="button"
              onClick={() => onCopy(pi.value)}
              className="flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-white px-2.5 py-1.5 text-left text-[11px] active:bg-amber-100/60"
            >
              <span className="font-bold text-amber-800">{pi.label}</span>
              <span className="max-w-[150px] truncate font-mono text-ink-soft">{pi.value}</span>
              <Copy size={11} className="shrink-0 text-ink-faint" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function PinnedSheet({
  open,
  plan,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  onClose: () => void;
  onSaved: (next: Plan['pinned_info']) => Promise<void> | void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const list = plan.pinned_info ?? [];

  useEffect(() => {
    if (!open) return;
    setLabel('');
    setValue('');
  }, [open]);

  const add = async () => {
    if (!label.trim() || !value.trim()) {
      toast.show(tr('항목명과 내용을 입력해 주세요.', 'Enter a label and a value.'), 'error');
      return;
    }
    await onSaved([...list, { id: uid('pi'), label: label.trim(), value: value.trim() }]);
    setLabel('');
    setValue('');
    toast.show(tr('공용 정보를 최상단에 고정했어요.', 'Pinned to the top of the plan.'), 'success');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('고정 공용 정보', 'Pinned shared info')}
      subtitle={tr('일행 모두가 계속 묻는 정보를 일정 맨 위에 고정해 두세요.', 'Pin what everyone keeps asking about to the top of the plan.')}
    >
      <div className="space-y-3 pb-2">
        <div className="space-y-2">
          <input className="input" placeholder={tr('항목명 (예: 숙소 비번, 렌터카 번호)', 'Label (e.g. lodging password)')} value={label} maxLength={20} onChange={(e) => setLabel(e.target.value)} aria-label={tr('항목명', 'Label')} />
          <input className="input" placeholder={tr('내용 (예: 1234*, 12가 3456)', 'Value (e.g. 1234*)')} value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} aria-label={tr('내용', 'Value')} />
          <button type="button" onClick={add} className="w-full rounded-xl bg-amber-500 py-2.5 text-[13px] font-bold text-white">
            {tr('고정 카드에 추가', 'Add to pinned')}
          </button>
        </div>
        <div className="space-y-1.5">
          {list.map((pi) => (
            <div key={pi.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3 py-2 text-[12px]">
              <span className="min-w-0 truncate">
                <strong>{pi.label}</strong>: {pi.value}
              </span>
              <button
                type="button"
                onClick={() => onSaved(list.filter((x) => x.id !== pi.id))}
                className="shrink-0 text-[11px] font-bold text-[#D14343]"
              >
                {tr('삭제', 'Delete')}
              </button>
            </div>
          ))}
          {list.length === 0 && <p className="py-4 text-center text-[12px] text-ink-mute">{tr('아직 고정된 정보가 없어요.', 'Nothing pinned yet.')}</p>}
        </div>
      </div>
    </Sheet>
  );
}

/** 비행 시간 표기 중 자주 쓰는 값의 영문 표기 (없으면 그대로) */
const FLIGHT_DURATION_EN: Record<string, string> = { 직항: 'Direct' };

/** 구간(출국편·귀국편·경유편) 영문 표기 */
const FLIGHT_LEG_EN: Record<string, string> = { 출국편: 'Outbound', 귀국편: 'Return', 경유편: 'Connection' };

export function copyValue(text: string): Promise<boolean> {
  return copyText(text);
}
