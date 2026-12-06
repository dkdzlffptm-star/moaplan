/**
 * 타임라인의 '지금' 판정.
 *
 * 일정에 적은 14:00 은 여행지 현지 시각이다. 그날이 현지 오늘이면
 *   - 이미 지난 항목(past)은 흐리게, 지금 진행 중(now)은 강조, 바로 다음(next)은 표시
 * 를 해 준다.
 *
 * 한 항목의 진행 구간은 [자기 시작 시각, 다음 시간 있는 항목의 시작 시각) 이다.
 * 마지막 항목은 `lastWindowMinutes`(기본 2시간) 동안 '지금'으로 본다.
 */
import type { PlanItem } from '../types';

/** 'HH:MM' → 자정부터 분. 시간이 없으면 NaN. */
function minutesOf(time?: string | null): number {
  const match = /^(\d{1,2}):(\d{2})/.exec((time ?? '').trim());
  if (!match) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

export type ItemNowState = 'past' | 'now' | 'next' | 'upcoming';

export function timelineNowStates(
  items: Pick<PlanItem, 'id' | 'time'>[],
  nowMinutes: number,
  lastWindowMinutes = 120,
): Record<string, ItemNowState> {
  const timed = items
    .map((item, index) => ({ item, index, minutes: minutesOf(item.time) }))
    .filter((row) => Number.isFinite(row.minutes))
    .sort((a, b) => a.minutes - b.minutes || a.index - b.index);

  const states: Record<string, ItemNowState> = {};
  let nextMarked = false;
  timed.forEach((row, i) => {
    const start = row.minutes;
    // 같은 시각에 두 항목이 있으면 둘 다 그 시간대에 속한다(먼저 것을 '지남'으로 만들지 않는다).
    const nextLater = timed.slice(i + 1).find((other) => other.minutes > start);
    const end = nextLater ? nextLater.minutes : start + lastWindowMinutes;
    if (nowMinutes >= end) {
      states[row.item.id] = 'past';
      return;
    }
    if (nowMinutes >= start) {
      states[row.item.id] = 'now';
      return;
    }
    if (!nextMarked) {
      states[row.item.id] = 'next';
      nextMarked = true;
    } else {
      states[row.item.id] = 'upcoming';
    }
  });
  return states;
}

/** '지금'의 기준 시각을 사람이 읽는 문구로. */
export function nowClockLabel(timeHHMM: string): string {
  return timeHHMM;
}
