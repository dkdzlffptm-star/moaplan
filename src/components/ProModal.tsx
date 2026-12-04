import { useState } from 'react';
import { CalendarClock, Check, Crown, RefreshCw, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { currentEntitlement, getProInfo, PRO_PASS_DAYS, PRO_TRIAL_DAYS, restoreEntitlement, setPro, startPass, startTrial, usePro } from '../lib/pro';
import { db } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { formatShort, localISODate } from '../lib/date';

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

const PASS_FEATURES = [
  '오프라인 팩 — 비행기·지하철에서도 일정·숙소 비번·동선 열람',
  '다통화 정산 리포트 — 엑셀 CSV · PDF/인쇄',
  '포토북 무제한 · 고화질(1,920px) · 앨범 PDF/ZIP',
];

const OPTIONS: PlanOption[] = [
  {
    id: 'travel',
    name: '여행 패스',
    price: '4,900원',
    period: '1회 결제 · 30일',
    hint: '이번 여행 한 번이면 충분해요 · 자동 갱신 없음',
    features: PASS_FEATURES,
    highlight: true,
    renew: '해지할 것도 없어요',
  },
  {
    id: 'monthly',
    name: 'Pro 월간 구독',
    price: '3,900원',
    period: '매월 자동 갱신',
    hint: '여행이 잦다면 · 7일 무료 체험',
    features: ['여행 패스의 모든 혜택', '여행이 끝나도 매달 이어서'],
    renew: '언제든 해지',
  },
  {
    id: 'yearly',
    name: 'Pro 연간 구독',
    price: '29,000원',
    period: '매년 자동 갱신',
    hint: '월 2,416원 · 38% 절약 · 7일 무료 체험',
    features: ['월간 Pro의 모든 혜택', '연 1회 여행 패스 포함', '신규 기능 우선 공개'],
    renew: '언제든 해지',
  },
];

/**
 * 실제 무료/여행 패스 차이만 적는다.
 * 무료로 되는 기능(실시간 공동편집·AI 코스·N빵·영수증 스캔·포토북 30장·기사님 화면)을
 * 유료 혜택처럼 쓰지 않고, '여행 중 편의'만 패스에 둔다.
 */
const COMPARE: { label: string; free: string; pro: string }[] = [
  { label: '일정·지도·실시간 공동편집·AI 10초 코스·N빵·여행 모드', free: '무료', pro: '무료 포함' },
  { label: '영수증 스캔·기사님 화면·포토북 30장', free: '무료', pro: '무료 포함' },
  { label: '오프라인 팩', free: '미리보기', pro: '저장 · HTML 열람' },
  { label: '다통화 정산 리포트', free: '미리보기', pro: '엑셀 CSV · PDF' },
  { label: '포토북 한도·화질', free: '일정당 30장 · 1,080px', pro: '무제한 · 1,920px' },
  { label: '포토북 앨범 내보내기', free: '—', pro: 'PDF · ZIP' },
  { label: '일정표 요약 PDF · 텍스트 복사', free: '무료', pro: '무료 포함' },
];

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('travel');
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  const info = getProInfo();
  const chosen = OPTIONS.find((o) => o.id === selected) ?? OPTIONS[0];

  return (
    <Modal open={open} onClose={onClose} label="모아플랜 여행 패스 요금제">
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN TRAVEL PASS
            </span>
            <span className="rounded-full bg-[#FFF3D6] px-2 py-1 text-[10px] font-bold text-[#B3760A]">
              {tr('베타 체험 · 결제 없음', 'Beta trial · no charge')}
            </span>
          </div>
          <h2 className="pr-8 text-[20px] font-extrabold leading-snug tracking-tight text-ink">
            {headline ??
              (pro
                ? tr('여행 패스 혜택을 쓰고 있어요', 'Your Travel Pass benefits are on')
                : tr('이번 여행 한 번, 4,900원으로 끝내세요', 'One trip, one ₩4,900 pass'))}
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
            {tr(
              '일정·지도·공유·N빵·AI 10초 코스·영수증 스캔은 계속 무료예요. 여행 패스는 인터넷이 끊겼을 때를 위한 오프라인 팩과, 총무가 바로 쓰는 다통화 정산 리포트를 더해요.',
              'Plans, maps, sharing, splitting, AI courses and receipt scan stay free. Travel Pass adds an offline pack for when the signal drops and a multi-currency settlement report for the treasurer.',
            )}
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

      {pro ? (
        <section className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5" data-testid="pro-active-card">
          <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-brand-700" data-testid="pro-active-title">
            <Crown size={14} />{' '}
            {info.kind === 'pass'
              ? tr('여행 패스 사용 중', 'Travel Pass active')
              : tr('베타 여행 패스 체험 중', 'Travel Pass beta trial active')}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
            {tr(
              '결제 없이 체험 중이에요. 오프라인 팩 저장, 다통화 정산 리포트(CSV·PDF), 포토북 무제한·고화질을 쓸 수 있어요.',
              'No payment is being taken. Offline packs, settlement reports (CSV/PDF) and unlimited HD photo books are unlocked.',
            )}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold text-ink-mute">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1">
              <CalendarClock size={11} />
              {info.until
                ? tr(
                    `${info.kind === 'pass' ? '패스' : '체험'} 종료 ${formatShort(localISODate(info.until))} · ${info.daysLeft ?? 0}일 남음`,
                    `${info.kind === 'pass' ? 'Pass' : 'Trial'} ends ${formatShort(localISODate(info.until))} · ${info.daysLeft ?? 0} days left`,
                  )
                : tr(`켠 날부터 ${PRO_TRIAL_DAYS}일 체험`, `${PRO_TRIAL_DAYS}-day trial`)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setPro(false);
              toast.show(tr('베타 체험을 껐어요. 무료 기능은 그대로예요.', 'Beta trial turned off. Free features stay the same.'));
              onClose();
            }}
            className="mt-2.5 rounded-xl bg-white px-3 py-2 text-[11.5px] font-bold text-ink-soft ring-1 ring-[#E5E8EB]"
          >
            {tr('베타 체험 끄기', 'Turn off beta trial')}
          </button>
        </section>
      ) : (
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
                data-testid={`pro-option-${opt.id}`}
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
                      <span className="rounded-md bg-[#FFF3D6] px-1.5 py-0.5 text-[10px] font-bold text-[#B3760A]">추천</span>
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
                      <li key={f} className="flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft">
                        <Check size={12} className="mt-0.5 shrink-0 text-brand" strokeWidth={3} /> {f}
                      </li>
                    ))}
                  </ul>
                )}
              </button>
            );
          })}
        </div>
      )}

      <section className="mt-3 overflow-hidden rounded-2xl border border-[#EEF1F5]">
        <div className="grid grid-cols-[1.25fr_1fr_1fr] bg-[#F7F8FA] px-3 py-2 text-[10.5px] font-bold text-ink-mute">
          <span>혜택</span>
          <span className="text-center">무료</span>
          <span className="text-center text-brand">여행 패스</span>
        </div>
        {COMPARE.map((row, idx) => (
          <div
            key={row.label}
            className={`grid grid-cols-[1.25fr_1fr_1fr] items-center px-3 py-2 text-[11px] ${
              idx % 2 === 0 ? 'bg-white' : 'bg-[#FBFCFD]'
            }`}
          >
            <span className="pr-1 font-semibold leading-snug text-ink-soft">{row.label}</span>
            <span className="text-center leading-snug text-ink-faint">{row.free}</span>
            <span className="text-center font-semibold leading-snug text-brand-700">{row.pro}</span>
          </div>
        ))}
      </section>

      <div className="mt-2 rounded-xl bg-[#FFF9EC] p-2.5 text-[10.5px] leading-relaxed text-[#7A5A12]">
        <p>· 여행 패스는 4,900원 1회 결제로 30일 동안 쓰고 자동 갱신되지 않아요.</p>
        <p>· 표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요. 월간·연간만 자동 갱신돼요.</p>
        <p>· 결제·해지·환불은 Google Play에서 처리되며, 청약철회는 결제 후 7일 이내에 요청할 수 있어요.</p>
        <p>· 패스가 끝나도 이미 저장한 오프라인 팩은 계속 열려요. 새로 저장·내보내기만 패스가 필요해요.</p>
        <p>· 지금은 베타 버전이라 버튼을 눌러도 실제 결제 없이 30일 패스가 켜져요(정식 출시 후 Google Play 결제).</p>
        <p>· 패스는 계정에도 저장돼, 기기를 바꾸거나 앱을 다시 설치해도 '구매 복원'으로 되살릴 수 있어요.</p>
      </div>
      <p className="mt-2 text-center text-[10.5px] leading-relaxed text-ink-faint">
        정식 출시 후 Google Play 인앱 결제로 청구됩니다.
      </p>

      {/* CTA는 스크롤과 무관하게 항상 보이도록 모달 하단에 고정한다. */}
      <div className="sticky -bottom-5 -mx-5 mt-3 border-t border-[#EEF1F5] bg-white px-5 pb-6 pt-3">
        {!pro && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              if (chosen.id === 'travel') startPass();
              else startTrial();
              const next = getProInfo();
              const ent = currentEntitlement();
              if (ent) void db.setProUntil(ent.until, ent.kind);
              toast.show(
                tr(
                  `${chosen.id === 'travel' ? `여행 패스 ${PRO_PASS_DAYS}일` : `베타 체험 ${PRO_TRIAL_DAYS}일`}을 켰어요. ${next.until ? formatShort(localISODate(next.until)) + '까지' : ''} 오프라인 팩·정산 리포트·포토북 무제한을 써 볼 수 있어요.`,
                  `${chosen.id === 'travel' ? `${PRO_PASS_DAYS}-day Travel Pass` : `${PRO_TRIAL_DAYS}-day beta trial`} on until ${next.until ? formatShort(localISODate(next.until)) : 'it ends'}.`,
                ),
                'success',
              );
              onClose();
            }}
            data-testid="pro-trial-start"
          >
            <Sparkles size={17} />{' '}
            {chosen.id === 'travel'
              ? tr('여행 패스 30일 켜기 (베타 · 결제 없음)', 'Start 30-day pass (beta, no charge)')
              : tr('베타 체험 켜기 (결제 없음)', 'Start beta trial (no charge)')}
          </button>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                const me = await db.getUser();
                const restored = restoreEntitlement(me?.pro_until ?? null, me?.pro_kind ?? null);
                toast.show(
                  restored
                    ? tr('계정에 저장된 여행 패스를 이 기기에 복원했어요.', 'Restored the Travel Pass saved on your account.')
                    : tr('복원할 여행 패스가 없어요. 이 계정에 저장된 권한이 없습니다.', 'Nothing to restore for this account.'),
                  restored ? 'success' : 'error',
                );
              } catch {
                toast.show(tr('복원하지 못했어요. 연결을 확인해 주세요.', "Couldn't restore. Check your connection."), 'error');
              }
            }}
            data-testid="pro-restore"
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
      </div>

    </Modal>
  );
}
