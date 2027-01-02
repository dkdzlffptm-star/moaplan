/**
 * v23.200 ① — 시작(시드) 일정의 날짜를 **기기 오늘** 기준으로 맞춘다.
 *
 * 원인 규명(토요 대화 D-20 vs D-21 불일치)
 *   · 실서버 시작 일정은 Supabase RPC `seed_starter_plans` 가 만든다.
 *     그 함수는 Postgres `current_date`(= 서버 UTC 날짜) + 21일(오사카)·다음 토요일(성수동)로 날짜를 박는다.
 *   · 앱의 D-day(`dday()`)·새 일정 기본 날짜·데모 시드(`buildSeed`)는 모두 **기기 로컬 날짜**(todayISO()) 기준이다.
 *   · 그래서 KST 00:00~09:00(UTC 로는 아직 어제)에 처음 들어온 사용자의 예시 일정은
 *     시작일이 기기 오늘 기준 하루 이르게 박혀 D-21 이 아니라 D-20 으로 보인다.
 *     (v23.195 00-home 캐시는 KST 01-02 09:00 이전 캡처 → 1.22 · D-20, 같은 시각에 앱 안에서 만든
 *      새 오사카 일정은 로컬 오늘 + 21 = 1.23 · D-21 → 하루 차이. v23.196 12:04 캡처는 둘 다 1.23 · D-21.)
 *   · D-day 계산 자체(`dday`)는 홈·일정 화면 모두 같은 함수·같은 기준이라 버그가 아니다.
 *
 * 처방(앱 범위에서 가능한 것)
 *   · 서버가 시작 일정을 막 만든 직후(seedStarterPlans > 0)에 한해, 그 시작 일정의 날짜가
 *     기기 로컬 오늘 기준 목표 날짜와 ±1일 어긋나면 목표 날짜로 바로잡는다(새 일정 1회, 사용자가 고칠 틈 없음).
 *   · ±1일을 벗어난 차이는 사용자가 고친 일정으로 보고 건드리지 않는다.
 *   · 서버 함수 자체의 수정(로컬 날짜 인자)은 DB DDL 권한이 없어 이번 회차에서는 SQL 초안만 남긴다.
 */
import { addDays, diffDays, isISODate } from './date';
import { isStarterPlan } from './starter';

export interface StarterDateTarget {
  start_date: string;
  end_date: string;
}

/** 다음 토요일(오늘이 토요일이면 오늘) — `samples.ts` 의 upcomingSaturday 와 같은 규칙. */
export function upcomingSaturdayISO(today: string): string {
  if (!isISODate(today)) return today;
  const [y, m, d] = today.split('-').map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
  const add = (6 - dow + 7) % 7;
  return addDays(today, add);
}

/** 기기 오늘 기준 시작 일정이 가져야 할 날짜(서버 RPC·데모 시드와 같은 규칙). */
export function intendedStarterDates(today: string): { seongsu: StarterDateTarget; osaka: StarterDateTarget } {
  const sat = upcomingSaturdayISO(today);
  const osaka = addDays(today, 21);
  return {
    seongsu: { start_date: sat, end_date: sat },
    osaka: { start_date: osaka, end_date: addDays(osaka, 2) },
  };
}

/** 시작 일정의 종류 — 오사카(2박 3일) / 성수동(당일). 모르면 null. */
export function starterKind(plan: { id?: string; share_slug?: string | null } | null | undefined): 'osaka' | 'seongsu' | null {
  if (!plan || !isStarterPlan(plan)) return null;
  const slug = String(plan.share_slug ?? '');
  if (/osaka/i.test(slug) || plan.id === 'plan_osaka') return 'osaka';
  if (/seongsu/i.test(slug) || plan.id === 'plan_seongsu') return 'seongsu';
  return null;
}

/**
 * 서버 시드 직후 고칠 날짜 — 어긋남이 ±1일 이내일 때만 목표 날짜를 돌려준다.
 * 이미 목표 날짜이거나 사용자가 고친 듯 2일 이상 다르면 null.
 */
export function starterDateCorrection(
  plan: { id?: string; share_slug?: string | null; start_date?: string | null; end_date?: string | null },
  today: string,
): StarterDateTarget | null {
  const kind = starterKind(plan);
  if (!kind || !isISODate(today)) return null;
  if (!isISODate(plan.start_date ?? '') || !isISODate(plan.end_date ?? '')) return null;
  const target = intendedStarterDates(today)[kind];
  if (plan.start_date === target.start_date && plan.end_date === target.end_date) return null;
  const delta = diffDays(plan.start_date as string, target.start_date);
  /*
   * 보정 범위:
   *   · 오사카(+21일) — UTC 날짜 차이는 최대 ±1일.
   *   · 성수동(다음 토요일) — 일요일 아침(KST)에 UTC 가 토요일이면 서버가 '어제(토요일)'를 박아
   *     목표(다음 토요일)와 7일 차이가 난다 → 시작일이 기기 오늘보다 정확히 하루 전인 경우도 보정한다.
   * 그 밖의 2일 이상 차이는 사용자가 고칠 일정으로 보고 건드리지 않는다.
   */
  const seongsuUtcSaturday = kind === 'seongsu' && diffDays(today, plan.start_date as string) === -1;
  if (Math.abs(delta) > 1 && !seongsuUtcSaturday) return null;
  return target;
}
