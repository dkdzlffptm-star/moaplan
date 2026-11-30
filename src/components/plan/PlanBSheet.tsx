import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { Sheet } from '../ui/Sheet';
import { dataMode } from '../../services/db';
import { suggestPlanB, type PlanBOption } from '../../services/aiService';
import { timeText } from '../../lib/itemOrder';

type Reason = 'rain' | 'waiting' | 'closed';

function optionsFor(plan: Plan, reason: Reason): PlanBOption[] {
  const dest = plan.destination || '근처';
  if (reason === 'rain') {
    return [
      { placeName: `${dest} 실내 복합문화공간 · 전시관`, category: 'sight', memo: '비 안 맞고 이동 가능한 실내 코스', cost: 15000 },
      { placeName: `${dest} 대형 통창 북카페`, category: 'cafe', memo: '비 오는 날 여유롭게 머물기 좋은 실내', cost: 14000 },
      { placeName: `${dest} 아케이드 실내 쇼핑몰`, category: 'sight', memo: '식사·쇼핑 한 번에 해결', cost: 0 },
    ];
  }
  if (reason === 'waiting') {
    return [
      { placeName: `${dest} 도보 3분 숨은 로컬 맛집`, category: 'food', memo: '평점 4.6 이상 · 회전율 빠름 (웨이팅 10분 내)', cost: 22000 },
      { placeName: `${dest} 즉시입장 브런치`, category: 'food', memo: '현재 대기 0팀 기준 추천', cost: 26000 },
      { placeName: `${dest} 테이크아웃 피크닉 · 벤치 코스`, category: 'cafe', memo: '줄 서지 않고 바로 즐기는 대체안', cost: 12000 },
    ];
  }
  return [
    { placeName: `${dest} 오늘 열린 대체 명소`, category: 'sight', memo: '휴무일을 피해 바로 갈 수 있는 곳', cost: 8000 },
    { placeName: `${dest} 야외 산책 스팟`, category: 'sight', memo: '예약 없이 바로 방문 가능', cost: 0 },
    { placeName: `${dest} 근처 로스터리 카페`, category: 'cafe', memo: '영업시간 여유로운 대체 카페', cost: 13000 },
  ];
}

export function PlanBSheet({
  open,
  plan,
  item,
  onClose,
  onPick,
}: {
  open: boolean;
  plan: Plan;
  item: PlanItem | null;
  onClose: () => void;
  onPick: (option: PlanBOption) => Promise<void> | void;
}) {
  const [reason, setReason] = useState<Reason>('rain');
  const [aiOptions, setAiOptions] = useState<PlanBOption[] | null>(null);
  const [asking, setAsking] = useState(false);
  const live = dataMode === 'supabase';

  useEffect(() => {
    if (open) {
      setReason('rain');
      setAiOptions(null);
    }
  }, [open]);

  // 실서버 모드에서는 Gemini(plan-b)에게 현장 상황에 맞는 대체안을 물어본다. 실패하면 아래 규칙 기반 추천을 그대로 쓴다.
  useEffect(() => {
    if (!open || !item || !live) return;
    let alive = true;
    setAsking(true);
    setAiOptions(null);
    suggestPlanB({ placeName: item.title, destination: plan.destination || '', reason })
      .then((options) => {
        if (!alive) return;
        if (options && options.length > 0) setAiOptions(options);
      })
      .finally(() => {
        if (alive) setAsking(false);
      });
    return () => {
      alive = false;
    };
  }, [open, item, reason, live, plan.destination]);

  const localOptions = useMemo(() => (item ? optionsFor(plan, reason) : []), [plan, reason, item]);
  if (!item) return null;
  const options = aiOptions && aiOptions.length > 0 ? aiOptions : localOptions;
  const fromAi = Boolean(aiOptions && aiOptions.length > 0);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="현장 플랜 B 1초 교체"
      subtitle={`현재: ${item.title} (${timeText(item.time)})`}
    >
      <div className="space-y-3 pb-2">
        <div className="grid grid-cols-3 gap-1.5 text-[11.5px] font-bold">
          {([
            ['rain', '비 올 때 실내'],
            ['waiting', '웨이팅 길 때'],
            ['closed', '휴무·전환'],
          ] as [Reason, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setReason(key)}
              className={`rounded-xl border py-2 ${
                reason === key ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-[#E5E8EB] bg-[#F7F8FA] text-ink-soft'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {live && (
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600">
            <Sparkles size={12} />
            {asking ? 'Gemini가 지금 상황에 맞는 대체안을 찾는 중…' : fromAi ? 'Gemini 추천 (실제 방문 전 영업 여부 확인)' : '앱 내 규칙 기반 추천'}
          </p>
        )}
        <div className="space-y-2">
          {options.map((opt) => (
            <div key={opt.placeName} className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5E8EB] p-3">
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-ink">{opt.placeName}</p>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] text-ink-mute">{opt.memo}</p>
              </div>
              <button
                type="button"
                onClick={() => onPick(opt)}
                className="shrink-0 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11.5px] font-bold text-white"
              >
                교체
              </button>
            </div>
          ))}
        </div>
        <p className="flex items-center justify-center gap-1 text-[10.5px] text-ink-faint">
          <RefreshCw size={11} /> 교체하면 카드 장소·메모·예상 비용이 바로 바뀌어요.
        </p>
      </div>
    </Sheet>
  );
}
