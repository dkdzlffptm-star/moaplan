너는 모바일 여행 앱의 시니어 프로덕트 엔지니어 겸 UX 카피라이터다. 아래 v17 개편 설계를 검토하고, 실제 구현에 바로 쓸 수 있는 조언만 간결하게 달라. 전체 코드는 필요 없고, 함정·엣지케이스·한국어 마이크로카피·CSV 열 구성·오프라인 팩 포함 항목을 구체적으로 달라.

## 앱
- 모아플랜: React 18 + Vite + TypeScript SPA, GitHub Pages(`https://dkdzlffptm-star.github.io/moaplan/`), Supabase(서울) 실서버, Capacitor 안드로이드 래핑 예정. 모바일 390×844 우선, 한국어/영어 2개 언어(i18n 헬퍼 `tr(ko,en)`).
- 데이터: Plan(제목·기간·목적지·currency·exchange_rate·budget_krw·flights[]·pinned_info[]·checklist·polls), PlanItem(day_index, time, title, category, memo, address, local_address(현지어), lat/lng, open_hours, voucher, memo_pin), Member, Expense(payer_id, amount=원화환산, participant_ids, split_mode, exact_amounts, original_amount, original_currency, applied_rate), settleExpenses()가 참여자별 paid/share/balance와 최소 이체 목록을 계산.
- 이미 있는 것: PWA 서비스워커(앱 셸·해시 번들 캐시, 외부 지도 타일은 캐시 안 함), `localStorage` 기반 PRO 베타 체험 토글(`moaplan.pro.v1`, 7일), 포토북 PDF/ZIP, `window.open`+document.write+`window.print()` PDF 패턴, `@media print`에서 `.print-area`만 출력하는 CSS.
- 원칙: 실시간 공동편집·AI 코스·N빵 기본·영수증 스캔·포토북 30장·기사님 화면은 절대 잠그지 않는다. 유료(여행 패스 4,900원, 1회 결제·30일)는 "여행 중 편의"만 확장한다.

## v17에서 만들 것
1. 요금제 개편: PRO 모달을 '여행 패스 4,900원' 중심으로(월 3,900/연 29,000은 보조). 베타 체험 토글 유지.
2. 오프라인 팩: 일정 상세에서 타임라인 전체·장소·현지어 주소·고정 정보(숙소 비번)·항공편·동선 좌표를 localStorage에 원클릭 저장. 오프라인일 때 앱 안에서 열람 + 단독 HTML 뷰어 파일 다운로드(외부 요청 0, 좌표를 SVG 스케치 지도로 그림). 무료는 미리보기+패스 안내, 패스는 즉시 저장.
3. 다통화 정산 리포트: N빵 화면에서 통화별 합계·적용 환율·참여자별 부담·최소 이체를 엑셀 호환 CSV(UTF-8 BOM)와 인쇄/PDF 리포트로 내보내기. 무료는 미리보기+패스 안내, 패스는 즉시 다운로드.

## 물어볼 것
1. 이 설계에서 놓치기 쉬운 기술적 함정 5~8개 (모바일 Chrome/Safari 다운로드, localStorage 용량/쿼터, 서비스워커 캐시 버전, 오프라인 재진입, Supabase 세션 만료, 인쇄 팝업 차단, 환율·반올림 표시, iOS 파일 앱 저장 등). 각각 짧은 대응책 포함.
2. 오프라인 팩에 반드시/선택적으로 넣을 항목 체크리스트 (여행 중 실제로 필요한 것 중심, 민감정보 취급 주의 포함).
3. 한국어 마이크로카피: (a) 무료 사용자가 오프라인 팩을 눌렀을 때 잠금 안내 2줄 + CTA, (b) 저장 완료 토스트, (c) 오프라인 상태 배너, (d) 정산 리포트 잠금 안내 + CTA, (e) PRO 모달 헤드라인/설명(여행 패스 중심, 과장 없이), (f) 비교표 5~6행(무료 vs 여행 패스).
4. 총무가 단톡방에 공유할 CSV 열 구성(지출 시트)과 요약 시트 구성. 엑셀에서 한글 깨짐 없이 열리게 하는 실제 방법.
5. 정산 리포트(인쇄/PDF) 1장 구성 순서와 반드시 표기할 것(환율 기준일·적용 환율·미정산 표시 등).
6. 여행 패스 가치를 해치지 않으면서 무료 사용자를 존중하는 UX 원칙 3가지.
