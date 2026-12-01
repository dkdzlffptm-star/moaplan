import { useEffect, useState } from 'react';
import { GOOGLE_MAPS_API_KEY } from './mapTiles';

/**
 * 지도 제공자 선택.
 *
 * 사용자 지시(2단계): 지도 화면에 **기본 지도 / 구글맵** 전환 탭을 둔다.
 * - `VITE_GOOGLE_MAPS_API_KEY` 가 없으면 '기본 지도'(OpenStreetMap 타일)만 쓸 수 있다.
 * - 키가 있으면 처음에는 구글맵으로 열고, 사용자가 고른 값은 기기에 저장해 모든 지도에 함께 적용한다.
 * - 구글맵이 차단·한도 초과로 실패하면 `MapView` 가 자동으로 기본 지도로 되돌린다.
 */
export type MapChoice = 'basic' | 'google';

const STORAGE_KEY = 'moaplan.map.choice.v1';
const EVENT = 'moaplan:map-choice';

export function googleMapsAvailable(): boolean {
  return Boolean(GOOGLE_MAPS_API_KEY);
}

export function getMapChoice(): MapChoice {
  if (!googleMapsAvailable()) return 'basic';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'basic' || saved === 'google') return saved;
  } catch {
    /* localStorage 접근 불가 → 기본값 */
  }
  return 'google';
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
