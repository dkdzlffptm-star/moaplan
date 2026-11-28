# 제미나이 `어플(모아플랜) 개발` 최신 개선사항 정리

- 대화방: <https://gemini.google.com/app/c824c17a85a75c4f>
- 확인 시점: 2026-11-28 23:46 ~ 2026-11-29 00:2x (KST)
- 기준: 2026-11-28 20:03 이후 추가된 사용자 요청·AI 답변·캔버스(moaplan.html) 변경 전체
- 참고 자료: 캔버스 프로토타입, 상용화 패키지 `moaplan-production.zip`(2026-11-29 00:0x 다운로드, `codemagic.yaml` 포함 최신본)

---

## 1. 20:03 이후 사용자 요청 타임라인

| # | 사용자 요청 (원문 요지) | 제미나이 응답 핵심 |
| --- | --- | --- |
| 1 | 장소 카드별 공용 포토북(사진 업로드 시 자동 리사이징 압축 + 장소별 모아보기 앨범 탭) 추가 | 클라이언트 WebP 자동 압축(용량 절감률 표시), 포토북 탭, 장소별 자동 분류, 무료 3장/30장 한도, PDF·ZIP 저장 PRO 페이월 |
| 2 | 일정 간 지도 기능으로 일정별 이동 동선 확인 | 좌표 기반 지도, 번호 핀·점선 동선, Day 전환/순서 변경 시 총 이동거리·구간 예상 시간 실시간 재계산, 핀 팝업 |
| 3 | 일정 순서를 대규모로 바꾸는 기능 | 일괄 순서 변경 모달: 최단 동선 자동 정렬, 시간순 정렬, 순서 뒤집기, Day 통째로 맞바꾸기, 여러 장소 일괄 이동·삭제 |
| 4 | 구 트리플에 있던 기능 중 현재 앱에 없는 기능 | 6가지 비교표 제시. TOP 3로 ①영업시간·휴무일 자동 경고 ②현지 통화 자동환산·예산 대시보드 ③항공편 카드·PDF 요약 추천 |
| 5 | 당일 일정 바꿀 때 2개 이상을 한 번에 바꾸는 기능 | 일괄 순서 변경 창 최상단에 ‘당일 2개 이상 묶음 순서 변경’(묶음 ↑/↓, 맨 위/아래, 2개 선택 시 위치 맞바꾸기) |
| 6 | 구 트리플 남은 핵심 3가지 모두 추가 | 휴무일 경고 배지, JPY/USD 자동 환산 + 예산 대비 지출률·카테고리 막대, 항공편 전용 보딩 카드, 한 장 요약 일정표 인쇄·PDF |
| 7 | 항공편번호 카드도 추가 | 편명 조회(KE723·OZ112·7C1302·KE703·TW281 등) 시 항공사·터미널·시간·수하물 자동 입력, 출국·귀국 다중 보딩패스, 게이트·좌석·PNR 복사 |
| 8 | 지금까지 추가한 모든 기능을 상용화 ZIP 패키지에 최신 동기화 | v3.0 ZIP(지도 동선, 당일 묶음 순서, 항공편 카드, 휴무일 경고, 공용 포토북, 공동 보드, 공개 퍼가기) + Supabase `plan-photos` 버킷·Edge Functions 3종 |
| 9 | 상용화 어플도 만들어 줄 수 있나 | .aab/.ipa는 서명 키·빌드 환경이 필요해 대화창에서 불가. ZIP + Codemagic 클라우드 빌드 또는 Cursor 빌드 안내 |
| 10 | codemagic.yaml 설정 파일과 사용법 추가 | `codemagic.yaml`(Android .aab / iOS .ipa), GitHub 연동 + `moaplan_env` 그룹 등록으로 클라우드 빌드 |

### 그 이전(같은 대화, 20:03 전후) 맥락으로 확인된 기능
- 4대 킬러 기능: ①캡처·링크 ‘던져두기’ AI 보관함 ②현장 ‘플랜 B’ 1초 교체 ③약속 라이브 & 전체 일정 시간 밀기 ④예약 캡처·영수증 1초 자동 바우처·정산
- 공유 기능 3종: 후보 장소 실시간 투표, 담당자 지정 공용 준비물, 최상단 고정 공용 정보 카드(비번·와이파이)
- 커플·친구 공동 던져두기 보드, 내 코스 공개 템플릿 퍼가기(코스퍼가기)
- 포토북 저장 비용 설계: 클라이언트 WebP 압축(장당 4MB→약 150KB), 썸네일/상세본 분리, 1년 캐시, 고아 파일 정리, PRO 수익화(무료 장소당 3장·일정당 30장 / PRO 무제한·고화질·PDF·ZIP)

---

## 2. 제미나이가 정의한 화면·UX 구조 (캔버스 기준)

- 하단 탭 4개: **내 일정 / 공동보관함 / 코스퍼가기 / 마이**
- 홈: `AI 10초 코스 생성` + `던져두기 N` 빠른 실행 2종, 전체·일상·여행 필터, D-Day 카드
- 일정 상세 상단: `PDF`(한 장 요약) · `공유` · 더보기
- 일정 상세 서브 탭 4개: **타임라인 / 준비물(체크리스트) / N빵 정산 / 포토북**
- 타임라인 위에서부터: 약속 라이브 → 항공편 카드 → 고정 공용 정보 → 후보 장소 투표 → Day 탭(+일괄 순서 변경) → 이동 동선 지도 → 장소 카드 목록
- 장소 카드 액션: 좋아요 · 플랜 B · 바우처 · 사진 · 카카오/구글 길찾기
- 카드 정보: 영업시간, 휴무일 경고(예: `⚠️ 일요일 휴무 주의`), 자유 핀, 바우처 배지, 예상 비용
- 카드 사이: 구간 거리·예상 이동시간 칩 (`320m · 도보 약 5분`)

---

## 3. 데이터 모델 변경 (캔버스·ZIP 기준)

### Plan(일정)
`budget_krw`, `flights[]`, `pinned_info[]`, `poll{question, options[]}`, `photos[]`, `live_status{name: 준비중|출발함|도착완료}`, `is_public_template`, `clones_count`

### PlanItem(장소)
`lat`, `lng`, `open_hours`, `closed_day`(월~일·연중무휴), `voucher{code, note, img}`

### ChecklistItem
`assignee`(공통 또는 멤버 이름, 배지 탭으로 순환)

### Expense
`category`(food/cafe/stay/move/etc), 현지통화 입력 시 제목에 원금액 병기, 원화 환산 금액 저장

### 신규 엔티티
- `stash_boards`(공동 던져두기 보드: 이름·멤버·초대 slug)
- `stash_items`(지역·장소명·카테고리·출처·메모·좋아요)
- 공개 템플릿(퍼가기): 공개 발행된 Plan 스냅샷 + 항목, `clones_count`

### Supabase
- `plans`에 `budget_krw, flights, pinned_info, poll, photos, live_status, is_public_template, clones_count` 컬럼
- `plan_items`에 `lat, lng, open_hours, closed_day, voucher`
- `expenses.category`
- `stash_boards`, `stash_items` 테이블 + RLS + `like_stash_item` RPC
- Storage `plan-photos` 버킷(상용 배포 시)

---

## 4. `work/moaplan/` 반영 내용 (요약)

| 제미나이 요청 | 반영 위치 |
| --- | --- |
| 공용 포토북(업로드 자동 WebP 압축·장소별 앨범) | `PhotobookTab`, `lib/photobook.ts`(canvas WebP, 절감률 계산), 무료 3장/30장·PRO 무제한 |
| 장소별 사진 버튼 | `TimelineTab` 카드 액션 `사진` → 포토북 업로드 자동 열기 |
| 일정별 이동 동선 지도 | `RouteMap`(좌표 투영 SVG, 번호 핀·점선·구간 거리·총 km·핀 팝업), `lib/geo.ts` |
| 일괄 순서 변경 대규모 편집 | `BulkReorderSheet`(묶음 ↑/↓/맨 위/아래, 2개 맞바꾸기, 최단 동선/시간순/뒤집기, Day 맞바꾸기, 다른 Day 이동·삭제) |
| 당일 2개 이상 묶음 변경 | `BulkReorderSheet` 1번 섹션 |
| 영업시간·휴무일 경고 | `TimelineTab` 배지, `isClosedOnDay` + 샘플 데이터에 Day 1 휴무일 자동 설정 |
| 현지통화 자동환산·예산 대시보드 | `SplitTab` 예산 카드 + 카테고리 막대 + `AddExpenseSheet` 통화 선택(JPY/USD 등) |
| 항공편 전용 카드·다중 보딩패스 | `FlightCards`, `FlightSheet`, `lib/flights.ts`(편명 프리셋 6종 + 항공사 추정) |
| PDF·인쇄 요약 일정표 | `PrintSummarySheet` + `@media print` CSS, 텍스트 요약 복사 |
| 후보 장소 실시간 투표 | `PollCard`, `PollOptionSheet`, 1위 일정 확정 |
| 고정 공용 정보 카드 | `PinnedInfoCard`, `PinnedSheet`, 원터치 복사 |
| 담당자 지정 준비물 | `ChecklistTab` 담당자 배지 순환, 추가 시 담당자 선택 |
| 약속 라이브 & 시간 밀기 | `LiveBar`(-15/+15/+30분, 상태 순환) |
| 커플·친구 공동 던져두기 보드 | `StashScreen`(보드 전환·멤버·지역 필터·좋아요·초대 링크·새 보드), 선택 → 코스 자동 생성 |
| 내 코스 공개 템플릿 퍼가기 | `ExploreScreen`, 공유 시트의 `공개 템플릿 발행`, 템플릿 퍼오기 |
| 플랜 B 1초 교체 | `PlanBSheet`(비/웨이팅/휴무 사유별 3안 → 카드 즉시 교체) |
| 예약 바우처 지갑 | `VoucherSheet`(예약번호·메모·캡처), 카드 배지·QR 표시 |
| 영수증 1초 스캔 | `ReceiptScanSheet`(데모 샘플 인식 96,000원 → N빵 자동 반영) |
| PRO 페이월 연계 | `ProModal` 데모 PRO 활성화, 포토북 내보내기·한도 게이트 |
| 클라우드 자동 빌드 | 루트 `codemagic.yaml`(Android/iOS, Node 22·Java 21, `moaplan_env`) |

### 구현 판단 메모
- **지도**: 외부 지도 SDK(Leaflet/Google) 의존성 없이 실제 좌표를 투영한 SVG 동선 지도로 구현했다. 데모·오프라인·Supabase 미설정 환경에서도 콘솔 오류 없이 동일하게 동작하고, 핀·동선·거리·예상 시간 계산은 캔버스 프로토타입과 같은 공식을 쓴다. 실서비스에서 타일 지도가 필요하면 같은 좌표 데이터로 Leaflet 레이어만 교체하면 된다.
- **사진 압축**: `browser-image-compression` 대신 Canvas `toDataURL('image/webp')`로 구현해 번들 의존성을 늘리지 않았다. 긴 변 1,080px(무료)/1,920px(PRO), 품질 0.75, 원본 대비 절감률 표시.
- **영수증 스캔**: 실서비스는 Gemini 비전 Edge Function(`scan-receipt`)이 담당하고, 데모에서는 샘플 인식 결과를 사용한다.
- **PRO**: 데모에서는 결제 없이 PRO 혜택을 켜 볼 수 있게 했다(로컬 저장). 실제 결제는 Play Console 등록 후 인앱 결제 연결.
- **템플릿**: 공개 발행 시 Plan 스냅샷을 저장해 원본이 바뀌어도 퍼간 코스가 유지되고, 퍼오면 내 사본이 생성된다.
