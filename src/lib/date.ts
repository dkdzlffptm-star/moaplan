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

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** b - a (일 단위) */
export function diffDays(a: string, b: string): number {
  const ms = parseISO(b).getTime() - parseISO(a).getTime();
  return Math.round(ms / 86400000);
}

export function dayCount(start: string, end: string): number {
  return Math.max(1, diffDays(start, end) + 1);
}

export function dday(
  start: string,
  end: string,
  timeZone?: string | null,
  now: Date = new Date(),
): { label: string; tone: 'upcoming' | 'today' | 'ongoing' | 'past' } {
  const today = todayISO(timeZone, now);
  const toStart = diffDays(today, start);
  const toEnd = diffDays(today, end);
  if (toEnd < 0) return { label: t('plan.past'), tone: 'past' };
  if (toStart > 0) return { label: t('plan.dday', { n: toStart }), tone: 'upcoming' };
  if (toStart === 0) return { label: t('plan.today'), tone: 'today' };
  return { label: t('plan.ongoing', { n: Math.abs(toStart) + 1 }), tone: 'ongoing' };
}

export function formatDay(iso: string): string {
  const d = parseISO(iso);
  if (getLang() === 'en') return `${MONTHS_EN[d.getMonth()]} ${d.getDate()} (${weekday(d)})`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${weekday(d)})`;
}

export function formatShort(iso: string): string {
  const d = parseISO(iso);
  if (getLang() === 'en') return `${MONTHS_EN[d.getMonth()]} ${d.getDate()} (${weekday(d)})`;
  return `${d.getMonth() + 1}.${d.getDate()} (${weekday(d)})`;
}

export function formatRange(start: string, end: string): string {
  const nights = Math.max(0, diffDays(start, end));
  if (nights === 0) return `${formatShort(start)} · ${t('plan.sameDay')}`;
  const base = `${formatShort(start)} ~ ${formatShort(end)}`;
  if (nights === 0) return `${base} · ${t('plan.sameDay')}`;
  return `${base} · ${t('plan.nights', { nights, days: nights + 1 })}`;
}

export function nightLabel(start: string, end: string): string {
  const nights = Math.max(0, diffDays(start, end));
  return nights === 0 ? t('plan.sameDay') : t('plan.nights', { nights, days: nights + 1 });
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
