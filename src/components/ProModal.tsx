import { useState } from 'react';
import { CalendarClock, Check, Crown, RefreshCw, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { currentEntitlement, getProInfo, PRO_PASS_DAYS, PRO_TRIAL_DAYS, restoreEntitlement, setPro, startPass, usePro } from '../lib/pro';
import { db } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { formatShort, localISODate } from '../lib/date';

interface PlanOption {
  id: string;
  name: { ko: string; en: string };
  price: { ko: string; en: string };
  period: { ko: string; en: string };
  hint?: { ko: string; en: string };
  features: { ko: string; en: string }[];
  highlight?: boolean;
  renew: { ko: string; en: string };
}

// 팀 패스 혜택은 '여행 당일 실행·정산'에 필요한 것만 적는다(v23.25).
const PASS_FEATURES: { ko: string; en: string }[] = [
  { ko: 'AI 10초 코스 무제한 — 일정을 통째로 다시 짜도 횟수 제한 없음', en: 'Unlimited AI courses — rebuild the plan as often as you like' },
  { ko: '영수증 AI 스캔 무제한 — 일정당 3장 한도 없이', en: 'Unlimited receipt scans — no 3-per-plan cap' },
  { ko: '카톡 복사용 송금 요약표 · 다통화 정산 리포트(CSV · PDF/인쇄)', en: 'KakaoTalk-ready transfer summary · multi-currency report (CSV, PDF, print)' },
  { ko: '오프라인 팩 — 비행기·지하철에서도 일정·숙소 비번·동선 열람', en: 'Offline pack — plans, lodging passwords and routes even offline' },
];

const OPTIONS: PlanOption[] = [
  {
    id: 'team',
    name: { ko: '팀 패스', en: 'Team Pass' },
    price: { ko: '3,900원', en: '₩3,900' },
    period: { ko: '일정 1건 · 30일', en: 'One plan · 30 days' },
    hint: {
      ko: '총무 1명이 결제하면 이 일정의 일행 최대 10명이 모두 해제돼요 · 자동 갱신 없음',
      en: 'One treasurer pays and up to 10 people on this plan are unlocked · no auto-renewal',
    },
    features: PASS_FEATURES,
    highlight: true,
    renew: { ko: '해지할 것도 없어요', en: 'Nothing to cancel' },
  },
];

/**
 * 실제 무료/팀 패스 차이만 적는다.
 * 무료로 되는 기능(실시간 공동편집·AI 코스·N빵·영수증 스캔·포토북 30장·기사님 화면)을
 * 유료 혜택처럼 쓰지 않고, '여행 중 편의'만 패스에 둔다.
 */
const COMPARE: {
  label: { ko: string; en: string };
  free: { ko: string; en: string };
  pro: { ko: string; en: string };
}[] = [
  { label: { ko: '일정·공동편집·지도·도착 현황', en: 'Plans, co-editing, maps, live status' }, free: { ko: '무제한', en: 'Unlimited' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: '수동 N빵 정산', en: 'Manual bill splitting' }, free: { ko: '무제한', en: 'Unlimited' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: 'AI 10초 코스', en: 'AI course' }, free: { ko: '계정당 2회 (베타: 기기 기준)', en: '2 per account (per device in beta)' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: '영수증 AI 스캔', en: 'Receipt scan' }, free: { ko: '일정당 3장 (베타: 기기 기준)', en: '3 per plan (per device in beta)' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: '카톡용 송금 요약표 · 정산 리포트', en: 'Transfer summary · settlement report' }, free: { ko: '미리보기', en: 'Preview' }, pro: { ko: 'CSV · PDF · 복사', en: 'CSV · PDF · copy' } },
  { label: { ko: '오프라인 팩', en: 'Offline pack' }, free: { ko: '미리보기', en: 'Preview' }, pro: { ko: '저장 · 열람', en: 'Save · view' } },
];

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('team');
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  const info = getProInfo();

  return (
    <Modal open={open} onClose={onClose} label={tr('모아플랜 팀 패스 요금제', 'MoaPlan Team Pass pricing')}>
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN TEAM PASS
            </span>
            <span className="rounded-full bg-[#FFF3D6] px-2 py-1 text-[10px] font-bold text-[#B3760A]">
              {tr('베타 · 결제 없이 체험', 'Beta · try without paying')}
            </span>
          </div>
          <h2 className="break-keep pr-8 text-[19px] font-extrabold leading-snug tracking-tight text-ink">
            {headline ??
              (pro
                ? tr('팀 패스 혜택을 쓰고 있어요', 'Your Team Pass benefits are on')
                : tr('이 일정 하나, 3,900원으로 팀 전체 해제', 'One plan, ₩3,900 unlocks the whole team'))}
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
            {tr(
              '일정·공동편집·지도·도착 현황·수동 N빵은 계속 무제한 무료예요. AI 10초 코스(2회)와 영수증 스캔(3장)만 무료 한도가 있고, 팀 패스는 그 한도를 없애고 정산 리포트·오프라인 팩을 더해요. 베타에서는 두 한도를 이 기기에서만 세요.',
              'Plans, co-editing, maps, live status and manual splitting stay free and unlimited. AI courses (2) and receipt scans (3) have free caps; Team Pass removes them and adds reports and the offline pack. In the beta both caps are counted on this device.',
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1.5 -mt-1 rounded-full p-2 text-ink-faint active:bg-[#F2F4F6]"
          aria-label={tr('닫기', 'Close')}
        >
          <X size={18} />
        </button>
      </div>

      {pro ? (
        <section className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5" data-testid="pro-active-card">
          <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-brand-700" data-testid="pro-active-title">
            <Crown size={14} />{' '}
            {info.kind === 'pass'
              ? tr('팀 패스 사용 중', 'Team Pass active')
              : tr('베타 팀 패스 체험 중', 'Team Pass beta trial active')}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">
            {tr(
              '결제 없이 체험 중이에요. AI 코스·영수증 스캔 무제한, 정산 리포트(CSV·PDF), 오프라인 팩을 쓸 수 있어요.',
              'No payment is being taken. Unlimited AI courses and receipt scans, settlement reports (CSV/PDF) and the offline pack are unlocked.',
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
                    <span className="text-[15px] font-bold text-ink">{tr(opt.name.ko, opt.name.en)}</span>
                    {opt.highlight && (
                      <span className="rounded-md bg-[#FFF3D6] px-1.5 py-0.5 text-[10px] font-bold text-[#B3760A]">{tr('추천', 'Best')}</span>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-[15px] font-extrabold text-ink">{tr(opt.price.ko, opt.price.en)}</div>
                    <div className="text-[10px] text-ink-mute">{tr('VAT 포함', 'VAT incl.')}</div>
                  </div>
                </div>
                <p className="mt-0.5 pl-7 text-[10px] font-medium text-ink-faint">
                  {tr(opt.period.ko, opt.period.en)} · {tr(opt.renew.ko, opt.renew.en)}
                </p>
                {opt.hint && <p className="mt-1 pl-7 text-[11.5px] font-medium text-brand-600">{tr(opt.hint.ko, opt.hint.en)}</p>}
                {active && (
                  <ul className="mt-2.5 space-y-1 pl-7">
                    {opt.features.map((f) => (
                      <li key={f.ko} className="flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft">
                        <Check size={12} className="mt-0.5 shrink-0 text-brand" strokeWidth={3} /> {tr(f.ko, f.en)}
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
          <span>{tr('혜택', 'Benefit')}</span>
          <span className="text-center">{tr('무료', 'Free')}</span>
          <span className="text-center text-brand">{tr('팀 패스', 'Team Pass')}</span>
        </div>
        {COMPARE.map((row, idx) => (
          <div
            key={row.label.ko}
            className={`grid grid-cols-[1.25fr_1fr_1fr] items-center px-3 py-2 text-[11px] ${
              idx % 2 === 0 ? 'bg-white' : 'bg-[#FBFCFD]'
            }`}
          >
            <span className="pr-1 font-semibold leading-snug text-ink-soft">{tr(row.label.ko, row.label.en)}</span>
            <span className="text-center leading-snug text-ink-faint">{tr(row.free.ko, row.free.en)}</span>
            <span className="text-center font-semibold leading-snug text-brand-700">{tr(row.pro.ko, row.pro.en)}</span>
          </div>
        ))}
      </section>

      <div className="mt-2 rounded-xl bg-[#FFF9EC] p-2.5 text-[10.5px] leading-relaxed text-[#7A5A12]">
        <p>· {tr('팀 패스는 일정 1건에 3,900원, 30일이며 자동 갱신되지 않아요.', 'Team Pass is ₩3,900 for one plan for 30 days, and never auto-renews.')}</p>
        <p>· {tr('총무 1명이 결제하면 그 일정의 일행 최대 10명이 모두 해제돼요.', 'One treasurer pays and up to 10 people on that plan are all unlocked.')}</p>
        <p>· {tr('베타에서는 지금 쓰는 기기에서 켜져요. 정식 결제가 붙으면 일정 단위로 일행 전체에 적용됩니다.', 'In the beta the pass turns on for this device; once billing ships it applies to the whole plan.')}</p>
        <p>· {tr('표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', 'Prices are the planned launch prices with VAT included.')}</p>
        <p>· {tr('결제·해지·환불은 Google Play에서 처리되며, 청약철회는 결제 후 7일 이내에 요청할 수 있어요.', 'Payment, cancellation and refunds are handled by Google Play; you can withdraw within 7 days of purchase.')}</p>
        <p>· {tr('패스가 끝나도 이미 저장한 오프라인 팩은 계속 열려요. 새로 저장·내보내기만 패스가 필요해요.', 'Saved offline packs keep opening after the pass ends; only new saves and exports need a pass.')}</p>
        <p>· {tr('지금은 베타 버전이라 버튼을 눌러도 실제 결제 없이 30일 패스가 켜져요(정식 출시 후 Google Play 결제).', 'This is the beta: the button turns on a 30-day pass with no payment (Google Play billing at launch).')}</p>
        <p>· {tr('패스는 계정에도 저장돼, 기기를 바꾸거나 앱을 다시 설치해도 \'구매 복원\'으로 되살릴 수 있어요.', 'The pass is saved on your account, so “Restore purchase” brings it back on a new device.')}</p>
      </div>
      <p className="mt-2 text-center text-[10.5px] leading-relaxed text-ink-faint">
        {tr('정식 출시 후 Google Play 인앱 결제로 청구됩니다.', 'Billed through Google Play in-app purchase at launch.')}
      </p>

      {/* CTA는 스크롤과 무관하게 항상 보이도록 모달 하단에 고정한다. */}
      <div className="sticky -bottom-5 -mx-5 mt-3 border-t border-[#EEF1F5] bg-white px-5 pb-6 pt-3">
        {!pro && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              startPass();
              const next = getProInfo();
              const ent = currentEntitlement();
              if (ent) void db.setProUntil(ent.until, ent.kind);
              toast.show(
                tr(
                  `팀 패스 ${PRO_PASS_DAYS}일을 켰어요. ${next.until ? formatShort(localISODate(next.until)) + '까지' : ''} AI 코스·영수증 스캔 무제한과 정산 리포트를 써 볼 수 있어요.`,
                  `${PRO_PASS_DAYS}-day Team Pass is on until ${next.until ? formatShort(localISODate(next.until)) : 'it ends'}.`,
                ),
                'success',
              );
              onClose();
            }}
            data-testid="pro-trial-start"
          >
            <Sparkles size={17} />{' '}
            {tr('팀 패스 30일 켜기 (베타 · 결제 없음)', 'Start 30-day Team Pass (beta, no charge)')}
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
                    ? tr('계정에 저장된 팀 패스를 이 기기에 복원했어요.', 'Restored the Team Pass saved on your account.')
                    : tr('복원할 팀 패스가 없어요. 이 계정에 저장된 권한이 없습니다.', 'Nothing to restore for this account.'),
                  restored ? 'success' : 'error',
                );
              } catch {
                toast.show(tr('복원하지 못했어요. 연결을 확인해 주세요.', "Couldn't restore. Check your connection."), 'error');
              }
            }}
            data-testid="pro-restore"
            className="flex items-center gap-1 text-[11px] font-semibold text-ink-mute underline underline-offset-2"
          >
            <RefreshCw size={11} /> {tr('구매 복원', 'Restore purchase')}
          </button>
          <a
            href="https://play.google.com/store/account/subscriptions"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] font-semibold text-ink-mute underline underline-offset-2"
          >
            {tr('Google Play 구독 관리', 'Manage on Google Play')}
          </a>
        </div>
      </div>

    </Modal>
  );
}
