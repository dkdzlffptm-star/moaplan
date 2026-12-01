import { useEffect, useState } from 'react';
import { GOOGLE_MAPS_API_KEY, KAKAO_MAPS_API_KEY } from './mapTiles';

/**
 * 지도 제공자 선택.
 *
 * 사용자 지시(2단계): 지도 화면에 **기본 지도 / 구글맵 / 카카오맵** 전환 탭을 둔다.
 * - 키가 없으면 그 지도는 고를 수 없다('기본 지도' = OpenStreetMap 타일).
 * - 키가 있는 지도가 있으면 처음에는 그 지도(구글 우선)로 열고, 사용자가 고른 값은 기기에 저장해 모든 지도에 함께 적용한다.
 * - 외부 지도(구글·카카오)가 차단·한도 초과로 실패하면 `MapView` 가 자동으로 기본 지도로 되돌린다.
 *
 * 사용자 지시(국내·해외 자동 지도): 카카오맵은 대한민국 영토만 그려진다.
 * - 보고 있는 Day(또는 장소 선택 시트의 대상 Day)의 좌표가 **전부 국내**일 때만 3택을 노출하고,
 * - **해외 좌표가 하나라도 섞이면** 카카오맵을 숨기고 구글맵으로 **자동 전환**한다(구글맵 키가 없거나 로딩에
 *   실패하면 내부적으로 기본 지도로 폴백). 판별은 `lib/mapScope.ts`, 적용은 `resolveMapChoice`.
 *   사용자가 기기에 저장해 둔 선택값(`localStorage`)은 건드리지 않으므로, 국내 Day 로 돌아오면 그대로 복원된다.
 */
export type MapChoice = 'basic' | 'google' | 'kakao';

const STORAGE_KEY = 'moaplan.map.choice.v1';
const EVENT = 'moaplan:map-choice';

export function googleMapsAvailable(): boolean {
  return Boolean(GOOGLE_MAPS_API_KEY);
}

export function kakaoMapsAvailable(): boolean {
  return Boolean(KAKAO_MAPS_API_KEY);
}

export function mapChoiceAvailable(choice: MapChoice): boolean {
  if (choice === 'google') return googleMapsAvailable();
  if (choice === 'kakao') return kakaoMapsAvailable();
  return true;
}

/**
 * 화면에 실제로 그릴 지도.
 * - 해외 좌표가 섞인 화면: 카카오맵은 빈 지도가 되므로 구글맵 고정(키가 없으면 기본 지도).
 * - 국내 화면: 사용자가 저장해 둔 선택값 그대로.
 */
export function resolveMapChoice(choice: MapChoice, overseas = false): MapChoice {
  if (overseas) return googleMapsAvailable() ? 'google' : 'basic';
  return mapChoiceAvailable(choice) ? choice : getMapChoice();
}

export function getMapChoice(): MapChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if ((saved === 'basic' || saved === 'google' || saved === 'kakao') && mapChoiceAvailable(saved)) return saved;
  } catch {
    /* localStorage 접근 불가 → 기본값 */
  }
  if (googleMapsAvailable()) return 'google';
  if (kakaoMapsAvailable()) return 'kakao';
  return 'basic';
}

export function setMapChoice(choice: MapChoice) {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    /* 저장 실패해도 이번 화면에는 적용 */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: choice }));
}

/** 현재 화면의 지도 선택값 — 다른 화면에서 바꿔도 함께 반영된다. */
export function useMapChoice(): [MapChoice, (choice: MapChoice) => void] {
  const [choice, setChoice] = useState<MapChoice>(() => getMapChoice());

  useEffect(() => {
    const sync = () => setChoice(getMapChoice());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return [choice, (next: MapChoice) => setMapChoice(next)];
}

/** 저장된 선택값에 국내·해외 자동 판별을 적용한, 지금 화면에 그릴 지도. */
export function useEffectiveMapChoice(overseas = false): MapChoice {
  const [choice] = useMapChoice();
  return resolveMapChoice(choice, overseas);
}
