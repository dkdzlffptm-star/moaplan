/**
 * 무료 한도(원가 방어선) — AI 10초 코스·영수증 AI 스캔(v23.25).
 *
 * 무료로 계속 쓰는 것: 일정·공동편집·지도·도착 현황·수동 N빵.
 * 원가가 실제로 나가는 두 가지만 한도를 둔다.
 *   · AI 10초 코스: 계정당 2회
 *   · 영수증 AI 스캔: 일정당 3장
 * 팀 패스(베타에서는 무료로 켜짐)가 켜져 있으면 한도 없이 쓴다.
 *
 * 베타 단계라 서버 스키마를 늘리지 않고 기기에 남긴다(계정·일정 id 로 구분).
 * 정식 결제 전에는 서버 카운터로 옮길 자리다.
 */
const AI_FREE_TRIES = 2;
const RECEIPT_FREE_PER_PLAN = 3;

const aiKey = (userId: string) => `moaplan.free.ai.v1.${userId || 'anon'}`;
const receiptKey = (planId: string) => `moaplan.free.receipt.v1.${planId || 'none'}`;

function readCount(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function bump(key: string): number {
  const next = readCount(key) + 1;
  try {
    localStorage.setItem(key, String(next));
  } catch {
    /* 저장 못 하면 이번만 센다 */
  }
  return next;
}

export function aiTriesUsed(userId: string): number {
  return readCount(aiKey(userId));
}

export function recordAiTry(userId: string): number {
  return bump(aiKey(userId));
}

export function aiTriesLeft(userId: string, pro: boolean): number {
  if (pro) return Infinity;
  return Math.max(0, AI_FREE_TRIES - aiTriesUsed(userId));
}

export function receiptScansUsed(planId: string): number {
  return readCount(receiptKey(planId));
}

export function recordReceiptScan(planId: string): number {
  return bump(receiptKey(planId));
}

export function receiptScansLeft(planId: string, pro: boolean): number {
  if (pro) return Infinity;
  return Math.max(0, RECEIPT_FREE_PER_PLAN - receiptScansUsed(planId));
}

export { AI_FREE_TRIES, RECEIPT_FREE_PER_PLAN };
