import { useEffect, useState } from 'react';
import { ChevronLeft, Compass, Link2 } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { BottomNav } from '../BottomNav';
import { navigate } from '../../lib/router';
import { copyText, won } from '../../lib/format';
import type { PublicTemplate } from '../../types';

export function ExploreScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [templates, setTemplates] = useState<PublicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloning, setCloning] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    db.listTemplates()
      .then((rows) => {
        if (alive) setTemplates(rows);
      })
      .catch((error) => {
        if (alive) toast.show(error instanceof Error ? error.message : '공개 코스를 불러오지 못했어요.', 'error');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [toast]);

  const clone = async (tpl: PublicTemplate) => {
    setCloning(tpl.id);
    try {
      const plan = await db.cloneTemplate(tpl.id);
      toast.show('공개 코스를 내 일정으로 1초 만에 퍼왔어요!', 'success');
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '퍼오지 못했어요.', 'error');
    } finally {
      setCloning(null);
    }
  };

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 flex items-start gap-1 border-b border-[#EEF1F5]/70 bg-surface/95 px-4 pb-3 backdrop-blur-md">
        <button type="button" onClick={onBack} className="-ml-2 mt-0.5 rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label="뒤로">
          <ChevronLeft size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="text-[18px] font-extrabold text-ink">공개 코스 템플릿 퍼가기</h1>
          <p className="mt-0.5 text-[11px] text-ink-mute">검증된 인기 코스를 1초 만에 내 일정으로 복사해 수정하세요</p>
        </div>
      </header>

      <main className="flex-1 space-y-3 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+92px)] pt-3">
        {loading && [0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />)}

        {!loading && templates.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center">
            <span className="text-[28px]">🧭</span>
            <p className="mt-2 text-[13px] font-bold text-ink">아직 공개된 코스가 없어요</p>
            <p className="mt-1 text-[11.5px] text-ink-mute">내 일정의 공유 버튼에서 공개 템플릿으로 발행해 보세요.</p>
          </div>
        )}

        {templates.map((tpl) => (
          <article key={tpl.id} className="rounded-2xl border border-[#EEF1F5] bg-white p-4 shadow-card">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className={`chip ${
                    tpl.plan.kind === 'travel' ? 'bg-brand-50 text-brand' : 'bg-[#E8F7EF] text-[#0F8A4B]'
                  }`}
                >
                  {tpl.plan.kind === 'travel' ? '여행' : '일상'}
                </span>
                <span className="truncate text-[10.5px] text-ink-faint">by {tpl.author}</span>
              </div>
              <span className="shrink-0 text-[10.5px] font-bold text-brand">퍼가기 {tpl.clones}회</span>
            </div>
            <h2 className="text-[14.5px] font-extrabold text-ink">{tpl.plan.title}</h2>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {(tpl.tags ?? []).map((tag) => (
                <span key={tag} className="rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[9.5px] text-ink-soft">
                  #{tag}
                </span>
              ))}
            </div>
            <div className="mt-2.5 space-y-1 rounded-xl bg-[#F7F8FA] p-2.5">
              {tpl.items.slice(0, 3).map((it) => (
                <p key={it.id} className="truncate text-[11px] text-ink-soft">
                  <strong>
                    D{it.day_index} {it.time}
                  </strong>{' '}
                  · {it.title}
                  {it.cost > 0 ? ` · ${won(it.cost)}` : ''}
                </p>
              ))}
              {tpl.items.length > 3 && <p className="text-[10px] text-ink-faint">+ 외 {tpl.items.length - 3}개 장소</p>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyText(`${window.location.origin}/explore?tpl=${tpl.id}`);
                  toast.show(ok ? '공개 코스 링크를 복사했어요.' : '복사에 실패했어요.', ok ? 'success' : 'error');
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2 text-[11.5px] font-bold text-ink-soft"
              >
                <Link2 size={12} /> 링크 공유
              </button>
              <button
                type="button"
                disabled={cloning === tpl.id}
                onClick={() => clone(tpl)}
                className="flex items-center justify-center gap-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
              >
                <Compass size={12} /> 내 일정으로 퍼가기
              </button>
            </div>
          </article>
        ))}

        <p className="px-1 text-[10px] leading-relaxed text-ink-faint">
          공개 템플릿은 작성자가 공유를 허용한 코스예요. 퍼오면 내 일정 사본이 만들어지고 원본은 바뀌지 않아요.
        </p>
      </main>

      <BottomNav active="explore" />
    </div>
  );
}
