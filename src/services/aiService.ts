import { generatePlanLocal, type GenerateOptions } from '../lib/ai';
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
  const fallback = generatePlanLocal(localOptions);

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('generate-plan', {
        body: {
          mode: request.mode,
          text: request.text,
          kind: request.kind,
          days: request.days,
          today: new Date().toISOString().slice(0, 10),
        },
      });
      if (!error) return normalize(data, fallback);
    } catch {
      /* Edge Function 미배포 · 오프라인 → 로컬 생성기로 대체 */
    }
  }

  // 데모 모드에서도 '생성 중' 흐름이 자연스럽게 보이도록 최소 지연
  await new Promise((resolve) => setTimeout(resolve, 850));
  return fallback;
}
