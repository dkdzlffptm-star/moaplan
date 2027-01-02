import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, RefreshCw, Trash2, UserRound } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { uid } from '../../lib/format';
import { getLang, useTranslate } from '../../lib/i18n';
import { addDays, dayCount, formatShort } from '../../lib/date';
import { forecastForDate, weatherStaleLabel, type ForecastInfo } from '../../lib/weather';
import { packingCount, recommendPacking, type PackingGroup, type PackingItemDef } from '../../lib/packing';
import { isOverseasPlan } from '../../lib/timezone';
import { currencyForDestination } from '../../lib/planCurrency';
import type { ChecklistEntry, Member, Plan } from '../../types';
import { OPTIMISTIC_DELETE_MS, createOptimisticDeleteQueue } from '../../lib/optimisticDelete';

/** 준비물 추천 묶음 — 한 번에 담아 타이핑을 줄인다. 담을 때 중복은 건너뛴다. */
const CHECKLIST_PACKS: { id: string; emoji: string; ko: string; en: string; items: [string, string][] }[] = [
  {
    id: 'overseas',
    emoji: '✈️',
    ko: '해외여행 기본팩',
    en: 'Overseas basics',
    items: [
      ['여권', 'Passport'],
      ['항공권·탑승권', 'Ticket'],
      ['유심·eSIM·로밍', 'SIM / eSIM / roaming'],
      ['충전기·보조배터리', 'Charger / power bank'],
      ['돼지코 어댑터', 'Plug adapter'],
      ['상비약', 'Medicines'],
      ['현금·카드', 'Cash / cards'],
    ],
  },
  {
    id: 'daytrip',
    emoji: '🎒',
    ko: '당일치기팩',
    en: 'Day trip',
    items: [
      ['보조배터리', 'Power bank'],
      ['우산', 'Umbrella'],
      ['물', 'Water'],
      ['간식', 'Snacks'],
      ['편한 신발', 'Comfortable shoes'],
    ],
  },
  {
    id: 'stay',
    emoji: '🛏️',
    ko: '1박 2일팩',
    en: 'One night',
    items: [
      ['세면도구', 'Toiletries'],
      ['여분 옷', 'Change of clothes'],
      ['충전기', 'Charger'],
      ['상비약', 'Medicines'],
      ['속옷·양말', 'Underwear / socks'],
    ],
  },
];

export function ChecklistTab({
  plan,
  onChanged,
  forecast,
  onRetryWeather,
  weatherRetrying = false,
  weatherRetryFailed = false,
}: {
  plan: Plan;
  onChanged: (plan: Plan) => void;
  /** 일정 화면이 받아 둔 현재 날씨 + 16일 예보 (날씨 맞춤 준비물 추천에 쓴다) */
  forecast?: ForecastInfo | null;
  /** v23.99 ② — 날씨 API 실패 시 '다시 시도' → 일정 화면이 캐시를 건너뛰고 다시 받는다 */
  onRetryWeather?: () => void;
  weatherRetrying?: boolean;
  /** v23.101 ② — 방금 '다시 시도'도 실패했음을 폴백 줄 아래에 분명히 알린다 */
  weatherRetryFailed?: boolean;
}) {
  const toast = useToast();
  const tr = useTranslate();
  /** 여행 모드 — 준비물 예시·추천 묶음·예보 문구를 여행/일상으로 나눈다(v23.25). */
  const travel = Boolean(plan.travel_mode);
  /** v23.86 ② — travel_mode 가 없어도 해외 목적지 일정이면 해외여행 기본팩을 붙인다(공유·가져오기 일정 포함).
   *  다만 국내 목적지(제주 등 KRW)에 여행 모드만 켜진 일정에는 해외팩(여권·어댑터)을 띄우지 않는다(교차검증 반영). */
  const overseasTrip = isOverseasPlan(plan) || (travel && (!plan.destination?.trim() || currencyForDestination(plan.destination) !== 'KRW'));
  const [text, setText] = useState('');
  const [assignee, setAssignee] = useState('공통');
  const [members, setMembers] = useState<Member[]>([]);
  const [saving, setSaving] = useState(false);
  /** 날씨 추천은 처음 열 때 목록이 비어 있으면 펼친 상태로 시작하고, 그 뒤로는 사람이 누른 대로만 바뀐다(담는 순간 자동으로 접혀 화면이 튀지 않게 — v23.24) */
  const [weatherOpen, setWeatherOpen] = useState(() => (plan.checklist ?? []).length === 0);
  /**
   * 추천 묶음 — 일상 일정(여행 모드 OFF)에는 여행 전용 '해외여행 기본팩'을 보여 주지 않는다.
   * 여행 모드에서도 1박 이상이면 1박 묶음을 함께 둔다.
   */
  const tripDays = dayCount(plan.start_date, plan.end_date);
  const packs = CHECKLIST_PACKS.filter((pack) => {
    if (pack.id === 'overseas') return overseasTrip;
    if (pack.id === 'stay') return tripDays > 1;
    // 당일치기팩은 1일 일정에서만 — 여러 날 여행에는 1박 묶음이 맞다.
    return tripDays <= 1;
  });
  const overseasPack = packs.find((pack) => pack.id === 'overseas') ?? null;
  const fullList = plan.checklist ?? [];
  /**
   * v23.206 ③ — 삭제 실행 취소(토요 컨설팅 Q4): 누른 즉시 목록에서 숨기고 8초 뒤에 저장한다.
   * 그 사이 [실행 취소]하면 서버 쓰기 없이 목록에 그대로 남는다.
   */
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const list = useMemo(() => fullList.filter((c) => !pendingIds.includes(c.id)), [fullList, pendingIds]);
  const done = list.filter((c) => c.done).length;
  const percent = list.length === 0 ? 0 : Math.round((done / list.length) * 100);

  /**
   * 여행 기간 중 예보가 있는 날만 모은다.
   * 16일 예보 밖(먼 미래)이면 현지 현재 날씨 하루를 기준으로 삼고, 그 사실을 카드에 적는다.
   */
  const packing = useMemo(() => {
    /* v23.99 ② — 실시간 실패(failed)일 때는 추정 날씨로 추천을 만들지 않고 폴백·재시도 줄을 보여 준다. */
    if (!forecast || forecast.failed || !plan.destination?.trim()) return null;
    const days = dayCount(plan.start_date, plan.end_date);
    const inRange = Array.from({ length: Math.min(days, 40) }, (_, i) =>
      forecastForDate(forecast, addDays(plan.start_date, i)),
    ).filter((day): day is NonNullable<typeof day> => Boolean(day));

    const basis: 'forecast' | 'now' = inRange.length > 0 ? 'forecast' : 'now';
    const weatherDays =
      basis === 'forecast'
        ? inRange.map((day) => ({ date: day.date, tMin: day.tMin, tMax: day.tMax, precip: day.precip, code: day.code }))
        : forecast.current
          ? [{ tMin: forecast.current.temp, tMax: forecast.current.temp, precip: 0, code: 0 }]
          : [];
    if (weatherDays.length === 0) return null;
    const groups = recommendPacking(
      weatherDays,
      list.map((item) => item.text),
      basis,
    );
    const rangeLabel =
      days <= 1
        ? formatShort(plan.start_date)
        : `${formatShort(plan.start_date)}~${formatShort(addDays(plan.start_date, days - 1))}`;
    return { groups, basis, rangeLabel, location: forecast.location };
  }, [forecast, plan.destination, plan.start_date, plan.end_date, list]);

  /**
   * 이미 담긴 준비물인지 — 저장된 문구는 담을 때의 화면 언어로 굳는다.
   * KO 로 담은 뒤 EN 으로 바꿔 같은 팩을 다시 담으면 문구가 달라 중복되므로,
   * 두 표기(한국어·영문)를 모두 보고 건너뛴다(v23.13).
   */
  const alreadyOn = (existing: Set<string>, ko: string, en: string) =>
    existing.has(ko.trim().toLowerCase()) || existing.has(en.trim().toLowerCase());

  /** 날씨 추천 묶음 담기 — 이미 있는 준비물은 건너뛴다. */
  const addWeatherItems = async (items: PackingItemDef[]) => {
    const existing = new Set(fullList.map((item) => item.text.trim().toLowerCase()));
    const additions = items
      .filter((item) => !alreadyOn(existing, item.ko, item.en))
      .map((item) => tr(item.ko, item.en))
      .map((text) => ({ id: uid('ck'), text, done: false, assignee: '공통' }) as ChecklistEntry);
    if (additions.length === 0) {
      toast.show(tr('이미 다 담겨 있어요.', 'Everything is already on the list.'));
      return;
    }
    await persist([...fullList, ...additions]);
    toast.show(
      tr(`날씨 맞춤 준비물 ${additions.length}개를 담았어요.`, `Added ${additions.length} weather items.`),
      'success',
    );
  };

  useEffect(() => {
    let alive = true;
    db.listMembers(plan.id)
      .then((rows) => {
        if (alive) setMembers(rows);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [plan.id]);

  const persist = async (next: ChecklistEntry[]) => {
    setSaving(true);
    try {
      const updated = await db.updatePlan(plan.id, { checklist: next });
      onChanged(updated);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '체크리스트를 저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const planRef = useRef(plan);
  planRef.current = plan;
  const liveRef = useRef({ toast, tr, onChanged });
  liveRef.current = { toast, tr, onChanged };
  const deleteQueueRef = useRef<ReturnType<typeof createOptimisticDeleteQueue<ChecklistEntry>> | null>(null);
  if (!deleteQueueRef.current) {
    deleteQueueRef.current = createOptimisticDeleteQueue<ChecklistEntry>({
      commit: async (entry) => {
        const latest = planRef.current.checklist ?? [];
        if (!latest.some((c) => c.id === entry.id)) return;
        const updated = await db.updatePlan(planRef.current.id, { checklist: latest.filter((c) => c.id !== entry.id) });
        planRef.current = updated;
        liveRef.current.onChanged(updated);
        setPendingIds((prev) => prev.filter((id) => id !== entry.id));
      },
      onError: (entry, error) => {
        const { toast: tst, tr: tt } = liveRef.current;
        tst.show(error instanceof Error ? error.message : tt('준비물을 삭제하지 못했어요.', "Couldn't delete the item."), 'error');
        setPendingIds((prev) => prev.filter((id) => id !== entry.id));
      },
      onUndo: (items) => {
        const ids = new Set(items.map((i) => i.id));
        setPendingIds((prev) => prev.filter((id) => !ids.has(id)));
      },
    });
  }
  useEffect(
    () => () => {
      deleteQueueRef.current?.dispose();
    },
    [],
  );
  const undoChecklistDeletes = useCallback(() => {
    deleteQueueRef.current?.undo();
  }, []);
  /** 준비물 한 항목 삭제 — 즉시 숨기고 8초 뒤 저장, 그 사이 [실행 취소]. */
  const deleteItemWithUndo = (item: ChecklistEntry) => {
    setPendingIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    const queued = deleteQueueRef.current?.enqueue(item) ?? 0;
    toast.show(
      tr(`준비물에서 삭제했어요 · ${item.text}`, `Deleted from the list · ${item.text}`),
      'success',
      {
        duration: OPTIMISTIC_DELETE_MS,
        action: {
          label: queued > 1 ? tr(`실행 취소 (${queued})`, `Undo (${queued})`) : tr('실행 취소', 'Undo'),
          onClick: undoChecklistDeletes,
        },
      },
    );
  };

  const add = async () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    await persist([...fullList, { id: uid('ck'), text: value, done: false, assignee }]);
  };

  const cycleAssignee = (item: ChecklistEntry) => {
    const pool = ['공통', ...members.map((m) => m.name)];
    const current = item.assignee ?? '공통';
    const idx = pool.indexOf(current);
    const next = pool[(idx + 1) % pool.length];
    void persist(fullList.map((c) => (c.id === item.id ? { ...c, assignee: next } : c)));
    toast.show(`담당자: ${next}`);
  };

  /** 추천 묶음 한 번에 담기 — 이미 있는 준비물은 건너뛰고, 담은 개수를 알려 준다. */
  const addPack = async (pack: (typeof CHECKLIST_PACKS)[number]) => {
    const existing = new Set(fullList.map((c) => c.text.trim().toLowerCase()));
    const additions = pack.items
      .filter(([ko, en]) => !alreadyOn(existing, ko, en))
      .map(([ko, en]) => ({ id: uid('ck'), text: tr(ko, en), done: false, assignee: '공통' }) as ChecklistEntry);
    if (additions.length === 0) {
      toast.show(tr('이미 다 담겨 있어요.', 'Everything is already on the list.'));
      return;
    }
    await persist([...fullList, ...additions]);
    toast.show(
      tr(
        `${pack.ko} ${additions.length}개를 담았어요.`,
        `Added ${additions.length} to “${pack.en}”.`,
      ),
      'success',
    );
  };

  return (
    /* v23.206 ② — 삭제 실행 취소 토스트가 떠 있는 동안은 목록 아래 스크롤 여유를 늘려 마지막 준비물 카드가 토스트 위로 올라올 수 있게 한다. */
    /* v23.206 ① — sticky 헤더(약 101px · safe-top 포함) 아래로 앵커·scrollIntoView 가 카드를 숨기지 않도록 scroll-mt 를 둔다. */
    <div className={`scroll-mt-[calc(env(safe-area-inset-top,0px)+104px)] space-y-3 ${pendingIds.length > 0 ? 'pb-[calc(env(safe-area-inset-bottom,0px)+120px)]' : 'pb-4'}`} data-checklist-undo-slack={pendingIds.length > 0 ? '1' : '0'}>
      <div className="card p-4" data-testid="checklist-progress">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[12px] font-semibold text-ink-mute">공용 준비물 체크</p>
            <p className="mt-1.5 text-[19px] font-extrabold text-ink">
              {done}
              <span className="text-[13px] font-bold text-ink-faint"> / {list.length} 완료</span>
            </p>
          </div>
          <span className="text-[13px] font-extrabold text-brand">{percent}%</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#EEF1F5]">
          <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {/*
       * v23.99 ② — 무료 날씨 API(Open-Meteo) 일일 한도·실패 상태 UI. 종전에는 추정 날씨로 카드를 띄우거나 아예 숨겨
       * '날씨가 없다'처럼 보였다 → 가벼운 폴백 줄과 '다시 시도' 버튼을 둔다(정상 응답일 때는 아래 기존 날씨 카드 그대로).
       */}
      {forecast?.failed && plan.destination?.trim() && (
        <div
          className="card p-3"
          data-testid="checklist-weather-fallback"
          role="status"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-[12px] font-semibold leading-snug text-ink-soft">
              {/* v23.112 ⑤ — 폴백 상태 문구 원칙 통일: 지도('구글맵 연결이 안 돼 …')와 같은 '… 연결이 안 돼요' 톤으로 담백하게. */}
              🌤 {tr('날씨 연결이 안 돼요', 'Weather connection is down')}
            </p>
            {onRetryWeather && (
              <button
                type="button"
                onClick={onRetryWeather}
                disabled={weatherRetrying}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-[12px] font-bold text-brand disabled:opacity-50"
                data-testid="checklist-weather-retry"
              >
                <RefreshCw
                  size={11}
                  className={weatherRetrying ? 'animate-spin motion-reduce:animate-none' : ''}
                  aria-hidden="true"
                />
                {weatherRetrying ? tr('불러오는 중…', 'Loading…') : tr('다시 시도', 'Retry')}
              </button>
            )}
          </div>
          {/* v23.101 ② — TTL 이 지난 캐시라도 마지막 성공 값이 있으면 갱신 시각과 함께 보여 준다. */}
          {forecast.lastGood && (
            <p className="mt-1 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="checklist-weather-stale">
              {forecast.lastGood.emoji} {weatherStaleLabel(forecast.lastGood, Date.now(), getLang() === 'en')}
              <span className="text-ink-faint"> · {tr('마지막 성공 값', 'last good value')}</span>
            </p>
          )}
          {/*
           * v23.101 ② — '다시 시도'가 또 실패하면 결과를 사용자에게 분명히 말한다.
           * v23.104 ② — 실패 사실은 상단 토스트('다시 시도했지만 아직 못 불러왔어요')가 말하므로,
           * 카드 안 주황 줄은 다음 행동만 한 줄로 남긴다(Gemini Pro: 실패 피드백 중복 축소).
           */}
          {weatherRetryFailed && (
            <p className="mt-1 text-[12px] font-semibold leading-snug text-[#9C5F00]" data-testid="checklist-weather-retry-result">
              {tr('잠시 뒤 다시 시도해 주세요.', 'Please try again shortly.')}
            </p>
          )}
        </div>
      )}

      {packing && (packing.groups.length > 0 || packing.basis === 'forecast') && (
        <div className="card p-3.5" data-testid="checklist-weather" data-open={weatherOpen ? '1' : '0'}>
          <button
            type="button"
            onClick={() => setWeatherOpen((v) => !v)}
            className="flex min-h-[32px] w-full items-center justify-between gap-2 text-left"
            aria-expanded={weatherOpen}
          >
            <p className="text-[12.5px] font-extrabold text-ink">
              🌤 {tr('날씨 맞춤 준비물', 'Weather-ready packing')}
              {packing.groups.length > 0 && (
                <span className="ml-1 text-[10.5px] font-bold text-brand" data-testid="checklist-weather-count">
                  {tr(`+${packingCount(packing.groups)}개`, `+${packingCount(packing.groups)}`)}
                </span>
              )}
            </p>
            <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-ink-faint">
              {packing.rangeLabel}
              <ChevronDown
                size={12}
                className={`transition-transform ${weatherOpen ? 'rotate-180' : ''}`}
              />
            </span>
          </button>
          <p className="mt-0.5 text-[10.5px] font-semibold text-ink-mute" data-testid="checklist-weather-basis">
            {packing.location} ·{' '}
            {packing.basis === 'forecast'
              ? travel
                ? tr('여행 기간 예보 기준', 'Based on the trip forecast')
                : tr('약속 날짜 예보 기준', "Based on that day's forecast")
              : travel
                ? tr('현지 현재 날씨 기준 (예보 범위 밖)', 'Local weather now (beyond forecast)')
                : tr('지금 날씨 기준 (예보 범위 밖)', 'Current weather (beyond forecast)')}
          </p>

          {packing.groups.length === 0 ? (
            <p className="mt-2 rounded-xl bg-[#F1FBF5] px-3 py-2 text-[11.5px] font-semibold text-[#0F7A45]" data-testid="checklist-weather-done">
              {tr('날씨에 맞는 준비물은 이미 다 챙겼어요.', 'You already have everything the weather calls for.')}
            </p>
          ) : weatherOpen ? (
            <>
              <div className="mt-2 space-y-1.5">
                {packing.groups.map((group: PackingGroup) => (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => void addWeatherItems(group.items)}
                    disabled={saving}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] px-3 py-2 text-left active:bg-[#E9F2FF] disabled:opacity-50"
                    data-testid={`checklist-weather-add-${group.id}`}
                  >
                    <span className="text-[16px]">{group.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] font-extrabold leading-tight text-brand">
                        {tr(group.labelKo, group.labelEn)} · {tr(group.reasonKo, group.reasonEn)}
                      </span>
                      {/*
                       * v23.187 ③ — '+3'인데 아래 품목이 '두꺼운 외투 · 목도리·장갑 · 보습제·립밤'처럼
                       * 가운뎃점으로 이어져 5개처럼 읽혔다(실제 3항목). 항목을 한 개씩 작은 칩으로
                       * 나란히 둔어 칩 수 = 추천 개수(+3개)가 눈으로 맞는다.
                       */}
                      <span className="mt-1 flex flex-wrap items-center gap-1" data-testid={`checklist-weather-items-${group.id}`}>
                        {group.items.map((item) => (
                          <span
                            key={item.ko}
                            className="rounded-md bg-white px-1.5 py-[1px] text-[10px] font-semibold text-brand/90 ring-1 ring-[#DCE9FF]"
                          >
                            {tr(item.ko, item.en)}
                          </span>
                        ))}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10.5px] font-extrabold text-brand">
                      {tr(`+${group.items.length}개`, `+${group.items.length}`)}
                    </span>
                  </button>
                ))}
              </div>
              {packingCount(packing.groups) > 1 && (
                <button
                  type="button"
                  onClick={() => void addWeatherItems(packing.groups.flatMap((group) => group.items))}
                  disabled={saving}
                  className="mt-1.5 w-full rounded-xl border border-brand/25 bg-white py-2 text-[11.5px] font-bold text-brand disabled:opacity-50"
                  data-testid="checklist-weather-add-all"
                >
                  {tr(
                    `추천 ${packingCount(packing.groups)}개 한 번에 담기`,
                    `Add all ${packingCount(packing.groups)}`,
                  )}
                </button>
              )}
            </>
          ) : (
            <p className="mt-1.5 text-[10.5px] font-semibold text-ink-mute">
              {tr('눌러서 더 담기', 'Tap to add')} ·{' '}
              {packing.groups.map((group: PackingGroup) => tr(group.labelKo, group.labelEn)).join(' · ')}
            </p>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <select
          className="input w-[86px] shrink-0 px-2 py-3 text-[13px] font-bold"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          aria-label="담당자"
        >
          <option value="공통">공통</option>
          {members.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
        <input
          className="input flex-1"
          placeholder={overseasTrip ? tr('예) 여권, 상비약', 'e.g. Passport, medicines') : tr('예) 우산, 보조배터리', 'e.g. Umbrella, power bank')}
          value={text}
          maxLength={60}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          disabled={saving || !text.trim()}
          className="flex w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white disabled:opacity-40"
          aria-label="체크리스트 추가"
        >
          <Plus size={20} />
        </button>
      </div>
      <p className="px-1 text-[11px] text-ink-faint">담당자 배지를 탭하면 챙길 사람을 바로 바꿀 수 있어요.</p>

      <div className="space-y-1.5">
        {list.length === 0 && (
          <div className="rounded-2xl bg-white/70 px-5 py-7 text-center" data-testid="checklist-empty">
            <span className="text-[26px]">🎒</span>
            <p className="mt-2 text-[13px] font-semibold text-ink-soft">
              {tr('챙길 것이 고민이면 아래 추천 묶음에서 골라 보세요', 'Tap a pack below to start your list')}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
              {overseasTrip
                ? tr('여권·상비약처럼 빠뜨리기 쉬운 것부터 담아 드려요.', 'We add the easy-to-forget things first.')
                : tr('우산·보조배터리처럼 빠뜨리기 쉬운 것부터 담아 드려요.', 'We add the easy-to-forget things first.')}
            </p>
            {/* v23.86 ② — 해외여행이면 기본 템플릿(여권·유심·어댑터 등)을 빈 화면에서 1탭으로 붙인다. */}
            {overseasPack && (
              <button
                type="button"
                onClick={() => void addPack(overseasPack)}
                disabled={saving}
                className="mt-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] px-3 text-[12px] font-bold text-brand active:bg-[#E9F2FF] disabled:opacity-50"
                data-testid="checklist-empty-overseas-pack"
              >
                {overseasPack.emoji} {tr(`해외여행 기본팩 ${overseasPack.items.length}개 한 번에 담기`, `Add all ${overseasPack.items.length} overseas basics`)}
              </button>
            )}
          </div>
        )}
        {list.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-3 shadow-card">
            <button
              type="button"
              onClick={() => persist(fullList.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
              className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center"
              aria-label={item.done ? `${item.text} 완료 취소` : `${item.text} 완료`}
            >
              <span
                className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition-colors ${
                  item.done ? 'border-brand bg-brand text-white' : 'border-[#D5DCE4] bg-white'
                }`}
              >
                {item.done && <Check size={13} strokeWidth={3.2} />}
              </span>
            </button>
            <span className={`min-w-0 flex-1 truncate text-[13.5px] ${item.done ? 'text-ink-faint line-through' : 'font-medium text-ink'}`}>
              {item.text}
            </span>
            <button
              type="button"
              onClick={() => cycleAssignee(item)}
              className={`flex min-h-[32px] shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                (item.assignee ?? '공통') === '공통' ? 'bg-[#F2F4F6] text-ink-mute' : 'bg-brand-50 text-brand'
              }`}
              aria-label={`${item.text} 담당자 변경 (현재 ${item.assignee ?? '공통'})`}
            >
              <UserRound size={10} /> {item.assignee ?? '공통'}
            </button>
            <button
              type="button"
              onClick={() => deleteItemWithUndo(item)}
              className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-faint active:bg-[#F2F4F6]"
              aria-label={`${item.text} 삭제`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* 추천 묶음은 내 목록 뒤에 둔다 — 목록을 먼저 보여 주고, 더 담고 싶을 때 아래에서 고른다(v23.24) */}
      <div data-testid="checklist-packs">
        <p className="mb-1.5 flex items-center gap-1 px-1 text-[11.5px] font-bold text-ink-soft">
          {tr('추천 묶음으로 더 담기', 'Add a ready-made pack')}
          <span className="font-medium text-ink-faint">{tr('(중복은 건너뜀)', '(skips duplicates)')}</span>
        </p>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => void addPack(pack)}
              disabled={saving}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] px-3 text-left active:bg-[#E9F2FF] disabled:opacity-50"
              data-testid={`checklist-pack-${pack.id}`}
              aria-label={tr(`${pack.ko} ${pack.items.length}개 담기`, `Add ${pack.en} (${pack.items.length})`)}
            >
              <span className="text-[16px]">{pack.emoji}</span>
              <span className="min-w-0">
                <span className="block text-[12px] font-bold leading-tight text-brand">{tr(pack.ko, pack.en)}</span>
                <span className="block text-[10px] font-semibold text-brand/90">
                  {tr(`${pack.items.length}개`, `${pack.items.length} items`)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
