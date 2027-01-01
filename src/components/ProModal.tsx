import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { CalendarClock, Check, Crown, RefreshCw, Sparkles, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { currentEntitlement, getProInfo, PRO_PASS_DAYS, PRO_TRIAL_DAYS, restoreEntitlement, setPro, startPass, usePro } from '../lib/pro';
import { db, dataMode } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { formatShort, localISODate } from '../lib/date';
import { copyText } from '../lib/format';
import { LegalModal } from './LegalModal';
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

/**
 * v23.176 ① — 스크롤 경계(고정 CTA 띠 윗선)에 걸친 글줄을 찾아, 그 줄 윗선이 경계에 오도록 조금 올린다.
 * 경계에 있는 줄이 통째로 띄 뒤로 사라지고 바로 위줄은 온전히 끝나 '반 잘린 글자'(하드 컷)가 사라진다.
 *
 * v23.179 ① — 라이브 320 실측 재현: 첫 패스에서 경계에 걸친 줄('결제·자동 갱신은 없어요.' 윗줄)을 내리고
 * **return** 해 버려서, 다음 패스의 이음표('—') 보정이 한 번도 실행되지 않았다
 * (scrollTop 291.1 → 286.4 에서 멈춤 · 마지막 가시 줄이 '30일이 지나면 무료 플랜으로 돌아가요 —' 로 남아
 * 세 평가자 모두 '경계에 반쯤 걸쳤다'고 지적). 이제 걸친 줄을 내린 뒤에도 이어서 확인한다(최대 4패스).
 */
function snapFooterBoundary(dlg: HTMLElement) {
  const foot = dlg.querySelector('div.sticky[class*="-bottom-5"]') as HTMLElement | null;
  if (!foot) return;
  for (let pass = 0; pass < 4; pass += 1) {
    const footTop = foot.getBoundingClientRect().top;
    const lines: { top: number; bottom: number; text: string }[] = [];
    let crossed: { top: number } | null = null;
    const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    while (node) {
      const text = node.textContent ?? '';
      const parent = node.parentElement;
      if (text.trim() && parent && !foot.contains(parent)) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of Array.from(range.getClientRects())) {
          if (rect.height > 0 && rect.top < footTop - 1 && rect.bottom > footTop + 1) {
            crossed = { top: rect.top };
            break;
          }
        }
        if (!crossed) {
          /* 글자 단위로 줄 조각을 묶어 각 줄의 글자를 얻는다(짧은 문장이라 비용이 작다). */
          const byLine = new Map<number, { top: number; bottom: number; text: string }>();
          for (let i = 0; i < text.length; i += 1) {
            range.setStart(node as Text, i);
            range.setEnd(node as Text, i + 1);
            const r = range.getBoundingClientRect();
            if (!r || r.height <= 0) continue;
            const key = Math.round(r.top);
            const line = byLine.get(key) ?? { top: r.top, bottom: r.bottom, text: '' };
            line.text += text[i];
            byLine.set(key, line);
          }
          byLine.forEach((line) => lines.push(line));
        }
        range.detach?.();
        if (crossed) break;
      }
      node = walker.nextNode();
    }
    if (crossed) {
      const shift = footTop - crossed.top;
      if (shift <= 0 || shift >= 28) return;
      dlg.scrollTop = Math.max(0, dlg.scrollTop - shift);
      continue;
    }
    /* v23.177 ④ — 경계 위 마지막 줄이 '—' 같은 이음표로 끝나면 문장이 중간에서 끊겨 보인다
       ('30일이 지나면 무료 플랜으로 돌아가요 —' 지적). 그 줄도 경계 아래로 내려 온전한 줄에서 멈춘다. */
    const visible = lines.filter((l) => l.bottom <= footTop + 1 && l.bottom > footTop - 80).sort((a, b) => a.bottom - b.bottom);
    const last = visible[visible.length - 1];
    if (!last || !/[—–\-·,]\s*$/.test(last.text.trim())) return;
    const shift = footTop - last.top;
    if (shift <= 0 || shift >= 40) return;
    dlg.scrollTop = Math.max(0, dlg.scrollTop - shift);
  }
}

export function ProModal({ open, onClose, headline }: { open: boolean; onClose: () => void; headline?: string }) {
  const [selected, setSelected] = useState('team');
  /* v23.71 ① — 무료 사용자가 팀 패스 결과물(정산 PDF·오프라인 팩) 모양을 먼저 볼 수 있게 샘플 미리보기 모달 */
  const [sampleOpen, setSampleOpen] = useState<'report' | 'offline' | null>(null);
  /** v23.172 ③ — 05b 안에서 이용약관·개인정보처리방침으로 바로 열 수 있는 직링크(안내 접이식 안). */
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  const info = getProInfo();
  /**
   * v23.159 ⑤ — 05b 펼침 스크롤 힌트(디자인·UI 개편 27탄 · Gemini·GPT·Haiku).
   * 약관을 펼치면 모달 안 내용이 화면(대화상자)보다 길어져 스크롤해야 하는데, 아래가 더 있다는 표시가 없었다.
   * 대화상자 스크롤을 직접 보고 '더 내려갈 내용이 남았을 때'만 하단 고정 CTA 위에 작은 알약을 띄운다(끝까지 내리면 사라짐).
   * 고정 CTA 바는 이미 sticky 라 그 기준 위치에 absolute 로 얹는다.
   */
  const accordionRef = useRef<HTMLDetailsElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  /** v23.170 ② — '견본·환불 안내 펼쳐 보기' 힌트로 펼친 직후에는 힌트를 감춘다(이미 펼쳐 놓았으니 다시 권하지 않는다).
   *  사용자가 스크롤하면 다시 보일 수 있고, 접이식을 닫으면 초기화한다. */
  const [hintJumped, setHintJumped] = useState(false);
  const hintJumpedRef = useRef(false);
  /** 힌트로 펼쳤을 때 우리가 옮겨 둔 scrollTop — 사용자가 그 자리에서 8px 넘게 스크롤하면 힌트를 다시 푼다. */
  const hintJumpTargetRef = useRef(-1);
  /**
   * v23.163 ② — 헤더(제목·닫기 X)를 대화상자 맨 위에 sticky 로 고정한다. 약관을 펼쳐 자동 스크롤해도
   * 닫기 버튼이 화면 밖으로 밀리지 않는다. 스크롤이 시작되면(stuck) 헤더 아래 8px 흰 그라데이션으로 글자가
   * 딱 잘려 보이지 않게 한다.
   */
  const [headerStuck, setHeaderStuck] = useState(false);
  useEffect(() => {
    if (!open) {
      setHasMoreBelow(false);
      setHeaderStuck(false);
      setHintJumped(false);
      hintJumpedRef.current = false;
      hintJumpTargetRef.current = -1;
      return;
    }
    const dlg = accordionRef.current?.closest('[role="dialog"]') as HTMLElement | null;
    if (!dlg) return;
    const update = () => {
      setHasMoreBelow(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight > 24);
      setHeaderStuck(dlg.scrollTop > 2);
      /* 힌트로 펼치며 옮겨 둔 자리에서 사용자가 스크롤하면 힌트를 다시 보일 수 있게 푼다(시간 타이머 대신 위치 비교 — 경합 없음). */
      if (hintJumpedRef.current && Math.abs(dlg.scrollTop - hintJumpTargetRef.current) > 8) {
        hintJumpedRef.current = false;
        setHintJumped(false);
      }
    };
    update();
    dlg.addEventListener('scroll', update, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      if (accordionRef.current) ro.observe(accordionRef.current);
      ro.observe(dlg);
    }
    const t1 = setTimeout(update, 80);
    const t2 = setTimeout(update, 320);
    return () => {
      dlg.removeEventListener('scroll', update);
      ro?.disconnect();
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [open]);

  /**
   * v23.169 ⑤ — 320px 접힌 페이월에서 '아래로 더 보기 ▾'는 안내용 장식(aria-hidden div)이었고, 정작 그 아래에 있는
   * 견본·이용 안내(가격이 아니라 가격·결제·환불 접근) 접이식은 고정 CTA 띠에 가려 보이지도 닿지지도 않았다.
   * 힌트를 진짜 버튼으로 바꿔, 누르면 대화상자를 접이식까지 내리고 summary 로 초점을 옮긴다(Enter 로 펼침 —
   * 환불 문구까지 키보드·스크린리더로 한 번에 도달). 스크롤이 끝나면 남은 내용이 없어 힌트는 스스로 사라진다.
   */
  const jumpToTerms = () => {
    const d = accordionRef.current;
    if (!d) return;
    const sum = d.querySelector('summary') as HTMLElement | null;
    /* v23.170 ② — v23.169 는 스크롤만 하고 두 번째 탭에서야 펼쳐졌다(2단계 동선 · Gemini).
       이제 한 번 누르면 접이식을 바로 펼치고(toggle → onAccordionToggle 이 스티키 헤더 아래로 스크롤),
       summary 로 초점을 옮긴다. 이미 펼쳐져 있으면 그대로 초점만 맞춘다. */
    if (!d.open) {
      hintJumpedRef.current = true;
      hintJumpTargetRef.current = -1;
      setHintJumped(true);
      d.open = true;
      requestAnimationFrame(() => sum?.focus({ preventScroll: true }));
    } else {
      sum?.focus({ preventScroll: true });
    }
  };

  /**
   * v23.163 ③ — 약관 접이식을 펼치면 그 안내가 화면 밖으로 이어지며 고정 CTA 띠 바로 위 페이드가
   * '…정해지지 않았어요.' 글줄을 가로지르던 문제(Gemini Pro: 펼침 페이드 절단감)를 없앤다.
   * 펼친 직후 대화상자를 그 접이식이 보이도록 이어서 내려(가능하면 펼친 내용 전체가 고정 띠 위에 들어오게) 보여 준다.
   * 사용자가 직접 위로 스크롤하면 그때는 남은 내용이 있을 때만 힌트·페이드가 다시 보인다.
   */
  const onAccordionToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    const d = e.currentTarget;
    if (!d.open) {
      hintJumpedRef.current = false;
      hintJumpTargetRef.current = -1;
      setHintJumped(false);
      return;
    }
    /* v23.170 ② — 힌트로 펼친 경우에만 스티키 헤더(높이 100px 안팎) 아래로 summary 가 드러나게 스크롤을 보정한다.
       (직접 summary 를 누른 펼침은 기존처럼 펼친 내용 전체가 고정 띠 위에 들어오도록 내려 준다.) */
    const fromHint = hintJumpedRef.current;
    requestAnimationFrame(() => {
      const dlg = d.closest('[role="dialog"]') as HTMLElement | null;
      if (!dlg) return;
      const hdr = fromHint ? (dlg.querySelector('[data-testid="pro-sticky-header"]') as HTMLElement | null) : null;
      const hdrH = hdr ? Math.round(hdr.getBoundingClientRect().height) : 0;
      const delta = d.getBoundingClientRect().top - dlg.getBoundingClientRect().top - hdrH - 8;
      const max = dlg.scrollHeight - dlg.clientHeight;
      let next = Math.max(0, Math.min(max, dlg.scrollTop + delta));
      /* 360px 처럼 펼친 내용이 조금만 더 길어 남은 거리가 한두 줄(≤80px)이면 끝까지 내려 마지막 줄이 페이드에 걸리지 않게 한다. */
      if (max - next > 0 && max - next <= 80) next = max;
      dlg.scrollTop = next;
      /* v23.176 ① — 고정 CTA 띠 경계 위에서 글줄이 가로로 반 잘리던 하드 컷(05b-320-expanded · Gemini '중간')을
         없앤다: 경계에 걸친 글줄(rect.top < 경계 < rect.bottom)을 찾아 그 줄 윗선이 경계에 오도록 조금 올린다.
         그러면 경계는 줄과 줄 사이 여백에 놓여 잘린 글자가 없다. */
      if (fromHint) {
        snapFooterBoundary(dlg);
        hintJumpTargetRef.current = dlg.scrollTop;
      }
    });
  };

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
    <Modal open={open} onClose={onClose} dismissable={legalDoc === null} inactive={legalDoc !== null} label={tr('모아플랜 팀 패스 요금제', 'MoaPlan Team Pass pricing')} dialogClassName="max-[340px]:max-h-[calc(100dvh-24px)]">
      {/* v23.163 ② — 헤더 sticky(-top-5·-mx-5·-mt-5 + pt-5 로 대화상자 p-5 를 그대로 상쇄 → 높이·여백 변화 0).
          스크롤 컨테이너의 sticky 기준은 패딩 박스 안쪽이라 -top-5 여야 대화상자 맨 위(패딩 띠까지) 덮는다.
          약관 펼침 자동 스크롤 뒤에도 닫기(X)가 대화상자 안에 남는다. */}
      <div
        className={`sticky -top-5 z-10 -mx-5 -mt-5 flex items-start justify-between bg-white px-5 pt-5 ${
          headerStuck ? "after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:z-10 after:h-px after:bg-[#DDE1E6] after:shadow-[0_4px_6px_-2px_rgba(17,24,39,0.10)] after:content-['']" : ''
        }`}
        data-testid="pro-sticky-header"
      >
        <div>
          <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
            {/* v23.143 ① — 흰 글씨 AA: #3186FF(3.51:1)→#175FD6(5.76:1) · #7B61FF(4.20:1)→#5B46D6(6.38:1) + 고체 배경색. */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#175FD6] bg-gradient-to-r from-[#175FD6] to-[#5B46D6] px-2.5 py-0.5 text-[12px] font-extrabold tracking-wide text-white">
              <Crown size={12} /> MOAPLAN TEAM PASS
            </span>
          </div>
          {/* v23.163 ② — 320px 에서 '30일' 만 둘째 줄에 남던 외톨이 줄바꿈을 text-balance 로 고친다('이 일정 하나, / 팀 패스 30일'). */}
          <h2 className="break-keep pr-8 text-balance text-[19px] font-extrabold leading-snug tracking-tight text-ink max-[340px]:text-[17px]">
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
          <p className="mt-0 text-balance text-[12px] leading-snug text-ink-soft" data-testid="pro-positioning">
            {/*
             * v23.69 ③ — '무료 대비 팀 패스만의 실질적 차이'를 한 줄로 분명히(GPT·Gemini: "혜택이 CSV·PDF에 집중").
             * 무료 한도(AI 2회·영수증 3장)와의 차이를 문장 안에 직접 대비하고, 리포트·오프라인 팩을 함께 말한다.
             * 두 축('링크 하나로'·'일행과 함께')과 2~3줄 계약(v2346 ②)은 유지.
             */}
            {/*
             * v23.114 ② — 상단 보조문 1줄 압축(3자 공통: 접힌 페이월 밀도 높음). 혜택 목록은 바로 아래
             * 경계 상자·격자가 맡고, 여기서는 위치 한 줄(링크 하나로 일행과 함께)과 차이 한 단어(한도 없이)만 말한다.
             */}
            {/* v23.166 ② — 320px 둘째 줄이 '— 팀 패스는 한도 없이'로 시작하던 대시 첫머리(Gemini) 정리:
                앞 절과 대시를 한 덩어리(whitespace-nowrap)로 묶어 줄바꿈이 대시 뒤('—' / '팀 패스는 한도 없이')에서만 일어나게 한다.
                innerText 는 그대로 '링크 하나로 일행과 함께 — 팀 패스는 한도 없이'. */}
            <span className="whitespace-nowrap">{tr('링크 하나로 일행과 함께', 'One link for your crew')} —</span>{' '}
            {tr('팀 패스는 한도 없이', 'Team Pass has no limits')}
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
      {/* v23.150 ① — 05 페이월 기본 모달 정보 과밀 다이어트(디자인·UI 개편 18탄).
          기본 화면은 '혜택 핵심 3~4줄 + 단일 CTA'만 남기고, 무료 비교·베타 조건·견본 버튼은
          접이식 '무료 비교 · 베타 조건 · 견본 보기' 안으로 접는다. 법적 고지 12문장은 그대로. */}
      {!pro && (
        <div className="mt-1 overflow-hidden rounded-xl border border-[#E5E8EB]" data-testid="pro-compare-glance">
          <div className="border-b border-[#EEF1F5] bg-[#F4F7FB] text-center text-[12px]" data-testid="pro-free-baseline">
            <div className="flex items-center justify-center gap-1 px-1 py-[1px] max-[340px]:flex-wrap" data-testid="pro-status-now-row">
              <p className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12px] font-bold leading-4 text-[#3A7B64]" data-testid="pro-status-now">
                {/* v23.171 ③ — 390 에만 보이던 앞점(●)을 360·320 에도 같이 보인다(디자인·UI 개편 39탄 · Gemini: 05(390)·05b(360·320) 앞점 불일치).
                    v23.154 ③ 은 360 좁은 폭에서 점을 숨겨 여백을 벌였으나, 점이 없는 쪽이 더 어색했다(390 과 다른 모습). */}
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#3A7B64]" aria-hidden="true" />
                {tr('지금 베타 · 이 기기만', 'Beta now · this device only')}
              </p>
              {/* v23.163 ② — 320px 에서 화살표(→)만 첫 줄 끝에 남던 꼬리: 화살표와 '출시 후' 문장을 한 묶음으로 묶어 줄바꿈돼도 함께 간다(390·360 은 한 줄 그대로). */}
              <span className="inline-flex min-w-0 items-center gap-1" data-testid="pro-status-launch-group">
                <span aria-hidden="true" className="shrink-0 text-[12px] font-bold leading-4 text-ink-faint">→</span>
                <span className="flex min-w-0 items-center gap-1 whitespace-nowrap text-[12px] font-semibold leading-4 text-[#8A6A24]" data-testid="pro-status-launch">
                  {/* v23.187 ② — 상태 띠에 앞점(●)이 둘(초록·금색)이라 불릿 중복으로 읽히던 지적(Gemini 19) → 앞점은 첫 문장에만 둔다. */}
                  {tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')}
                </span>
              </span>
            </div>
          </div>
          <div className="border-t border-[#EEF1F5] px-2 py-0" data-testid="pro-pass-unlocks">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[12px] font-extrabold leading-4 text-brand-700">{tr('패스에서 열려요', 'Unlocked with a pass')}</p>
              {/* v23.159 ⑤ — 범례 가독성: '무료 → 팀 패스'를 값 색과 같은 두 칩(회색 / 브랜드 틴트)으로 나눠 읽기 쉽게. */}
              <p
                className="flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[12px] font-bold leading-4 text-ink-mute"
                data-testid="pro-unlock-legend"
                aria-label={tr('각 항목 표기: 무료 → 팀 패스', 'Each item: Free → Team Pass')}
              >
                <span className="rounded-[5px] bg-[#F2F4F6] px-1 font-bold leading-4 text-ink-soft">{tr('무료', 'Free')}</span>
                <span aria-hidden="true" className="px-0.5 text-ink-faint">→</span>
                <span className="rounded-[5px] bg-brand-50 px-1 font-extrabold leading-4 text-brand-700 ring-1 ring-brand-200">{tr('팀 패스', 'Team Pass')}</span>
              </p>
            </div>
            {/* v23.160 ③ — 05b 비교표 2열 리듬·화살표 통일: 모든 칸을 '라벨(위) / 무료 → 팀 패스 값(아래)' 두 줄 칸으로 맞춘다.
                - 정산 리포트·오프라인 팩에도 무료 측 상태('미리보기 →')와 화살표가 생겼다(Gemini: 무료 표기·화살표 누락).
                - 홀수였던 포토북 칸을 두 열을 다 쓰는 가운데 한 줄에서 같은 모양의 칸으로 옮겼다(Gemini: 2열 리듬 끊김).
                문구·색·순서는 그대로이고, 두 줄이라 좁은 칸에서도 넘침이 없다. */}
            <ul className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[12px] max-[340px]:grid-cols-1 max-[340px]:gap-y-0.5">
              <li className="px-1 max-[340px]:flex max-[340px]:items-baseline max-[340px]:justify-between max-[340px]:gap-1">
                <span className="block truncate font-semibold leading-4 text-ink-soft max-[340px]:leading-[18px]">{tr('AI 코스', 'AI course')}</span>
                <span className="mt-0.5 flex items-baseline gap-1 whitespace-nowrap leading-4 max-[340px]:mt-0 max-[340px]:leading-[18px]">
                  <span className="font-bold text-ink-soft">{tr('2회 →', '2 →')}</span>{' '}
                  <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                </span>
              </li>
              <li className="px-1 max-[340px]:flex max-[340px]:items-baseline max-[340px]:justify-between max-[340px]:gap-1">
                <span className="block truncate font-semibold leading-4 text-ink-soft max-[340px]:leading-[18px]">{tr('영수증', 'Receipts')}</span>
                <span className="mt-0.5 flex items-baseline gap-1 whitespace-nowrap leading-4 max-[340px]:mt-0 max-[340px]:leading-[18px]">
                  <span className="font-bold text-ink-soft">{tr('3장 →', '3 →')}</span>{' '}
                  <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                </span>
              </li>
              <li
                className="px-1 max-[340px]:flex max-[340px]:items-baseline max-[340px]:justify-between max-[340px]:gap-1"
                title={tr('무료는 미리보기까지 · 팀 패스는 CSV·PDF·복사', 'Preview for free · CSV·PDF·copy with a pass')}
              >
                <span className="block truncate font-semibold leading-4 text-ink-soft max-[340px]:leading-[18px]">{tr('정산 리포트', 'Report')}</span>
                <span className="mt-0.5 flex items-baseline gap-1 whitespace-nowrap leading-4 max-[340px]:mt-0 max-[340px]:leading-[18px]">
                  <span className="font-bold text-ink-soft">{tr('미리보기 →', 'Preview →')}</span>{' '}
                  <span className="font-extrabold text-brand-700">{tr('CSV·PDF', 'CSV·PDF')}</span>
                </span>
              </li>
              <li
                className="px-1 max-[340px]:flex max-[340px]:items-baseline max-[340px]:justify-between max-[340px]:gap-1"
                title={tr('무료는 미리보기까지 · 팀 패스는 저장·열람', 'Preview for free · save·view with a pass')}
              >
                <span className="block truncate font-semibold leading-4 text-ink-soft max-[340px]:leading-[18px]">{tr('오프라인 팩', 'Offline')}</span>
                <span className="mt-0.5 flex items-baseline gap-1 whitespace-nowrap leading-4 max-[340px]:mt-0 max-[340px]:leading-[18px]">
                  <span className="font-bold text-ink-soft">{tr('미리보기 →', 'Preview →')}</span>{' '}
                  <span className="font-extrabold text-brand-700">{tr('저장·열람', 'Save·view')}</span>
                </span>
              </li>
              {/* v23.165 ④ — 5째 칸(포토북)이 2열 폭을 쓰고도 오른쪽 절반이 비어 보이던 문제(Gemini):
                  라벨은 왼쪽 · 값은 오른쪽 끝에 두는 전폭 한 줄 행으로 분할하고(≤340 도 같음 · 320 은 원래 이 모양),
                  위 4칸과 구분되는 머리줄을 >340 에서만 옅은 실선으로 그어 준다(320 높이 544 계약 유지). */}
              {/* v23.166 02 — 5째 칸 가운데가 비어 보이던 리듬(Gemini)을 맞춘다: 라벨과 값을 양끝(justify-between)이 아니라
                  가운데에 붙여(justify-center gap-1.5) 한 줄로 읽히게 한다.
                  v23.167 ① — 2열 전폭(≥341)에서는 가운데 정렬을 유지하되, 1열로 떨어지는 ≤340 에서는 위 4행과 같이
                  좌우 분할(justify-between · gap-1)로 맞춘다 — 320 1열에서 5행만 가운데라 열이 어긋나던 문제(Gemini). */}
              <li className="col-span-2 flex items-baseline justify-center gap-1.5 px-1 max-[340px]:col-span-1 max-[340px]:justify-between max-[340px]:gap-1 min-[341px]:border-t min-[341px]:border-[#EEF1F5] min-[341px]:pt-1.5" title={tr('무료는 일정당 30장까지 · 팀 패스는 무제한', '30 photos per plan free · unlimited with a pass')}>
                <span className="block min-w-0 truncate font-semibold leading-4 text-ink-soft max-[340px]:leading-[18px]">{tr('포토북 사진 담기', 'Photo book')}</span>
                <span className="flex items-baseline gap-1 whitespace-nowrap leading-4 max-[340px]:mt-0 max-[340px]:leading-[18px]">
                  <span className="font-bold text-ink-soft">{tr('30장 →', '30 →')}</span>{' '}
                  <span className="font-extrabold text-brand-700">{tr('무제한', 'unlimited')}</span>
                </span>
              </li>
            </ul>
            {/* v23.153 ② — 페이월 가치 한 줄 위치·서사 재정리(디자인·UI 개편 21탄 · Gemini·Haiku).
                v23.152 에서 접이식 안으로 내렸던 `pro-vs-alt`('카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지')를
                지적("숫자 목표를 맞추려 핵심 차별점을 숨겼다")을 받아들여 **기본(접힘) 화면에 되살린다** —
                격자 바로 아래 · '계속 무료' 줄 위(v23.151 과 같은 자연스러운 자리 · 문구·12px 한 줄·testid·스타일 그대로).
                대신 접힘 화면에 중복으로 겹치던 베타 고지 두 줄을 걷었다(약관 12사실 글자 그대로 보존):
                  ① CTA 아래 '30일 뒤 자동으로 무료 플랜으로 돌아가요'(pro-cta-after) — 약관 '지금(베타)' 2번째 불릿과 같은 사실
                  ② 푸터 '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요'(pro-iphone-webapp-hint) — 약관 '정식 출시 후' 6번째 불릿과 같은 사실. */}
            {/* v23.164 ② — 320px 에서 '정산 / 파일까지'로 어중간하게 끊기던 가치 한 줄을 의미 단위로 나눈다(≤340px 만 두 줄).
                v23.165 ④ — 320px 둘째 줄 앞에 붙어 있던 '—'를 걷는다: >340 에서는 문장 사이 구분 기호로 남기고,
                ≤340 두 줄에서는 첫 줄 끝·둘째 줄 머리 어느 쪽에도 기호가 걸리지 않는다('카톡 투표·구글 시트 대신' / '한도 없이, 정산 파일까지'). */}
            <p className="mt-0.5 px-1 text-[12px] leading-4 text-ink-soft" data-testid="pro-vs-alt">
              <span className="max-[340px]:block">{tr('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets')}</span>
              <span aria-hidden="true" className="max-[340px]:hidden">{' — '}</span>
              <span className="font-extrabold text-brand-700 max-[340px]:block">{tr('한도 없이, 정산 파일까지', 'no limits, settlement files')}</span>
            </p>
            {/* v23.150 ① — '계속 무료' 네 가지를 격자 아래 한 줄로(이전에는 접힌 비교 예시 카드 안에만 있었다). */}
            {/* v23.164 ② — 320px 말줄임에서 'N빵 정산'이 잘렸다 — 문구를 압축해 390·360·320 모두 한 줄 전체로 보이게 한다. */}
            {/* v23.172 ③ — Gemini: 계속 무료 목록에 장소 투표·준비물이 빠졌다. 여섯 가지로 다시 엮고(
                라이브·공유·투표·준비물·지도·N빵 정산) 320 175px 안에 들어가게 자간을 살짝 졸인다(tracking -0.02em · 실측 171.7px). */}
            <p className="mt-1 flex items-center gap-1 border-t border-[#EEF1F5] pt-1 text-[12px] leading-4" data-testid="pro-pass-free-box">
              <span className="shrink-0 font-extrabold text-[#12724B]">{tr('계속 무료', 'Always free')}</span>
              <span className="min-w-0 truncate font-semibold tracking-[-0.02em] text-ink-soft">
                {tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')}
              </span>
            </p>
          </div>
        </div>
      )}
      {/* v23.151 ① — 05 페이월 접이식 위계 단정화(디자인·UI 개편 19탄).
          v23.150 의 접이식 두 줄('무료 비교 · 베타 조건 · 견본 보기' + '자세한 이용 안내')을
          **한 줄** '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)' 로 합쳐 '접이식 안의 접이식' 인상을 걷는다.
          펼침 = ① 견본 버튼 2개 ② 기준 문단('무료 한도는 이 기기 기준 · 항목별 한도는 위 표') ③ 효용 예시('마지막 날 정산')
          ④ 약관 3묶음(12사실 글자 그대로). 기본 접힘 · 법적 고지 12문장 · testid(pro-terms-accordion·pro-terms-groups·
          pro-sample-previews·pro-sample-report·pro-sample-offline·pro-free-basis·pro-pass-paid-box)는 그대로다. */}
      <details
        ref={accordionRef}
        id="pro-terms-accordion"
        onToggle={onAccordionToggle}
        className="group mt-8 overflow-hidden rounded-[16px] border border-[#E6ECF3] bg-white px-1.5 py-0.5 max-[340px]:mt-8"
        data-testid="pro-terms-accordion"
      >
          <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1">
              {tr('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)', 'Samples · free compare · details (price, billing, refunds)')}
              <span className="text-ink-mute transition-transform group-open:rotate-180">▾</span>
            </span>
            {/* v23.175 ② — 390·360 접힘 헤더에도 '펼쳐 보기' 단서를 둔다(320 은 하단 단서 버튼이 같은 말을 맡는다 · Gemini).
                펼치면(group-open) 사라진다. */}
            <span className="shrink-0 text-[12px] font-semibold text-ink-faint group-open:hidden max-[340px]:hidden" data-testid="pro-accordion-open-hint">
              {tr('펼쳐 보기', 'Open')}
            </span>
          </summary>
          <div className="mb-0.5 mt-0.5 space-y-1 text-[12px]" data-testid="pro-more-body">
            <div className="flex flex-wrap items-center justify-between gap-1 px-1 pb-0.5 pt-0.5" data-testid="pro-sample-previews">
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

            {/* v23.153 ② — 가치 한 줄(pro-vs-alt)은 기본 화면(격자 아래·계속 무료 위)으로 되살렸다.
                여기(펼침)에는 견본 버튼 → 기준 문단 → 마지막 날 정산 → 약관 3묶음이 순서대로 이어진다. */}
            <div className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]" data-testid="pro-free-note">
              {/* v23.193 ② — Gemini(낮음): '18 위 표 어미' — 명사로 끝나는 문장을 동사 어미로 정리.
                  '무료 한도는 이 기기 기준 · 항목별 한도는 위 표'(210px → 실측 210px, 320 210px 자리를 꽉 채움)를
                  같은 폭의 '무료는 이 기기 기준 · 항목별 한도는 위 표 참고'(28자 · 실측 210px)로 바꿔 320 에서도 한 줄. */}
              <p className="text-[12px] leading-snug text-ink-soft" data-testid="pro-free-basis">
                <span className="break-keep">
                  {tr(
                    '무료는 이 기기 기준 · 항목별 한도는 위 표 참고',
                    'Free on this device · per-item limits: see the table above.',
                  )}
                </span>
              </p>
              {/* v23.172 ③ — 3,900원 1회 · 최대 10명에 AI·영수증·포토북 '무제한'을 붙임한 데 대한 공정 사용 기준 고지(Gemini). */}
              {/* 공정 사용 고지는 문단(<p>)이 아니라 div — pro-free-note 의 '문단 1개' 계약(v2346)을 지키면서 문구는 그대로 보인다. */}
              {/* v23.187 ② — 320px 에서 '제한될 / 수 있어요'로 어미가 갈라지던 지적(Gemini: 공정 사용 어미)
                  → '자동화·대량 사용은' · '제한될 수 있어요'를 낱말 묶음으로 두어 줄바꿈을 뜻 단위로 만든다(문구·문단 계약 그대로). */}
              <div className="mt-0.5 break-keep text-[12px] leading-snug text-ink-soft" data-testid="pro-fair-use">
                {tr("'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · ", "'Unlimited' is subject to fair use for one person · ")}
                <span className="whitespace-nowrap">{tr('자동화·대량 사용은', 'automation or bulk use')}</span>{' '}
                <span className="whitespace-nowrap">{tr('제한될 수 있어요', 'may be limited')}</span>
              </div>
            </div>
            {/* v23.172 ③ — 05b 안에서 고객센터·이용약관·개인정보처리방침으로 바로 가는 직링크(Gemini: 05b 내부 직링크 부재).
               v23.175 ② — 표기를 앱 전체(마이·법적 문서 제목·i18n)와 같은 '개인정보처리방침'으로 통일. */}
            <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0 text-[12px] font-bold text-brand-700" data-testid="pro-legal-links">
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="relative inline-flex h-[28px] shrink-0 items-center whitespace-nowrap rounded-lg px-1 underline decoration-[#7FB0F5] decoration-1 underline-offset-2 after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:bg-brand-50"
                data-testid="pro-link-terms"
                aria-label={tr('이용약관 열기', 'Open the terms')}
              >
                {tr('이용약관', 'Terms')}
              </button>
              <span aria-hidden="true" className="text-ink-faint">·</span>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="relative inline-flex h-[28px] shrink-0 items-center whitespace-nowrap rounded-lg px-1 underline decoration-[#7FB0F5] decoration-1 underline-offset-2 after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:bg-brand-50"
                data-testid="pro-link-privacy"
                aria-label={tr('개인정보처리방침 열기', 'Open the privacy policy')}
              >
                {tr('개인정보처리방침', 'Privacy')}
              </button>
              <span aria-hidden="true" className="text-ink-faint">·</span>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyText('dkdzlffptm@gmail.com');
                  toast.show(
                    ok ? tr('고객센터 이메일을 복사했어요. 메일 앱에서 붙여넣어 주세요.', 'Support email copied. Paste it into your mail app.') : tr('복사하지 못했어요.', "Couldn't copy."),
                    ok ? 'success' : 'error',
                  );
                }}
                className="relative inline-flex h-[28px] shrink-0 items-center whitespace-nowrap rounded-lg px-1 underline decoration-[#7FB0F5] decoration-1 underline-offset-2 after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] active:bg-brand-50"
                data-testid="pro-link-support"
                aria-label={tr('고객센터 이메일 복사', 'Copy the support email')}
              >
                {tr('고객센터', 'Support')}
              </button>
            </div>
            <div data-testid="pro-pass-example">
              <div className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]" data-testid="pro-pass-paid-box">
                <p className="text-[12px] font-extrabold leading-tight text-brand-700">
                  {tr('마지막 날 정산', 'Last-day settlement')}
                </p>
                <p className="mt-0.5 break-keep text-[12px] font-semibold leading-[15px] text-ink-soft">
                  {tr('총무 정산을 파일로 남겨요', 'Save the treasurer\'s settlement as files')}
                </p>
              </div>
            </div>
            <div className="space-y-0.5 text-[12px] leading-[17px] text-ink" data-testid="pro-terms-groups">
          <div data-testid="pro-terms-group-now" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('지금 (베타)', 'Now (beta)')}
            </p>
            {/* v23.158 ④ — 약관 12불릿 문체 통일(디자인·UI 개편 26탄 · Gemini Pro): 명사형 종결('30일 체험.'·'자동 갱신 없음.'·'환불 처리.')이 해요체와 섞여 있던 것을 전부 해요체로 맞췄다(12사실 그대로). */}
            {/* v23.163 ③ — 아이폰 불릿은 '지금 (베타)' 시점 사실(스토어 결제 전까지 베타 체험)이라 이 묶음으로 옮긴다(Gemini: '정식 출시 후' 구획 안에서 시점이 어긋나게 읽혔다). 지금 5 · 출시 후 5 · 데이터 2 = 12사실 그대로. */}
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('실결제 없이 이 기기에서만 30일 체험해요.', 'No real payment — you can try it for 30 days on this device only.')}</li>
              {/* v23.120 ⑤ — 체험 기간 종료 후 동작 한 줄(Haiku: 결제 상태 문구 통일). */}
              <li>{tr('30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.', 'After 30 days you go back to the free plan — no charge and no auto-renewal.')}</li>
              <li>{tr('베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.', 'Beta runs until the official launch, whose date is not set yet.')}</li>
              <li>{tr('웹앱이라 스토어 결제는 아직 없어요.', 'It is a web app, so there is no store billing yet.')}</li>
              <li>{tr('아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', 'On iPhone (Safari home-screen app) the pass stays in beta trial until store billing is added.')}</li>
            </ul>
          </div>
          <div data-testid="pro-terms-group-after" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('정식 출시 후', 'After launch')}
            </p>
            {/* v23.158 ④ — 약관 문체 통일 + '아이폰' 불릿을 '안드로이드' 바로 뒤(플랫폼 짝)로 옮겜다(Gemini Pro: '정식 출시 후' 6번째에 섞여 있던 위치).
                v23.163 ③ — 단건 30일 상품(자동 갱신 없음)과 어울리지 않는 '해지'를 빼 '결제와 환불'로 맞춘다(Gemini: 결제·해지·환불의 '해지'가 자동 갱신 상품처럼 읽혔다). 사실(안드로이드는 Google Play가 결제·환불을 처리)은 그대로. */}
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', 'One plan costs ₩3,900 for 30 days, and it never auto-renews.')}</li>
              <li>{tr('표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', 'Prices are the planned launch prices with VAT included.')}</li>
              <li>{tr('총무 1명 결제로 일행 최대 10명이 함께 써요.', 'One treasurer pays and up to 10 people share it.')}</li>
              <li><strong className="font-bold text-ink">{tr('안드로이드', 'Android')}</strong>{tr('는 Google Play에서, ', ' handles payment and refunds through Google Play, ')}<strong className="font-bold text-ink">{tr('아이폰 앱', 'the iPhone app')}</strong>{tr('은 App Store에서 결제와 환불을 처리해요. ', ' through the App Store. ')}<strong className="font-bold text-ink">{tr('웹', 'Web')}</strong>{tr('은 웹에서 결제하고 환불은 고객센터로 요청해요.', ' pays on the web; refunds go through the help center.')}</li>
              {/* v23.170 ① — 스토어 결제(App Store·Google Play)는 스토어 환불 정책이 우선한다는 단서를 붙여, 위의 3경로 환불 안내와 부딪혀 보이지 않게 한다(Gemini·GPT 공통). */}
              <li>{tr('청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.', 'You can withdraw within 7 days of purchase. If you paid through a store, that store\'s refund policy takes priority.')}</li>
            </ul>
          </div>
          <div data-testid="pro-terms-group-data" className="rounded-[12px] bg-[#F4F7FB] px-2 py-[3px]">
            <p className="flex items-center gap-1.5 font-extrabold leading-[17px] text-ink">
              <span aria-hidden className="h-3 w-[3px] shrink-0 rounded-full bg-brand" />
              {tr('데이터 · 복원', 'Data · restore')}
            </p>
            <ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">
              <li>{tr('패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).', 'Saved offline packs keep opening after the pass ends (only new saves and exports need a pass).')}</li>
              <li>{tr('패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도 \'패스 복원\'으로 되살릴 수 있어요. 30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.', 'The pass is saved on your account, so “Restore pass” brings it back on a new device. The 30-day beta trial stays on this device and is not restored.')}</li>
            </ul>
          </div>
        </div>
          </div>
      </details>

      {/* CTA는 스크롤과 무관하게 항상 보이도록 모달 하단에 고정한다.
          v23.106 ① — 360px 아코디언 펼침에서 답답하다는 지적: 스크롤 본문 아래 여유를 mt-3→mt-4 로 넓히고,
          고정 CTA 띠의 상하 패딩을 pt-3→pt-2.5 · pb-6→pb-4 로 소폭 줄여 본문이 가려지는 높이를 낮춘다.
          v23.160 ③ — 위쪽 본문이 고정 CTA 띠 경계에서 글자 중간이 수평으로 잘려 보이던 것('정식 출시 후' 절단 · Gemini)을
          띠 바로 위 페이드로 덮는다.
          v23.175 ④ — 그 페이드(20px · 아래 55% 불투명)가 경계 줄을 '반쯤 흐린 글자'로 남긴다는 지적이 두 회차 연속 나왔다
          (Gemini 42탄: 페이드가 문장 중간 줄에 걸침 · GPT: 본문 주석이 스크롤 경계에 걸림). 페이드를 걷고 구분선(border-t)
          아래 흰 바탕으로 깔끔하게 자른다 — '아래로 더 내려가요 ▾' 안내가 다음 내용이 있음을 맡는다. */}
      <div className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5 max-[340px]:pb-3 max-[340px]:pt-2">
        {/* v23.159 ⑤ — 펼친 내용이 화면 아래로 더 이어질 때만 보이는 스크롤 힌트(끝까지 내리면 사라진다).
            본문을 가리지 않도록 고정 CTA 바 안쪽 맨 위에 한 줄로 둔다.
            v23.169 ⑤ — 장식이 아닌 진짜 버튼(pro-scroll-hint) — 누르면 접이식(견본·결제·환불 안내)으로 내려가 초점을 옮긴다. */}
        {hasMoreBelow && !hintJumped && (
          <div className="-mt-0.5 mb-1 flex justify-center max-[340px]:mb-0.5">
            <button
              type="button"
              onClick={jumpToTerms}
              aria-controls="pro-terms-accordion"
              aria-label={tr('견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내', 'Open samples, free compare & details — price, billing and refund details')}
              className="relative inline-flex max-w-full items-center gap-0.5 whitespace-nowrap rounded-full bg-[#F1F4F8] px-2.5 py-[3px] text-[12px] font-bold leading-4 text-ink-soft outline-offset-2 max-[340px]:py-[3px] after:absolute after:inset-x-0 after:-top-[7px] after:bottom-0 after:content-['']"
              data-testid="pro-scroll-hint"
            >
              <span className="truncate">{tr('견본·무료 비교·이용 안내 펼쳐 보기', 'Open samples, free compare & details')}</span>{' '}<span aria-hidden="true" className="shrink-0">▾</span>
            </button>
          </div>
        )}
        {/* v23.172 ③ — 힌트로 펼친 뒤(= 05b-320-expanded)에도 아래로 더 내려갈 내용이 남았음을 알려 준다(Gemini: 하단 스크롤 단서 부재).
            누를 수 있는 버튼이 아니라 한 줄 안내(장식)이고, 끝까지 내리면 hasMoreBelow 가 꺼져 스스로 사라진다. */}
        {hasMoreBelow && hintJumped && (
          <p
            aria-hidden="true"
            className="-mt-0.5 mb-1 flex items-center justify-center gap-0.5 text-[12px] font-semibold leading-4 text-ink-faint"
            data-testid="pro-scroll-more"
          >
            {tr('아래로 더 내려가요', 'More below')} <span>▾</span>
          </p>
        )}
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
            className="mt-1.5 px-2 text-center max-[340px]:mt-1 max-[340px]:px-0"
            data-testid="pro-cta-note-row"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
              <span
                className="shrink-0 rounded-full bg-[#FBE7B5] px-1.5 py-[1px] text-[12px] font-extrabold tracking-wide text-[#7A5A12]"
                data-testid="pro-cta-beta-chip"
              >
                {/* v23.98 ③ — '베타'는 위 기준 줄 한 곳에만. 칩은 지금 조건(무료·실결제 없음)만 짧게 말한다. */}
                {/* v23.154 ③ — '실결제 없음' → '실결제·자동 전환 없음'(Gemini: 약관을 열지 않는 사용자의 '혹시 유료로 넘어가나' 불안 완화 · 약관 '결제·자동 갱신 없음'과 같은 사실). */}
                {tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')}
              </span>
              <p className="whitespace-nowrap text-center text-[12.5px] font-bold leading-relaxed text-[#6B4A08]" data-testid="pro-beta-note">
                {tr(
                  '누르면 바로 켜져요',
                  'Turns on right away',
                )}
                {/* v23.158 ④ — Gemini Pro(demo-01): 데모에서 '누르면 바로 켜져요'만 보이면 데모 제한을 알 수 없었다.
                    데모는 체험이 이 브라우저(localStorage)에만 저장되고 계정 복원 대상이 아니므로 그 사실을 같은 줄에 붙인다. */}
                {dataMode === 'demo' && (
                  <span data-testid="pro-beta-note-demo">
                    {' '}· {tr('데모용', 'demo only')}
                  </span>
                )}
              </p>
            </div>
            {/* v23.153 ② — '30일 뒤 자동으로 무료 플랜으로 돌아가요'(pro-cta-after) 줄은 접힘 화면에서 걷었다.
                같은 사실이 약관 '지금(베타)' 2번째 불릿('30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신 없음')에
                글자 그대로 남아 있고, 옵션 카드('일정 1건 · 30일')·CTA('결제 없이 30일 체험 켜기')가 30일 기간을 말한다.
                CTA 아래 고지는 [실결제 없음] 누르면 바로 켜져요 한 줄만 남아 중복 베타 고지를 덜었다. */}
          </div>
        )}
        {/*
         * v23.136 ① — 디자인·UI 개편 4탄: CTA 아래 고지 상자와 '패스 복원'을 한 줄 메타 행(pro-footer-meta)으로 묶어
         * 모달 하단 층수를 3→2로 줄였다.
         * v23.153 ② — 이 행에 있던 '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요'(pro-iphone-webapp-hint) 힌트는
         * 약관 '정식 출시 후' 6번째 불릿과 같은 사실의 중복 베타 고지라 접힘 화면에서 걷었다(약관 안에는 글자 그대로 남음).
         * 이제 메타 행은 가운데 정렬 '패스 복원' 알약 하나다(32px · 44px 누름 띠 계약 그대로).
         */}
        <div className="mt-0.5 flex items-center justify-center gap-1.5 max-[340px]:mt-0" data-testid="pro-footer-meta">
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
          {/* v23.156 ③ — '패스 복원'이 무엇을 되살리는지(정식 결제 후 저장된 패스) 접힘 화면에서도 짧게 한 줄로 알려 준다.
              알약 32px·44px 누름 띠·390 한 줄 계약은 그대로다. */}
          {/* v23.157 ③ — 절대 위치 힌트가 알약 오른쪽에만 붙어 메타 행 무게중심이 오른쪽으로 치우치던 것을
              **알약+힌트 한 덩어리 가운데 정렬**로 바꿨다(디자인·UI 개편 25탄 · Gemini Pro). 힌트는 같은 12px ink-faint,
              줄은 한 줄(32px) 그대로라 대화상자 높이·가시 글자·약관 12사실은 변하지 않는다. */}
          <span
            className="pointer-events-none whitespace-nowrap text-[12px] font-semibold leading-none text-ink-faint"
            data-testid="pro-restore-hint"
          >
            {tr('(정식 결제 후)', '(after paid launch)')}
          </span>
        </div>
      </div>

      <SamplePreviewSheet
        open={sampleOpen !== null}
        initial={sampleOpen ?? 'report'}
        onClose={() => setSampleOpen(null)}
        onTryPass={startTrial}
      />
      {/* v23.172 ③ — 05b 안의 이용약관·개인정보 직링크가 여는 법적 문서 모달. */}
      <LegalModal open={legalDoc !== null} docId={legalDoc ?? 'terms'} onClose={() => setLegalDoc(null)} />
    </Modal>
  );
}
