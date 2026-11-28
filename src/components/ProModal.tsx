import { useState } from 'react';
import { Check, Crown, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { setPro, usePro } from '../lib/pro';

interface PlanOption {
  id: string;
  name: string;
  price: string;
  period: string;
  hint?: string;
  features: string[];
  highlight?: boolean;
}

const OPTIONS: PlanOption[] = [
  {
    id: 'travel',
    name: '여행 패스',
    price: '4,900원',
    period: '1개월',
    hint: '여행 한 번만 필요할 때',
    features: ['AI 코스 생성 무제한', '여행 모드 · 환율·날씨 요약', '일정 인원 제한 없음', '광고 없이 사용'],
  },
  {
    id: 'monthly',
    name: 'Pro 월간 구독',
    price: '3,900원',
    period: '매월',
    hint: '7일 무료 체험',
    features: ['AI 코스 생성 무제한', '일정 개수 무제한', '공유 링크 · 투표 무제한', 'N빵 정산 고급 리포트'],
    highlight: true,
  },
  {
    id: 'yearly',
    name: 'Pro 연간 구독',
    price: '29,000원',
    period: '매년',
    hint: '월간 대비 38% 할인 · 7일 무료 체험',
    features: ['월간 Pro의 모든 기능', '연 1회 여행 패스 포함', '신규 기능 우선 공개', '2개월분 요금 절약'],
  },
];

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('monthly');
  const toast = useToast();
  const pro = usePro();
  const chosen = OPTIONS.find((o) => o.id === selected) ?? OPTIONS[1];

  return (
    <Modal open={open} onClose={onClose} label="모아플랜 PRO 요금제">
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
            <Crown size={12} /> MOAPLAN PRO
          </div>
          <h2 className="pr-8 text-[20px] font-extrabold tracking-tight text-ink">{headline ?? (pro ? 'PRO 혜택을 이용 중이에요' : '여행이 길어질수록, 더 편하게')}</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mute">
            포토북 무제한·플랜 B·AI 코스·영수증 스캔까지 모두 열려요.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1.5 -mt-1 rounded-full p-2 text-ink-faint active:bg-[#F2F4F6]"
          aria-label="닫기"
        >
          <X size={18} />
        </button>
      </div>

      <div className="mt-4 space-y-2.5">
        {OPTIONS.map((opt) => {
          const active = selected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelected(opt.id)}
              className={`w-full rounded-2xl border p-3.5 text-left transition-all ${
                active ? 'border-brand bg-brand-50/70 ring-2 ring-brand/15' : 'border-[#E5E8EB] bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                      active ? 'border-brand bg-brand text-white' : 'border-[#DDE1E6] bg-white'
                    }`}
                  >
                    {active && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span className="text-[15px] font-bold text-ink">{opt.name}</span>
                  {opt.highlight && (
                    <span className="rounded-md bg-[#FFF3D6] px-1.5 py-0.5 text-[10px] font-bold text-[#B3760A]">인기</span>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[15px] font-extrabold text-ink">{opt.price}</div>
                  <div className="text-[10.5px] text-ink-mute">{opt.period}</div>
                </div>
              </div>
              {opt.hint && <p className="mt-1 pl-7 text-[11.5px] font-medium text-brand-600">{opt.hint}</p>}
              {active && (
                <ul className="mt-2.5 space-y-1 pl-7">
                  {opt.features.map((f) => (
                    <li key={f} className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                      <Check size={12} className="text-brand" strokeWidth={3} /> {f}
                    </li>
                  ))}
                </ul>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="btn-primary mt-4"
        onClick={() => {
          if (pro) {
            toast.show('이미 PRO 혜택을 이용 중이에요.');
            return;
          }
          setPro(true);
          toast.show(`${chosen.name} · 데모 PRO 체험을 활성화했어요. 결제는 진행되지 않아요.`, 'success');
          onClose();
        }}
      >
        <Sparkles size={17} /> {pro ? 'PRO 이용 중' : selected === 'travel' ? '여행 패스 체험하기' : 'PRO 무료 체험하기'}
      </button>
      <p className="mt-2.5 text-center text-[11px] leading-relaxed text-ink-faint">
        지금은 데모 버전이라 결제가 진행되지 않아요. PRO를 누르면 포토북 무제한·고화질 등 혜택을 미리 체험할 수 있어요.
        <br />
        정식 출시 후 Google Play 인앱 결제로 청구됩니다.
      </p>
    </Modal>
  );
}
