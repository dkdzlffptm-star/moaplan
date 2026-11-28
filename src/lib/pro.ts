import { useSyncExternalStore } from 'react';

const KEY = 'moaplan.pro.v1';
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'pro';
  } catch {
    return false;
  }
}

let current = read();

function emit() {
  listeners.forEach((fn) => fn());
}

export function isPro(): boolean {
  return current;
}

/** 데모에서 PRO 혜택(포토북 한도·무제한 등)을 체험할 때 사용한다. 결제는 일어나지 않는다. */
export function setPro(next: boolean) {
  current = next;
  try {
    if (next) localStorage.setItem(KEY, 'pro');
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function usePro(): boolean {
  return useSyncExternalStore(subscribe, () => current, () => false);
}
