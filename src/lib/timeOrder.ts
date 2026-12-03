/**
 * 시간을 넣은 항목을 그 날의 시간 위치에 끼워 넣는 규칙 (v21 후속).
 *
 * 사용자가 확정한 원칙:
 * - 시간을 넣은 장소·메모·항공편은 그 날 안에서 **시간 오름차순**으로 놓인다.
 * - 시간이 없는(미정) 항목은 **그날 맨 뒤**에 놓인다.
 * - 같은 시간이면 먼저 있던 항목이 앞에 오고, 새로 넣은 항목은 그 뒤에 붙는다(기존 상대 순서 유지).
 * - 드래그로 직접 바꾼 순서는 건드리지 않는다. 자동 정렬은 **시간을 넣거나 바꿀 때만** 한다.
 *
 * Supabase(실서버)와 localStorage(데모) 저장소가 같은 규칙을 쓰도록 여기에 한 번만 둔다.
 */

/** 시간이 입력되어 있는지 — 빈 문자열이면 '시간 미정' */
export function hasClockTime(time?: string | null): boolean {
  return Boolean((time ?? '').trim());
}

export type TimePlaceable = { id: string; time?: string | null };

/** 'HH:MM' → 자정부터의 분. 형식이 다르면 null(문자열 비교로 넘어간다). */
function minutesOf(time: string): number | null {
  const matched = time.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!matched) return null;
  return Number(matched[1]) * 60 + Number(matched[2]);
}

/** other 가 time 보다 늦은 시각인가 */
function isLater(other: string, time: string): boolean {
  const a = minutesOf(other);
  const b = minutesOf(time);
  if (a !== null && b !== null) return a > b;
  return other.trim() > time.trim();
}

/**
 * 그날 목록(현재 순서)에서 항목 하나를 시간 위치로 옮긴 새 순서를 돌려준다.
 *
 * @param dayItems 그날 항목(옮길 항목 포함, 현재 순서대로)
 * @param movingId 옮길 항목 id
 * @param movingTime 옮길 항목의 새 시간('' 이면 맨 뒤)
 */
export function orderWithTimePlacement<T extends TimePlaceable>(
  dayItems: T[],
  movingId: string,
  movingTime?: string | null,
): T[] {
  const moving = dayItems.find((row) => row.id === movingId);
  if (!moving) return [...dayItems];
  const others = dayItems.filter((row) => row.id !== movingId);
  const time = (movingTime ?? '').trim();
  // 시간 미정 → 그날 맨 뒤
  if (!time) return [...others, moving];

  let at = others.length;
  for (let i = 0; i < others.length; i += 1) {
    const other = (others[i].time ?? '').trim();
    // 시간 미정 항목은 언제나 뒤에 서므로, 그 앞이 새 항목의 자리다.
    if (!other) {
      at = i;
      break;
    }
    if (isLater(other, time)) {
      at = i;
      break;
    }
  }
  return [...others.slice(0, at), moving, ...others.slice(at)];
}
