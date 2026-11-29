import { useState } from 'react';
import { LeafletMap, type LeafletMapProps } from './LeafletMap';
import { GoogleMapView } from './GoogleMapView';
import { MAP_PROVIDER } from '../../lib/mapTiles';

/**
 * 지도 어댑터.
 *
 * - `VITE_GOOGLE_MAPS_API_KEY` 가 설정되어 있으면 Google Maps로 그린다.
 * - 키가 없거나 Google 스크립트가 차단·실패하면 **고해상도(레티나) 타일 지도**로 자동 전환한다.
 *   화면 코드는 항상 `<MapView>` 만 쓰면 되고, 지도 제공자가 바뀌어도 나머지는 그대로다.
 */
export function MapView(props: LeafletMapProps) {
  const [googleDown, setGoogleDown] = useState(false);
  if (MAP_PROVIDER === 'google' && !googleDown) {
    return <GoogleMapView {...props} onUnavailable={() => setGoogleDown(true)} />;
  }
  return <LeafletMap {...props} />;
}
