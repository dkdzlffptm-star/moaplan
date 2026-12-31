import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronUp, PenLine, Plane, Sparkles, Wand2 } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { Switch } from './ui/Controls';
import { useSubmitLock } from '../hooks/useSubmitLock';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { addDays, formatDay, formatShort, monthDayLabel, nightLabel, todayISO } from '../lib/date';
import { describeRange } from '../data/krHolidays';
import { DRIVER_LANGS, setDriverLang, useTranslate } from '../lib/i18n';
import { CURRENCY_RATES, type FlightCard, type Plan, type PlanItem, type PlanKind } from '../types';
import {
  findDestination,
  popularDestinations,
  type DestinationScope,
  type TripDestination,
} from '../data/destinations';
import { DestinationChooser } from './plan/DestinationChooser';
import { destinationMetaOf } from '../data/dynamicDestinations';
import { findAirport } from '../lib/airports';
import { airportItemsForFlight, chronologicalDayOrder, toNewPlanItem } from '../lib/airports';
import { FLIGHT_PRESETS, guessAirline } from '../lib/flights';
import { FlightPicker, airportText } from './plan/FlightPicker';
import { AirportField } from './plan/AirportField';
import { isKoreanAirport } from '../lib/flightSearchCore';
import type { LiveFlight } from '../lib/flightSearch';
import { currencyForDestination } from '../lib/planCurrency';
import { takeFirstPlanNudge } from '../lib/guestNudge';
import { takeSecondPlanNudge } from '../lib/guestNudge';
import { uid } from '../lib/format';

function defaultDates(kind: PlanKind): { start: string; end: string } {
  const today = todayISO();
  if (kind === 'daily') {
    const d = new Date(`${today}T00:00:00`);
    const add = (6 - d.getDay() + 7) % 7;
    const sat = addDays(today, add === 0 ? 7 : add);
    return { start: sat, end: sat };
  }
  const start = addDays(today, 21);
  return { start, end: addDays(start, 2) };
}

/** 이번 주말(토~일) — 오늘이 일요일이면 오늘 하루. */
function thisWeekend(): { start: string; end: string } {
  const today = todayISO();
  const dow = new Date(`${today}T00:00:00`).getDay();
  if (dow === 0) return { start: today, end: today };
  if (dow === 6) return { start: today, end: addDays(today, 1) };
  const sat = addDays(today, 6 - dow);
  return { start: sat, end: addDays(sat, 1) };
}

type QuickPreset = {
  id: string;
  emoji: string;
  ko: string;
  en: string;
  kind: PlanKind;
  dates: () => { start: string; end: string };
  title: () => string;
};

/** 한 번 누르면 바로 만들어지는 빠른 시작 — 제목은 나중에 고칠 수 있다. */
const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'today',
    emoji: '☀️',
    ko: '오늘',
    en: 'Today',
    kind: 'daily',
    dates: () => ({ start: todayISO(), end: todayISO() }),
    title: () => '오늘의 일정',
  },
  {
    id: 'weekend',
    emoji: '🌤️',
    ko: '이번 주말',
    en: 'This weekend',
    kind: 'daily',
    dates: thisWeekend,
    title: () => '주말 나들이',
  },
  {
    id: 'trip',
    emoji: '✈️',
    ko: '2박 3일 여행',
    en: '3-day trip',
    kind: 'travel',
    dates: () => {
      const start = addDays(todayISO(), 21);
      return { start, end: addDays(start, 2) };
    },
    title: () => '여행 계획',
  },
];

const ICN_LABEL = 'ICN 인천국제공항';

/** 새 일정 첫 화면의 '어디로 가시나요?' 1탭 도시 — 국내·해외 대표 도시를 섞어 둔다. */
const QUICK_CITY_IDS = ['seoul', 'busan', 'jeju', 'tokyo', 'osaka'];

function quickCities(): TripDestination[] {
  const pool = [...popularDestinations('domestic'), ...popularDestinations('overseas')];
  return QUICK_CITY_IDS.map((id) => pool.find((dest) => dest.id === id)).filter(
    (dest): dest is TripDestination => Boolean(dest),
  );
}

/** 공항 코드 → 'KIX 간사이국제공항' 처럼 사람이 읽는 기본값 */
function airportLabel(code?: string): string {
  if (!code) return '';
  const airport = findAirport(code);
  return airport ? `${airport.code} ${airport.name}` : code;
}

export function NewPlanSheet({
  open,
  onClose,
  onCreated,
  onAi,
  isGuest = false,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (plan: Plan) => void;
  onAi: () => void;
  /** v23.101 ① — 게스트 첫 일정 저장 순간 백업 안내 한 줄(토스트) */
  isGuest?: boolean;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [step, setStep] = useState<'pick' | 'form'>('pick');
  const [kind, setKind] = useState<PlanKind>('daily');
  const [title, setTitle] = useState('');
  /** 사용자가 직접 적은 제목인가 — 목적지·기간으로 지어 주는 제안이 이를 덮어쓰지 않게. */
  const titleTouched = useRef(false);
  /** 사용자가 날짜를 직접 골랐는가 — 여행지를 고를 때 날짜를 여행 길이로 바꿀지 판단한다. */
  const datesTouched = useRef(false);
  const [start, setStart] = useState(defaultDates('daily').start);
  const [end, setEnd] = useState(defaultDates('daily').end);
  /** 미정 / 국내 / 해외 — 고른 뒤에만 칩과 입력칸을 펼친다(빠른 생성 흐름을 가볍게). */
  const [destScope, setDestScope] = useState<'none' | DestinationScope>('none');
  const [destInfo, setDestInfo] = useState<TripDestination | null>(null);
  const [destQuery, setDestQuery] = useState('');
  const [memo, setMemo] = useState('');
  const [flightOpen, setFlightOpen] = useState(false);
  const [flCode, setFlCode] = useState('');
  const [flLeg, setFlLeg] = useState<'출국편' | '귀국편'>('출국편');
  const [flAirline, setFlAirline] = useState('');
  const [flDep, setFlDep] = useState(ICN_LABEL);
  const [flDepTime, setFlDepTime] = useState('09:00');
  const [flArr, setFlArr] = useState('');
  const [flArrTime, setFlArrTime] = useState('10:50');
  const [flGate, setFlGate] = useState('');
  const [flEstimatedArr, setFlEstimatedArr] = useState(false);
  /** 그날 운항편 조회 방향 — 출국편이면 ICN→목적지, 귀국편이면 반대. */
  const [pickFrom, setPickFrom] = useState('ICN');
  const [pickTo, setPickTo] = useState('');
  const [saving, setSaving] = useState(false);
  /** 만들기 연타 — 같은 일정이 두 개 생기지 않게 한다. */
  const createLock = useSubmitLock();

  useEffect(() => {
    if (open) {
      setStep('pick');
      setKind('daily');
      setTitle('');
      titleTouched.current = false;
      datesTouched.current = false;
      setDestScope('none');
      setDestInfo(null);
      setDestQuery('');
      setMemo('');
      setFlightOpen(false);
      setFlCode('');
      setFlLeg('출국편');
      setFlAirline('');
      setFlDep(ICN_LABEL);
      setFlDepTime('09:00');
      setFlArr('');
      setFlArrTime('10:50');
      setFlGate('');
      setFlEstimatedArr(false);
      setPickFrom('ICN');
      setPickTo('');
      const d = defaultDates('daily');
      setStart(d.start);
      setEnd(d.end);
    }
  }, [open]);

  const changeKind = (next: PlanKind) => {
    setKind(next);
    const d = defaultDates(next);
    setStart(d.start);
    setEnd(d.end);
  };

  /** 목적지 문자열 — 사전에서 고른 도시가 있으면 '일본 오사카', 아니면 직접 입력한 글자. */
  const destinationValue = destInfo?.label ?? destQuery.trim();
  /** 직접 입력한 글자도 나라·도시 사전으로 한 번 더 확인한다(예: '다낭'만 입력). */
  const typedDestination = useMemo(
    () => (destInfo ? null : findDestination(destQuery)),
    [destInfo, destQuery],
  );
  const resolvedDest = destInfo ?? typedDestination;
  const overseasDestination =
    resolvedDest?.scope === 'overseas' || (destScope === 'overseas' && destinationValue.length > 0);
  const currencyCode = (resolvedDest?.currency ?? currencyForDestination(destinationValue)) || 'KRW';
  const driverLang = resolvedDest?.driverLang ?? (overseasDestination ? 'en' : 'ko');

  /**
   * 도시가 바뀌면 그 도시로 들어오는 편을 다시 골라야 한다.
   * 예전에는 도착 공항 글자만 새 도시로 바뀌고 편명·시각이 남아, 'KE723 인천→파리' 같은
   * 모순된 항공편 카드가 저장됐다(v22.10). 같은 공항(예: 나리타)으로 가는 도시 변경은 유지한다.
   */
  const resetPickedFlightIfAirportChanged = (nextAirportCode: string) => {
    if (!flCode.trim()) return;
    const currentCode = findAirport(flArr)?.code ?? '';
    if (currentCode && nextAirportCode && currentCode === nextAirportCode) return;
    setFlCode('');
    setFlAirline('');
    setFlDep('');
    setFlArr(airportLabel(nextAirportCode));
    setFlGate('');
    setFlEstimatedArr(false);
    setFlDepTime('09:00');
    setFlArrTime('10:50');
    toast.show(tr('도시가 바뀌어 항공편을 비웠어요. 새 도시로 가는 편을 다시 골라 주세요.', 'Destination changed, so the flight was cleared. Pick a flight to the new city.'));
  };

  const chooseDestination = (dest: TripDestination) => {
    setDestInfo(dest);
    setDestScope(dest.scope);
    setDestQuery('');
    // 여행지를 고르면 날짜도 여행 길이로 — 사용자가 날짜를 직접 고치지 않았을 때만.
    if (dest.scope === 'overseas' && !datesTouched.current) {
      const d = defaultDates('travel');
      setStart(d.start);
      setEnd(d.end);
    }
    // 목적지를 고르면 제목을 한 번 제안한다 — 비어 있거나 앞서 자동으로 채운 제목일 때만.
    if (!titleTouched.current) {
      const dates = dest.scope === 'overseas' && !datesTouched.current ? defaultDates('travel') : { start, end };
      const nights = nightLabel(dates.start, dates.end);
      setTitle(nights ? `${dest.city} ${nights}` : `${dest.city} 여행`);
    }
    if (dest.scope === 'overseas') {
      // 해외 도시를 고르면 여행 모드(환율·날씨·항공편)가 함께 켜진다. 날짜는 건드리지 않는다.
      setKind('travel');
      const nextAirport = dest.airport ?? findAirport(dest.city)?.code ?? '';
      resetPickedFlightIfAirportChanged(nextAirport);
      setFlArr(airportLabel(nextAirport));
      setPickTo(nextAirport);
      setFlightOpen(false);
    } else {
      resetPickedFlightIfAirportChanged('');
      setFlArr('');
      setPickTo('');
      setFlightOpen(false);
    }
  };

  const clearDestination = () => {
    setDestInfo(null);
    setDestQuery('');
    setFlightOpen(false);
    setFlArr('');
    setPickTo('');
    if (!titleTouched.current) setTitle('');
  };

  /** 편명을 조회하면 항공사·터미널·시간이 자동으로 채워진다 (기존 항공편 시트와 같은 사전). */
  const fillFlight = (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    setFlCode(code);
    const preset = FLIGHT_PRESETS[code];
    if (preset) {
      setFlLeg(preset.leg === '귀국편' ? '귀국편' : '출국편');
      setFlAirline(preset.airline);
      setFlDep(preset.dep_airport);
      setFlDepTime(preset.dep_time);
      setFlArr(preset.arr_airport);
      setFlArrTime(preset.arr_time);
      toast.show(tr(`${code} (${preset.airline}) 정보를 자동 입력했어요.`, `Filled in the details for ${code} (${preset.airline}).`), 'success');
    } else {
      setFlAirline(guessAirline(code));
    }
  };

  /** 그날 실제 운항편을 1탭 선택 → 편명·항공사·공항·시각·게이트가 채워진다. */
  const pickFlight = (flight: LiveFlight) => {
    // 해외 → 한국으로 들어오는 편을 골랐으면 귀국편으로 표시한다.
    if (isKoreanAirport(flight.arr_airport) && !isKoreanAirport(flight.dep_airport)) setFlLeg('귀국편');
    setFlCode(flight.flight_no);
    setFlAirline(flight.airline);
    setFlDep(airportText(flight.dep_airport, flight.terminal));
    setFlDepTime(flight.dep_time || flDepTime);
    setFlArr(airportText(flight.arr_airport));
    setFlArrTime(flight.arr_time || flArrTime);
    setFlGate(flight.gate);
    setFlEstimatedArr(flight.estimated_arr);
    toast.show(
      tr(`${flight.flight_no} ${flight.dep_time || flight.arr_time} 운항편으로 채웠어요.`, `Filled in ${flight.flight_no} at ${flight.dep_time || flight.arr_time}.`),
      'success',
    );
  };

  const submit = async () => {
    if (!createLock.tryEnter()) return;
    if (!start || !end) {
      toast.show(tr('시작일과 종료일을 골라 주세요.', 'Pick a start and end date.'), 'error');
      createLock.release();
      return;
    }
    if (end < start) {
      toast.show(tr('종료일이 시작일보다 빨라요.', 'The end date is before the start date.'), 'error');
      createLock.release();
      return;
    }
    /** 제목을 비워 둠 — 막지 않고 목적지·기간으로 지어 준다(나중에 도구에서 수정). */
    const city = resolvedDest?.city ?? destinationValue.split(' ').pop() ?? '';
    const fallbackTitle = city
      ? `${city} ${nightLabel(start, end)}`.trim()
      : kind === 'travel'
        ? tr('여행 계획', 'Trip plan')
        : tr('새 일정', 'New plan');
    const planTitle = title.trim() || fallbackTitle;
    if (!title.trim()) setTitle(planTitle);
    /** 항공편은 편명을 넣었을 때만 함께 넣는다 — 비워 두면 가벼운 일정 생성 그대로. */
    const withFlight = flightOpen && overseasDestination && flCode.trim().length > 0;
    if (withFlight && (!flDep.trim() || !flArr.trim())) {
      toast.show(
        tr('출발·도착 공항을 입력하거나 항공편 넣기를 접어 주세요.', 'Enter both airports, or collapse the flight section.'),
        'error',
      );
      createLock.release();
      return;
    }
    setSaving(true);
    try {
      /* v23.124 ⑤ — 게스트 일정이 둘째가 되는 순간을 세려고 만들기 전 일정 수를 센다(게스트만). */
      let plansBefore = 0;
      if (isGuest) {
        try {
          plansBefore = (await db.listPlans()).length;
        } catch {
          plansBefore = 0;
        }
      }
      const plan = await db.createPlan({
        title: planTitle,
        kind,
        start_date: start,
        end_date: end,
        destination: destinationValue,
        // 전 세계 검색으로 고른 도시는 좌표·확정 시간대를 일정에 함께 남긴다.
        destination_meta: resolvedDest ? destinationMetaOf(resolvedDest) : null,
        memo,
        currency: currencyCode,
        travel_mode: overseasDestination ? true : kind === 'travel' && currencyCode !== 'KRW',
        emoji: kind === 'travel' || overseasDestination ? '✈️' : '📅',
      });
      // 기사님께 보여주기 화면의 기본 현지어를 목적지에 맞춰 둔다(일본 → 日本語).
      if (overseasDestination) setDriverLang(driverLang);

      let created = plan;
      let airportCount = 0;
      if (withFlight) {
        const flight: FlightCard = {
          id: uid('fl'),
          code: flCode.trim().toUpperCase(),
          leg: flLeg,
          airline: flAirline.trim(),
          dep_airport: flDep.trim(),
          dep_time: flDepTime,
          arr_airport: flArr.trim(),
          arr_time: flArrTime,
          duration: '직항',
          gate: flGate.trim(),
          seat: '',
          baggage: '',
          ref: '',
          estimated_arr: flEstimatedArr || undefined,
        };
        try {
          created = await db.updatePlan(plan.id, { flights: [flight] });
          // 출발·도착 공항을 Day 1 / 귀국일(자정 넘김은 다음 Day)에 자동 배치한다.
          const inserted: PlanItem[] = [];
          for (const row of airportItemsForFlight(created, flight)) {
            try {
              const item = await db.addItem(created.id, toNewPlanItem(row));
              inserted.push(item);
              airportCount += 1;
            } catch {
              /* 공항을 못 찾는 등 한 건이 실패해도 일정 생성은 유지한다 */
            }
          }
          // 화면 정렬은 sort_order 를 먼저 본다. 자정 넘김 도착(01:20)이 출발(23:50)보다
          // 위에 놓이지 않도록 공항 시간대까지 반영한 실제 순간 순서로 다시 놓는다(v22.10).
          if (inserted.length > 0) {
            try {
              const all = await db.listItems(created.id);
              const days = new Set(inserted.map((item) => item.day_index));
              for (const day of days) {
                await db.reorderItems(created.id, day, chronologicalDayOrder(created, all, day));
              }
            } catch {
              /* 재정렬이 실패해도 공항 일정 자체는 남긴다 */
            }
          }
        } catch {
          /* 항공편 저장에 실패해도 일정은 만들어진 상태로 연다 */
        }
      }

      /*
       * v23.101 ① — 게스트의 첫 일정 저장 순간에는 생성 완료 토스트 대신 백업 안내 한 줄만 띄운다.
       * 단일 토스트 슬롯이라 두 번 호출하면 앞 토스트가 읽히기도 전에 덮인다(교차검증 [중]).
       */
      if (takeFirstPlanNudge(isGuest)) {
        toast.show(tr('백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요', 'Back up in My · on a new device, restore from the backup file'), 'success', { duration: 4200, placement: 'top', hint: false });
      } else if (takeSecondPlanNudge(isGuest, plansBefore + 1)) {
        /* v23.124 ⑤ — 게스트 일정이 둘째가 된 순간 1회만 부드럽게 권한다(첫 일정 토스트와 배타).
           v23.127 ① — 두 줄 토스트가 빈 일정 하단 칩(일행 초대·장소 투표)을 덮지 않게 위로 올린다(Gemini 1순위).
           v23.128 ① — 1줄로 줄이고, 아래 영역(첫 장소 추가·AI 코스·추천 랜드마크·하단 칩)을 하나도 가리지 않도록
           일정 화면의 상단 컴팩트 알약(placement 'top' · 헤더 자리 확보)으로 띄운다. */
        toast.show(
          tr('일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원', 'Plans are piling up — save a backup file → sign in → restore'),
          'success',
          { duration: 4600, placement: 'top', hint: false },
        );
      } else {
        toast.show(
          airportCount > 0
            ? tr(`일정을 만들고 공항 일정 ${airportCount}건을 함께 넣었어요.`, `Plan created with ${airportCount} airport stop(s).`)
            : tr('일정을 만들었어요. 장소를 추가해 보세요!', 'Plan created. Add your first place!'),
          'success',
        );
      }
      onCreated(created);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '일정을 만들지 못했어요.', 'error');
    } finally {
      setSaving(false);
      createLock.release();
    }
  };

  /** 빠른 시작 — 한 번 누르면 기본 날짜·제목으로 바로 만들고 일정 화면을 연다. */
  const quickCreate = async (preset: QuickPreset) => {
    if (saving || !createLock.tryEnter()) return;
    setSaving(true);
    try {
      const { start, end } = preset.dates();
      /* v23.124 ⑤ — 게스트 일정이 둘째가 되는 순간을 세려고 만들기 전 일정 수를 센다(게스트만). */
      let quickPlansBefore = 0;
      if (isGuest) {
        try {
          quickPlansBefore = (await db.listPlans()).length;
        } catch {
          quickPlansBefore = 0;
        }
      }
      const plan = await db.createPlan({
        title: preset.title(),
        kind: preset.kind,
        start_date: start,
        end_date: end,
        destination: '',
        memo: '',
        emoji: preset.kind === 'travel' ? '✈️' : '📅',
      });
      /* v23.101 ① — 빠른 시작도 같은 첫 저장 순간(한 번만, 생성 토스트 대신 백업 안내). */
      if (takeFirstPlanNudge(isGuest)) {
        toast.show(tr('백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요', 'Back up in My · on a new device, restore from the backup file'), 'success', { duration: 4200, placement: 'top', hint: false });
      } else if (takeSecondPlanNudge(isGuest, quickPlansBefore + 1)) {
        /* v23.124 ⑤ — 게스트 일정이 둘째가 된 순간 1회만 부드럽게 권한다(첫 일정 토스트와 배타).
           v23.127 ① — 빠른 시작 경로도 같은 위치.
           v23.128 ① — 빠른 시작 경로도 같은 1줄 문구 + 상단 알약(두 경로 동일). */
        toast.show(
          tr('일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원', 'Plans are piling up — save a backup file → sign in → restore'),
          'success',
          { duration: 4600, placement: 'top', hint: false },
        );
      } else {
        toast.show(
          tr('일정을 만들었어요 · 제목은 도구에서 바꿀 수 있어요.', 'Plan created · rename it from Tools.'),
          'success',
        );
      }
      onCreated(plan);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '일정을 만들지 못했어요.', 'error');
    } finally {
      setSaving(false);
      createLock.release();
    }
  };

  const driverLabel = DRIVER_LANGS.find((row) => row.code === driverLang)?.label ?? driverLang;
  const currencyMeta = CURRENCY_RATES[currencyCode];

  /**
   * '어디로 가시나요?' — 새 일정에서 가장 먼저 고르는 목적지 섹션(v22.9).
   * 인기 도시 1탭 칩(서울·부산·제주·도쿄·오사카) · 바로 치는 도시 검색 · '국내(위치 미정)/미정' 통과 칩.
   * 도시를 고르면 제목·통화·(해외면) 항공편 옵션이 이어서 맞춰진다.
   */
  const destinationSection = (
    <div
      data-testid="newplan-city"
      className="rounded-2xl border border-[#DCE9FF] bg-[#F7FBFF] p-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13.5px] font-extrabold text-ink">
          {tr('어디로 가시나요?', 'Where are you going?')}
          <span className="ml-1 text-[10.5px] font-semibold text-ink-faint">{tr('선택', 'optional')}</span>
        </span>
        <span className="shrink-0 text-[10px] font-semibold text-ink-faint">{tr('나중에 바꿀 수 있어요', 'Change it later')}</span>
      </div>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
        {tr(
          '도시를 고르면 장소 검색·현지 시간·통화·지도가 그 도시 기준으로 맞춰져요.',
          'Pick a city and place search, local time, currency and map follow it.',
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setDestScope('domestic');
            clearDestination();
          }}
          aria-pressed={destScope === 'domestic' && !destinationValue}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
            destScope === 'domestic' && !destinationValue
              ? 'border-brand bg-brand-50 text-brand'
              : 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F7F8FA]'
          }`}
          data-testid="newplan-dest-skip-domestic"
        >
          🇰🇷 {tr('국내(위치 미정 · 한국 위주)', 'Korea (no city · Korea first)')}
        </button>
        <button
          type="button"
          onClick={() => {
            setDestScope('none');
            clearDestination();
          }}
          aria-pressed={destScope === 'none' && !destinationValue}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
            destScope === 'none' && !destinationValue
              ? 'border-brand bg-brand-50 text-brand'
              : 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F7F8FA]'
          }`}
          data-testid="newplan-dest-skip-none"
        >
          {tr('미정', 'Not set')}
        </button>
      </div>
      <div className="mt-2">
        <DestinationChooser
          scope={destScope}
          onScope={(next) => {
            setDestScope(next);
            clearDestination();
          }}
          value={destInfo}
          onChoose={chooseDestination}
          onClear={clearDestination}
          query={destQuery}
          onQuery={(next) => {
            setDestQuery(next);
            setDestInfo(null);
            // 추천을 고르지 않고 글자만 쳐도, 도시가 바뀌면 옛 항공편을 남기지 않는다.
            const typed = findDestination(next);
            if (typed) {
              resetPickedFlightIfAirportChanged(
                typed.scope === 'overseas' ? typed.airport ?? findAirport(typed.city)?.code ?? '' : '',
              );
            }
          }}
          testIdPrefix="newplan-dest"
          noneHint={tr(
            '도시를 고르지 않아도 괜찮아요 · 장소 검색은 한국 위주로 동작해요.',
            "No city is fine — place search runs Korea-first.",
          )}
        />
      </div>
      {destinationValue.length > 0 && (
        <div
          className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-[#F4F9FF] px-3 py-2 text-[11.5px] font-semibold text-brand"
          data-testid="newplan-dest-summary"
        >
          <span>{resolvedDest ? `${resolvedDest.flag} ${resolvedDest.label}` : `📍 ${destinationValue}`}</span>
          <span className="text-brand/60">·</span>
          <span>
            {/* CHF·ISK 처럼 기호와 코드가 같은 통화는 한 번만 적는다 */}
            {currencyMeta && currencyMeta.symbol !== currencyCode
              ? `${currencyMeta.symbol} ${currencyCode}`
              : currencyCode}
          </span>
          {resolvedDest?.airport && (
            <>
              <span className="text-brand/60">·</span>
              <span>{tr('도착 공항', 'Arrival')} {resolvedDest.airport}</span>
            </>
          )}
          {overseasDestination && (
            <>
              <span className="text-brand/60">·</span>
              <span>{tr('기사님 화면', 'Driver view')} {driverLabel}</span>
            </>
          )}
          <button
            type="button"
            onClick={clearDestination}
            className="ml-auto text-[11px] font-bold text-brand/90 underline underline-offset-2"
            data-testid="newplan-dest-clear"
          >
            {tr('지우기', 'Clear')}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={step === 'pick' ? tr('새 일정 만들기', 'Create a plan') : tr('일정 정보 입력', 'Plan details')}
      subtitle={step === 'pick' ? tr('어떤 방식으로 시작할까요?', 'How would you like to start?') : tr('나중에 언제든 수정할 수 있어요.', 'You can change this anytime.')}
      footer={
        step === 'form' ? (
          <button type="button" className="btn-primary" disabled={saving} onClick={submit} data-testid="newplan-submit">
            {saving ? '만드는 중…' : '일정 만들기'}
          </button>
        ) : undefined
      }
    >
      {step === 'pick' ? (
        <div className="space-y-3 pb-2">
          {/* ── 주요 시작 ① 새 일정 — 도시를 고르면 그 도시로 폼이 채워지고, 그대로 직접 만들 수 있다.
              예전에는 도시 칩·검색·미정·빠른 시작 3개·직접 만들기·AI 가 모두 같은 무게로 늘어서
              첫 화면에 선택지가 12개였다(v23.22 UX 점검 '홈 진입점 8개 이상'). */}
          <section
            data-testid="newplan-city-quick"
            className="rounded-2xl border border-brand/25 bg-[#F7FBFF] p-3.5"
          >
            <p className="flex items-baseline gap-1.5 text-[14px] font-extrabold text-ink">
              {tr('새 일정 만들기', 'Create a plan')}
              <span className="rounded-md bg-brand/10 px-1.5 py-0.5 text-[9.5px] font-extrabold text-brand">
                {tr('1분', '1 min')}
              </span>
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
              {tr(
                '도시를 고르면 검색·현지 시간·통화·지도가 그 도시 기준으로 맞춰져요.',
                'Pick a city and search, local time, currency and map follow it.',
              )}
            </p>
            {/* 도시 칩이 390px 에서 잘려 보이지 않게 오른쪽에 옅은 페이드를 둔다 — 가로로 더 있다는 표시. */}
            <div className="relative">
            <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
              {quickCities().map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => {
                    chooseDestination(dest);
                    setStep('form');
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-full border border-[#DCE9FF] bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-ink-soft active:bg-[#F4F9FF]"
                  data-testid={`newplan-quickcity-${dest.id}`}
                >
                  <span className="text-[12px]">{dest.flag}</span>
                  {dest.city}
                </button>
              ))}
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-lg bg-gradient-to-l from-[#F7FBFF] to-transparent"
            />
            </div>
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => setStep('form')}
                className="flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-full border border-[#DCE9FF] bg-white px-2.5 text-[11.5px] font-bold text-brand active:bg-[#F4F9FF]"
                data-testid="newplan-quickcity-search"
              >
                🔍 {tr('도시 검색', 'Find a city')}
              </button>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-full border border-[#E5E8EB] bg-white px-2.5 text-[11.5px] font-bold text-ink-mute active:bg-[#F7F8FA]"
                data-testid="newplan-quickcity-none"
              >
                {tr('미정', 'Not set')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStep('form')}
              className="mt-2.5 flex w-full items-center gap-2 rounded-xl bg-brand px-3.5 py-3 text-left text-white active:bg-brand-600"
              data-testid="newplan-manual"
            >
              <PenLine size={17} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-extrabold leading-tight">{tr('직접 만들기', 'Build it yourself')}</span>
                <span className="mt-0.5 block text-[10.5px] font-medium leading-tight text-white/80">
                  {tr('날짜·나라·도시를 고르고 장소를 하나씩', 'Dates, country, city — then add places')}
                </span>
              </span>
              <ChevronLeft size={16} className="shrink-0 rotate-180 text-white/80" />
            </button>
          </section>

          {/* ── 주요 시작 ② AI 10초 코스 */}
          <button
            type="button"
            onClick={onAi}
            data-testid="newplan-ai"
            className="flex w-full items-center gap-3.5 rounded-2xl border border-brand/20 bg-gradient-to-br from-[#EEF5FF] to-[#F7F2FF] p-3.5 text-left transition-colors active:from-[#E3EEFF]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-float">
              <Sparkles size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[14.5px] font-extrabold text-ink">
                {tr('AI 10초 코스', 'AI course in 10 sec')}
                <span className="rounded-md bg-brand px-1.5 py-0.5 text-[9.5px] font-extrabold text-white">NEW</span>
              </span>
              <span className="mt-0.5 line-clamp-1 block text-[11.5px] text-ink-soft">
                {tr('“오사카 2박 3일 먹방 여행” 한 줄이면 끝', 'One line like “3 days of food in Osaka”')}
              </span>
            </span>
            <Wand2 size={17} className="shrink-0 text-brand" />
          </button>

          {/* ── 부가 — 눌러서 바로 만들어지는 빠른 시작(작게·옅게) */}
          <div data-testid="newplan-quick">
            <p className="mb-1.5 flex items-baseline gap-1 text-[11px] font-bold text-ink-faint">
              {tr('빠른 시작', 'Quick start')}
              <span className="text-[10px] font-medium text-ink-faint">
                {tr('누르면 바로 만들어져요', 'One tap to create')}
              </span>
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_PRESETS.map((preset) => {
                const { start, end } = preset.dates();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void quickCreate(preset)}
                    className="flex min-h-[62px] flex-col items-start justify-center rounded-xl border border-[#E9EDF2] bg-white px-2.5 py-2 text-left transition-colors active:bg-[#F7F8FA] disabled:opacity-50"
                    data-testid={`newplan-preset-${preset.id}`}
                    aria-label={tr(`${preset.ko} 일정 바로 만들기`, `Create a ${preset.en} plan`)}
                  >
                    <span className="text-[13px]">{preset.emoji}</span>
                    <span className="mt-0.5 block w-full">
                      <span className="block text-[11px] font-extrabold leading-tight text-ink-soft">
                        {tr(preset.ko, preset.en)}
                      </span>
                      <span className="mt-0.5 block text-[9px] font-semibold leading-tight text-ink-faint">
                        {start === end ? formatShort(start) : `${monthDayLabel(start)}~${monthDayLabel(end)}`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-ink-faint">
            <CalendarDays size={12} className="mt-0.5 shrink-0" />
            {tr(
              '여행 일정은 나라·도시를 고르면 통화·지도·기사님 화면 언어까지 자동으로 맞춰져요.',
              'Pick a country and city for a trip and the currency, map and driver screen language follow automatically.',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          <button
            type="button"
            onClick={() => setStep('pick')}
            className="-ml-1 flex items-center gap-0.5 text-[12.5px] font-semibold text-ink-mute"
          >
            <ChevronLeft size={15} /> {tr('방식 다시 고르기', 'Choose another way')}
          </button>

          {/* ─────────────── 어디로 가시나요? (목적지) — 일정에서 가장 먼저 */}
          {destinationSection}

          {/* 일상/여행을 같은 무게로 고르게 하던 두 버튼을 없앴다(v23.25).
              기본은 약속·모임이고, 여행지·여행 날짜를 고르면 자동으로 켜진다. */}
          <label className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3 py-2.5">
            <span className="min-w-0">
              <span className="block text-[12.5px] font-bold text-ink">{tr('여행 일정', 'Trip plan')}</span>
              <span className="mt-0.5 block text-[10.5px] leading-snug text-ink-mute">
                {tr('환율·날씨·항공편·오프라인 팩을 함께 써요', 'Adds currency, weather, flights and offline pack')}
              </span>
            </span>
            <Switch
              checked={kind === 'travel'}
              onChange={(next) => changeKind(next ? 'travel' : 'daily')}
              label={tr('여행 일정', 'Trip plan')}
            />
          </label>

          <div>
            <label className="label" htmlFor="plan-title">
              {tr('제목', 'Title')}
            </label>
            <input
              id="plan-title"
              className="input"
              placeholder={
                kind === 'travel'
                  ? tr('예) 레이캬비크 3박 4일', 'e.g. 4 days in Reykjavik')
                  : tr('예) 성수동 토요일 데이트 코스', 'e.g. Saturday date in Seongsu')
              }
              value={title}
              maxLength={40}
              onChange={(e) => {
                titleTouched.current = true;
                setTitle(e.target.value);
              }}
            />
            <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto">
              {(kind === 'travel'
                ? [
                    { ko: '주말 여행', en: 'Weekend trip' },
                    { ko: '휴가', en: 'Vacation' },
                    { ko: '신혼여행', en: 'Honeymoon' },
                    { ko: '출장', en: 'Business trip' },
                  ]
                : [
                    { ko: '데이트', en: 'Date' },
                    { ko: '친구 모임', en: 'Meetup' },
                    { ko: '가족 외식', en: 'Family meal' },
                    { ko: '당일치기', en: 'Day trip' },
                  ]
              ).map((hint) => (
                <button
                  key={hint.ko}
                  type="button"
                  onClick={() => {
                    titleTouched.current = true;
                    setTitle(tr(hint.ko, hint.en));
                  }}
                  className="shrink-0 rounded-full border border-[#E5E8EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft active:bg-[#F7F8FA]"
                >
                  {tr(hint.ko, hint.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="plan-start">
                {tr('시작일', 'Start date')}
              </label>
              <input
                id="plan-start"
                type="date"
                className="input px-3"
                value={start}
                onChange={(e) => {
                  datesTouched.current = true;
                  setStart(e.target.value);
                  if (end < e.target.value) setEnd(e.target.value);
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="plan-end">
                {tr('종료일', 'End date')}
              </label>
              <input
                id="plan-end"
                type="date"
                className="input px-3"
                value={end}
                min={start}
                onChange={(e) => {
                  datesTouched.current = true;
                  setEnd(e.target.value);
                }}
              />
            </div>
          </div>

          <p className="-mt-2 flex items-center gap-1 text-[11px] font-semibold text-brand" data-testid="plan-date-summary">
            {/* v23.168 ① — '📅' 이모지는 기기 글꼴에 따라 'July 17' 처럼 고정된 달력으로 그려져 날짜와 어긋난다 → 달력 아이콘. */}
            <CalendarDays size={12} className="shrink-0" aria-hidden="true" /> {formatDay(start)}
            {end > start ? ` ~ ${formatDay(end)} · ${nightLabel(start, end)}` : ''}
          </p>

          {/* 날짜에 공휴일·긴 주말 연휴가 끼면 미리 알려 준다 — 연차를 낼지 바로 판단할 수 있게. */}
          {(() => {
            const rangeHoliday = describeRange(start, end);
            if (!rangeHoliday) return null;
            const label =
              rangeHoliday.kind === 'holiday'
                ? tr(rangeHoliday.names.join('·'), rangeHoliday.namesEn.join(' · ')) +
                  tr(' 포함', ' included') +
                  (rangeHoliday.breakDays >= 3
                    ? tr(` · ${rangeHoliday.breakDays}일 연휴`, ` · ${rangeHoliday.breakDays}-day break`)
                    : '')
                : tr(`주말 연휴 ${rangeHoliday.breakDays}일`, `${rangeHoliday.breakDays}-day weekend`);
            return (
              <p
                className="-mt-1 inline-flex w-fit items-center gap-1 rounded-full border border-[#FBD5D6] bg-[#FFF5F5] px-2.5 py-1 text-[11px] font-bold text-[#B92F2F]"
                data-testid="newplan-holiday-badge"
              >
                {rangeHoliday.kind === 'holiday' ? '🎌' : '🗓'} {label}
              </p>
            );
          })()}

          {/* ─────────────── 해외일 때만: 항공편 함께 넣기 */}
          {overseasDestination && (
            <div className="overflow-hidden rounded-2xl border border-brand/25 bg-brand-50/50" data-testid="newplan-flight-section">
              <button
                type="button"
                onClick={() => setFlightOpen((v) => !v)}
                aria-expanded={flightOpen}
                data-testid="newplan-flight-toggle"
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-bold text-brand">
                  <Plane size={14} className="shrink-0" />
                  <span className="truncate">
                    ✈️ {tr('항공편도 함께 넣기', 'Add the flight too')}{' '}
                    <span className="font-semibold text-ink-mute">({tr('선택', 'optional')})</span>
                  </span>
                </span>
                {flightOpen ? <ChevronUp size={16} className="shrink-0 text-brand" /> : <ChevronDown size={16} className="shrink-0 text-brand" />}
              </button>

              {flightOpen && (
                <div className="space-y-2 border-t border-brand/15 px-3 pb-3 pt-2.5">
                  <FlightPicker
                    date={flLeg === '귀국편' ? end : start}
                    dateLabel={flLeg === '귀국편' ? tr('귀국일', 'Return day') : tr('출국일', 'Departure day')}
                    origin={pickFrom}
                    destination={pickTo}
                    onOriginChange={setPickFrom}
                    onDestinationChange={setPickTo}
                    onPick={pickFlight}
                    onManualFill={(from, to) => {
                      // 해외 출발↔해외 도착 — 고른 공항을 그대로 채우고 편명 칸으로 넘어간다.
                      if (from) setFlDep(`${from} ${findAirport(from)?.name ?? ''}`.trim());
                      if (to) setFlArr(`${to} ${findAirport(to)?.name ?? ''}`.trim());
                      setPickFrom(from || pickFrom);
                      setPickTo(to || pickTo);
                    }}
                  />
                  <div className="flex gap-1.5">
                    <input
                      className="input flex-1 py-2 font-mono uppercase"
                      placeholder={tr('편명 (예: KE723)', 'Flight no. (e.g. KE723)')}
                      value={flCode}
                      aria-label={tr('편명', 'Flight number')}
                      data-testid="newplan-flight-code"
                      onChange={(e) => {
                        setFlCode(e.target.value);
                        setFlAirline(guessAirline(e.target.value.toUpperCase()));
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fillFlight(flCode)}
                      disabled={!flCode.trim()}
                      data-testid="newplan-flight-lookup"
                      className="shrink-0 rounded-xl bg-brand px-3 py-2 text-[12px] font-bold text-white disabled:opacity-40"
                    >
                      {tr('조회', 'Look up')}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="input px-2 py-2.5 text-[12.5px]"
                      value={flLeg}
                      aria-label={tr('구간', 'Leg')}
                      data-testid="newplan-flight-leg"
                      onChange={(e) => {
                        const next = e.target.value as '출국편' | '귀국편';
                        setFlLeg(next);
                        // 출국↔귀국이 바뀌면 조회 방향도 뒤집는다.
                        setPickFrom(pickTo);
                        setPickTo(pickFrom);
                      }}
                    >
                      <option value="출국편">{tr('출국편', 'Outbound')}</option>
                      <option value="귀국편">{tr('귀국편', 'Return')}</option>
                    </select>
                    <input
                      className="input py-2.5 text-[12.5px]"
                      placeholder={tr('항공사', 'Airline')}
                      value={flAirline}
                      aria-label={tr('항공사', 'Airline')}
                      data-testid="newplan-flight-airline"
                      onChange={(e) => setFlAirline(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <AirportField
                      value={flDep}
                      onChange={setFlDep}
                      label={tr('출발 공항', 'Departure airport')}
                      placeholder={tr('출발 공항', 'Departure airport')}
                      testid="newplan-flight-dep"
                    />
                    <input
                      type="time"
                      className="input py-2.5 text-[12.5px]"
                      value={flDepTime}
                      aria-label={tr('출발 시간', 'Departure time')}
                      data-testid="newplan-flight-dep-time"
                      onChange={(e) => setFlDepTime(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <AirportField
                      value={flArr}
                      onChange={setFlArr}
                      label={tr('도착 공항', 'Arrival airport')}
                      placeholder={tr('도착 공항', 'Arrival airport')}
                      testid="newplan-flight-arr"
                    />
                    <input
                      type="time"
                      className="input py-2.5 text-[12.5px]"
                      value={flArrTime}
                      aria-label={tr('도착 시간', 'Arrival time')}
                      data-testid="newplan-flight-arr-time"
                      onChange={(e) => setFlArrTime(e.target.value)}
                    />
                  </div>
                  <p className="text-[10.5px] leading-relaxed text-ink-mute" data-testid="newplan-flight-hint">
                    {tr(
                      '출발·도착 공항 일정이 1일차·귀국일에 시간순으로 자동으로 들어가요. 비워 두면 항공편 없이 일정만 만들어져요.',
                      'Departure and arrival airport stops are added to day 1 / return day in time order. Leave it empty to create the plan without a flight.',
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="label" htmlFor="plan-memo">
              {tr('메모', 'Note')} <span className="font-normal text-ink-faint">{tr('(선택)', '(optional)')}</span>
            </label>
            <textarea
              id="plan-memo"
              className="input min-h-[72px] resize-none"
              placeholder={tr('예약 정보, 준비물 등을 적어 두세요', 'Booking details, packing list and so on')}
              value={memo}
              maxLength={200}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>
        </div>
      )}
    </Sheet>
  );
}

