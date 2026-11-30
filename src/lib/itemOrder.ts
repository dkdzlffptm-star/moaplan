import type { PlanItem } from '../types';
import { tr } from './i18n';

/**
 * 일정 항목의 시간 표기·정렬 규칙.
 *
 * 사용자가 확정한 규칙: **장소를 추가할 때 시간은 선택**이다.
 * - 시간을 넣지 않으면 `time` 이 빈 문자열('')로 저장되고, 그날 **맨 뒤**에 붙는다.
 * - 화면에는 '시간 미정'으로 보이고, 나중에 수정해서 시간을 넣을 수 있다.
 * - 같은 순서(sort_order)일 때만 시간으로 비교하되, 시간 미정 항목은 항상 뒤로 보낸다.
 */

export function hasTime(item: { time?: string | null }): boolean {
  return Boolean((item.time ?? '').trim());
}

/** 화면·공유·인쇄에 쓰는 시간 문자열 (없으면 '시간 미정') */
export function timeText(time?: string | null): string {
  return (time ?? '').trim() || tr('시간 미정', 'Time TBD');
}

/** 같은 날 항목 정렬 — 순서(핸들) 우선, 같으면 시간, 시간 미정은 맨 뒤 */
export function compareDayItems(a: PlanItem, b: PlanItem): number {
  if (a.day_index !== b.day_index) return a.day_index - b.day_index;
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  return (a.time || '99:99').localeCompare(b.time || '99:99');
}

/** 전체 항목 정렬(일차 → 순서 → 시간, 시간 미정은 그날 맨 뒤) */
export function sortPlanItems(items: PlanItem[]): PlanItem[] {
  return [...items].sort(compareDayItems);
}

/** 그날 항목만 시간 미정을 뒤로 두고 정렬 */
export function dayItemsOf(items: PlanItem[], day: number): PlanItem[] {
  return sortPlanItems(items.filter((item) => item.day_index === day));
}
