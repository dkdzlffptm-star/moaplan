import { useEffect, useState } from 'react';
import { useTranslate } from '../../lib/i18n';

/** 브라우저 온라인 상태 — 지도 타일 대신 안내를 띄울 때 쓴다. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/**
 * 오프라인 안내 — 지도 제공자(기본/구글/카카오)와 상관없이 같은 문구를 보여 준다.
 * (일정·바우처는 그대로 열람할 수 있다는 안내이며, 연결되면 타일이 돌아온다)
 */
export function MapOfflineNotice() {
  const tr = useTranslate();
  const online = useOnline();
  if (online) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-2 top-2 z-[500] rounded-lg bg-ink/90 px-2 py-1.5 text-center text-[10px] font-semibold leading-snug text-white shadow-sm"
      data-testid="map-offline-notice"
    >
      {tr(
        '오프라인 상태예요 · 지도 타일은 연결되면 표시되고, 일정·바우처는 그대로 볼 수 있어요.',
        'You are offline. Map tiles return with connection; your plan and vouchers still work.',
      )}
    </div>
  );
}
