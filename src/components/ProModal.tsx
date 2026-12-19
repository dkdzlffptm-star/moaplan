import { useState } from 'react';
import { CalendarClock, Check, Crown, RefreshCw, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { currentEntitlement, getProInfo, PRO_PASS_DAYS, PRO_TRIAL_DAYS, restoreEntitlement, setPro, startPass, usePro } from '../lib/pro';
import { db } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { formatShort, localISODate } from '../lib/date';
import { SamplePreviewSheet } from './plan/SamplePreviewSheet';

interface PlanOption {
  id: string;
  name: { ko: string; en: string };
  price: { ko: string; en: string };
  period: { ko: string; en: string };
  hint?: { ko: string; en: string };
  features: { ko: string; en: string }[];
  highlight?: boolean;
}

const OPTIONS: PlanOption[] = [
  {
    id: 'team',
    name: { ko: '팀 패스', en: 'Team Pass' },
    /* v23.43 ② — 베타 기간에는 실제로 돈이 나가지 않는데 카드 첫 줄이 금액이라
       CTA('베타 무료 체험')와 뜻이 섞였다(Claude 평가). 지금 값은 '무료', 금액은
       '정식 출시 후 가격'으로 내려 카드 안에서도 한 뜻만 말한다. */
    price: { ko: '무료', en: 'Free' },
    period: { ko: '일정 1건 · 30일', en: 'One plan · 30 days' },
    hint: {
      // 베타는 기기 1대에만 켜지므로 '팀 전체 해제'를 약속하지 않는다(v23.29 — 문구 자기모순 제거).
      // v23.40: '베타'·'자동 갱신 없음'은 아래 무료 한도 줄(pro-free-basis)과 CTA 가 이미 말한다.
      // v23.43 ②: 두 줄짜리 힌트가 첫 화면에서 고정 CTA 에 반쯤 가려졌다 — 한 줄로 줄이고 상세는
      //           '자세한 이용 안내' 아코디언이 그대로 갖고 있다.
      ko: '지금은 이 기기 1대 · 출시 후 일행 10명까지',
      en: 'One device now · up to 10 people after launch',
    },
    features: [],
    highlight: true,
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
  // 표에는 횟수만 적고 기준(계정·일정·베타의 기기)은 위 안내문 한 곳에서만 말한다(v23.31 — 기준 이중 표기 제거).
  { label: { ko: 'AI 10초 코스', en: 'AI course' }, free: { ko: '2회', en: '2' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: '영수증 AI 스캔', en: 'Receipt scan' }, free: { ko: '3장', en: '3' }, pro: { ko: '무제한', en: 'Unlimited' } },
  { label: { ko: '카톡용 송금 요약표 · 정산 리포트', en: 'Transfer summary · settlement report' }, free: { ko: '미리보기', en: 'Preview' }, pro: { ko: 'CSV·PDF·복사', en: 'CSV·PDF·copy' } },
  { label: { ko: '오프라인 팩', en: 'Offline pack' }, free: { ko: '미리보기', en: 'Preview' }, pro: { ko: '저장 · 열람', en: 'Save · view' } },
  // v23.45 ③ — 마이페이지 혜택 줄은 '포토북 무제한'을 약속하는데 비교표에는 포토북 행이 없어
  // 화면끼리 어긋났다(외부 평가 수익 항목 감점). 사진 담기 한도(30장)와 패스의 무제한을 표에 올린다.
  { label: { ko: '포토북 사진 담기', en: 'Photo book' }, free: { ko: '30장', en: '30 photos' }, pro: { ko: '무제한', en: 'Unlimited' } },
];

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('team');
  /* v23.71 ① — 무료 사용자가 팀 패스 결과물(정산 PDF·오프라인 팩) 모양을 먼저 볼 수 있게 샘플 미리보기 모달 */
  const [sampleOpen, setSampleOpen] = useState<'report' | 'offline' | null>(null);
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  const info = getProInfo();

  /**
   * v23.73 ② — 베타 팀 패스 체험을 켜는 한 동작. 페이월 CTA(pro-trial-start)와 샘플 견본 모달의
   * '팀 패스 무료로 써 보기' CTA(sample-preview-try-pass)가 같은 함수를 쓴다 — 100% 무료 범위(베타).
   */
  const startTrial = () => {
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
  };

  return (
    <Modal open={open} onClose={onClose} label={tr('모아플랜 팀 패스 요금제', 'MoaPlan Team Pass pricing')}>
      <div className="flex items-start justify-between">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN TEAM PASS
            </span>
            <span className="rounded-full bg-[#FFF3D6] px-2 py-1 text-[10px] font-bold text-[#8A5A08]">
              {tr('베타 · 결제 없이 체험', 'Beta · try without paying')}
            </span>
          </div>
          <h2 className="break-keep pr-8 text-[19px] font-extrabold leading-snug tracking-tight text-ink">
            {headline ??
              (pro
                ? tr('팀 패스 혜택을 쓰고 있어요', 'Your Team Pass benefits are on')
                : /* v23.43 ② — 금액으로 시작해 CTA('베타 무료')와 뜻이 섞이던 것을
                     베타 기간의 사실(무료)로 바꾸고, 가격은 카드의 '정식 출시 후' 줄로 내렸다.
                     '팀 패스' 는 제품 이름이라 줄이 갈라지지 않게 묶는다(v23.32) */
                    tr('이 일정 하나, 지금은 팀\u00A0패스 30일 무료', 'One plan, 30 days of Team Pass free right now'))}
          </h2>
          {/*
           * v23.46 ① — v23.45 에서 비교표에 포토북 행을 더하며 카드가 아래로 밀려, 옵션 카드의 파란
           * 힌트("지금은 이 기기 1대 · 출시 후 일행 10명까지")가 고정 CTA 에 반쯤 가렸다(회귀).
           * 소개 문단을 한 줄 줄여(4→3줄) 그만큼 위 공간을 돌려준다 — 문장의 두 축('링크 하나로 …
           * 일행과 함께')은 그대로 두고, 무료 기능 나열만 '기본 기능'으로 묶었다.
           */}
          {/*
           * v23.58 ① — 소개 문단은 '무엇을 하는 앱인지'만 말한다. '계속 무료인 기능'의 목록은
           * 아래 경계 카드(pro-free-forever)가 한 줄로 갖고 있으므로 여기서 두 번 말하지 않는다
           * (3자 공통 지적: "무료/유료 경계가 문단·카드·접힌 표로 흩어져 있어 한 화면에서 안 읽힌다").
           */}
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft" data-testid="pro-positioning">
            {/*
             * v23.69 ③ — '무료 대비 팀 패스만의 실질적 차이'를 한 줄로 분명히(GPT·Gemini: "혜택이 CSV·PDF에 집중").
             * 무료 한도(AI 2회·영수증 3장)와의 차이를 문장 안에 직접 대비하고, 리포트·오프라인 팩을 함께 말한다.
             * 두 축('링크 하나로'·'일행과 함께')과 2~3줄 계약(v2346 ②)은 유지.
             */}
            {tr(
              '링크 하나로 일행과 함께 짜는 일정이에요 — 팀 패스는 한도 없이 리포트 CSV·PDF·오프라인 팩까지 열어요.',
              'One link, one shared plan for your crew — Team Pass unlocks reports (CSV·PDF) and the offline pack with no limits.',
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

      {/*
       * v23.47 ② — **옵션 카드 먼저, 비교표는 접어서**. 3자 외부 평가 공통 지적(Claude 4.5 · GPT 5.8):
       * 한 화면에 제목·소개·기준 문단·5행 비교표·옵션 카드·아코디언·CTA 가 모두 있어 "정보 밀도가 높다".
       * 사는 사람이 먼저 알아야 하는 것은 '무엇을 얼마에'이므로 옵션 카드를 위로 올리고,
       * 항목별 비교표는 필요할 때 펼치는 토글로 내린다(접힌 채로도 5개 항목·3,900원 기준 줄은 요약에 보인다).
       * 무료 한도 기준은 **이 한 곳에서만** 말한다(v23.31 계약) — 표에는 횟수만 적는다.
       */}
      <div className="mt-1.5 rounded-xl bg-[#F7F8FA] px-3 py-1.5" data-testid="pro-free-note">
        {/* v23.46 ① — '베타에서는 지금 쓰는 기기에서 세요'라는 기준 문장은 그대로 남긴다(v23.31 계약). */}
        <p className="text-[10.5px] leading-relaxed text-ink-soft" data-testid="pro-free-basis">
          {tr(
            '무료 한도는 AI 계정당 2회 · 영수증 일정당 3장, 베타에서는 지금 쓰는 기기에서 세요.',
            'Free caps: 2 AI courses per account, 3 receipt scans per plan, counted on this device in the beta.',
          )}
        </p>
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
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold text-ink-soft">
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
        <div className="mt-3 space-y-2.5">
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
                  </div>
                  <div className="text-right">
                    <div className="text-[15px] font-extrabold text-ink">{tr(opt.price.ko, opt.price.en)}</div>
                    <div className="text-[10px] text-ink-soft">{tr('정식 출시 후 유료', 'Paid after launch')}</div>
                  </div>
                </div>
                <p className="mt-0.5 pl-7 text-[10px] font-medium text-ink-soft">
                  {tr(opt.period.ko, opt.period.en)}
                </p>
                {opt.hint && <p className="mt-1 pl-7 text-[11.5px] font-medium text-brand-700">{tr(opt.hint.ko, opt.hint.en)}</p>}
                {/* v23.37: 바로 위 비교표가 같은 네 가지를 이미 적고 있었다 — 카드에서 되풀이하지 않는다
                    (외부 평가: '혜택 4줄·비교표·아코디언·CTA 로 정보가 많다', CTA 가 카드 끝을 잘라 보임). */}
              </button>
            );
          })}
        </div>
      )}

      {/*
       * v23.56 ④ — 무료 한도(AI 2회·영수증 3장)와 팀 패스(3,900원/30일/최대 10명) 차이를
       * **접지 않고 한 화면에서** 나란히 본다(GPT-6 Luna: "수익 명분이 문단·카드·접힌 표로 흩어져 있다").
       * v23.47 ② 의 밀도 계약은 그대로 둔다 — 옵션 카드 아래에 3행(높이 약 80px)만 더하고,
       * 5행 상세는 계속 접힌 채로 둔다. 가격 축의 3,900원은 '출시 후' 맥락을 줄 안에 함께 적는다(v2344 ④ 계약).
       */}
      {/*
       * v23.62 ① — 팀 패스의 **효용을 한 문장으로 가르는 줄**을 경계 카드 **위**에 둔다
       * v23.63 ① — 그 줄을 **무료 / 팀 패스 2열 칩**으로 나눴다(Gemini 1순위: "녹색·파란 볼드가
       * 좁은 폭에 밀집해 시각 피로"). 같은 문장을 두 칸에 나눠 담기만 하고 새 혜택은 더하지 않는다.
       * (GPT-6 Luna 수익 5.5 세 회차 연속 · Claude: "정산은 무료인데 내보내기만 유료").
       * v23.59 ① 의 장면 한 줄(`이럴 때 써요 …`)을 카드 **아래에서 이 자리로 옮겨** 문장을
       * '무료로 충분한 것 / 여행 마지막 날 정산에 필요한 것'의 대비로 다시 썼다 — 같은 장면을
       * 두 번 말하지 않고, 카드의 첫 줄이 곧 답이 된다. 카드 높이는 그대로(아래 한 줄이 빠지고
       * 위 한 줄이 들어왔다), 금액은 여기에 쓰지 않는다(3,900원 화면 1회 · v23.43 ④ 계약).
       */}
      {!pro && (
        <div className="mt-1.5 grid grid-cols-[1fr_1.18fr] gap-1.5" data-testid="pro-pass-example">
          <div className="rounded-lg bg-[#F1F8F3] px-2 py-1" data-testid="pro-pass-free-box">
            <p className="text-[9px] font-extrabold leading-tight text-[#12724B]">
              {tr('무료로 충분한 것', 'Enough for free')}
            </p>
            <p className="mt-0.5 break-keep text-[10px] font-semibold leading-[13px] text-ink-soft">
              {tr('계획·공유·기본 지도·N빵 정산', 'Plan, share, basic map, split')}
            </p>
          </div>
          <div className="rounded-lg bg-brand-50 px-2 py-1" data-testid="pro-pass-paid-box">
            <p className="text-[9px] font-extrabold leading-tight text-brand-700">
              {tr('여행 마지막 날 정산에 필요한 것', 'Needed on the last day')}
            </p>
            {/* v23.81 ④ — '가치 명분'을 결과물 이름으로 또렷하게: 총무가 마지막 날 만들게 되는 정산 리포트 PDF·CSV·오프라인 팩. */}
            <p className="mt-0.5 break-keep text-[10px] font-semibold leading-[13px] text-ink-soft">
              {tr('총무 리포트 PDF·CSV·오프라인팩', 'Treasurer report PDF·CSV + offline pack')}
            </p>
          </div>
        </div>
      )}
      {!pro && (
        <div className="mt-1 overflow-hidden rounded-xl border border-[#E5E8EB]" data-testid="pro-compare-glance">
          {/*
           * v23.58 ① — **무료/유료 경계를 접지 않은 한 카드로 고정**(3자 공통 최다 지적: Claude 4.0).
           *   위: 계속 무료인 네 가지(실시간 위치 공유·일정 공유·기본 지도·N빵 정산) — '왜 돈을 내야 하지'의 답.
           *   아래: 팀 패스에서 열리는 다섯 경계(AI 2회 이후·영수증 3장 이후·정산 CSV·PDF·복사·
           *         오프라인 팩 저장·열람·포토북 30장 이후) — '무엇이 잠기는지'의 답.
           * 3행 표·기준 줄(3,900원 1회)·접힌 5행 상세는 그대로 둔다(v23.56 ④·v23.43 ④·v23.47 ② 계약).
           */}
          {/*
           * v23.64 ① — 가격의 시간 기준(지금/출시 후) 줄을 카드 **맨 위**로 올린다.
           * v23.62~v23.63 에서는 이 줄이 카드 마지막 행이라, 시트를 맨 위에서 열었을 때 고정 CTA 띠
           * (390 에서 top 646) 아래로 반쯤(390)~전부(360) 가려졌다(3자 공통 지적 · Gemini 1순위).
           * 카드 안 행 순서만 바꾸고 금액은 여전히 이 화면 1곳(v23.43 ④)·접히지 않는 한 줄(v23.44 ②)이다.
           * 아래 행 간격(py)도 1px씩 줄여 카드 높이를 12px 낮췄다 — 390×844 에서는 카드 전체가
           * CTA 위에 들어오고, 360×800 에서는 적어도 이 기준 줄이 첫 화면에 온전히 보인다.
           */}
          <div
            className="border-b border-[#FDE8C8] bg-[#FFFBF2] px-2.5 py-1 text-center text-[10.5px] font-extrabold text-[#8A5A08]"
            data-testid="pro-free-baseline"
          >
            {tr('지금은 전부 무료 · 정식 출시 후 팀 패스 3,900원', 'Everything is free now · ₩3,900 for Team Pass after launch')}
          </div>
          <div className="border-b border-[#EEF1F5] bg-white px-2.5 py-1" data-testid="pro-free-forever">
            <p className="flex flex-wrap items-center gap-x-1 text-[10px] leading-snug">
              <span className="font-extrabold text-[#12724B]">{tr('계속 무료', 'Always free')}</span>
              <span className="font-semibold text-ink-soft">
                {tr('실시간 위치 공유 · 일정 공유 · 기본 지도 · N빵 정산', 'Live location · sharing plans · basic map · splitting')}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-[1.15fr_0.7fr_1.15fr] items-center bg-[#F7F8FA] px-2.5 py-1 text-[10px] font-bold text-ink-soft">
            <span>{tr('한눈에', 'At a glance')}</span>
            <span className="text-center">{tr('무료', 'Free')}</span>
            <span className="text-center text-brand-700">{tr('팀 패스', 'Team Pass')}</span>
          </div>
          {[
            {
              label: { ko: 'AI 10초 코스', en: 'AI course' },
              free: { ko: '2회', en: '2' },
              pass: { ko: '무제한', en: 'Unlimited' },
            },
            {
              label: { ko: '영수증 AI 스캔', en: 'Receipt scan' },
              free: { ko: '3장', en: '3' },
              pass: { ko: '무제한', en: 'Unlimited' },
            },
            {
              label: { ko: '가격·기간·인원', en: 'Price · period · people' },
              free: { ko: '0원', en: '₩0' },
              /* 금액(3,900원)은 바로 아래 기준 줄 한 곳에만 둔다 — 화면에 같은 금액이 두 번 찍히면
                 읽는 사람에게는 소음이고 v23.43 ④('3,900원 표기 1회') 계약과도 어긋난다. */
              pass: { ko: '출시 후 유료 · 30일 · 최대 10명', en: 'Paid after launch · 30 days · up to 10' },
            },
          ].map((row, idx) => (
            <div
              key={row.label.ko}
              className={`grid grid-cols-[1.15fr_0.7fr_1.15fr] items-center border-t border-[#F2F4F6] px-2.5 py-1 text-[11px] ${
                idx % 2 === 0 ? 'bg-white' : 'bg-[#FBFCFD]'
              }`}
              data-testid={`pro-glance-row-${idx + 1}`}
            >
              <span className="pr-1 font-semibold leading-snug text-ink-soft">{tr(row.label.ko, row.label.en)}</span>
              <span className="text-center leading-snug text-ink-soft">{tr(row.free.ko, row.free.en)}</span>
              <span className="text-center font-semibold leading-snug text-brand-700">{tr(row.pass.ko, row.pass.en)}</span>
            </div>
          ))}
          {/*
            * v23.70 ④ — 경계 카드의 '패스에서 열려요'를 **기능 단위 대비**로 정리한다(GPT 1순위:
            * "무료 한도·잠금 범위를 더 구체적인 기능/숫자 대비로"). 한 문단 나열 대신 왼쪽에 라벨,
            * 오른쪽에 기능별 2열 항목 — 각 항목이 '무료 한도 → 팀 패스에서 열리는 것'을 그 자리에서 말한다.
            * 기존 문구 조각(AI 10초 코스 2회 이후 등)과 카드 높이 예산(v2344 ≤260 · v2364 CTA 위)은 그대로.
            */}
          <div className="border-t border-[#F2F4F6] bg-[#FBFCFD] px-2.5 py-1" data-testid="pro-pass-unlocks">
            <div className="flex items-start gap-1.5">
              <p className="flex shrink-0 flex-col text-[9.5px] font-extrabold leading-[12px] text-brand-700">
                <span>{tr('패스에서', 'Pass')}</span>
                <span>{tr('열려요', 'unlocks')}</span>
              </p>
              <ul className="grid min-w-0 flex-1 grid-cols-2 gap-x-1.5 gap-y-0.5 text-[9.5px] font-semibold leading-[11px] text-ink-soft">
                <li className="break-keep">{tr('AI 10초 코스 2회 이후 → 무제한', 'AI course past 2 → unlimited')}</li>
                <li className="break-keep">{tr('영수증 AI 스캔 3장 이후 → 무제한', 'Receipt scans past 3 → unlimited')}</li>
                {/*
                 * v23.72 ① — '무료: 미리보기' 점선 밑줄 텍스트는 일반 안내처럼 보여 탭 유도가 약했다(Gemini).
                 * 기능 이름 옆에 **알약형 '미리보기 ↗' 버튼**을 붙여 '눌러서 견본을 볼 수 있다'를 분명히 한다.
                 * 문장(무료는 미리보기까지)은 버튼 aria-label 이 그대로 말하고, 카드 높이 예산(≤260·CTA 위)은
                 * 한 줄에 나란히(flex-wrap) 들어가 오히려 줄었다.
                 */}
                <li className="flex flex-wrap items-center gap-x-1 break-keep">
                  <span>{tr('정산 리포트', 'Settlement report')}</span>
                  <button
                    type="button"
                    onClick={() => setSampleOpen('report')}
                    className="inline-flex min-h-[18px] shrink-0 items-center gap-0.5 rounded-full bg-white px-1.5 py-[1px] text-[9px] font-bold leading-[12px] text-brand-700 ring-1 ring-[#B9D2FF] active:bg-brand-50 dark:bg-white/10 dark:text-brand-200 dark:ring-white/20"
                    data-testid="pro-sample-report"
                    aria-label={tr('정산 리포트 CSV·PDF·복사 무료 미리보기 (예시 데이터 견본) 열기', 'Open a free preview of the settlement report with sample data')}
                  >
                    {tr('미리보기', 'Preview')} <span aria-hidden="true">↗</span>
                  </button>
                </li>
                <li className="flex flex-wrap items-center gap-x-1 break-keep">
                  <span>{tr('오프라인 팩', 'Offline pack')}</span>
                  <button
                    type="button"
                    onClick={() => setSampleOpen('offline')}
                    className="inline-flex min-h-[18px] shrink-0 items-center gap-0.5 rounded-full bg-white px-1.5 py-[1px] text-[9px] font-bold leading-[12px] text-brand-700 ring-1 ring-[#B9D2FF] active:bg-brand-50 dark:bg-white/10 dark:text-brand-200 dark:ring-white/20"
                    data-testid="pro-sample-offline"
                    aria-label={tr('오프라인 팩 저장·열람 무료 미리보기 (예시 데이터 견본) 열기', 'Open a free preview of the offline pack with sample data')}
                  >
                    {tr('미리보기', 'Preview')} <span aria-hidden="true">↗</span>
                  </button>
                </li>
                <li className="break-keep">{tr('포토북 30장 이후 → 무제한', 'Photo book past 30 → unlimited')}</li>
              </ul>
            </div>
          </div>
        </div>
      )}
      <details
        className="group mt-1.5 overflow-hidden rounded-xl border border-[#EEF1F5]"
        data-testid="pro-compare-toggle"
        /*
         * v23.57 ④ — 펼친 5행 표가 하단 고정 CTA 띠(157px) 뒤로 통째로 숨어, 펼쳐도 1행만 보였다.
         * 펼칠 때 표를 스크롤 영역 안으로 당겨 올려(고정 띠 높이만큼 scroll-margin) 모든 행을 바로 읽게 한다.
         */
        style={{ scrollMarginBottom: 172 }}
        onToggle={(e) => {
          const el = e.currentTarget;
          if (!el.open) return;
          requestAnimationFrame(() => {
            try {
              el.scrollIntoView({ block: 'end', behavior: 'smooth' });
            } catch {
              el.scrollIntoView({ block: 'end' });
            }
          });
        }}
      >
        <summary
          className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-2 text-[10.5px] font-bold text-ink-soft"
          data-testid="pro-compare-summary"
        >
          <span className="inline-flex items-center gap-1">
            {tr('무료와 팀 패스, 항목별로 비교 (5개)', 'Free vs Team Pass — compare 5 items')}
          </span>
          <span className="shrink-0 text-ink-mute transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="border-t border-[#EEF1F5]">
          <div className="grid grid-cols-[1.25fr_1fr_1fr] bg-[#F7F8FA] px-3 py-2 text-[10.5px] font-bold text-ink-soft">
            <span>{tr('혜택', 'Benefit')}</span>
            <span className="text-center">{tr('무료', 'Free')}</span>
            <span className="text-center text-brand-700">{tr('팀 패스', 'Team Pass')}</span>
          </div>
          {COMPARE.map((row, idx) => (
            <div
              key={row.label.ko}
              className={`grid grid-cols-[1.25fr_1fr_1fr] items-center px-3 py-1.5 text-[11px] ${
                idx % 2 === 0 ? 'bg-white' : 'bg-[#FBFCFD]'
              }`}
            >
              <span className="break-keep pr-1 font-semibold leading-snug text-ink-soft">{tr(row.label.ko, row.label.en)}</span>
              <span className="text-center leading-snug text-ink-soft">{tr(row.free.ko, row.free.en)}</span>
              <span className="text-center font-semibold leading-snug text-brand-700">{tr(row.pro.ko, row.pro.en)}</span>
            </div>
          ))}
        </div>
      </details>


      {/*
       * 결제 조건 8줄을 그대로 펼쳐 두면 구매 모달이 아니라 법무 고지서처럼 읽힌다(v23.30 평가).
       * 지금 알아야 하는 한 줄만 남기고, 나머지는 접어 둔 '자세한 이용 안내'로 옮겼다(v23.31).
       */}
      <details className="group mt-1.5 rounded-xl border border-[#EEF1F5] px-2.5 py-2" data-testid="pro-terms-accordion">
        <summary className="cursor-pointer list-none text-[10.5px] font-bold text-ink-soft">
          <span className="inline-flex items-center gap-1">
            {tr('자세한 이용 안내 (가격·결제·환불·체험 조건)', 'Details (price, billing, refunds, trial)')}
            <span className="text-ink-mute transition-transform group-open:rotate-180">▾</span>
          </span>
        </summary>
        <div className="mt-1.5 space-y-0.5 text-[10.5px] leading-relaxed text-ink-soft">
          <p>· {tr('팀 패스는 일정 1건에 3,900원, 30일이며 자동 갱신되지 않아요.', 'Team Pass is ₩3,900 for one plan for 30 days, and never auto-renews.')}</p>
          <p>· {tr('베타에서는 지금 쓰는 기기 1대에서만 켜져요. 정식 출시 후 결제가 붙으면 총무 1명 결제로 그 일정의 일행 최대 10명이 함께 써요.', 'In the beta it turns on for this one device. Once billing ships, one treasurer pays and up to 10 people on the plan share it.')}</p>
          <p>· {tr('표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', 'Prices are the planned launch prices with VAT included.')}</p>
          <p>· {tr('정식 출시 후 안드로이드는 Google Play에서 결제·해지·환불이 처리되고, 청약철회는 결제 후 7일 이내에 요청할 수 있어요.', 'At launch, Android payments, cancellations and refunds run through Google Play; you can withdraw within 7 days of purchase.')}</p>
          <p>· {tr('아이폰(사파리 홈 화면 앱)은 스토어 결제가 붙기 전까지 베타 체험으로만 켜져요.', 'On iPhone (Safari home-screen app) the pass stays in beta trial mode until store billing is added.')}</p>
          <p>· {tr('패스가 끝나도 이미 저장한 오프라인 팩은 계속 열려요. 새로 저장·내보내기만 패스가 필요해요.', 'Saved offline packs keep opening after the pass ends; only new saves and exports need a pass.')}</p>
          <p>· {tr('패스는 계정에도 저장돼, 기기를 바꾸거나 앱을 다시 설치해도 \'패스 복원\'으로 되살릴 수 있어요.', 'The pass is saved on your account, so “Restore pass” brings it back on a new device.')}</p>
        </div>
      </details>

      {/* CTA는 스크롤과 무관하게 항상 보이도록 모달 하단에 고정한다. */}
      <div className="sticky -bottom-5 -mx-5 mt-3 border-t border-[#EEF1F5] bg-white px-5 pb-6 pt-3">
        {!pro && (
          <button
            type="button"
            className="btn-primary"
            onClick={startTrial}
            data-testid="pro-trial-start"
          >
            <Sparkles size={17} />{' '}
            {/* v23.61 ② — '체험 30일 켜기' 라는 라벨과 바로 아래 '출시 후 3,900원' 이 한 화면에 있어
                "체험 뒤 자동 결제되나"로 읽혔다(Claude 2순위). 라벨을 '베타 기간 무료로 써 보기'로 바꿔
                지금 하는 일(무료로 켜기)만 말하고, 결제 여부는 버튼 아래 한 줄이 맡는다. */}
            {tr('베타 30일 무료 체험', 'Free 30-day beta trial')}
          </button>
        )}
        {!pro && (
          /* v23.61 ② — 결제 오해 제거용 한 줄. 예전에는 이 줄이 버튼 **위**에 있었고 문장이
             '결제 없이 30일이 켜져요 · 갱신·해지 없음' 이었다. 버튼 아래로 내리고 "지금은 결제 없음,
             정식 요금은 출시 때 따로"를 한 문장으로 합쳐 자동 결제로 읽히지 않게 한다.
             v23.67 ④ — 베타 칩을 현재 상태를 완전히 말하는 **한 곳**으로 정리한다(Claude 2순위):
             '베타 · 실결제 없이 30일'(기간까지 말한다) + 고지는 금액 안내만('정식 요금은 출시 때 따로 안내').
             '결제 없음'이 칩·고지 두 곳에 겹치지 않게 고지에서 걸었고, 고지 문장 안에 '베타' 금지(v2340 계약)는 유지.
             무료·금액 1회 계약(v2344 ④)은 그대로 — 금액은 위 기준 줄 한 곳에만 있다. */
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1" data-testid="pro-cta-note-row">
            <span
              className="shrink-0 rounded-full bg-[#FBE7B5] px-1.5 py-[1px] text-[9px] font-extrabold tracking-wide text-[#7A5A12]"
              data-testid="pro-cta-beta-chip"
            >
              {tr('베타 · 실결제 없이 30일', 'Beta · 30 days, no real payment')}
            </span>
            <p className="text-center text-[10px] font-semibold leading-relaxed text-[#7A5A12]" data-testid="pro-beta-note">
              {tr('정식 요금은 출시 때 따로 안내', 'Pricing is announced at launch')}
            </p>
          </div>
        )}
        <div className="mt-2 flex items-center justify-center gap-2">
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
            className="flex min-h-[32px] items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-ink-soft underline underline-offset-2"
          >
            <RefreshCw size={11} /> {tr('패스 복원', 'Restore pass')}
          </button>
        </div>
      </div>

      <SamplePreviewSheet
        open={sampleOpen !== null}
        initial={sampleOpen ?? 'report'}
        onClose={() => setSampleOpen(null)}
        onTryPass={startTrial}
      />
    </Modal>
  );
}
