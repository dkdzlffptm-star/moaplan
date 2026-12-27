import { getLang, t } from './i18n';

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function weekday(d: Date): string {
  return getLang() === 'en' ? WEEKDAYS_EN[d.getDay()] : WEEKDAYS_KO[d.getDay()];
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 오늘 날짜(YYYY-MM-DD).
 * timeZone 을 주면 그 여행지의 현지 날짜다 — 기기가 한국이어도 파리의 '오늘'을 쓴다.
 * (서머타임은 Intl 이 날짜별로 알아서 계산한다.)
 */
export function todayISO(timeZone?: string | null, now: Date = new Date()): string {
  if (!timeZone) return toISODate(now);
  try {
    const parts: Record<string, string> = {};
    for (const part of new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    }
    return `${parts.year}-${parts.month}-${parts.day}`;
  } catch {
    return toISODate(now);
  }
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * 'YYYY-MM-DD' 형식이면서 실제 달력에 있는 날짜인가.
 * 빈 문자열·'not-a-date' 같은 손상된 값이 1900년으로 해석되어
 * 화면에 '종료'·'NaN.NaN'으로 보이던 문제를 막는다(v23.7).
 */
export function isISODate(iso?: string | null): boolean {
  const text = (iso ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  return !Number.isNaN(parseISO(text).getTime());
}

export function addDays(iso: string, days: number): string {
  // 날짜가 비었거나 깨진 일정(부분 손상 백업·구버전 데이터)에서 '1900-01-02' 같은
  // 유령 날짜가 생기지 않도록 오늘을 기준으로 센다(v23.14).
  const base = isISODate(iso) ? iso : todayISO();
  const d = parseISO(base);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** b - a (일 단위) */
export function diffDays(a: string, b: string): number {
  const ms = parseISO(b).getTime() - parseISO(a).getTime();
  return Math.round(ms / 86400000);
}

export function dayCount(start: string, end: string): number {
  // 깨진 날짜는 '하루'로 본다 — NaN 일차 탭·'Day NaN' 문구를 만들지 않는다(v23.14).
  if (!isISODate(start) || !isISODate(end)) return 1;
  return Math.max(1, diffDays(start, end) + 1);
}

export function dday(
  start: string,
  end: string,
  timeZone?: string | null,
  now: Date = new Date(),
): { label: string; tone: 'upcoming' | 'today' | 'ongoing' | 'past' } {
  const today = todayISO(timeZone, now);
  // 날짜가 비었거나 깨진 일정(공유 스냅샷·백업 복원)은 '종료'로 잘못 보이지 않게 오늘로 본다.
  const startISO = isISODate(start) ? start : today;
  const endISO = isISODate(end) ? end : startISO;
  const toStart = diffDays(today, startISO);
  const toEnd = diffDays(today, endISO);
  if (toEnd < 0) return { label: t('plan.past'), tone: 'past' };
  if (toStart > 0) return { label: t('plan.dday', { n: toStart }), tone: 'upcoming' };
  if (toStart === 0) return { label: t('plan.today'), tone: 'today' };
  return { label: t('plan.ongoing', { n: Math.abs(toStart) + 1 }), tone: 'ongoing' };
}

export function formatDay(iso: string): string {
  if (!isISODate(iso)) return iso || (getLang() === 'en' ? 'Date TBD' : '날짜 미정');
  const d = parseISO(iso);
  if (getLang() === 'en') return `${MONTHS_EN[d.getMonth()]} ${d.getDate()} (${weekday(d)})`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${weekday(d)})`;
}

export function formatShort(iso: string): string {
  if (!isISODate(iso)) return iso || (getLang() === 'en' ? 'Date TBD' : '날짜 미정');
  const d = parseISO(iso);
  if (getLang() === 'en') return `${MONTHS_EN[d.getMonth()]} ${d.getDate()} (${weekday(d)})`;
  return `${d.getMonth() + 1}.${d.getDate()} (${weekday(d)})`;
}

export function formatRange(start: string, end: string): string {
  // 날짜가 깨진 일정은 'NaN.NaN · NaN박' 대신 있는 값만 보여 준다.
  if (!isISODate(start) || !isISODate(end)) {
    const parts = [start, end].filter((value) => Boolean(value && value.trim()));
    return parts.length > 0 ? parts.join(' ~ ') : getLang() === 'en' ? 'Date TBD' : '날짜 미정';
  }
  const nights = Math.max(0, diffDays(start, end));
  if (nights === 0) return `${formatShort(start)} · ${t('plan.sameDay')}`;
  const base = `${formatShort(start)} ~ ${formatShort(end)}`;
  return `${base} · ${t('plan.nights', { nights, days: nights + 1 })}`;
}

/**
 * v23.145 ① — 일정 날짜 줄의 공용 규칙(홈 v23.144 → 전 화면 통일).
 *
 * 하루짜리(당일) 일정은 같은 화면의 칩이 이미 '모임·당일' 이라고 말하므로 날짜 줄에서 '· 당일' 꼬리를
 * 걷고 날짜만 보여 준다(1.2 (토)). 여행(kind='travel')은 칩이 '여행'이라 하루짜리라도 '· 당일'이
 * 기간 정보를 대신 지고, 기간 일정은 '1.17 (일) ~ 1.19 (화) · 2박 3일' 그대로다.
 * 홈 카드·히어로가 쓰던 규칙을 상세 헤더(03)·공유·보관함·가져오기·리포트까지 같은 함수로 맞춘다.
 */
export function planDateLine(plan: { kind?: string | null; start_date: string; end_date: string }): string {
  if (plan.kind !== 'travel' && plan.start_date === plan.end_date) return formatShort(plan.start_date);
  return formatRange(plan.start_date, plan.end_date);
}

export function nightLabel(start: string, end: string): string {
  const nights = Math.max(0, diffDays(start, end));
  if (nights === 0) return t('plan.sameDay');
  // '1 nights'가 되지 않게 EN은 단수를 따로 쓴다(v23.12).
  if (getLang() === 'en') return nights === 1 ? '1 night · 2 days' : `${nights} nights · ${nights + 1} days`;
  return t('plan.nights', { nights, days: nights + 1 });
}

export function monthDayLabel(iso: string): string {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** Date → 로컬 기준 YYYY-MM-DD (toISOString 은 UTC라 한국 밤 시간대에 하루 밀린다). */
export function localISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
