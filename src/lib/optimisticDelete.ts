/**
 * v23.204 ③ — 삭제 '실행 취소' 공통 큐(토요 컨설팅 Q4).
 *
 * 타임라인 장소(PlanScreen)에만 있던 "화면에서 먼저 빼고 → 8초 뒤 저장소에서 지운다 →
 * 그 사이 [실행 취소]로 되살린다" 패턴을 공통 유틸로 뽑아, 보관함 장소(단건 X · 선택 삭제),
 * 준비물 항목, 내 저장 장소에도 같은 안전망을 붙인다.
 *
 * 규칙(타임라인과 동일):
 *   · 8초(OPTIMISTIC_DELETE_MS) 동안 대기 — 대기 중에 [실행 취소]하면 아무것도 지워지지 않는다.
 *   · 연속으로 지우면 큐에 쌓이고, 실행 취소 한 번에 모두 되살린다(토스트 라벨 `실행 취소 (N)`).
 *   · pagehide(앱 이탈)·dispose(화면 이탈) 때 대기 중인 삭제는 전부 확정한다.
 *   · 커밋(저장소 삭제)이 실패하면 onError 로 알린다 — 화면이 목록을 다시 불러올 수 있게.
 *   · 커밋은 큐가 순서대로 하나씩 실행한다(같은 레코드를 연달아 쓸 때 경합 방지).
 *
 * React·DOM 에 의존하지 않는 순수 큐 — 단위 검사에서 그대로 쓴다.
 */
export const OPTIMISTIC_DELETE_MS = 8000;

export interface OptimisticDeleteOptions<T> {
  /** 대기 시간이 끝나면 실제로 지운다(저장소 호출). */
  commit: (item: T) => Promise<void> | void;
  /** 커밋 실패 — 화면을 되돌리거나 다시 불러온다. */
  onError?: (item: T, error: unknown) => void;
  /** 실행 취소로 대기 중인 항목을 되살릴 때(큐에 있던 순서). */
  onUndo?: (items: T[]) => void;
  /** 대기 개수가 바뀔 때. */
  onChange?: (pendingCount: number) => void;
  /** 대기 시간(ms) — 기본 8000. */
  ms?: number;
  /** 같은 항목인지 가리는 열쇠 — 기본 `item.id`. */
  keyOf?: (item: T) => string;
  /** pagehide 때 대기 삭제를 확정할지 — 기본 true(브라우저에서만). */
  flushOnPageHide?: boolean;
}

export interface OptimisticDeleteQueue<T> {
  /** 대기열에 넣는다 — 지금 대기 중인 개수를 돌려준다. */
  enqueue: (item: T) => number;
  /** 여러 개를 한 번에 대기열에 넣는다(선택 삭제). */
  enqueueMany: (items: T[]) => number;
  /** 대기 중인 삭제를 모두 되살린다 — 되살린 항목을 돌려준다. */
  undo: () => T[];
  /** 대기 중인 삭제를 지금 바로 확정한다(pagehide·화면 이탈). */
  flush: () => void;
  /** 대기 중인 개수. */
  size: () => number;
  /** 대기 중인 항목(넣은 순서). */
  pending: () => T[];
  /** 대기 중인 열쇠 목록 — 다시 불러오기에서 지운 척하는 항목을 걸러낼 때. */
  keys: () => string[];
  has: (key: string) => boolean;
  /** pagehide 감시를 떼고 대기 삭제를 확정한다. */
  dispose: () => void;
}

export function createOptimisticDeleteQueue<T>(options: OptimisticDeleteOptions<T>): OptimisticDeleteQueue<T> {
  const ms = Math.max(0, options.ms ?? OPTIMISTIC_DELETE_MS);
  const keyOf = options.keyOf ?? ((item: T) => String((item as { id?: unknown } | null)?.id ?? JSON.stringify(item)));
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const items = new Map<string, T>();
  let chain: Promise<void> = Promise.resolve();
  let listening = false;

  const emit = () => options.onChange?.(items.size);

  const commitNow = (item: T) => {
    chain = chain.then(async () => {
      try {
        await options.commit(item);
      } catch (error) {
        options.onError?.(item, error);
      }
    });
    return chain;
  };

  const takeOne = (key: string): { ok: boolean; item: T } => {
    const timer = timers.get(key);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.delete(key);
    }
    if (!items.has(key)) return { ok: false, item: undefined as T };
    const item = items.get(key) as T;
    items.delete(key);
    return { ok: true, item };
  };

  const flush = () => {
    const entries = [...items.entries()];
    if (entries.length === 0) return;
    entries.forEach(([key]) => {
      const taken = takeOne(key);
      if (taken.ok) commitNow(taken.item);
    });
    emit();
  };

  const onPageHide = () => flush();

  const ensureListener = () => {
    if (listening || options.flushOnPageHide === false) return;
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('pagehide', onPageHide);
    listening = true;
  };

  const removeListener = () => {
    if (!listening) return;
    window.removeEventListener('pagehide', onPageHide);
    listening = false;
  };

  const enqueue = (item: T) => {
    ensureListener();
    const key = keyOf(item);
    const prev = timers.get(key);
    if (prev !== undefined) clearTimeout(prev);
    items.set(key, item);
    // 같은 열쇠를 다시 넣으면 순서를 맨 뒤로 옮긴다(최신 항목·최신 타이머로 대체).
    if (items.has(key) && [...items.keys()].length > 1) {
      const value = items.get(key) as T;
      items.delete(key);
      items.set(key, value);
    }
    const timer = setTimeout(() => {
      timers.delete(key);
      if (!items.has(key)) return;
      const value = items.get(key) as T;
      items.delete(key);
      emit();
      void commitNow(value);
    }, ms);
    timers.set(key, timer);
    emit();
    return items.size;
  };

  const enqueueMany = (list: T[]) => {
    list.forEach((item) => enqueue(item));
    return items.size;
  };

  const undo = () => {
    if (items.size === 0) return [];
    const restored: T[] = [];
    [...items.keys()].forEach((key) => {
      const taken = takeOne(key);
      if (taken.ok) restored.push(taken.item);
    });
    emit();
    options.onUndo?.(restored);
    return restored;
  };

  const dispose = () => {
    flush();
    removeListener();
  };

  return {
    enqueue,
    enqueueMany,
    undo,
    flush,
    size: () => items.size,
    pending: () => [...items.values()],
    keys: () => [...items.keys()],
    has: (key: string) => items.has(key),
    dispose,
  };
}
