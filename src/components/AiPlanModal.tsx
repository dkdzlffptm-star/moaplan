import { useEffect, useMemo, useState } from 'react';
import { Clock, MapPin, RefreshCw, Sparkles, Wand2 } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { Segmented } from './ui/Controls';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { generatePlan } from '../services/aiService';
import { CATEGORY_META, type GeneratedPlan, type Plan, type PlanKind } from '../types';
import { addDays, todayISO } from '../lib/date';
import { won, wonCompact } from '../lib/format';
import { useTranslate } from '../lib/i18n';

const LINE_EXAMPLES = [
  '오사카 2박 3일 먹방 & 감성 여행',
  '성수동에서 브런치 먹고 카페 투어',
  '부산 당일치기 맛집 코스',
];

const CHAT_SAMPLE = `1일차
10:00 공항 도착
12:00 호텔 체크인하고 짐 맡기기
14:00 구로몬 시장에서 먹거리
18:00 도톤보리 야경
20:00 오코노미야키 저녁

2일차
09:00 유니버설 스튜디오 재팬
18:30 신사이바시 쇼핑
20:30 회전초밥`;

const LOADING_STEPS = [
  '요청을 분석하고 있어요',
  '동선에 맞는 장소를 고르는 중',
  '이동 시간을 계산하는 중',
  '타임라인을 정리하고 있어요',
];

export function AiPlanModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (plan: Plan) => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [tab, setTab] = useState<'line' | 'chat'>('line');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<PlanKind>('travel');
  const [days, setDays] = useState(3);
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [result, setResult] = useState<GeneratedPlan | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab('line');
    setText('');
    setKind('travel');
    setDays(3);
    setResult(null);
    setLoading(false);
    setSaving(false);
  }, [open]);

  useEffect(() => {
    if (!loading) return;
    setStepIndex(0);
    const timer = window.setInterval(() => {
      setStepIndex((i) => Math.min(LOADING_STEPS.length - 1, i + 1));
    }, 420);
    return () => window.clearInterval(timer);
  }, [loading]);

  const totalCost = useMemo(
    () => (result ? result.items.reduce((sum, item) => sum + item.cost, 0) : 0),
    [result],
  );

  const grouped = useMemo(() => {
    if (!result) return [];
    const map = new Map<number, GeneratedPlan['items']>();
    result.items.forEach((item) => {
      const list = map.get(item.day_index) ?? [];
      list.push(item);
      map.set(item.day_index, list);
    });
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [result]);

  const run = async () => {
    const input = text.trim();
    if (input.length < 4) {
      toast.show(tr('하고 싶은 일정을 조금 더 자세히 적어 주세요.', 'Describe the plan a little more.'), 'error');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const generated = await generatePlan({ mode: tab, text: input, kind, days });
      setResult(generated);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '코스를 만들지 못했어요.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const start = kind === 'travel' ? addDays(todayISO(), 14) : upcomingSaturday();
      const end = addDays(start, Math.max(0, days - 1));
      const plan = await db.createPlan({
        title: result.title,
        kind,
        start_date: start,
        end_date: end,
        destination: result.destination,
        memo: result.summary,
        emoji: kind === 'travel' ? '✈️' : '✨',
      });
      for (const item of result.items) {
        await db.addItem(plan.id, {
          day_index: item.day_index,
          time: item.time,
          title: item.title,
          category: item.category,
          memo: item.memo,
          cost: item.cost,
          is_custom_place: false,
        });
      }
      toast.show(tr('AI 코스를 내 일정에 담았어요.', 'AI course added to your plans.'), 'success');
      onSaved(plan);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '일정을 저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const dayCount = result ? new Set(result.items.map((i) => i.day_index)).size : 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="AI 10초 코스 생성"
      subtitle="한 줄 요청이나 카톡 대화를 붙여넣으면 일정표가 완성돼요."
      footer={
        result ? (
          <div className="flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setResult(null)}>
              <RefreshCw size={15} /> 다시 만들기
            </button>
            <button type="button" className="btn-primary flex-[1.4]" disabled={saving} onClick={save}>
              {saving ? '저장 중…' : '내 일정에 반영'}
            </button>
          </div>
        ) : (
          <button type="button" className="btn-primary" disabled={loading} onClick={run}>
            {loading ? '코스 생성 중…' : <><Wand2 size={17} /> AI 코스 만들기</>}
          </button>
        )
      }
    >
      {result ? (
        <div className="animate-fade-up space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F5F1FF] p-4">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-brand">
              <Sparkles size={13} /> AI가 만든 코스
              <span className="rounded bg-white/70 px-1 py-0.5 text-[9px] font-bold text-ink-mute">
                {result.source === 'gemini' ? 'Gemini' : '앱 내 생성기'}
              </span>
            </div>
            <h3 className="mt-1.5 text-[18px] font-extrabold leading-snug text-ink">{result.title}</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">{result.summary}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-ink-mute">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> {dayCount}일 · {result.items.length}개 장소
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} /> {result.destination}
              </span>
              <span>예상 비용 {won(totalCost)}</span>
            </div>
          </div>

          <div className="space-y-4">
            {grouped.map(([day, items]) => (
              <div key={day}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-lg bg-ink px-2 py-1 text-[11px] font-bold text-white">DAY {day}</span>
                  <span className="text-[12px] font-semibold text-ink-mute">{items.length}개 일정</span>
                </div>
                <div className="space-y-1.5">
                  {items.map((item, idx) => {
                    const meta = CATEGORY_META[item.category];
                    return (
                      <div key={`${day}-${idx}-${item.title}`} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-[#EEF1F5]">
                        <span className="w-9 shrink-0 text-[11.5px] font-bold tabular-nums text-ink-mute">{item.time}</span>
                        <span className={`chip shrink-0 ${meta.badge}`}>
                          {meta.emoji} {meta.label}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-ink">{item.title}</p>
                          {item.memo && <p className="mt-0.5 truncate text-[11px] text-ink-mute">{item.memo}</p>}
                        </div>
                        {item.cost > 0 && (
                          <span className="shrink-0 text-[11.5px] font-semibold text-ink-soft">{wonCompact(item.cost)}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-[10.5px] leading-relaxed text-ink-faint">
            실제 영업시간·가격은 방문 전에 확인해 주세요. 생성 후 언제든 수정할 수 있어요.
          </p>
        </div>
      ) : loading ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center py-8">
          <div className="relative flex h-16 w-16 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-brand/15" />
            <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-float">
              <Sparkles size={26} />
            </span>
          </div>
          <p className="mt-5 text-[15px] font-bold text-ink">{LOADING_STEPS[stepIndex]}</p>
          <p className="mt-1 text-[12px] text-ink-mute">잠시만 기다려 주세요. 10초면 충분해요.</p>
          <div className="mt-5 h-1.5 w-40 overflow-hidden rounded-full bg-[#EEF1F5]">
            <div
              className="h-full rounded-full bg-brand transition-all duration-500"
              style={{ width: `${((stepIndex + 1) / LOADING_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-1">
          <Segmented
            value={tab}
            onChange={(next) => setTab(next)}
            options={[
              { value: 'line' as const, label: '한 줄 요청' },
              { value: 'chat' as const, label: '카톡·텍스트 붙여넣기' },
            ]}
          />

          <div>
            <textarea
              className="input min-h-[124px] resize-none leading-relaxed"
              placeholder={
                tab === 'line'
                  ? '예) 오사카 2박 3일 먹방 여행, 유니버설은 둘째 날에'
                  : '카톡이나 메모에 적어 둔 일정을 그대로 붙여넣어 주세요.\n예) 1일차 10:00 공항 도착 …'
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1200}
            />
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[10.5px] text-ink-faint">{`${text.length} / 1,200${tr('자', ' chars')}`}</span>
              {tab === 'chat' && (
                <button type="button" className="text-[11px] font-semibold text-brand" onClick={() => setText(CHAT_SAMPLE)}>
                  예시 붙여넣기
                </button>
              )}
            </div>
          </div>

          {tab === 'line' && (
            <div className="flex flex-wrap gap-1.5">
              {LINE_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setText(example)}
                  className="rounded-full border border-[#E5E8EB] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-ink-soft active:bg-[#F7F8FA]"
                >
                  {example}
                </button>
              ))}
            </div>
          )}

          <div>
            <span className="label">일정 종류</span>
            <Segmented
              size="sm"
              value={kind}
              onChange={(next) => setKind(next)}
              options={[
                { value: 'daily' as PlanKind, label: '일상 · 하루' },
                { value: 'travel' as PlanKind, label: '여행' },
              ]}
            />
          </div>

          <div>
            <span className="label">일수</span>
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${
                    days === d ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                  }`}
                >
                  {d}일
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-[#F7F8FA] p-3 text-[11.5px] leading-relaxed text-ink-mute">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-brand" />
            <span>
              {dataMode === 'supabase' ? (
                <>
                  <strong className="font-bold text-ink-soft">Gemini</strong>가 요청·취향·동선을 고려해 초안을 만들어요. 실제 영업시간·예약은 방문 전에
                  한 번 더 확인해 주세요. 네트워크나 AI 사용량 문제로 응답이 없으면 앱 내 생성기가 대신 만들어요.
                </>
              ) : (
                <>
                  지금은 데모라 기기 안 <strong className="font-bold text-ink-soft">규칙 기반 생성기</strong>로 코스를 만들어요. 조건·취향·실제
                  영업시간까지 반영하는 Gemini AI는 실서버 연결 후 동작합니다.
                </>
              )}
            </span>
          </div>
        </div>
      )}
    </Sheet>
  );
}

function upcomingSaturday(): string {
  const today = todayISO();
  const d = new Date(`${today}T00:00:00`);
  const add = (6 - d.getDay() + 7) % 7;
  return addDays(today, add === 0 ? 7 : add);
}
