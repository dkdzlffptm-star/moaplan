import { haversineKm } from './geo';

/**
 * 겹친 번호 핀 흩뿌리기(micro-spiderfy).
 *
 * 같은 건물·같은 자리(기본 12m 이내)에 장소가 2개 이상 있으면 지도에서 번호 핀이 **완전히 포개져**
 * 맨 위 핀 하나만 보이고 아래 핀은 누를 수 없다(v23.22 UX 점검 '핀 겹침 처리').
 * 가까운 핀을 하나의 묶음으로 보고 작은 원 위에 조금씩 떨어뜨려, 각 핀이 따로 눌리게 한다.
 *
 * - 오프셋은 **화면 픽셀** 기준이다. 확대·축소해도 핀이 붙었다 떨어졌다 하지 않는다.
 * - 기본 지도(Leaflet)는 마커 아이콘 앵커를, 카카오맵은 오버레이 내용을 픽셀만큼 옮긴다.
 * - 구글맵은 픽셀 오프셋을 직접 줄 수 없어 같은 값을 위·경도로 환산한다(`offsetCoord`) —
 *   웹 메르카토르라 현재 배율에서 픽셀 오프셋과 정확히 같은 거리다.
 */
export const SPREAD_NEAR_M = 12;
export const SPREAD_RADIUS_PX = 19;

export interface Spreadable {
  coord: [number, number];
}

export interface SpreadRow<T> {
  row: T;
  /** 핀 중심을 이 픽셀만큼 옮긴다(오른쪽 +, 아래 +) */
  offset: [number, number];
  /** 같은 자리에 겹친 핀 수(1이면 겹치지 않음) */
  groupSize: number;
}

/** 12m 이내로 이어진 핀을 묶어 원형으로 떨어뜨린다. 겹치지 않는 핀은 오프셋 0. */
export function spreadOverlapping<T extends Spreadable>(
  rows: T[],
  nearM = SPREAD_NEAR_M,
  radiusPx = SPREAD_RADIUS_PX,
): SpreadRow<T>[] {
  const groups: number[][] = [];
  const used = new Array(rows.length).fill(false);
  for (let i = 0; i < rows.length; i += 1) {
    if (used[i]) continue;
    const group = [i];
    used[i] = true;
    // 이어진 핀을 끝까지 따라간다(1→2→3 이 사슬처럼 가까운 경우도 한 묶음).
    for (let k = 0; k < group.length; k += 1) {
      const a = rows[group[k]].coord;
      for (let j = 0; j < rows.length; j += 1) {
        if (used[j]) continue;
        const b = rows[j].coord;
        if (haversineKm(a[0], a[1], b[0], b[1]) * 1000 <= nearM) {
          used[j] = true;
          group.push(j);
        }
      }
    }
    groups.push(group);
  }

  const result: SpreadRow<T>[] = rows.map((row) => ({ row, offset: [0, 0], groupSize: 1 }));
  groups.forEach((group) => {
    if (group.length < 2) return;
    // 핀 지름이 30px 이라 중심이 26px 이면 4px 이 겹쳐 엉뚱한 핀이 눌린다.
    // 19px 반지름이면 이웃 핀 중심이 약 33px 떨어져 겹치지 않는다(3개까지). 4개 이상은 조금 더 넓힌다.
    const radius = group.length <= 3 ? radiusPx : radiusPx + 4;
    group.forEach((rowIndex, position) => {
      const angle = -Math.PI / 2 + (position * 2 * Math.PI) / group.length;
      result[rowIndex] = {
        row: rows[rowIndex],
        offset: [Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius)],
        groupSize: group.length,
      };
    });
  });
  return result;
}

/** 웹 메르카토르 1px 이 이 위도에서 몇 m 인지 (256px 타일, 배율 zoom). */
export function metersPerPixel(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

/**
 * 픽셀 오프셋을 위·경도로 환산한다 — 구글맵처럼 마커 위치만 옮길 수 있는 지도에서 쓴다.
 * 화면 y는 아래로 증가하므로 dy가 양수면 남쪽(위도 감소)으로 간다.
 */
export function offsetCoord(
  coord: [number, number],
  offset: [number, number],
  zoom: number,
): [number, number] {
  const [dx, dy] = offset;
  if (dx === 0 && dy === 0) return coord;
  const mpp = metersPerPixel(coord[0], Math.max(1, zoom));
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.max(0.2, Math.cos((coord[0] * Math.PI) / 180));
  return [coord[0] - (dy * mpp) / metersPerDegLat, coord[1] + (dx * mpp) / metersPerDegLng];
}
