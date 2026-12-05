/**
 * 한국 공휴일 (2025~2028) — 관공서의 공휴일에 관한 규정 기준.
 *
 * 출처: 우주항공청 월력요항(2025·2026·2027년)과 한국천문연구원 달력자료(2028년 잠정),
 *       인사혁신처 공휴일 고시. 2026년 4월 개정으로 노동절(5/1)과 제헌절(7/17)이
 *       관공서 공휴일이 되었고, 2026년부터 적용됐다.
 *
 * - 설날·추석 연휴는 일요일과 겹칠 때만 대체공휴일이 생긴다(토요일은 해당 없음).
 * - 삼일절·노동절·어린이날·부처님오신날·제헌절·광복절·개천절·한글날·성탄절은
 *   토·일요일이나 다른 공휴일과 겹치면 그다음 첫 평일이 대체공휴일이다.
 * - 신정(1/1)과 현충일(6/6)은 주말과 겹쳐도 대체공휴일이 없다.
 * - 선거일은 공직선거법에 따른 공휴일이고, 임시공휴일은 정부가 따로 지정한 날이다.
 *
 * 일정 화면에서는 '쉬는 날(주말 포함)'을 세어 연휴 길이를 보여 주므로,
 * 공휴일 데이터에는 근로자의 날처럼 관공서 공휴일은 아니지만 사업장이 쉬는 날도
 * kind: 'workplace' 로 표시해 둔다(2025년 5/1).
 */
import { addDays, diffDays, parseISO } from '../lib/date';

export type HolidayKind = 'holiday' | 'substitute' | 'election' | 'temporary' | 'workplace';

export interface KrHoliday {
  /** YYYY-MM-DD */
  date: string;
  /** 화면·툴팁에 쓰는 정식 이름 ('성탄절 대체공휴일') */
  name: string;
  en: string;
  /** Day 칩처럼 좁은 곳에 넣는 짧은 이름 ('대체휴일') */
  short: string;
  shortEn: string;
  /** 대체공휴일이면 원래 공휴일 이름 ('성탄절') — 기간 안내에서 묶을 때 쓴다 */
  base: string;
  baseEn: string;
  kind: HolidayKind;
}

type Row = [date: string, name: string, en: string, short: string, shortEn: string, kind: HolidayKind, base?: string, baseEn?: string];

const ROWS: Row[] = [
  // ─────────────────────────────── 2025
  ['2025-01-01', '신정', "New Year's Day", '신정', 'New Year', 'holiday'],
  ['2025-01-27', '임시공휴일(설 연휴)', 'Temporary holiday', '임시휴일', 'Temporary', 'temporary', '임시공휴일', 'Temporary holiday'],
  ['2025-01-28', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2025-01-29', '설날', 'Seollal', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2025-01-30', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2025-03-01', '삼일절', 'Independence Movement Day', '삼일절', 'Mar 1', 'holiday'],
  ['2025-03-03', '삼일절 대체공휴일', 'Substitute holiday (Mar 1)', '대체휴일', 'Substitute', 'substitute', '삼일절', 'Mar 1'],
  ['2025-05-01', '근로자의 날', "Workers' Day", '근로자의 날', "Workers' Day", 'workplace'],
  ['2025-05-05', '어린이날', "Children's Day", '어린이날', "Children's", 'holiday'],
  ['2025-05-05', '부처님오신날', "Buddha's Birthday", '부처님오신날', "Buddha's", 'holiday'],
  ['2025-05-06', '어린이날·부처님오신날 대체공휴일', 'Substitute holiday (May 5)', '대체휴일', 'Substitute', 'substitute', '어린이날·부처님오신날', "Children's Day / Buddha's Birthday"],
  ['2025-06-03', '대통령선거일', 'Presidential election', '선거일', 'Election', 'election'],
  ['2025-06-06', '현충일', 'Memorial Day', '현충일', 'Memorial', 'holiday'],
  ['2025-08-15', '광복절', 'Liberation Day', '광복절', 'Liberation', 'holiday'],
  ['2025-10-03', '개천절', 'National Foundation Day', '개천절', 'Foundation', 'holiday'],
  ['2025-10-05', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2025-10-06', '추석', 'Chuseok', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2025-10-07', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2025-10-08', '추석 대체공휴일', 'Substitute holiday (Chuseok)', '대체휴일', 'Substitute', 'substitute', '추석', 'Chuseok'],
  ['2025-10-09', '한글날', 'Hangeul Day', '한글날', 'Hangeul', 'holiday'],
  ['2025-12-25', '성탄절', 'Christmas Day', '성탄절', 'Christmas', 'holiday'],

  // ─────────────────────────────── 2026
  ['2026-01-01', '신정', "New Year's Day", '신정', 'New Year', 'holiday'],
  ['2026-02-16', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2026-02-17', '설날', 'Seollal', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2026-02-18', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2026-03-01', '삼일절', 'Independence Movement Day', '삼일절', 'Mar 1', 'holiday'],
  ['2026-03-02', '삼일절 대체공휴일', 'Substitute holiday (Mar 1)', '대체휴일', 'Substitute', 'substitute', '삼일절', 'Mar 1'],
  ['2026-05-01', '노동절', 'Labour Day', '노동절', 'Labour', 'holiday'],
  ['2026-05-05', '어린이날', "Children's Day", '어린이날', "Children's", 'holiday'],
  ['2026-05-24', '부처님오신날', "Buddha's Birthday", '부처님오신날', "Buddha's", 'holiday'],
  ['2026-05-25', '부처님오신날 대체공휴일', "Substitute holiday (Buddha's Birthday)", '대체휴일', 'Substitute', 'substitute', '부처님오신날', "Buddha's Birthday"],
  ['2026-06-03', '지방선거일', 'Local election', '선거일', 'Election', 'election'],
  ['2026-06-06', '현충일', 'Memorial Day', '현충일', 'Memorial', 'holiday'],
  ['2026-07-17', '제헌절', 'Constitution Day', '제헌절', 'Constitution', 'holiday'],
  ['2026-08-15', '광복절', 'Liberation Day', '광복절', 'Liberation', 'holiday'],
  ['2026-08-17', '광복절 대체공휴일', 'Substitute holiday (Liberation Day)', '대체휴일', 'Substitute', 'substitute', '광복절', 'Liberation'],
  ['2026-09-24', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2026-09-25', '추석', 'Chuseok', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2026-09-26', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2026-10-03', '개천절', 'National Foundation Day', '개천절', 'Foundation', 'holiday'],
  ['2026-10-05', '개천절 대체공휴일', 'Substitute holiday (Foundation Day)', '대체휴일', 'Substitute', 'substitute', '개천절', 'Foundation'],
  ['2026-10-09', '한글날', 'Hangeul Day', '한글날', 'Hangeul', 'holiday'],
  ['2026-12-25', '성탄절', 'Christmas Day', '성탄절', 'Christmas', 'holiday'],

  // ─────────────────────────────── 2027
  ['2027-01-01', '신정', "New Year's Day", '신정', 'New Year', 'holiday'],
  ['2027-02-06', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2027-02-07', '설날', 'Seollal', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2027-02-08', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2027-02-09', '설날 대체공휴일', 'Substitute holiday (Seollal)', '대체휴일', 'Substitute', 'substitute', '설날', 'Seollal'],
  ['2027-03-01', '삼일절', 'Independence Movement Day', '삼일절', 'Mar 1', 'holiday'],
  ['2027-05-01', '노동절', 'Labour Day', '노동절', 'Labour', 'holiday'],
  ['2027-05-03', '노동절 대체공휴일', 'Substitute holiday (Labour Day)', '대체휴일', 'Substitute', 'substitute', '노동절', 'Labour'],
  ['2027-05-05', '어린이날', "Children's Day", '어린이날', "Children's", 'holiday'],
  ['2027-05-13', '부처님오신날', "Buddha's Birthday", '부처님오신날', "Buddha's", 'holiday'],
  ['2027-06-06', '현충일', 'Memorial Day', '현충일', 'Memorial', 'holiday'],
  ['2027-07-17', '제헌절', 'Constitution Day', '제헌절', 'Constitution', 'holiday'],
  ['2027-07-19', '제헌절 대체공휴일', 'Substitute holiday (Constitution Day)', '대체휴일', 'Substitute', 'substitute', '제헌절', 'Constitution'],
  ['2027-08-15', '광복절', 'Liberation Day', '광복절', 'Liberation', 'holiday'],
  ['2027-08-16', '광복절 대체공휴일', 'Substitute holiday (Liberation Day)', '대체휴일', 'Substitute', 'substitute', '광복절', 'Liberation'],
  ['2027-09-14', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2027-09-15', '추석', 'Chuseok', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2027-09-16', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2027-10-03', '개천절', 'National Foundation Day', '개천절', 'Foundation', 'holiday'],
  ['2027-10-04', '개천절 대체공휴일', 'Substitute holiday (Foundation Day)', '대체휴일', 'Substitute', 'substitute', '개천절', 'Foundation'],
  ['2027-10-09', '한글날', 'Hangeul Day', '한글날', 'Hangeul', 'holiday'],
  ['2027-10-11', '한글날 대체공휴일', 'Substitute holiday (Hangeul Day)', '대체휴일', 'Substitute', 'substitute', '한글날', 'Hangeul'],
  ['2027-12-25', '성탄절', 'Christmas Day', '성탄절', 'Christmas', 'holiday'],
  ['2027-12-27', '성탄절 대체공휴일', 'Substitute holiday (Christmas Day)', '대체휴일', 'Substitute', 'substitute', '성탄절', 'Christmas'],

  // ─────────────────────────────── 2028 (월력요항 발표 전 잠정)
  ['2028-01-01', '신정', "New Year's Day", '신정', 'New Year', 'holiday'],
  ['2028-01-26', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2028-01-27', '설날', 'Seollal', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2028-01-28', '설날 연휴', 'Seollal holiday', '설날', 'Seollal', 'holiday', '설날', 'Seollal'],
  ['2028-03-01', '삼일절', 'Independence Movement Day', '삼일절', 'Mar 1', 'holiday'],
  ['2028-04-12', '국회의원선거일', 'National Assembly election', '선거일', 'Election', 'election'],
  ['2028-05-01', '노동절', 'Labour Day', '노동절', 'Labour', 'holiday'],
  ['2028-05-02', '부처님오신날', "Buddha's Birthday", '부처님오신날', "Buddha's", 'holiday'],
  ['2028-05-05', '어린이날', "Children's Day", '어린이날', "Children's", 'holiday'],
  ['2028-06-06', '현충일', 'Memorial Day', '현충일', 'Memorial', 'holiday'],
  ['2028-07-17', '제헌절', 'Constitution Day', '제헌절', 'Constitution', 'holiday'],
  ['2028-08-15', '광복절', 'Liberation Day', '광복절', 'Liberation', 'holiday'],
  ['2028-10-02', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2028-10-03', '추석', 'Chuseok', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2028-10-03', '개천절', 'National Foundation Day', '개천절', 'Foundation', 'holiday'],
  ['2028-10-04', '추석 연휴', 'Chuseok holiday', '추석', 'Chuseok', 'holiday', '추석', 'Chuseok'],
  ['2028-10-05', '추석·개천절 대체공휴일', 'Substitute holiday (Chuseok · Foundation Day)', '대체휴일', 'Substitute', 'substitute', '추석·개천절', 'Chuseok · Foundation'],
  ['2028-10-09', '한글날', 'Hangeul Day', '한글날', 'Hangeul', 'holiday'],
  ['2028-12-25', '성탄절', 'Christmas Day', '성탄절', 'Christmas', 'holiday'],
];

export const KR_HOLIDAYS: KrHoliday[] = ROWS.map((row) => ({
  date: row[0],
  name: row[1],
  en: row[2],
  short: row[3],
  shortEn: row[4],
  kind: row[5],
  base: row[6] ?? row[1],
  baseEn: row[7] ?? row[2],
})).sort((a, b) => a.date.localeCompare(b.date));

const BY_DATE = new Map<string, KrHoliday[]>();
for (const holiday of KR_HOLIDAYS) {
  const list = BY_DATE.get(holiday.date) ?? [];
  list.push(holiday);
  BY_DATE.set(holiday.date, list);
}

/** 그날의 공휴일 (같은 날 겹치면 둘 이상 — 2028-10-03 추석·개천절). */
export function holidaysOn(date: string): KrHoliday[] {
  return BY_DATE.get(date) ?? [];
}

export function holidayOn(date: string): KrHoliday | null {
  return holidaysOn(date)[0] ?? null;
}

/** Day 칩에 넣을 짧은 이름. 겹치면 '추석·개천절'. */
export function holidayShortOn(date: string): string {
  return holidaysOn(date)
    .map((h) => h.short)
    .filter((name, index, all) => all.indexOf(name) === index)
    .join('·');
}

/** 공휴일 전체 이름. 없으면 null. */
export function holidayLabelOn(date: string): string | null {
  const list = holidaysOn(date);
  if (list.length === 0) return null;
  return list.map((h) => h.name).join(' · ');
}

/** 기간에 든 공휴일 (시작·끝 포함). */
export function holidaysInRange(start: string, end: string): KrHoliday[] {
  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  const out: KrHoliday[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    out.push(...holidaysOn(date));
  }
  return out;
}

export function isHoliday(date: string): boolean {
  return (BY_DATE.get(date)?.length ?? 0) > 0;
}

/** 토·일요일 또는 공휴일 — 일정 화면에서 '쉬는 날'로 세는 날. */
export function isRestDay(date: string): boolean {
  const weekday = parseISO(date).getDay();
  return weekday === 0 || weekday === 6 || isHoliday(date);
}

/** date가 낀 연속된 쉬는 날 구간 (앞뒤로 주말·공휴일을 이어 붙인다). */
export function breakAround(date: string): { start: string; end: string; days: number } {
  let start = date;
  let end = date;
  // 데이터 범위(2025~2028) 밖으로 무한히 늘어나지 않게 21일까지만 본다.
  for (let i = 0; i < 21 && isRestDay(addDays(start, -1)); i += 1) start = addDays(start, -1);
  for (let i = 0; i < 21 && isRestDay(addDays(end, 1)); i += 1) end = addDays(end, 1);
  return { start, end, days: diffDays(start, end) + 1 };
}

export interface HolidayRangeInfo {
  /** 'holiday' = 공휴일 포함, 'weekend' = 공휴일 없이 주말 연휴만 */
  kind: 'holiday' | 'weekend';
  holidays: KrHoliday[];
  /** 기간에 든 공휴일 이름(대체공휴일은 원래 이름으로 묶음) */
  names: string[];
  namesEn: string[];
  /** 기간 안의 공휴일이 낀 가장 긴 연속 휴일 (계획 기간 밖으로 이어져도 전체 길이) */
  breakDays: number;
}

/**
 * 새 일정 날짜 배지에 쓸 안내 — 예: '성탄절 포함 · 3일 연휴'.
 * 공휴일은 없지만 3일 이상 주말 연휴가 끼면 '주말 연휴 3일'을 알려 준다.
 */
export function describeRange(start: string, end: string): HolidayRangeInfo | null {
  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  const holidays = holidaysInRange(from, to);
  if (holidays.length > 0) {
    const names: string[] = [];
    const namesEn: string[] = [];
    for (const holiday of holidays) {
      if (!names.includes(holiday.base)) {
        names.push(holiday.base);
        namesEn.push(holiday.baseEn);
      }
    }
    let breakDays = 0;
    for (const holiday of holidays) {
      for (const date of [holiday.date]) {
        breakDays = Math.max(breakDays, breakAround(date).days);
      }
    }
    return { kind: 'holiday', holidays, names, namesEn, breakDays };
  }

  // 공휴일이 없어도 토·일이 3일 이상 이어지면 알려 준다(예: 금요일 출발 2박 3일).
  let best = 0;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const weekday = parseISO(date).getDay();
    if (weekday !== 0 && weekday !== 6) continue;
    best = Math.max(best, breakAround(date).days);
  }
  if (best >= 3) return { kind: 'weekend', holidays: [], names: [], namesEn: [], breakDays: best };
  return null;
}
