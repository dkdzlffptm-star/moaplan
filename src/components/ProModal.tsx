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
  /** v23.94 ② — 지금 값 옆에 정식 출시 가격을 작은 보조 줄로 붙인다(금액은 화면 1곳 계약 유지). */
  priceSub?: { ko: string; en: string };
  period: { ko: string; en: string };
  /* v23.98 ⑤ — v23.97 에서 화면에서 걷어낸 옵션 카드 힌트 두 줄(hint·hintSub)의 미사용 필드를 지운다
     (Gemini Pro 교차검증 [하]·[제안]: 데드 코드). 기준 줄(pro-free-baseline)이 그 내용을 맡는다. */
  features: { ko: string; en: string }[];
  highlight?: boolean;
}

const OPTIONS: PlanOption[] = [
  {
    id: 'team',
    name: { ko: '팀 패스', en: 'Team Pass' },
    /* v23.43 ② — 베타 기간에는 실제로 돈이 나가지 않는데 카드 첫 줄이 금액이라
       CTA('베타 무료 체험')와 뜻이 섞였다(Claude 평가). 지금 값은 '무료', 금액은
       '정식 출시 후 가격'으로 내려 카드 안에서도 한 뜻만 말한다.
       v23.94 ② — Gemini Pro: '무료'만 보면 영구 무료이거나 가격이 어디 있는지 한눈에 안 들어온다.
       우측 큰 값을 '베타 무료', 바로 아래 작은 보조 줄을 '정식 3,900원'으로 붙여 지금 값과
       출시 후 가격을 한 자리에서 읽게 한다. 금액은 이 화면 1곳(v23.43 ④) 계약을 지켜 여기로 옮긴다. */
    price: { ko: '지금 무료', en: 'Free now' },
    priceSub: { ko: '출시 후 3,900원', en: '₩3,900 after launch' },
    period: { ko: '일정 1건 · 30일', en: 'One plan · 30 days' },
    /*
     * v23.97 ② — 옵션 카드의 '베타 기간: 이 기기 1대 무료 체험 / 출시 후: 1명 결제·최대 10명' 두 줄을 걷어냈다.
     * 카드의 금액과 바로 아래 기준 줄(지금은 베타 기간 · 이 기기 1대에서 무료 / 출시 후 1명 결제로 최대 10명)이
     * 같은 사실을 두 번 말하던 것을 한 곳(pro-free-baseline)으로 모은다.
     */
    features: [],
    highlight: true,
  },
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
          <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
            {/* v23.143 ① — 흰 글씨 AA: #3186FF(3.51:1)→#175FD6(5.76:1) · #7B61FF(4.20:1)→#5B46D6(6.38:1) + 고체 배경색. */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#175FD6] bg-gradient-to-r from-[#175FD6] to-[#5B46D6] px-2.5 py-0.5 text-[12px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN TEAM PASS
            </span>
          </div>
          <h2 className="break-keep pr-8 text-[19px] font-extrabold leading-snug tracking-tight text-ink">
            {headline ??
              (pro
                ? tr('팀 패스 혜택을 쓰고 있어요', 'Your Team Pass benefits are on')
                : /* v23.43 ② — 금액으로 시작해 CTA('베타 무료')와 뜻이 섞이던 것을
                     베타 기간의 사실(무료)로 바꾸고, 가격은 카드의 '정식 출시 후' 줄로 내렸다.
                     '팀 패스' 는 제품 이름이라 줄이 갈라지지 않게 묶는다(v23.32) */
                    tr('이 일정 하나, 팀\u00A0패스 30일', 'One plan, 30 days of Team Pass'))}
          </h2>
          {/*
           * v23.46 ① — v23.45 에서 비교표에 포토북 행을 더하며 카드가 아래로 밀려, 옵션 카드의 파란
           * 힌트("지금은 이 기기 1대 · 출시 후 일행 10명까지")가 고정 CTA 에 반쯤 가렸다(회귀).
           * 소개 문단을 한 줄 줄여(4→3줄) 그만큼 위 공간을 돌려준다 — 문장의 두 축('링크 하나로 …
           * 일행과 함께')은 그대로 두고, 무료 기능 나열만 '기본 기능'으로 묶었다.
           */}
          {/*
           * v23.58 ① — 소개 문단은 '무엇을 하는 앱인지'만 말한다. '계속 무료인 기능'의 목록은
           * 아래 경계 카드가 한 줄로 갖고 있으므로 여기서 두 번 말하지 않는다
           * (3자 공통 지적: "무료/유료 경계가 문단·카드·접힌 표로 흩어져 있어 한 화면에서 안 읽힌다").
           */}
          <p className="mt-0 text-[12px] leading-snug text-ink-soft" data-testid="pro-positioning">
            {/*
             * v23.69 ③ — '무료 대비 팀 패스만의 실질적 차이'를 한 줄로 분명히(GPT·Gemini: "혜택이 CSV·PDF에 집중").
             * 무료 한도(AI 2회·영수증 3장)와의 차이를 문장 안에 직접 대비하고, 리포트·오프라인 팩을 함께 말한다.
             * 두 축('링크 하나로'·'일행과 함께')과 2~3줄 계약(v2346 ②)은 유지.
             */}
            {/*
             * v23.114 ② — 상단 보조문 1줄 압축(3자 공통: 접힌 페이월 밀도 높음). 혜택 목록은 바로 아래
             * 경계 상자·격자가 맡고, 여기서는 위치 한 줄(링크 하나로 일행과 함께)과 차이 한 단어(한도 없이)만 말한다.
             */}
            {tr(
              '링크 하나로 일행과 함께 — 팀 패스는 한도 없이',
              'One link for your crew — Team Pass has no limits',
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
      {pro ? (
        <section className="mt-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5" data-testid="pro-active-card">
          <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-brand-700" data-testid="pro-active-title">
            <Crown size={14} />{' '}
            {info.kind === 'pass'
              ? tr('팀 패스 사용 중', 'Team Pass active')
              : tr('베타 팀 패스 체험 중', 'Team Pass beta trial active')}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            {tr(
              '결제 없이 체험 중 — AI 코스·영수증 스캔 무제한, 정산 리포트(CSV·PDF), 오프라인 팩을 쓸 수 있어요.',
              'No payment taken — unlimited AI courses and receipt scans, settlement reports (CSV/PDF) and the offline pack are unlocked.',
            )}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-ink-soft">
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
          {/* v23.120 ⑤ — Haiku: 체험 기간이 끝난 뒤 어떻게 되는지 한 줄로 분명히 한다(결제 상태 문구 통일). */}
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft" data-testid="pro-active-end-note">
            {tr(
              '기간이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.',
              'When it ends you return to the free plan — no charge, no auto-renewal.',
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setPro(false);
              toast.show(tr('베타 체험을 껐어요. 무료 기능은 그대로예요.', 'Beta trial turned off. Free features stay the same.'));
              onClose();
            }}
            className="mt-2.5 rounded-xl bg-white px-3 py-2 text-[12px] font-bold text-ink-soft ring-1 ring-[#E5E8EB]"
          >
            {tr('베타 체험 끄기', 'Turn off beta trial')}
          </button>
        </section>
      ) : (
        <div className="mt-1 space-y-1">
          {OPTIONS.map((opt) => {
            const active = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelected(opt.id)}
                className={`w-full rounded-2xl border px-3 py-1 text-left transition-all ${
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
                    <div className="text-[15px] font-extrabold leading-tight text-ink">{tr(opt.price.ko, opt.price.en)}</div>
                    {opt.priceSub && (
                      <div className="text-[12px] font-semibold leading-tight text-ink-mute" data-testid="pro-option-price-sub">
                        {tr(opt.priceSub.ko, opt.priceSub.en)}
                      </div>
                    )}
                  </div>
                </div>
                <p className="mt-0 pl-7 text-[12px] font-medium text-ink-soft">
                  {tr(opt.period.ko, opt.period.en)}
                </p>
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
       * '계속 무료 / 여행 마지막 날 정산에 필요한 것'의 대비로 다시 썼다 — 같은 장면을
       * 두 번 말하지 않고, 카드의 첫 줄이 곧 답이 된다. 카드 높이는 그대로(아래 한 줄이 빠지고
       * 위 한 줄이 들어왔다), 금액은 여기에 쓰지 않는다(3,900원 화면 1회 · v23.43 ④ 계약).
       */}
      {!pro && (
        <div className="mt-1 grid grid-cols-[1fr_1.18fr] gap-1.5" data-testid="pro-pass-example">
          {/* v23.143 ② — 중점 박스 다이어트: 박스 안 안쪽 여백을 걷어 박스 수·높이를 줄인다(예시 2열 51→49 · 경계 카드 174→~163). */}
          <div className="rounded-lg bg-[#F1F8F3] px-1.5 py-[1px]" data-testid="pro-pass-free-box">
            {/* v23.110 ① — '무료로 충분한 것'과 경계 카드의 '계속 무료' 줄이 같은 네 가지를 두 번 적던 중복을 합친다.
                무료 목록은 여기 한 곳(계속 무료 · 약속 라이브·일정 공유·기본 지도·N빵 정산)만 말한다. */}
            <p className="text-[12px] font-extrabold leading-tight text-[#12724B]">
              {tr('계속 무료', 'Always free')}
            </p>
            <p className="mt-0.5 break-keep text-[12px] font-semibold leading-[15px] text-ink-soft">
              {/* v23.118 ⑥ — '실시간 위치 공유'는 실제 좌표 전송이 아니다 — 기능 이름(약속 라이브)대로 적는다.
                  v23.120 ① — Gemini: 2열 예시 카드가 360px 에서 3줄로 넘쳐 밀도가 높았다. 가운뎃점 앞뒤 공백을 걷어
                  네 가지 뜻은 그대로 두고 360px 2줄 이내로 맞춘다. */}
              {tr('약속 라이브·일정 공유·기본 지도·N빵 정산', 'Live status·sharing·basic map·splitting')}
            </p>
          </div>
          <div className="rounded-lg bg-brand-50 px-1.5 py-[1px]" data-testid="pro-pass-paid-box">
            <p className="text-[12px] font-extrabold leading-tight text-brand-700">
              {/* v23.120 ① — 360px 에서 제목이 두 줄로 넘쳐 예시 카드가 66px 로 자라던 것을 한 줄(7자)로 줄인다. */}
              {tr('마지막 날 정산', 'Last-day settlement')}
            </p>
            {/* v23.81 ④ — '가치 명분'을 결과물 이름으로 또렷하게: 총무가 마지막 날 만들게 되는 정산 리포트 PDF·CSV·오프라인 팩.
                v23.125 ⑤ — 항목 이름(PDF·CSV·오프라인팩)은 바로 아래 '무료 → 팀 패스' 격자가 이미 말한다. 이 칸은 장면 한 줄만 남긴다(중복 다이어트). */}
            <p className="mt-0.5 break-keep text-[12px] font-semibold leading-[15px] text-ink-soft">
              {tr('총무 정산을 파일로 남겨요', 'Save the treasurer\'s settlement as files')}
            </p>
          </div>
        </div>
      )}
      {!pro && (
        <div className="mt-0.5 overflow-hidden rounded-xl border border-[#E5E8EB]" data-testid="pro-compare-glance">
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
          {/*
            * v23.85 ② — '지금은 전부 무료 · 정식 출시 후 팀 패스 3,900원' 한 줄이 현재 상태(베타 무료 체험)와
            * 출시 후 가격을 한 문장에 섞어 GPT 평가에서 혼동 지적을 받았다. 두 상태를 지금/출시 후 라벨로
            * 분리해 두 줄로 읽히게 한다(금액은 여전히 이 화면 1곳 · v23.43 ④ 계약 유지).
            */}
          {/*
           * v23.104 ② — '현재 무료 활성화(지금)'와 '출시 후 결제 조건'을 서로 다른 영역으로 나눈다(GPT-6 Luna).
           * 한 상자 안 두 줄이던 기준 줄을 왼쪽 초록(지금) 띠 · 아래 호박(출시 후) 띠로 갈라 두 상태가 섞여 읽히지 않게 한다.
           * 문구·testid(pro-free-baseline / pro-status-now / pro-status-launch)는 그대로다.
           */}
          <div className="border-b border-[#EEF1F5] text-center text-[12px]" data-testid="pro-free-baseline">
            {/* v23.114 ② — v23.104 ② 이래 초록·호박 두 띠로 나눠 두었던 상태 줄을 **한 줄 띠**로 합친다(Gemini·GPT·Haiku 공통 지적:
                접힌 페이월의 띠·박스·칩 밀도). 요지는 그대로 — 지금은 베타(이 기기만) → 출시 후 1명 결제로 최대 10명.
                '유료 전환 예정'은 바로 위 옵션 카드 '출시 후 3,900원'과 같은 말이라 걷어내고,
                가격 3,900원 표기 1곳(v23.43 ④)·두 사실·testid(pro-status-now / pro-status-launch)는 유지한다.
                초록·호박 글자색 대비는 4.5:1 이상(4.70·4.83) 그대로다. */}
            <div className="flex items-center justify-center gap-1 bg-[#F4F9F6] px-1 py-[1px]" data-testid="pro-status-now-row">
              <p className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12px] font-bold leading-4 text-[#3A7B64]" data-testid="pro-status-now">
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#3A7B64]" aria-hidden="true" />
                {tr('지금 베타 · 이 기기만', 'Beta now · this device only')}
              </p>
              <span aria-hidden="true" className="shrink-0 text-[12px] font-bold leading-4 text-ink-faint">→</span>
              <p className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12px] font-semibold leading-4 text-[#8A6A24]" data-testid="pro-status-launch">
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#B08A3E]" aria-hidden="true" />
                {tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')}
              </p>
            </div>
          </div>
          {/* v23.83 ③ — '한눈에' 3행 표는 아래 '패스에서 열려요' 칸과 같은 사실(AI 2회·영수증 3장·30일·10명)을
              두 번 말하고 카드를 60px 키웠다. 표를 걷어내고, 무료 한도 → 팀 패스 대비는 아래 칸 한 곳이 맡는다. */}
          {/*
            * v23.70 ④ — 경계 카드의 '패스에서 열려요'를 **기능 단위 대비**로 정리한다(GPT 1순위:
            * "무료 한도·잠금 범위를 더 구체적인 기능/숫자 대비로"). 한 문단 나열 대신 왼쪽에 라벨,
            * 오른쪽에 기능별 2열 항목 — 각 항목이 '무료 한도 → 팀 패스에서 열리는 것'을 그 자리에서 말한다.
            * 기존 문구 조각(AI 10초 코스 2회 이후 등)과 카드 높이 예산(v2344 ≤260 · v2364 CTA 위)은 그대로.
            */}
          {/*
           * v23.83 ③ — '패스에서 열려요'를 **정렬된 2열 표**로 정돈한다(Gemini 실측: 기능 5개와 '미리보기 ↗'
           * 알약 2개가 한 상자에서 제각각 줄바꿈돼 어수선했다). 이제 제목 한 줄 + 2열 칸(높이·여백 동일)으로
           * 맞추고, 정산 리포트·오프라인팩 칸은 이름 왼쪽·미리보기 알약 오른쪽으로 고정한다.
           * 항목 문구·testid(pro-sample-report/offline)·카드 높이 예산(≤260 · CTA 위)은 그대로다.
           */}
          <div className="border-t border-[#F2F4F6] bg-[#FBFCFD] px-2 py-0" data-testid="pro-pass-unlocks">
            {/*
             * v23.102 ④ — '패스에서 열려요' 제목 줄 오른쪽에 '무료 → 팀 패스' 범례를 같은 줄에 둔다(높이 증가 0).
             * 아래 각 칸의 왼쪽 숫자는 회색(무료 한도), 오른쪽은 파랑(패스에서 열리는 범위)으로 나눠 색만으로
             * "2회↑ 무제한"의 방향이 읽히게 한다 — 문구·innerText 계약은 그대로다.
             */}
            <div className="flex items-center justify-between gap-1">
              <p className="text-[12px] font-extrabold leading-4 text-brand-700">{tr('패스에서 열려요', 'Unlocked with a pass')}</p>
              <p className="shrink-0 whitespace-nowrap text-[12px] font-bold leading-4 text-ink-mute" data-testid="pro-unlock-legend">
                <span className="font-bold text-ink-soft">{tr('무료', 'Free')}</span>
                <span aria-hidden="true"> → </span>
                <span className="font-extrabold text-brand-700">{tr('팀 패스', 'Team Pass')}</span>
              </p>
            </div>
            {/*
             * v23.104 ② — 상단 회색 상자의 무료 한도 문장을 이 표 카드 안으로 합친다(Gemini Pro: 상단 안내 통합).
             * 항목별 한도는 바로 아래 '무료 → 팀 패스' 격자 한 곳이 말하고, 이 줄은 '이 기기에서 세요'라는
             * 기준(누가 세는지)만 짧게 밝힌다(v23.31 '한 곳에서만' 계약 유지) — 숫자를 두 번 적지 않는다.
             */}
            <div className="mt-0" data-testid="pro-free-note">
              {/* v23.114 ④ — Gemini(1차): 접힌 페이월의 수직 층수가 많아 '패스에서 열려요' 설명문이 한 줄을 더 차지했다.
                  360px 에서 두 줄로 넘어가던 문장을 한 줄로 압축한다(기준은 그대로 '이 기기'). 항목별 한도는 바로 아래 표가 말한다. */}
              <p className="text-[12px] leading-snug text-ink-soft" data-testid="pro-free-basis">
                {tr(
                  '무료 한도는 이 기기 기준 · 항목별 한도는 아래 표',
                  'Free caps count on this device · per-item limits below.',
                )}
              </p>
            </div>
            <ul className="mt-0.5 grid grid-cols-2 gap-x-1 gap-y-[2px] text-[12px]">
              <li className="flex h-6 items-center justify-between gap-1 rounded-md bg-white px-1.5 ring-1 ring-[#EAF0F7]">
                <span className="truncate font-semibold text-ink-soft">{tr('AI 코스', 'AI course')}</span>
                <span className="shrink-0">
                  <span className="font-bold text-ink-soft">{tr('2회↑', '2+')}</span> <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                </span>
              </li>
              <li className="flex h-6 items-center justify-between gap-1 rounded-md bg-white px-1.5 ring-1 ring-[#EAF0F7]">
                <span className="truncate font-semibold text-ink-soft">{tr('영수증', 'Receipts')}</span>
                <span className="shrink-0">
                  <span className="font-bold text-ink-soft">{tr('3장↑', '3+')}</span> <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                </span>
              </li>
              <li
                className="flex h-6 items-center justify-between gap-1 rounded-md bg-white px-1.5 ring-1 ring-[#EAF0F7]"
                title={tr('무료는 미리보기까지 · 팀 패스는 CSV·PDF·복사', 'Preview for free · CSV·PDF·copy with a pass')}
              >
                <span className="truncate font-semibold text-ink-soft">{tr('정산 리포트', 'Report')}</span>
                <span className="shrink-0 font-extrabold text-brand-700">{tr('CSV·PDF', 'CSV·PDF')}</span>
              </li>
              <li
                className="flex h-6 items-center justify-between gap-1 rounded-md bg-white px-1.5 ring-1 ring-[#EAF0F7]"
                title={tr('무료는 미리보기까지 · 팀 패스는 저장·열람', 'Preview for free · save·view with a pass')}
              >
                <span className="truncate font-semibold text-ink-soft">{tr('오프라인팩', 'Offline')}</span>
                <span className="shrink-0 font-extrabold text-brand-700">{tr('저장·열람', 'Save·view')}</span>
              </li>
              {/*
               * v23.96 ④ — 홀로 가로 행으로 떨어지던 '포토북 사진 담기 30장↑ 무제한'을 2열 규격에 맞춘다.
               * v23.103 ② — 그 2열 분할이 오히려 왼쪽에 값 없는 빈 칸을 남겼다(Gemini Pro: '포토북 행 정렬이
               * 다른 항목과 다르다'). 다른 칸과 **같은 한 칸 구조**(라벨 왼쪽 · 값 오른쪽 · 같은 24px 테두리)로
               * 되돌리되, 가로 전체(col-span-2) 한 칸 안에서 라벨은 첫 열 왼쪽 선에, 값은 둘째 열 오른쪽 선에 앉는다.
               */}
              <li className="col-span-2" title={tr('무료는 일정당 30장까지 · 팀 패스는 무제한', '30 photos per plan free · unlimited with a pass')}>
                <span className="flex h-6 items-center justify-between gap-1 rounded-md bg-white px-1.5 ring-1 ring-[#EAF0F7]">
                  <span className="truncate font-semibold text-ink-soft">{tr('포토북 사진 담기', 'Photo book')}</span>
                  <span className="shrink-0">
                    <span className="font-bold text-ink-soft">{tr('30장↑', '30+')}</span> <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                  </span>
                </span>
              </li>
            </ul>
          </div>
          {/*
            v23.84 ④ — 접힌 5행 비교표('무료와 팀 패스, 항목별로 비교')는 위 2열 격자와 같은 5개 항목·같은 숫자를
            두 번 말해 정보 중복·스크롤 부담이었다(Gemini). 격자 한 곳이 '무료 한도 → 패스에서 열리는 것'을
            모두 말하도록 칸을 채우고(정산 리포트 CSV·PDF · 오프라인팩 저장·열람), 견본 미리보기 두 버튼은
            격자 밖 한 줄로 분리한다. 같은 사실을 두 번 적지 않는다.
          */}
          {/* v23.143 ② — 견본 줄을 별도 띠(구분선·배경)로 나누지 않고 같은 면에 앉힌다(중점 박스 1개 덜어냄 · 37→34px). */}
          <div className="flex flex-wrap items-center justify-between gap-1 px-2 pb-1 pt-0.5" data-testid="pro-sample-previews">
            <span className="text-[12px] font-bold text-ink-soft">{tr('견본 먼저 보기', 'Preview samples')}</span>
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSampleOpen('report')}
                className="relative inline-flex h-[28px] shrink-0 items-center gap-0.5 rounded-full bg-[#F1F7FF] px-2 text-[12px] font-bold leading-none text-brand-700 ring-1 ring-[#B9D2FF] after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:bg-brand-50 dark:bg-white/10 dark:text-brand-200 dark:ring-white/20"
                data-testid="pro-sample-report"
                aria-label={tr('정산 리포트 CSV·PDF·복사 무료 미리보기 견본 열기', 'Open a free preview sample of the settlement report')}
              >
                {tr('정산 리포트', 'Report')} <span aria-hidden="true">↗</span>
              </button>
              <button
                type="button"
                onClick={() => setSampleOpen('offline')}
                className="relative inline-flex h-[28px] shrink-0 items-center gap-0.5 rounded-full bg-[#F1F7FF] px-2 text-[12px] font-bold leading-none text-brand-700 ring-1 ring-[#B9D2FF] after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:bg-brand-50 dark:bg-white/10 dark:text-brand-200 dark:ring-white/20"
                data-testid="pro-sample-offline"
                aria-label={tr('오프라인 팩 저장·열람 무료 미리보기 견본 열기', 'Open a free preview sample of the offline pack')}
              >
                {tr('오프라인 팩', 'Offline pack')} <span aria-hidden="true">↗</span>
              </button>
            </span>
          </div>
        </div>
      )}
      {/*
       * 결제 조건 8줄을 그대로 펼쳐 두면 구매 모달이 아니라 법무 고지서처럼 읽힌다(v23.30 평가).
       * 지금 알아야 하는 한 줄만 남기고, 나머지는 접어 둔 '자세한 이용 안내'로 옮겼다(v23.31).
       */}
      {/*
       * v23.135 ① — 디자인·UI 개편 3탄: '자세한 이용 안내'를 **구분 카드 3장 + 1줄 요약 칩**으로 다이어트한다.
       * 펼치면 12불릿이 한 덩어리 흰 상자에 빽빽하게 이어져 읽기 어렵다는 3자 공통 지적(05b-paywall-example).
       *   · 펼침 맨 위: 핵심 3사실을 한 줄 칩으로 — 30일 체험 · 자동 갱신 없음 · 환불 7일.
       *   · 펼침 본문: 지금 (베타) / 정식 출시 후 / 데이터 · 복원을 각각 옅은 카드(#F4F7FB · 12px 곡률)로 분리하고
       *     제목 앞에 브랜드 세로 막대를 두어 묶음 경계를 색이 아닌 '카드'로 읽게 한다.
       * 법적·환불·가격·무료·복원 사실 12문장과 testid·12px/18px 본문 계약은 글자 그대로 유지한다.
       */}
      <details className="group mt-1 overflow-hidden rounded-[16px] border border-[#E6ECF3] bg-white px-1.5 py-0.5" data-testid="pro-terms-accordion">
        <summary className="cursor-pointer list-none text-[12px] font-bold text-ink-soft">
          <span className="inline-flex items-center gap-1">
            {tr('자세한 이용 안내 (가격·결제·환불·체험 조건)', 'Details (price, billing, refunds, trial)')}
            <span className="text-ink-mute transition-transform group-open:rotate-180">▾</span>
          </span>
        </summary>
        <div className="mb-0.5 mt-1 flex flex-wrap items-center gap-1" data-testid="pro-terms-chips">
          <span className="rounded-full bg-[#EEF4FF] px-1.5 py-[1px] text-[12px] font-bold leading-4 text-brand-700">
            {tr('30일 체험', '30-day trial')}
          </span>
          <span className="rounded-full bg-[#EEF4FF] px-1.5 py-[1px] text-[12px] font-bold leading-4 text-brand-700">
            {tr('자동 갱신 없음', 'Never auto-renews')}
          </span>
          <span className="rounded-full bg-[#EEF4FF] px-1.5 py-[1px] text-[12px] font-bold leading-4 text-brand-700">
            {tr('환불 7일', '7-day withdrawal')}
          </span>
        </div>
        {/*
         * v23.87 ① — 불릿 7줄이 길게 이어져 펼치면 스크롤 피로가 남았다(3자 공통 지적 · Gemini 제안).
         * 같은 사실을 하나도 줄이지 않고 '가격·자동 갱신 없음 / 환불·플랫폼 / 데이터·복원' 3묶음으로 묶는다.
         * v23.91 ③ — Gemini Pro: Google Play·아이폰 조건이 '지금(베타 웹앱)'과 '정식 출시 후' 사이를 오가 읽기 어렵다.
         * 이제 첫 묶음은 **지금 (베타)**, 둘째 묶음은 **정식 출시 후**로 시간 기준을 갈라 적는다
         * (가격·결제·환불·아이폰 조건은 모두 출시 후 묶음 한 곳에 모은다). 약관 사실은 그대로다.
         */}
        {/*
         * v23.112 ① — 360px·390px 에서 긴 문단 3개가 한 덩어리로 보여 스캔이 어렵다는 3자 공통 지적(Gemini·GPT·Haiku).
         * 문장을 짧은 불릿으로 나눠 한 줄에 한 사실만 읽게 한다. 법적·환불·조건 사실은 하나도 줄이지 않는다
         * (문단으로 묶였던 문장을 그대로 불릿으로 옮기고, 기존에 있던 필수 문장은 글자 그대로 유지).
         */}
        {/* v23.126 ④ — 3개 섹션 사이에 얇은 구분선(#EEF1F5)과 위 여백(pt-1.5)을 두어
            불릿이 길게 이어져도 '지금 (베타) / 정식 출시 후 / 데이터 · 복원' 경계가 한눈에 보이게 한다(Gemini).
            불릿·문구·줄간(12px/18px)은 그대로, 아코디언 높이는 450px 계약 안. */}
        {/* v23.131 ③ — Gemini Pro(05b-paywall-example·360): 아코디언 본문 12px 보조 글자가 연해 읽기 힘들다.
            본문을 한 단계 진하게(text-ink-soft #4E5968 → text-ink #191F28 · 흰 배경 대비 7.1 → 16:1) 올린다.
            묶음 제목은 그대로 extrabold ink 라 무게로 위계를 가른다(12px/18px·불릿 사실·높이 계약 불변). */}
        <div className="mt-1 space-y-0.5 text-[12px] leading-[17px] text-ink" data-testid="pro-terms-groups">
          <div data-testid="pro-terms-group-now" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('지금 (베타)', 'Now (beta)')}
            </p>
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('실결제 없이 이 기기에서만 30일 체험', 'No real payment — a 30-day trial on this device only')}</li>
              {/* v23.120 ⑤ — 체험 기간 종료 후 동작 한 줄(Haiku: 결제 상태 문구 통일). */}
              <li>{tr('30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신 없음', 'After 30 days you return to the free plan — no charge, no auto-renewal')}</li>
              <li>{tr('베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.', 'Beta runs until the official launch, whose date is not set yet.')}</li>
              <li>{tr('웹앱이라 스토어 결제가 아직 없어요.', 'It is a web app, so there is no store billing yet.')}</li>
            </ul>
          </div>
          <div data-testid="pro-terms-group-after" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('정식 출시 후', 'After launch')}
            </p>
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('일정 1건 3,900원 · 30일 · 자동 갱신 없음.', '₩3,900 for one plan · 30 days · never auto-renews.')}</li>
              <li>{tr('표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', 'Prices are the planned launch prices with VAT included.')}</li>
              <li>{tr('총무 1명 결제로 일행 최대 10명이 함께 써요.', 'One treasurer pays and up to 10 people share it.')}</li>
              <li>{tr('안드로이드: Google Play에서 결제·해지·환불 처리', 'Android: Google Play handles payment, cancellation and refunds')}</li>
              <li>{tr('청약철회는 결제 후 7일 이내에 요청할 수 있어요.', 'You can withdraw within 7 days of purchase.')}</li>
              <li>{tr('아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', 'On iPhone (Safari home-screen app) the pass stays in beta trial until store billing is added.')}</li>
            </ul>
          </div>
          <div data-testid="pro-terms-group-data" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('데이터 · 복원', 'Data · restore')}
            </p>
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스 필요).', 'Saved offline packs keep opening after the pass ends (only new saves and exports need a pass).')}</li>
              <li>{tr('패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도 \'패스 복원\'으로 되살릴 수 있어요.', 'The pass is saved on your account, so “Restore pass” brings it back on a new device.')}</li>
            </ul>
          </div>
        </div>
      </details>

      {/* CTA는 스크롤과 무관하게 항상 보이도록 모달 하단에 고정한다.
          v23.106 ① — 360px 아코디언 펼침에서 답답하다는 지적: 스크롤 본문 아래 여유를 mt-3→mt-4 로 넓히고,
          고정 CTA 띠의 상하 패딩을 pt-3→pt-2.5 · pb-6→pb-4 로 소폭 줄여 본문이 가려지는 높이를 낮춘다. */}
      <div className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5">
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
                지금 하는 일(무료로 켜기)만 말하고, 결제 여부는 버튼 아래 한 줄이 맡는다.
                v23.98 ③ — '베타'가 기준 줄·칩·CTA 세 곳에 겹쳐 보이던 것을 기준 줄(pro-status-now) 한 곳으로 모은다
                (Claude Haiku 5.5: 세 번 반복). CTA 는 하는 일만 '30일 무료 체험 켜기'로 짧게 말한다. */}
            {/* v23.106 ① — CTA 는 하는 일만. 지금 조건은 아래 칩 한 곳이 말한다.
                v23.115 ⑤ — Haiku: CTA 에 '결제 없이' 추가(한 곳 계약 그대로). */}
            {tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')}
          </button>
        )}
        {!pro && (
          /* v23.123 ② — Claude Haiku 5.5: 체험 CTA 아래 녹색 줄('실제 결제 없음 — 30일 뒤 자동으로 무료 플랜으로 돌아가요')과
             노란 칩('실결제 없음')이 같은 말을 두 번 했다. 두 고지를 노란 상자 하나로 합친다 —
             첫 줄 [실결제 없음] 누르면 바로 켜져요 · 둘째 줄 30일 뒤 자동으로 무료 플랜으로 돌아가요.
             '실결제' 표현은 칩 한 곳에만, 금액은 옵션 카드 한 곳(3,900원 1회)·'베타'는 기준 줄 한 곳 계약 그대로(둘 다 여기 쓰지 않는다). */
          <div
            className="mt-1.5 rounded-[14px] bg-[#F6F8FB] px-2 py-1 ring-1 ring-[#E4EAF2] text-center"
            data-testid="pro-cta-note-row"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
              <span
                className="shrink-0 rounded-full bg-[#FBE7B5] px-1.5 py-[1px] text-[12px] font-extrabold tracking-wide text-[#7A5A12]"
                data-testid="pro-cta-beta-chip"
              >
                {/* v23.98 ③ — '베타'는 위 기준 줄 한 곳에만. 칩은 지금 조건(무료·실결제 없음)만 짧게 말한다. */}
                {tr('실결제 없음', 'No real payment')}
              </span>
              <p className="whitespace-nowrap text-center text-[12.5px] font-bold leading-relaxed text-[#6B4A08]" data-testid="pro-beta-note">
                {tr(
                  '누르면 바로 켜져요',
                  'Turns on right away',
                )}
              </p>
            </div>
            {/* v23.123 02 — 30일 뒤 동작은 같은 상자 둘째 줄로 합친다(녹색 강조 유지 · 12px · 390/360 한 줄). */}
            <p className="whitespace-nowrap text-center text-[12px] font-bold leading-[17px] text-[#0B6B4F]" data-testid="pro-cta-after">
              {tr(
                '30일 뒤 자동으로 무료 플랜으로 돌아가요',
                'After 30 days it returns to the free plan',
              )}
            </p>
          </div>
        )}
        {/*
         * v23.136 ① — 디자인·UI 개편 4탄(Gemini Pro: '하단 3중 적층'): CTA 아래 고지 상자(2줄)는 그대로 두고,
         * 아이폰 힌트와 '패스 복원'을 **한 줄 메타 행**(pro-footer-meta)으로 묶어 모달 하단 층수를 3→2로 줄인다.
         * 두 사실(아이폰 웹앱 체험 · 패스 복원)과 testid·문구·복원 32px 터치 타깃(44px 누름 띠)은 그대로다.
         */}
        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 gap-y-0" data-testid="pro-footer-meta">
          {!pro && (
            <p
              className="whitespace-nowrap text-[12px] font-semibold leading-4 text-ink-soft"
              data-testid="pro-iphone-webapp-hint"
            >
              {tr(
                '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요',
                'On iPhone the pass runs as a web-app trial until store billing',
              )}
            </p>
          )}
          {!pro && (
            /* 360px 이하에서는 두 번째 줄로 내려간 복원 링크 앞에 점이 홀로 남지 않게 구분 점을 거둔다.
               v23.138 ③ — 390px 에서 점과 '↻ 패스 복원' 알약 테두리가 맞닿아 보였던 것을 4px 간격으로 띄운다
               (점의 좌우 -4px 음수 여백을 걷어냄 → 힌트 ↔ 점 ↔ 알약 사이 4px 씩 · 그래도 390 한 줄 유지). */
            <span aria-hidden="true" className="text-[12px] leading-4 text-ink-faint max-[380px]:hidden">
              ·
            </span>
          )}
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
            /* v23.137 ② — '패스 복원'을 평문 힌트와 확실히 구분되는 링크 버튼으로: 브랜드 글자(brand-700 #1655BA · 밑줄) ·
               옅은 브랜드 틴트 알약(bg #EEF4FF · ring #CFE0FF) · 굵은 글씨. 32px 높이·44px 누름 띠·390 한 줄/360 두 줄 접힘은 그대로다. */
            className="relative inline-flex min-h-[32px] items-center gap-0.5 rounded-full bg-[#EEF4FF] px-1.5 py-1 text-[12px] font-bold text-brand-700 underline decoration-[#7FB0F5] decoration-1 underline-offset-2 ring-1 ring-[#CFE0FF] shadow-[0_1px_2px_rgba(17,24,39,0.04)] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] active:bg-brand-100"
          >
            <RefreshCw size={11} className="shrink-0" aria-hidden="true" /> {tr('패스 복원', 'Restore pass')}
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
