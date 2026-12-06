/**
 * 중복 제출 잠금 — 버튼 연타·동시 호출에서 한 번만 실행한다.
 *
 * 화면의 `saving` 상태는 다음 렌더에야 반영되기 때문에, 같은 프레임에서 두 번 눌리면
 * 두 요청이 모두 나간다(일정 2개 생성, 장소 2건 추가, 좋아요 2번). 서버 응답을 기다리는
 * 동안은 이 잠금이 두 번째 호출을 조용히 넘긴다.
 *
 * 잠금은 반드시 finally 에서 풀어, 실패해도 다시 시도할 수 있게 한다.
 */
export interface SubmitLock {
  /** 지금 실행 중인가 */
  readonly busy: boolean;
  /** 실행 중이면 false. 아니면 잠그고 true. */
  tryEnter(): boolean;
  /** 잠금 해제 */
  release(): void;
  /** fn 을 한 번만 실행한다. 이미 실행 중이면 undefined. */
  run<T>(fn: () => Promise<T> | T): Promise<T | undefined>;
}

export function createSubmitLock(): SubmitLock {
  let busy = false;
  return {
    get busy() {
      return busy;
    },
    tryEnter() {
      if (busy) return false;
      busy = true;
      return true;
    },
    release() {
      busy = false;
    },
    async run<T>(fn: () => Promise<T> | T): Promise<T | undefined> {
      if (busy) return undefined;
      busy = true;
      try {
        return await fn();
      } finally {
        busy = false;
      }
    },
  };
}

/**
 * 키별 잠금 — 좋아요·투표처럼 여러 항목을 각각 잠글 때 쓴다.
 * 같은 키의 요청이 진행 중이면 false 를 돌려주고, 다른 키는 그대로 실행된다.
 */
export function createKeyedLock() {
  const busy = new Set<string>();
  return {
    isBusy(key: string): boolean {
      return busy.has(key);
    },
    tryEnter(key: string): boolean {
      if (busy.has(key)) return false;
      busy.add(key);
      return true;
    },
    release(key: string) {
      busy.delete(key);
    },
    get size() {
      return busy.size;
    },
  };
}
