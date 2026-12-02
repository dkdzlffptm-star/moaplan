import { useEffect, useRef, useState } from 'react';
import { findPlacePhoto, placePhotoKey, type FindPlacePhotoInput, type PlacePhoto } from '../lib/placePhoto';

/**
 * 검색 결과 목록의 썸네일을 비동기로 채운다.
 * - 결과 텍스트는 먼저 그리고, 입력이 멎은 뒤(debounce)에만 외부 요청을 보낸다.
 * - 목록이 바뀌면 진행 중인 요청을 abort 한다(불필요한 네트워크·레이스 방지).
 * - 항목별 로딩 상태를 함께 돌려줘 스켈레톤으로 높이를 고정한다.
 */
export function usePlaceThumbnails(
  items: Array<Omit<FindPlacePhotoInput, 'signal'>>,
  debounceMs = 220,
): {
  photos: Record<string, PlacePhoto | null>;
  loadingMap: Record<string, boolean>;
} {
  const [photos, setPhotos] = useState<Record<string, PlacePhoto | null>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  const signature = items.map((it) => placePhotoKey(it)).join('||');

  useEffect(() => {
    abortRef.current?.abort(new DOMException('Results changed', 'AbortError'));
    abortRef.current = null;

    if (items.length === 0) {
      setLoadingMap({});
      return;
    }

    const nextLoading: Record<string, boolean> = {};
    for (const item of items) {
      const key = placePhotoKey(item);
      nextLoading[key] = photos[key] === undefined;
    }
    setLoadingMap(nextLoading);

    const timer = window.setTimeout(() => {
      const controller = new AbortController();
      abortRef.current = controller;

      items.forEach((item) => {
        const key = placePhotoKey(item);
        void findPlacePhoto({ ...item, signal: controller.signal })
          .then((photo) => {
            if (controller.signal.aborted) return;
            setPhotos((prev) => ({ ...prev, [key]: photo }));
          })
          .catch(() => {
            /* abort·타임아웃은 조용히 넘어간다(카테고리 비주얼로 폴백) */
          })
          .finally(() => {
            if (controller.signal.aborted) return;
            setLoadingMap((prev) => ({ ...prev, [key]: false }));
          });
      });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort(new DOMException('Unmounted', 'AbortError'));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, debounceMs]);

  return { photos, loadingMap };
}
