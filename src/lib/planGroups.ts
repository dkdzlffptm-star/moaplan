/**
 * 홈 화면의 일정 묶음 — '진행 중·다가오는 일정'과 '종료된 일정'.
 *
 * 종료 판정은 **그 일정의 현지 날짜** 기준이다.
 * - 목적지 시간대(`destination_meta.tz`)가 있으면 그 도시의 오늘,
 * - 없으면 한국(`Asia/Seoul`)의 오늘.
 * 기기가 한국에 있어도 로스앤젤레스에서 아직 12월 6일이면 12월 6일에 끝나는 일정은
 * 아직 '종료'가 아니다. 반대로 오클랜드는 이미 다음 날일 수 있다.
 *
 * 하루 경계: 종료일이 오늘과 같으면 아직 그날이므로 다가오는(진행 중) 일정이고,
 * 종료일이 오늘보다 **이전**일 때만 종료된 일정이다.
 */
import { diffDays, todayISO } from './date';
import { planTimezone } from './timezone';

/** 일정 날짜 판정에 필요한 최소 필드 — Plan 뿐 아니라 공유 스냅샷에도 쓸 수 있다. */
export interface PlanSchedule {
  start_date: string;
  end_date?: string | null;
  destination?: string | null;
  destination_meta?: { tz?: string | null } | null;
}

/** 일정의 종료일. 비어 있거나 시작일보다 앞서면 시작일(당일 일정)로 본다. */
export function planEndISO(plan: PlanSchedule): string {
  const start = plan.start_date ?? '';
  const end = plan.end_date || start;
  return end < start ? start : end;
}

/** 그 일정의 현지 오늘(YYYY-MM-DD). */
export function planLocalToday(plan: PlanSchedule, now: Date = new Date()): string {
  return todayISO(planTimezone(plan), now);
}

/** 종료일이 현지 오늘보다 이전이면 종료된 일정. 오늘 끝나는 일정은 아직 진행 중이다. */
export function isPlanEnded(plan: PlanSchedule, now: Date = new Date()): boolean {
  return planEndISO(plan) < planLocalToday(plan, now);
}

/** 오늘로부터 며칠 지났는지 — 종료된 일정이 아니면 0. */
export function planDaysEnded(plan: PlanSchedule, now: Date = new Date()): number {
  const end = planEndISO(plan);
  const today = planLocalToday(plan, now);
  return end < today ? diffDays(end, today) : 0;
}

export interface PlanGroups<T> {
  /** 오늘 진행 중이거나 앞으로 다가오는 일정 — 시작일 빠른 순 */
  upcoming: T[];
  /** 이미 끝난 일정 — 최근에 끝난 순(지난 여행을 위에서부터 찾기 쉽게) */
  ended: T[];
}

/**
 * 일정 목록을 두 묶음으로 나눈다. 입력 배열은 바꾸지 않는다.
 * 같은 날짜면 제목·id 가 아니라 시작일 다음 종료일로만 비교해 순서가 흔들리지 않게 한다.
 */
export function splitPlansByEnd<T extends PlanSchedule>(plans: readonly T[], now: Date = new Date()): PlanGroups<T> {
  const upcoming: T[] = [];
  const ended: T[] = [];
  for (const plan of plans) {
    if (isPlanEnded(plan, now)) ended.push(plan);
    else upcoming.push(plan);
  }
  upcoming.sort((a, b) => {
    const byStart = (a.start_date ?? '').localeCompare(b.start_date ?? '');
    if (byStart !== 0) return byStart;
    return planEndISO(a).localeCompare(planEndISO(b));
  });
  ended.sort((a, b) => {
    const byEnd = planEndISO(b).localeCompare(planEndISO(a));
    if (byEnd !== 0) return byEnd;
    return (b.start_date ?? '').localeCompare(a.start_date ?? '');
  });
  return { upcoming, ended };
}
