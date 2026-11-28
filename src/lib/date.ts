const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISODate(new Date());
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

export function dday(start: string, end: string): { label: string; tone: 'upcoming' | 'today' | 'ongoing' | 'past' } {
  const today = todayISO();
  const toStart = diffDays(today, start);
  const toEnd = diffDays(today, end);
  if (toEnd < 0) return { label: '종료', tone: 'past' };
  if (toStart > 0) return { label: `D-${toStart}`, tone: 'upcoming' };
  if (toStart === 0) return { label: 'D-Day', tone: 'today' };
  return { label: `여행 ${Math.abs(toStart) + 1}일차`, tone: 'ongoing' };
}

export function formatDay(iso: string): string {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

export function formatShort(iso: string): string {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}.${d.getDate()} (${WEEKDAYS[d.getDay()]})`;
}

export function formatRange(start: string, end: string): string {
  const nights = Math.max(0, diffDays(start, end));
  const base = `${formatShort(start)} ~ ${formatShort(end)}`;
  if (nights === 0) return `${base} · 당일`;
  return `${base} · ${nights}박 ${nights + 1}일`;
}

export function nightLabel(start: string, end: string): string {
  const nights = Math.max(0, diffDays(start, end));
  return nights === 0 ? '당일치기' : `${nights}박 ${nights + 1}일`;
}

export function monthDayLabel(iso: string): string {
  const d = parseISO(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
