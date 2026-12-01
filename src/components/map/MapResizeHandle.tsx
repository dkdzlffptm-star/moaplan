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

export function clampMapHeight(value: number, max = MAX_HEIGHT): number {
  return Math.max(MIN_HEIGHT, Math.min(max, Math.round(value)));
}

export function useMapHeight(storageKey: string, initial: number) {
  const [height, setHeight] = useState(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const saved = raw ? Number(raw) : NaN;
      if (Number.isFinite(saved)) return clampMapHeight(saved, Math.max(MAX_HEIGHT, initial));
    } catch {
      /* 저장값이 없거나 막혀 있으면 기본 높이 */
    }
    return initial;
  });

  const update = useCallback(
    (next: number) => {
      const clamped = clampMapHeight(next, typeof window === 'undefined' ? MAX_HEIGHT : window.innerHeight * 0.82);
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
    const maxForViewport = Math.min(limit.current, Math.max(min, window.innerHeight * 0.82));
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
      className={`map-resize-handle group relative z-[600] flex h-6 w-full touch-none select-none items-center justify-center ${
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
          onHeight(Math.max(min, Math.min(limit.current, height + delta)));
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
