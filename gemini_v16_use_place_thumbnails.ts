// [공통 훅 예시: src/hooks/usePlaceThumbnails.ts]
import { useEffect, useRef, useState } from 'react';
import { findPlacePhoto, type FindPlacePhotoInput, type PlacePhoto } from '../lib/placePhoto';

export function usePlaceThumbnails(
  items: Array<Omit<FindPlacePhotoInput, 'signal'>>,
  debounceMs = 220,
) {
  const [photos, setPhotos] = useState<Record<string, PlacePhoto | null>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  const signature = items
    .map((it) => `${it.name}|${it.lat ?? ''}|${it.lng ?? ''}|${it.wikidataId ?? ''}`)
    .join('||');

  useEffect(() => {
    abortRef.current?.abort(new DOMException('Results changed', 'AbortError'));

    if (items.length === 0) {
      setLoadingMap({});
      return;
    }

    const nextLoading: Record<string, boolean> = {};
    for (const item of items) {
      const key = `${item.name}|${item.lat ?? ''}|${item.lng ?? ''}`;
      nextLoading[key] = true;
    }
    setLoadingMap(nextLoading);

    const timer = window.setTimeout(() => {
      const controller = new AbortController();
      abortRef.current = controller;

      items.forEach((item) => {
        const key = `${item.name}|${item.lat ?? ''}|${item.lng ?? ''}`;
        void findPlacePhoto({ ...item, signal: controller.signal })
          .then((photo) => {
            if (controller.signal.aborted) return;
            setPhotos((prev) => ({ ...prev, [key]: photo }));
          })
          .catch(() => {
            // abort 또는 타임아웃 무시
          })
          .finally(() => {
            if (controller.signal.aborted) return;
            setLoadingMap((prev) => ({ ...prev, [key]: false }));
          });
      });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      controllerCleanup(abortRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, debounceMs]);

  return { photos, loadingMap };
}

function controllerCleanup(ctrl: AbortController | null) {
  ctrl?.abort(new DOMException('Unmounted', 'AbortError'));
}