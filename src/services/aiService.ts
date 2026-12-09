import { generatePlanLocal, type GenerateOptions } from '../lib/ai';
import { todayISO } from '../lib/date';
import type { GeneratedItem, GeneratedPlan, ItemCategory, PlanKind } from '../types';
import { supabase } from './supabaseClient';

const VALID_CATEGORIES: ItemCategory[] = ['food', 'cafe', 'stay', 'move', 'sight', 'etc'];

function normalize(raw: unknown, fallback: GeneratedPlan): GeneratedPlan {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const itemsRaw = Array.isArray(obj.items) ? obj.items : null;
  if (!itemsRaw || itemsRaw.length === 0) return fallback;

  const items: GeneratedItem[] = itemsRaw
    .map((row) => {
      const r = row as Record<string, unknown>;
      const category = VALID_CATEGORIES.includes(r.category as ItemCategory)
        ? (r.category as ItemCategory)
        : 'etc';
      const time = typeof r.time === 'string' ? r.time.slice(0, 5) : '10:00';
      return {
        day_index: Math.max(1, Number(r.day_index) || 1),
        time: /^\d{2}:\d{2}$/.test(time) ? time : '10:00',
        title: String(r.title ?? '').trim() || '자유 일정',
        category,
        memo: String(r.memo ?? ''),
        cost: Math.max(0, Number(r.cost) || 0),
      };
    })
    .filter((i) => i.title);

  return {
    title: String(obj.title ?? fallback.title),
    destination: String(obj.destination ?? fallback.destination),
    summary: String(obj.summary ?? fallback.summary),
    items,
  };
}

export interface AiRequest {
  mode: 'line' | 'chat';
  text: string;
  kind: PlanKind;
  days: number;
}

export async function generatePlan(request: AiRequest): Promise<GeneratedPlan> {
  const localOptions: GenerateOptions = {
    mode: request.mode,
    text: request.text,
    kind: request.kind,
    days: request.days,
  };
  const fallback: GeneratedPlan = { ...generatePlanLocal(localOptions), source: 'local' };
  /** 왜 앱 내 생성기로 대체했는지 — 조용히 넘기지 않고 화면에서 한 줄 알려 준다. */
  let reason: GeneratedPlan['fallback_reason'];

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('generate-plan', {
        body: {
          mode: request.mode,
          text: request.text,
          kind: request.kind,
          days: request.days,
          today: todayISO(),
        },
      });
      if (!error) return { ...normalize(data, fallback), source: 'gemini' };
      // 429(사용 한도)와 그 밖의 서버 오류를 구분해 안내 문구를 다르게 한다.
      const status = (error as { context?: { status?: number } } | null)?.context?.status;
      reason = status === 429 ? 'quota' : 'server';
    } catch {
      reason = 'server';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) reason = 'offline';

  // 데모 모드에서도 '생성 중' 흐름이 자연스럽게 보이도록 최소 지연
  await new Promise((resolve) => setTimeout(resolve, 850));
  return reason ? { ...fallback, fallback_reason: reason } : fallback;
}

export interface ReceiptScanResult {
  title: string;
  amount: number;
  /** 영수증에 적힌 결제 통화 (예: JPY). 판단 못 하면 KRW */
  currency: string;
  /** 영수증에 원화 금액이 함께 찍혀 있으면 그 값 */
  amount_krw?: number;
  category: 'food' | 'cafe' | 'stay' | 'move' | 'etc';
  note: string;
  source: 'gemini' | 'local';
}

/** 영수증·예약 캡처 사진을 Gemini 비전(scan-receipt Edge Function)으로 읽는다. */
export async function scanReceipt(
  dataUrl: string,
  mimeType: string,
  hintCurrency?: string,
): Promise<ReceiptScanResult | null> {
  if (!supabase) return null;
  try {
    const image = dataUrl.replace(/^data:[^,]+,/, '');
    const { data, error } = await supabase.functions.invoke('scan-receipt', {
      body: { image, mimeType, hintCurrency },
    });
    if (error || !data || typeof data.title !== 'string') return null;
    return {
      title: String(data.title ?? '').trim(),
      amount: Math.max(0, Math.round((Number(data.amount) || 0) * 100) / 100),
      currency: String(data.currency ?? 'KRW').toUpperCase(),
      amount_krw: Math.max(0, Math.round(Number(data.amount_krw) || 0)),
      category: ['food', 'cafe', 'stay', 'move', 'etc'].includes(String(data.category))
        ? (data.category as ReceiptScanResult['category'])
        : 'etc',
      note: String(data.note ?? ''),
      source: 'gemini',
    };
  } catch {
    return null;
  }
}

export interface PlanBOption {
  placeName: string;
  category: ItemCategory;
  memo: string;
  cost: number;
  source?: 'gemini' | 'local';
}

/** 현장 상황(비·웨이팅·휴무)에 맞는 대체 장소 3곳을 Gemini(plan-b)로 추천받는다. */
export async function suggestPlanB(input: {
  placeName: string;
  destination: string;
  reason: 'rain' | 'waiting' | 'closed';
  /** 화면 언어 — EN 이면 대체안 이름·메모도 영문으로 돌려받는다(v23.11). */
  lang?: 'ko' | 'en';
}): Promise<PlanBOption[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.functions.invoke('plan-b', { body: input });
    const options = (data as { options?: unknown })?.options;
    if (error || !Array.isArray(options) || options.length === 0) return null;
    return options.slice(0, 3).map((raw) => {
      const row = raw as Record<string, unknown>;
      return {
        placeName: String(row.placeName ?? '').trim(),
        category: VALID_CATEGORIES.includes(row.category as ItemCategory)
          ? (row.category as ItemCategory)
          : 'etc',
        memo: String(row.memo ?? ''),
        cost: Math.max(0, Math.round(Number(row.cost) || 0)),
        source: 'gemini' as const,
      };
    });
  } catch {
    return null;
  }
}
