import { useEffect, useState } from 'react';
import { LeafletMap, type LeafletMapProps } from './LeafletMap';
import { GoogleMapView } from './GoogleMapView';
import { KakaoMapView } from './KakaoMapView';
import { GOOGLE_MAPS_API_KEY, KAKAO_MAPS_API_KEY } from '../../lib/mapTiles';
import { useMapChoice } from '../../lib/mapProvider';

/**
 * 지도 어댑터.
 *
 * - 사용자가 고른 지도(**기본 지도** = 키 없이 쓰는 OpenStreetMap 타일 / **구글맵** / **카카오맵**)에 따라 그린다.
 *   선택값은 `lib/mapProvider.ts` 가 기기에 저장하고 모든 지도에 함께 적용한다.
 * - 키(`VITE_GOOGLE_MAPS_API_KEY`·`VITE_KAKAO_MAPS_API_KEY`)가 없으면 그 지도는 고를 수 없고 항상 기본 지도.
 * - 외부 지도 스크립트가 차단·실패하면 **자동으로 기본 지도로 전환**한다.
 *   화면 코드는 항상 `<MapView>` 만 쓰면 되고, 지도 제공자가 바뀌어도 나머지는 그대로다.
 */
export function MapView(props: LeafletMapProps) {
  const [choice] = useMapChoice();
  const [googleDown, setGoogleDown] = useState(false);
  const [kakaoDown, setKakaoDown] = useState(false);
  const wantGoogle = choice === 'google' && Boolean(GOOGLE_MAPS_API_KEY) && !googleDown;
  const wantKakao = choice === 'kakao' && Boolean(KAKAO_MAPS_API_KEY) && !kakaoDown;

  // 한 번 실패하면 이 화면에서는 기본 지도로 유지한다(무한 재시도 방지).
  useEffect(() => {
    if (choice !== 'google') setGoogleDown(false);
    if (choice !== 'kakao') setKakaoDown(false);
  }, [choice]);

  if (wantGoogle) {
    return <GoogleMapView key="google" {...props} onUnavailable={() => setGoogleDown(true)} />;
  }
  if (wantKakao) {
    return <KakaoMapView key="kakao" {...props} onUnavailable={() => setKakaoDown(true)} />;
  }
  return <LeafletMap key="basic" {...props} />;
}
