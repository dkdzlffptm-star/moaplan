import { useEffect, useState } from 'react';

/**
 * 현지 시각을 화면에 살아 있게 보여 주기 위한 시계.
 * 분 단위 표시라 30초마다 갱신한다(분이 바뀌는 순간을 놓치지 않게).
 */
export function useLocalClock(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [intervalMs]);
  return now;
}
