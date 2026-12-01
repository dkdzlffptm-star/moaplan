import { useEffect, useState } from 'react';
import { LeafletMap, type LeafletMapProps } from './LeafletMap';
import { GoogleMapView } from './GoogleMapView';
import { KakaoMapView } from './KakaoMapView';
import { GOOGLE_MAPS_API_KEY, KAKAO_MAPS_API_KEY } from '../../lib/mapTiles';
import { resolveMapChoice, useMapChoice, type MapChoice } from '../../lib/mapProvider';

export interface MapViewProps extends LeafletMapProps {
  /**
   * 이 화면에 **해외 좌표가 하나라도** 있는지(`lib/mapScope.ts` 로 판별해 넘긴다).
   * true 면 카카오맵(국내 전용)·사용자 선택과 상관없이 구글맵으로 그리고,
   * 구글맵 키가 없거나 스크립트가 실패하면 내부적으로 기본 지도(OSM)로 폴백한다.
   */
  overseas?: boolean;
  /** 실제로 그려진 지도(로딩 실패·폴백까지 반영). 바깥에서 안내 배지 문구를 맞출 때 쓴다. */
  onProvider?: (provider: MapChoice) => void;
}

/**
 * 지도 어댑터.
 *
 * - 사용자가 고른 지도(**기본 지도** = 키 없이 쓰는 OpenStreetMap 타일 / **구글맵** / **카카오맵**)에 따라 그린다.
 *   선택값은 `lib/mapProvider.ts` 가 기기에 저장하고 모든 지도에 함께 적용한다.
 * - `overseas` 면 카카오맵을 쓰지 않고 구글맵으로 자동 전환한다(카카오맵은 국내 타일만 제공).
 * - 키(`VITE_GOOGLE_MAPS_API_KEY`·`VITE_KAKAO_MAPS_API_KEY`)가 없으면 그 지도는 고를 수 없고 항상 기본 지도.
 * - 외부 지도 스크립트가 차단·실패하면 **자동으로 기본 지도로 전환**한다.
 *   화면 코드는 항상 `<MapView>` 만 쓰면 되고, 지도 제공자가 바뀌어도 나머지는 그대로다.
 */
export function MapView({ overseas = false, onProvider, ...props }: MapViewProps) {
  const [stored] = useMapChoice();
  const [googleDown, setGoogleDown] = useState(false);
  const [kakaoDown, setKakaoDown] = useState(false);
  // 국내/해외 자동 판별 → 실제로 그릴 지도
  const choice = resolveMapChoice(stored, overseas);
  const wantGoogle = choice === 'google' && Boolean(GOOGLE_MAPS_API_KEY) && !googleDown;
  const wantKakao = choice === 'kakao' && Boolean(KAKAO_MAPS_API_KEY) && !kakaoDown;

  // 한 번 실패하면 이 화면에서는 기본 지도로 유지한다(무한 재시도 방지).
  // 국내↔해외가 바뀌면(자동 전환) 다시 시도할 수 있게 실패 표시를 푼다.
  useEffect(() => {
    if (choice !== 'google') setGoogleDown(false);
    if (choice !== 'kakao') setKakaoDown(false);
  }, [choice, overseas]);

  // 실제로 그려진 지도(폴백 포함)를 바깥에 알린다 — 해외 자동 전환 안내 배지 문구가 여기에 맞춰진다.
  const active: MapChoice = wantGoogle ? 'google' : wantKakao ? 'kakao' : 'basic';
  useEffect(() => {
    onProvider?.(active);
  }, [active, onProvider]);

  if (wantGoogle) {
    return <GoogleMapView key="google" {...props} onUnavailable={() => setGoogleDown(true)} />;
  }
  if (wantKakao) {
    return <KakaoMapView key="kakao" {...props} onUnavailable={() => setKakaoDown(true)} />;
  }
  return <LeafletMap key="basic" {...props} />;
}
