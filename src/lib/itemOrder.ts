import type { PlanItem } from '../types';
import { tr } from './i18n';
import { hasClockTime } from './timeOrder';

/**
 * 일정 항목의 시간 표기·정렬 규칙.
 *
 * 사용자가 확정한 규칙: **장소를 추가할 때 시간은 선택**이다.
 * - 시간을 넣지 않으면 `time` 이 빈 문자열('')로 저장되고, 그날 **맨 뒤**에 붙는다.
 * - 시간을 넣으면 그 시간 위치에 놓인다(v21 후속 — 저장할 때 `sort_order` 를 시간 위치로 다시 매긴다).
 * - 화면에는 '시간 미정'으로 보이고, 나중에 수정해서 시간을 넣을 수 있다.
 * - 화면 정렬은 순서(sort_order)를 먼저 보고, 같은 순서일 때만 시간으로 비교한다.
 *   (드래그로 직접 바꾼 순서를 저장된 그대로 보여 주기 위해서다.)
 */

export function hasTime(item: { time?: string | null }): boolean {
  return hasClockTime(item.time);
}

/** 화면·공유·인쇄에 쓰는 시간 문자열 (없으면 '시간 미정') */
export function timeText(time?: string | null): string {
  return (time ?? '').trim() || tr('시간 미정', 'Time TBD');
}

/** '9:00' 도 9시로 읽는다(자릿수가 다른 옛 데이터 정렬). */
function clockMinutes(time?: string | null): number | null {
  const match = /^(\d{1,2}):(\d{1,2})/.exec((time ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 같은 날 항목 정렬 — 순서(핸들) 우선, 같으면 시간, 시간 미정은 맨 뒤 */
export function compareDayItems(a: PlanItem, b: PlanItem): number {
  if (a.day_index !== b.day_index) return a.day_index - b.day_index;
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  const at = (a.time ?? '').trim();
  const bt = (b.time ?? '').trim();
  if (!at && !bt) return 0;
  if (!at) return 1;
  if (!bt) return -1;
  const am = clockMinutes(at);
  const bm = clockMinutes(bt);
  if (am !== null && bm !== null && am !== bm) return am - bm;
  return at.localeCompare(bt);
}

/** 전체 항목 정렬(일차 → 순서 → 시간, 시간 미정은 그날 맨 뒤) */
export function sortPlanItems(items: PlanItem[]): PlanItem[] {
  return [...items].sort(compareDayItems);
}

/** 그날 항목만 시간 미정을 뒤로 두고 정렬 */
export function dayItemsOf(items: PlanItem[], day: number): PlanItem[] {
  return sortPlanItems(items.filter((item) => item.day_index === day));
}
