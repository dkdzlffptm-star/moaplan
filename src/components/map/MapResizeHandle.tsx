import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { useTranslate } from '../../lib/i18n';

/**
 * 지도 높이를 손가락·마우스로 끌어 조절하는 핸들.
 *
 * - `touch-action: none` 이라 핸들을 잡은 손가락은 페이지 스크롤 대신 지도 높이를 바꾼다.
 * - 높이는 기기(localStorage)에 저장돼 다음에 열어도 그대로다.
 * - 지도 제공자(Leaflet/Google/Kakao)는 각자 ResizeObserver 로 크기를 다시 계산하므로
 *   여기서는 높이만 바꿔 주면 되고, 확대·이동(줌)은 그대로 유지된다.
 */
const MIN_HEIGHT = 140;
const MAX_HEIGHT = 640;

/**
 * v23.142 ③ — 화면 높이의 82%（예 390×844 → 640 · 360×800 → 640）와 MAX_HEIGHT 중 작은 값.
 * v23.141 까지는 저장값 로드는 640 으로만 자르고 드래그는 viewport×0.82（692）를 허용해,
 * 같은 기기에서 저장값（692）이 다음 로드에 640 으로 줄어드는 불일치가 있었다.
 * 이제 로드·드래그·키보드 모두 이 한 상한을 쓴다.
 */
export function mapHeightLimit(max = MAX_HEIGHT, min = MIN_HEIGHT): number {
  const vh = typeof window === 'undefined' || !window.innerHeight ? 0 : window.innerHeight;
  if (!vh) return max;
  return Math.max(min, Math.min(max, Math.round(vh * 0.82)));
}

export function clampMapHeight(value: number, max = MAX_HEIGHT): number {
  return Math.max(MIN_HEIGHT, Math.min(max, Math.round(value)));
}

export function useMapHeight(storageKey: string, initial: number) {
  const [height, setHeight] = useState(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const saved = raw ? Number(raw) : NaN;
      /* v23.142 ③ — 저장값도 화면 상한을 넘지 않게 불러온다（작은 화면에서 640 저장값이 화면을 덮던 경우 방지）. */
      if (Number.isFinite(saved)) return clampMapHeight(saved, mapHeightLimit(Math.max(MAX_HEIGHT, initial)));
    } catch {
      /* 저장값이 없거나 막혀 있으면 기본 높이 */
    }
    return initial;
  });

  const update = useCallback(
    (next: number) => {
      /* v23.142 ③ — 드래그 상한도 MAX_HEIGHT·화면 높이 82% 중 작은 값으로 통일（전에는 viewport×0.82 만 봤다）. */
      const clamped = clampMapHeight(next, mapHeightLimit(MAX_HEIGHT));
      setHeight(clamped);
      try {
        window.localStorage.setItem(storageKey, String(clamped));
      } catch {
        /* 저장 실패는 무시 — 이번 화면에서는 조절된 높이를 그대로 쓴다 */
      }
      return clamped;
    },
    [storageKey],
  );

  return [height, update, () => update(initial)] as const;
}

export function MapResizeHandle({
  height,
  onHeight,
  onReset,
  min = MIN_HEIGHT,
  max = MAX_HEIGHT,
  testId = 'map-resize-handle',
}: {
  height: number;
  onHeight: (height: number) => void;
  onReset?: () => void;
  min?: number;
  max?: number;
  testId?: string;
}) {
  const tr = useTranslate();
  const drag = useRef<{ id: number; startY: number; startHeight: number } | null>(null);
  const [active, setActive] = useState(false);
  const limit = useRef(max);
  limit.current = max;

  useEffect(() => {
    if (!active) return;
    const stop = () => setActive(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [active]);

  const begin = (event: ReactPointerEvent<HTMLDivElement>) => {
    // 마우스 오른쪽·보조 버튼은 무시한다.
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, startY: event.clientY, startHeight: height };
    setActive(true);
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    event.preventDefault();
    const maxForViewport = mapHeightLimit(limit.current, min);
    onHeight(Math.max(min, Math.min(maxForViewport, current.startHeight + (event.clientY - current.startY))));
  };

  const end = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === event.pointerId) {
      drag.current = null;
      setActive(false);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={tr('지도 높이 조절', 'Resize map height')}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={height}
      tabIndex={0}
      data-testid={testId}
      data-map-height={height}
      className={`map-resize-handle group relative z-[600] flex h-6 w-full touch-none select-none items-center justify-center max-[380px]:h-4 max-[380px]:before:absolute max-[380px]:before:inset-x-0 max-[380px]:before:-bottom-1 max-[380px]:before:-top-1 max-[380px]:before:content-[''] ${
        active ? 'cursor-ns-resize bg-brand-50/70' : 'cursor-ns-resize bg-transparent'
      }`}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onReset?.()}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault();
          const delta = event.key === 'ArrowUp' ? -24 : 24;
          /* v23.142 ③ — 키보드 ↑/↓ 도 드래그와 같은 화면 상한(mapHeightLimit)을 넘지 않는다. */
          onHeight(Math.max(min, Math.min(mapHeightLimit(limit.current, min), height + delta)));
        }
        if (event.key === 'Home' && onReset) {
          event.preventDefault();
          onReset();
        }
      }}
    >
      <span
        className={`flex h-[18px] items-center gap-1 rounded-full border px-2.5 text-[9.5px] font-bold shadow-sm transition-colors ${
          active ? 'border-brand-200 bg-white text-brand' : 'border-[#E5E8EB] bg-white/95 text-ink-faint'
        }`}
      >
        <ChevronsUpDown size={10} />
        {tr('지도 크기', 'Resize')}
      </span>
    </div>
  );
}
