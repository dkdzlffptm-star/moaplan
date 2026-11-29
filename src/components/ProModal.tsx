import { useState } from 'react';
import { Check, Crown, RefreshCw, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { setPro, usePro } from '../lib/pro';
import { useTranslate } from '../lib/i18n';

interface PlanOption {
  id: string;
  name: string;
  price: string;
  period: string;
  hint?: string;
  features: string[];
  highlight?: boolean;
  renew: string;
}

const OPTIONS: PlanOption[] = [
  {
    id: 'travel',
    name: '여행 패스',
    price: '4,900원',
    period: '1개월 · 1회 결제',
    hint: '여행 한 번만 필요할 때',
    features: ['AI 코스 생성 무제한', '여행 모드 · 환율·날씨 요약', '일정 인원 제한 없음', '광고 없이 사용'],
    renew: '자동 갱신 없음',
  },
  {
    id: 'monthly',
    name: 'Pro 월간 구독',
    price: '3,900원',
    period: '매월',
    hint: '7일 무료 체험',
    features: ['AI 코스 생성 무제한', '일정 개수 무제한', '공유 링크 · 투표 무제한', 'N빵 정산 고급 리포트'],
    highlight: true,
    renew: '매월 자동 갱신',
  },
  {
    id: 'yearly',
    name: 'Pro 연간 구독',
    price: '29,000원',
    period: '매년',
    hint: '월간 대비 38% 할인 · 7일 무료 체험',
    features: ['월간 Pro의 모든 기능', '연 1회 여행 패스 포함', '신규 기능 우선 공개', '2개월분 요금 절약'],
    renew: '매년 자동 갱신',
  },
];

const COMPARE: { label: string; free: string; pro: string }[] = [
  { label: '일정·장소 저장', free: '무제한', pro: '무제한' },
  { label: 'AI 10초 코스', free: '무제한 (데모)', pro: '무제한' },
  { label: '공용 포토북', free: '장소당 3장 · 일정당 30장', pro: '무제한 · 고화질' },
  { label: '플랜 B · 바우처 · PDF 요약', free: '기본', pro: '모두 포함' },
  { label: '포토북 PDF · 원본 ZIP 내보내기', free: '—', pro: '포함' },
  { label: '공유 링크 · 투표', free: '무제한', pro: '무제한' },
];

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('monthly');
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  const chosen = OPTIONS.find((o) => o.id === selected) ?? OPTIONS[1];

  return (
    <Modal open={open} onClose={onClose} label="모아플랜 PRO 요금제">
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN PRO
            </span>
            <span className="rounded-full bg-[#FFF3D6] px-2 py-1 text-[10px] font-bold text-[#B3760A]">베타 체험 · 결제 없음</span>
          </div>
          <h2 className="pr-8 text-[20px] font-extrabold tracking-tight text-ink">
            {headline ?? (pro ? 'PRO 혜택을 이용 중이에요' : '여행이 길어질수록, 더 편하게')}
          </h2>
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
                  <div className="text-[10px] text-ink-mute">VAT 포함</div>
                </div>
              </div>
              <p className="mt-0.5 pl-7 text-[10px] font-medium text-ink-faint">
                {opt.period} · {opt.renew}
              </p>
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

      <section className="mt-3 overflow-hidden rounded-2xl border border-[#EEF1F5]">
        <div className="grid grid-cols-[1.2fr_1fr_1fr] bg-[#F7F8FA] px-3 py-2 text-[10.5px] font-bold text-ink-mute">
          <span>혜택</span>
          <span className="text-center">무료</span>
          <span className="text-center text-brand">PRO</span>
        </div>
        {COMPARE.map((row, idx) => (
          <div
            key={row.label}
            className={`grid grid-cols-[1.2fr_1fr_1fr] items-center px-3 py-2 text-[11px] ${
              idx % 2 === 0 ? 'bg-white' : 'bg-[#FBFCFD]'
            }`}
          >
            <span className="pr-1 font-semibold leading-snug text-ink-soft">{row.label}</span>
            <span className="text-center leading-snug text-ink-faint">{row.free}</span>
            <span className="text-center font-semibold leading-snug text-brand-700">{row.pro}</span>
          </div>
        ))}
      </section>

      <button
        type="button"
        className="btn-primary mt-4"
        onClick={() => {
          if (pro) {
            toast.show(tr('이미 PRO 베타 체험을 이용 중이에요.', 'You are already in the PRO beta trial.'));
            return;
          }
          setPro(true);
          toast.show(`${chosen.name} · 결제 없는 베타 체험을 켰어요. 포토북 무제한·고화질을 써 볼 수 있어요.`, 'success');
          onClose();
        }}
      >
        <Sparkles size={17} /> {pro ? 'PRO 체험 중 (베타)' : '베타 무료 PRO 체험 켜기'}
      </button>

      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            toast.show(
              tr(
                '데모에서는 복원할 결제 내역이 없어요. 정식 출시 후 Google Play 구매 복원을 지원합니다.',
                'Nothing to restore in the demo. Google Play purchase restore arrives with the official release.',
              ),
            )
          }
          className="flex items-center gap-1 text-[11px] font-semibold text-ink-mute underline underline-offset-2"
        >
          <RefreshCw size={11} /> 구매 복원
        </button>
        <a
          href="https://play.google.com/store/account/subscriptions"
          target="_blank"
          rel="noreferrer"
          className="text-[11px] font-semibold text-ink-mute underline underline-offset-2"
        >
          Google Play 구독 관리
        </a>
      </div>

      <div className="mt-3 rounded-xl bg-[#FFF9EC] p-2.5 text-[10.5px] leading-relaxed text-[#7A5A12]">
        <p>· 표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.</p>
        <p>· 월간·연간은 자동 갱신되고, 여행 패스는 1회 결제예요. 해지하면 다음 결제일부터 과금되지 않아요.</p>
        <p>· 결제·해지·환불은 Google Play &gt; 정기 결제에서 처리되며, 청약철회는 결제 후 7일 이내에 요청할 수 있어요.</p>
        <p>· 지금은 베타 버전이라 버튼을 눌러도 실제 결제가 발생하지 않아요.</p>
      </div>
      <p className="mt-2 text-center text-[10.5px] leading-relaxed text-ink-faint">
        정식 출시 후 Google Play 인앱 결제로 청구됩니다.
      </p>
    </Modal>
  );
}
