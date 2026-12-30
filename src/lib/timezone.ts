/**
 * 여행지 현지 시간대(Timezone).
 *
 * 일정에 적는 `14:00` 은 기기 시간이 아니라 **여행지 현지 시각**이다.
 * 기기가 한국(KST)에 있어도 파리 일정의 오늘 날짜·현재 시각·지금 진행 항목은
 * 파리 시간으로 판정해야 한다. 서머타임(DST)은 `Intl` 이 날짜마다 알아서 계산한다.
 *
 * - 목적지 시간대: `data/destinations.ts` 의 `tz` (도시별) → 나라 기본 시간대 → 한국
 * - 공항 시간대: `lib/airports.ts` 의 `tz` (항공편 출발·도착 판정)
 */
import { DESTINATIONS, findDestination, type TripDestination } from '../data/destinations';
import { countryByName } from '../data/countries';
import { addDays, diffDays, parseISO } from './date';
import { dataText, getLang } from './i18n';

/** 앱의 기준 시간대 — 사용자의 집(한국). */
export const HOME_TIMEZONE = 'Asia/Seoul';

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 'YYYY-MM-DD' 현지 날짜 */
  date: string;
  /** 'HH:MM' 현지 시각 (분 단위) */
  time: string;
  /** 자정부터 지난 분 */
  minutes: number;
  /** 0=일 … 6=토 */
  weekday: number;
}

const partsFormatter = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let fmt = partsFormatter.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatter.set(tz, fmt);
  }
  return fmt;
}

const offsetFormatter = new Map<string, Intl.DateTimeFormat>();

function offsetFormatterFor(tz: string): Intl.DateTimeFormat {
  let fmt = offsetFormatter.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' });
    offsetFormatter.set(tz, fmt);
  }
  return fmt;
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** 한 순간(instant)을 특정 시간대의 달력 값으로 읽는다. */
export function zonedParts(instant: Date | number, tz: string): ZonedParts {
  const zone = isValidTimeZone(tz) ? tz : HOME_TIMEZONE;
  const d = typeof instant === 'number' ? new Date(instant) : instant;
  const raw: Record<string, string> = {};
  for (const part of formatter(zone).formatToParts(d)) {
    if (part.type !== 'literal') raw[part.type] = part.value;
  }
  let hour = Number(raw.hour ?? 0);
  // 일부 엔진은 자정을 24시로 준다 — 달력 값으로는 0시다.
  if (hour === 24) hour = 0;
  const minute = Number(raw.minute ?? 0);
  const year = Number(raw.year ?? 1970);
  const month = Number(raw.month ?? 1);
  const day = Number(raw.day ?? 1);
  return {
    year,
    month,
    day,
    hour,
    minute,
    date: `${year}-${`${month}`.padStart(2, '0')}-${`${day}`.padStart(2, '0')}`,
    time: `${`${hour}`.padStart(2, '0')}:${`${minute}`.padStart(2, '0')}`,
    minutes: hour * 60 + minute,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  };
}

export function zonedDateISO(instant: Date | number, tz: string): string {
  return zonedParts(instant, tz).date;
}

export function zonedTimeHHMM(instant: Date | number, tz: string): string {
  return zonedParts(instant, tz).time;
}

export function zonedMinutes(instant: Date | number, tz: string): number {
  return zonedParts(instant, tz).minutes;
}

/** 그 순간에 그 시간대가 UTC 보다 몇 분 앞서는지 (서머타임 포함). */
export function offsetMinutesAt(tz: string, instant: Date | number = new Date()): number {
  const zone = isValidTimeZone(tz) ? tz : HOME_TIMEZONE;
  const d = typeof instant === 'number' ? new Date(instant) : instant;
  const name = offsetFormatterFor(zone)
    .formatToParts(d)
    .find((part) => part.type === 'timeZoneName')?.value;
  if (!name) return 0;
  if (name === 'GMT' || name === 'UTC') return 0;
  const match = name.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  return sign * (hours * 60 + minutes);
}

/** 'UTC+9' · 'UTC+1' · 'UTC-4' · 'UTC+5:30' — 시차를 한눈에. */
export function utcOffsetLabel(tz: string, instant: Date | number = new Date()): string {
  const total = offsetMinutesAt(tz, instant);
  const sign = total < 0 ? '-' : '+';
  const abs = Math.abs(total);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `UTC${sign}${hours}${minutes ? `:${`${minutes}`.padStart(2, '0')}` : ''}`;
}

/** 두 시간대의 시차(분) — 여행지가 기준보다 앞서면 양수. */
export function offsetDiffMinutes(tz: string, base = HOME_TIMEZONE, instant: Date | number = new Date()): number {
  return offsetMinutesAt(tz, instant) - offsetMinutesAt(base, instant);
}

/**
 * '한국보다 8시간 느림' 처럼 사람이 읽는 시차.
 * 서머타임이면 7시간으로 자동으로 바뀐다.
 */
export function offsetDiffLabel(tz: string, lang: 'ko' | 'en' = 'ko', instant: Date | number = new Date()): string {
  const diff = offsetDiffMinutes(tz, HOME_TIMEZONE, instant);
  const abs = Math.abs(diff);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const amount = minutes ? (lang === 'ko' ? `${hours}시간 ${minutes}분` : `${hours}h ${minutes}m`) : lang === 'ko' ? `${hours}시간` : `${hours}h`;
  if (diff === 0) return lang === 'ko' ? '한국과 같은 시간' : 'Same time as Korea';
  if (lang === 'ko') return diff > 0 ? `한국보다 ${amount} 빠름` : `한국보다 ${amount} 느림`;
  return diff > 0 ? `${amount} ahead of Korea` : `${amount} behind Korea`;
}

/**
 * 현지 날짜·시각(YYYY-MM-DD HH:MM)을 그 시간대의 실제 순간(instant)으로 바꾼다.
 * 서머타임 전환일의 존재하지 않는 시각은 그 시간대가 해석하는 가장 가까운 시각이 된다.
 */
export function zonedDateTimeToInstant(dateISO: string, timeHHMM: string, tz: string): Date {
  const [year, month, day] = dateISO.split('-').map(Number);
  const [hour, minute] = (timeHHMM || '00:00').split(':').map(Number);
  const utcGuess = Date.UTC(year, (month || 1) - 1, day || 1, hour || 0, minute || 0, 0, 0);
  let offset = offsetMinutesAt(tz, utcGuess);
  let ts = utcGuess - offset * 60_000;
  const second = offsetMinutesAt(tz, ts);
  if (second !== offset) {
    offset = second;
    ts = utcGuess - offset * 60_000;
  }
  return new Date(ts);
}

export function localTodayISO(tz = HOME_TIMEZONE, now: Date | number = new Date()): string {
  return zonedDateISO(now, tz);
}

export function localTimeHHMM(tz = HOME_TIMEZONE, now: Date | number = new Date()): string {
  return zonedTimeHHMM(now, tz);
}

export function localWeekday(dateISO: string): number {
  return parseISO(dateISO).getDay();
}

/** 나라 이름만으로 찾을 때 쓰는 기본 시간대 — 사전에 없는 도시의 마지막 안전망. */
const COUNTRY_TIMEZONES: { keys: string[]; tz: string }[] = [
  { keys: ['대한민국', '한국', 'southkorea', 'korea', 'kr'], tz: 'Asia/Seoul' },
  { keys: ['일본', 'japan', 'jp'], tz: 'Asia/Tokyo' },
  { keys: ['베트남', 'vietnam', 'vn'], tz: 'Asia/Ho_Chi_Minh' },
  { keys: ['태국', 'thailand', 'th'], tz: 'Asia/Bangkok' },
  { keys: ['대만', 'taiwan', 'tw'], tz: 'Asia/Taipei' },
  { keys: ['홍콩', 'hongkong', 'hk'], tz: 'Asia/Hong_Kong' },
  { keys: ['마카오', 'macau', 'macao', 'mo'], tz: 'Asia/Macau' },
  { keys: ['중국', 'china', 'cn'], tz: 'Asia/Shanghai' },
  { keys: ['싱가포르', 'singapore', 'sg'], tz: 'Asia/Singapore' },
  { keys: ['인도네시아', 'indonesia', 'id'], tz: 'Asia/Jakarta' },
  { keys: ['말레이시아', 'malaysia', 'my'], tz: 'Asia/Kuala_Lumpur' },
  { keys: ['필리핀', 'philippines', 'ph'], tz: 'Asia/Manila' },
  { keys: ['인도', 'india', 'in'], tz: 'Asia/Kolkata' },
  { keys: ['미국', 'usa', 'unitedstates', 'us'], tz: 'America/New_York' },
  { keys: ['캐나다', 'canada', 'ca'], tz: 'America/Toronto' },
  { keys: ['멕시코', 'mexico', 'mx'], tz: 'America/Mexico_City' },
  { keys: ['브라질', 'brazil', 'br'], tz: 'America/Sao_Paulo' },
  { keys: ['호주', 'australia', 'au'], tz: 'Australia/Sydney' },
  { keys: ['뉴질랜드', 'newzealand', 'nz'], tz: 'Pacific/Auckland' },
  { keys: ['프랑스', 'france', 'fr'], tz: 'Europe/Paris' },
  { keys: ['영국', 'unitedkingdom', 'uk', 'england', 'gb'], tz: 'Europe/London' },
  { keys: ['이탈리아', 'italy', 'it'], tz: 'Europe/Rome' },
  { keys: ['스페인', 'spain', 'es'], tz: 'Europe/Madrid' },
  { keys: ['독일', 'germany', 'de'], tz: 'Europe/Berlin' },
  { keys: ['튀르키예', '터키', 'turkiye', 'turkey', 'tr'], tz: 'Europe/Istanbul' },
  { keys: ['아랍에미리트', 'uae', 'unitedarabemirates', 'ae'], tz: 'Asia/Dubai' },
  { keys: ['체코', 'czechia', 'czech', 'cz'], tz: 'Europe/Prague' },
  { keys: ['오스트리아', 'austria', 'at'], tz: 'Europe/Vienna' },
  { keys: ['네덜란드', 'netherlands', 'nl'], tz: 'Europe/Amsterdam' },
  { keys: ['포르투갈', 'portugal', 'pt'], tz: 'Europe/Lisbon' },
  { keys: ['그리스', 'greece', 'gr'], tz: 'Europe/Athens' },
  { keys: ['벨기에', 'belgium', 'be'], tz: 'Europe/Brussels' },
  { keys: ['스위스', 'switzerland', 'ch'], tz: 'Europe/Zurich' },
  { keys: ['폴란드', 'poland', 'pl'], tz: 'Europe/Warsaw' },
  { keys: ['헝가리', 'hungary', 'hu'], tz: 'Europe/Budapest' },
  { keys: ['덴마크', 'denmark', 'dk'], tz: 'Europe/Copenhagen' },
  { keys: ['스웨덴', 'sweden', 'se'], tz: 'Europe/Stockholm' },
  { keys: ['노르웨이', 'norway', 'no'], tz: 'Europe/Oslo' },
  { keys: ['핀란드', 'finland', 'fi'], tz: 'Europe/Helsinki' },
  { keys: ['러시아', 'russia', 'ru'], tz: 'Europe/Moscow' },
  { keys: ['쿠바', 'cuba', 'cu'], tz: 'America/Havana' },
  { keys: ['이집트', 'egypt', 'eg'], tz: 'Africa/Cairo' },
  { keys: ['크로아티아', 'croatia', 'hr'], tz: 'Europe/Zagreb' },
];

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\s+/g, '');

/** 목적지 문자열의 시간대.
 * 도시 사전 → 사용자가 고른 전 세계 도시(기기 기억) → 나라 기본 시간대 → null(모르면 기기/한국 기준).
 */
export function timezoneForDestination(destination?: string | null): string | null {
  const raw = (destination ?? '').trim();
  if (!raw) return null;
  const known = findDestination(raw);
  if (known?.tz && isValidTimeZone(known.tz)) return known.tz;
  const hay = normalize(raw);
  for (const row of COUNTRY_TIMEZONES) {
    if (row.keys.some((key) => hay.includes(normalize(key)))) return row.tz;
  }
  // 사전에 없는 나라 이름 — 나라 표(전 세계 239개국)에서 마지막으로 찾는다.
  const country = countryByName(raw);
  if (country && isValidTimeZone(country.tz)) return country.tz;
  return null;
}

/** 일정의 목적지 정보에서 **표시용 영문 이름**만 뽑는 데 쓰는 최소 필드. */
export interface DestinationNameMeta {
  city?: string | null;
  cityEn?: string | null;
  country?: string | null;
  countryEn?: string | null;
  cc?: string | null;
}

/**
 * 목적지 표시 이름 — '프랑스 파리' → '파리' (배지 문구용).
 *
 * EN 화면에서는 **저장값을 건드리지 않고 표시만** 영문으로 바꿔 준다(v23.11):
 *   일정에 저장된 `destination_meta.cityEn` → 사전(`findDestination`)의 cityEn → 한국어.
 * meta 가 없는 옛 일정·옛 공유 링크에서도 사전 조회로 영문 도시명이 나온다.
 */
export function destinationCityLabel(destination?: string | null, meta?: DestinationNameMeta | null): string {
  const raw = (destination ?? '').trim();
  if (!raw) return '';
  if (getLang() === 'en') {
    const metaEn = (meta?.cityEn ?? '').trim();
    if (metaEn) return metaEn;
    const knownEn: TripDestination | null = findDestination(raw);
    if (knownEn?.cityEn?.trim()) return knownEn.cityEn;
  }
  const known: TripDestination | null = findDestination(raw);
  if (known) return known.city;
  const words = raw.split(/\s+/).filter(Boolean);
  return words[words.length - 1] ?? raw;
}

/**
 * 일정 헤더·홈 카드·공유 화면의 목적지 줄 표기.
 *
 * 한국어 화면은 저장값 그대로('일본 오사카'), EN 화면은 'Osaka, Japan' 처럼
 * 도시를 먼저 쓴다(저장값은 그대로 — 기존 데이터·공유 링크 호환).
 * 국내 일정은 도시명만 쓴다(저장값이 '제주'처럼 도시 하나뿐).
 */
export function planDestinationLabel(
  plan?: { destination?: string | null; destination_meta?: DestinationNameMeta | null } | null,
): string {
  const raw = (plan?.destination ?? '').trim();
  if (!raw) return '';
  /* v23.172 ④ — 한국어 화면도 나라 접두어를 다듬어 도시명만 쓴다('일본 오사카' → '오사카').
     홈 카드(00-home·04d 의 '오사카')와 새 일정 카드(04b 의 '일본 오사카')가 섞여 보이던 것을 맞춘다
     (Gemini: 오사카/일본 오사카 접두어 정규화). 사전에 없거나 나라 전체(국가 단위)면 저장값 그대로. */
  if (getLang() !== 'en') {
    const knownKo = findDestination(raw);
    /* v23.172 교차리뷰 반영 — 부분 일치로 사용자가 적은 다른 지명이 바뀌지 않도록,
       저장값이 사전의 공식 라벨('일본 오사카' = label · country + ' ' + city)과 정확히 같을 때만 도시명으로 다듬는다. */
    if (knownKo && knownKo.city && !knownKo.countryLevel && knownKo.city !== raw && (raw === knownKo.label || raw === `${knownKo.country} ${knownKo.city}`)) return knownKo.city;
    return raw;
  }
  const meta = plan?.destination_meta ?? null;
  const known = findDestination(raw);
  const cityEn = (meta?.cityEn ?? '').trim() || known?.cityEn?.trim() || '';
  const countryEn = (meta?.countryEn ?? '').trim() || known?.countryEn?.trim() || '';
  if (!cityEn) return dataText(raw);
  const domestic = meta
    ? (meta.cc ?? '').toUpperCase() === 'KR' || countryEn === 'South Korea'
    : known
      ? known.scope === 'domestic'
      : false;
  if (domestic || !countryEn || countryEn === cityEn) return cityEn;
  return `${cityEn}, ${countryEn}`;
}

export interface PlanLike {
  destination?: string | null;
  kind?: string | null;
  /** 전 세계 검색으로 고른 도시의 확정 시간대 — 문자열보다 정확하다 */
  destination_meta?: { tz?: string | null } | null;
}

/**
 * 일정의 현지 시간대.
 * 일정에 저장된 확정 시간대(`destination_meta.tz`) → 그 도시의 시간대 → 한국 시간.
 */
export function planTimezone(plan?: PlanLike | null): string {
  const saved = plan?.destination_meta?.tz;
  if (isValidTimeZone(saved ?? undefined)) return saved as string;
  const tz = timezoneForDestination(plan?.destination);
  if (tz) return tz;
  return HOME_TIMEZONE;
}

/** 해외(현지 시간이 한국과 다를 수 있는) 일정인지 — 배지 노출 판단. */
export function isOverseasPlan(plan?: PlanLike | null): boolean {
  const tz = planTimezone(plan);
  return tz !== HOME_TIMEZONE;
}

/** 그 일정에서 오늘의 일차(1부터). 기간 밖이면 null. */
export function planTodayDayIndex(plan: { start_date: string; end_date: string; destination?: string | null }, now: Date | number = new Date()): number | null {
  const tz = planTimezone(plan);
  const today = localTodayISO(tz, now);
  if (today < plan.start_date || today > plan.end_date) return null;
  return diffDays(plan.start_date, today) + 1;
}

/** Day N 의 현지 날짜. */
export function planDayDate(startDate: string, dayIndex: number): string {
  return addDays(startDate, Math.max(0, dayIndex - 1));
}

/** '2시간 30분' · '45분' — 비행시간·시차 표기. */
export function formatMinutes(minutes: number, lang: 'ko' | 'en' = 'ko'): string {
  // 손상된 데이터(NaN·Infinity)가 'NaN분'으로 보이지 않게 0으로 둔다(v23.7).
  const total = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (lang === 'en') return [hours ? `${hours}h` : '', mins ? `${mins}m` : ''].filter(Boolean).join(' ') || '0m';
  if (!hours) return `${mins}분`;
  return mins ? `${hours}시간 ${mins}분` : `${hours}시간`;
}

/** '1시간 50분'·'2h 25m'·'직항' → 분. 시간 정보가 없으면 null. */
export function parseDurationMinutes(text?: string | null): number | null {
  const raw = (text ?? '').trim();
  if (!raw) return null;
  const hours = raw.match(/(\d+)\s*(?:시간|hours?|hrs?|h(?![a-z]))/i);
  const minutes = raw.match(/(\d+)\s*(?:분|minutes?|mins?|m(?![a-z]))/i);
  if (!hours && !minutes) return null;
  return Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0);
}

/** 모든 목적지에 시간대가 채워져 있는지 (단위 테스트·회귀용). */
export function destinationsWithoutTimezone(): string[] {
  return DESTINATIONS.filter((dest) => !isValidTimeZone(dest.tz)).map((dest) => dest.id);
}
