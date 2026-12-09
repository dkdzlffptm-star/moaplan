import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { Sheet } from '../ui/Sheet';
import { dataMode } from '../../services/db';
import { suggestPlanB, type PlanBOption } from '../../services/aiService';
import { timeText } from '../../lib/itemOrder';
import { useLang, useTranslate } from '../../lib/i18n';
import { destinationCityLabel } from '../../lib/timezone';

type Reason = 'rain' | 'waiting' | 'closed';
type Tr = (ko: string, en: string, vars?: Record<string, string | number>) => string;

/**
 * 규칙 기반 대체안 — 실서버 Gemini 가 응답하지 않을 때 쓰는 기본값.
 * 화면 언어에 맞춰 문구를 만든다(저장되는 값이 아니라 '제안'이므로 언어별로 만들어도 된다). v23.11
 */
function optionsFor(dest: string, reason: Reason, tr: Tr): PlanBOption[] {
  if (reason === 'rain') {
    return [
      {
        placeName: tr(`${dest} 실내 복합문화공간 · 전시관`, `${dest} indoor culture complex · gallery`),
        category: 'sight',
        memo: tr('비 안 맞고 이동 가능한 실내 코스', 'An indoor course you can walk without getting wet'),
        cost: 15000,
      },
      {
        placeName: tr(`${dest} 대형 통창 북카페`, `${dest} big-window book cafe`),
        category: 'cafe',
        memo: tr('비 오는 날 여유롭게 머물기 좋은 실내', 'A calm indoor spot to sit out the rain'),
        cost: 14000,
      },
      {
        placeName: tr(`${dest} 아케이드 실내 쇼핑몰`, `${dest} indoor shopping arcade`),
        category: 'sight',
        memo: tr('식사·쇼핑 한 번에 해결', 'Meals and shopping in one stop'),
        cost: 0,
      },
    ];
  }
  if (reason === 'waiting') {
    return [
      {
        placeName: tr(`${dest} 도보 3분 숨은 로컬 맛집`, `${dest} hidden local spot, 3 min walk`),
        category: 'food',
        memo: tr('평점 4.6 이상 · 회전율 빠름 (웨이팅 10분 내)', 'Rated 4.6+ · fast turnover (under 10 min wait)'),
        cost: 22000,
      },
      {
        placeName: tr(`${dest} 즉시입장 브런치`, `${dest} walk-in brunch`),
        category: 'food',
        memo: tr('현재 대기 0팀 기준 추천', 'Chosen because no one is waiting right now'),
        cost: 26000,
      },
      {
        placeName: tr(`${dest} 테이크아웃 피크닉 · 벤치 코스`, `${dest} takeout picnic · bench spot`),
        category: 'cafe',
        memo: tr('줄 서지 않고 바로 즐기는 대체안', 'Skip the line and eat right away'),
        cost: 12000,
      },
    ];
  }
  return [
    {
      placeName: tr(`${dest} 오늘 열린 대체 명소`, `${dest} open alternative for today`),
      category: 'sight',
      memo: tr('휴무일을 피해 바로 갈 수 있는 곳', 'Somewhere you can go right now instead of a closed spot'),
      cost: 8000,
    },
    {
      placeName: tr(`${dest} 야외 산책 스팟`, `${dest} outdoor stroll spot`),
      category: 'sight',
      memo: tr('예약 없이 바로 방문 가능', 'No reservation needed'),
      cost: 0,
    },
    {
      placeName: tr(`${dest} 근처 로스터리 카페`, `${dest} nearby roastery cafe`),
      category: 'cafe',
      memo: tr('영업시간 여유로운 대체 카페', 'A backup cafe with long opening hours'),
      cost: 13000,
    },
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
  const tr = useTranslate();
  const lang = useLang();
  const [reason, setReason] = useState<Reason>('rain');
  const [aiOptions, setAiOptions] = useState<PlanBOption[] | null>(null);
  const [asking, setAsking] = useState(false);
  const live = dataMode === 'supabase';
  /** 제안 문구에 쓰는 여행지 이름 — EN 화면에서는 영문 도시명('Osaka indoor …')(v23.11). */
  const dest = destinationCityLabel(plan.destination, plan.destination_meta) || tr('근처', 'nearby');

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
    suggestPlanB({ placeName: item.title, destination: plan.destination || '', reason, lang })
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
  }, [open, item, reason, live, plan.destination, lang]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const localOptions = useMemo(() => (item ? optionsFor(dest, reason, tr) : []), [dest, reason, item, lang]);
  if (!item) return null;
  const options = aiOptions && aiOptions.length > 0 ? aiOptions : localOptions;
  const fromAi = Boolean(aiOptions && aiOptions.length > 0);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('대안 장소로 1초 교체', 'Swap in a backup in one tap')}
      subtitle={tr(`현재: ${item.title} (${timeText(item.time)})`, `Now: ${item.title} (${timeText(item.time)})`)}
    >
      <div className="space-y-3 pb-2">
        <div className="grid grid-cols-3 gap-1.5 text-[11.5px] font-bold">
          {([
            ['rain', tr('비 올 때 실내', 'Rainy day indoors')],
            ['waiting', tr('웨이팅 길 때', 'Long wait')],
            ['closed', tr('휴무·전환', 'Closed today')],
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
            {asking
              ? tr('Gemini가 지금 상황에 맞는 대체안을 찾는 중…', 'Gemini is looking for backups that fit right now…')
              : fromAi
                ? tr('Gemini 추천 (실제 방문 전 영업 여부 확인)', 'Gemini picks (check opening hours before you go)')
                : tr('앱 내 규칙 기반 추천', 'Suggested by the app')}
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
                {tr('교체', 'Swap')}
              </button>
            </div>
          ))}
        </div>
        <p className="flex items-center justify-center gap-1 text-[10.5px] text-ink-faint">
          <RefreshCw size={11} /> {tr('교체하면 카드 장소·메모·예상 비용이 바로 바뀌어요.', 'Swapping updates the place, note and est. cost on the card.')}
        </p>
      </div>
    </Sheet>
  );
}
