import { useRef } from 'react';
import { createSubmitLock, createKeyedLock, type SubmitLock } from '../lib/submitLock';

/** 렌더 사이에 유지되는 제출 잠금. 버튼 연타로 두 번 저장되는 것을 막는다. */
export function useSubmitLock(): SubmitLock {
  const ref = useRef<SubmitLock | null>(null);
  if (!ref.current) ref.current = createSubmitLock();
  return ref.current;
}

/** 키별 잠금(좋아요·투표 등) — 렌더 사이에 유지된다. */
export function useKeyedLock() {
  const ref = useRef<ReturnType<typeof createKeyedLock> | null>(null);
  if (!ref.current) ref.current = createKeyedLock();
  return ref.current;
}
