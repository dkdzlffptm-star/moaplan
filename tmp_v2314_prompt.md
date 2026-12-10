너는 모바일 웹앱 '모아플랜(MoaPlan)'의 시니어 QA 엔지니어다. 지금까지 20회 이상의 회차 테스트로 수백 건을 이미 검증했다. 아래 앱 구조와 "이미 검증한 것"을 읽고, **기존과 겹치지 않는 고난도 예외·파생·연쇄 시나리오**를 설계해 달라.

## 앱 개요
- React 18 + TypeScript + Vite. 모바일 퍼스트(390×844). 한국어/영어 이중 언어(i18n).
- 백엔드 두 가지: (a) 서버 모드 = Supabase Postgres + RLS + RPC, (b) 데모 모드 = localStorage 상태(localBackend.ts, 키 `moaplan.demo.state.v2`).
- 일정(plan) 안에: 타임라인 장소 아이템(items, day_index·time·title·category·memo·cost·lat/lng·voucher), 체크리스트, 항공편, 후보 투표(polls: options[{id,name,votes,cost}], ballots[{voter,voter_id,option_ids,voted_at}], multi, closed), 지출/정산(expenses), 참여자(members), 고정 정보(pinned_info), 공지·인원체크(notices), 사진(photos), 공유(share_slug, share_guests, is_public).

### 핵심 데이터 모델
- Expense: `{ id, plan_id, payer_id, title, amount(KRW로 확정), participant_ids[], category, split_mode: 'equal'|'exact', exact_amounts?: Record<memberId, number>, original_amount?, original_currency?, applied_rate? }`
- Member: `{ id(참여자행 id), plan_id, user_id|null, name, is_me, is_owner, role:'owner'|'guide'|'member', live_status, group_tag }`
- Plan: `{ id, owner_id, title, kind:'daily'|'travel', start_date, end_date, destination, destination_meta?, currency, exchange_rate, budget_krw, checklist, flights, pinned_info, polls, photos, live_status, share_guests, split_settled(송금 완료 기록 {fromId>toId: {done_at, amount, by}}), is_public, share_slug }`
- 정산: `settleExpenses(expenses, members)` — paid/share/balance 계산 후 최소 이체 목록. `splitAmount`는 1원 단위 배분. `split_mode:'exact'`면 exact_amounts를 그대로 쓰고 합이 총액과 다르면 결제자에서 보정. 멤버에서 빠진 id는 제외하고 남은 사람이 나눔.
- 참여자 제거: `remove_plan_member(p_plan_id, p_user_id)` RPC / 데모 `removeMember(planId,userId)` — **결제자가 그 사람인 지출은 DELETE**, 참여자 목록에서는 array_remove. `leave_plan` 동일(본인). 보관함(장소 저장)은 plan별이 아니라 사용자별(saved_places)이며 '담은 사람' 표시가 있다. 스태시(보관함) 보드·초대도 있음.
- 백업/복원: 설정 → 백업 파일(JSON: `{ app, exportedAt, user, items: { 'moaplan.*': string } }`) → 복원은 `validateBackupFile`로 뼈대 검사 후 localStorage `moaplan.*` 키를 통째로 교체. 일부 필드 누락 JSON도 통과할 수 있음(plans 배열·id/title/start_date 문자열만 검사).
- 오프라인: `buildOfflinePack`으로 일정 사본(HTML·JSON) 저장. 서버 모드에서 오프라인 편집은 막고 '오프라인 팩' 사본만.
- 공유: `share_slug` 짧은 ASCII 슬러그, 카톡 복사 텍스트(`sharePayload.ts`), 공개 코스 퍼가기(cloneTemplate), CSV 정산 리포트(`settlementReportCsv`, 수식 인젝션 방어 있음).
- 제출 잠금: `createSubmitLock`/`createKeyedLock`(useSubmitLock/useKeyedLock)로 연타 방지.
- 기간: kind='daily'는 당일, 'travel'은 start_date~end_date. 일차 수(dayCount)는 날짜 차이로 계산. 일차별 날씨·이동거리·예산·체크리스트 요약이 있음.

## 이미 검증해서 통과한 것 (겹치면 안 됨)
1. 다통화 정산 불변식: 3~7인 310조합(12345원·33333원·소수 환산·차등분담·삭제된 결제자·무작위 300판)에서 paid=share=total, balance 합 0, 이체 합=부채 합.
2. 0시 넘김 시간 정렬, OS 타임존 변경 표시, 시간 미정 항목 11:00 지정 시 09:00·13:00 사이 이동.
3. 백업 두 번 복원 2배 뻥튀기, 타 계정 백업 소유권 확인 모달.
4. 강퇴자 로컬 캐시(서버 모드에서 본문 미저장), 바우처 이미지 격리.
5. EN 코스 사본 영문화, 체크리스트 추천 팩 중복(같은 언어·언어 교차), 하단 탭 z-index 가림, 시작 일정 시드 언어, 정산 송금 완료 RPC 금액 스냅샷.
6. 복제 시 투표 초기화(ballots·votes 함께), 스태시 초대, 지도 확대 유지, 해외 지도 전환, 장소 검색 누락(나오스시), 종료 일정 분리, 보관함 1탭 담기.
7. 15명+ 단체 규모, 공지·인원 체크, 참여자 6명 이하 화면, 초대 링크 재발급, 비회원 공유 화면.

## 이번 회차에서 반드시 다룰 4개 축
1. **참여자 추방/탈퇴 연쇄 파생**: 보관함 장소 추가·일정 편집·지출 부담/결제·투표에 참여한 멤버가 추방/자진 탈퇴했을 때 남은 일정·정산 잔액·투표 집계·보관함 표시·권한(RLS)이 연쇄적으로 깨지는지. (예: 그 사람이 낸 투표가 집계에 남는지, 그 사람만 부담하던 exact 지출, 그 사람이 만든 공지 체크, 그 사람이 담은 보관함 장소, 재초대 시 중복 행)
2. **오프라인/네트워크 단절 + 구버전·부분 손상 백업 복원 파생**: 오프라인에서 편집·추가 후 온라인 복귀, 필드가 누락·변조된 JSON 복원 직후 이어서 편집·정산·공유 링크 생성 시 크래시/NaN/유령 데이터.
3. **다중 통화 + 예외 정산 연쇄**: 0원 지출, 소수점 외화(USD/EUR)+엔화(JPY)+원화(KRW) 혼용, 특정 멤버 제외 직접 분담, 송금 완료 후 지출 수정·삭제·멤버 재추가 연쇄.
4. **극단 기간·시간·입력 경계 + 연속 입력 레이스**: 당일치기(1일) ↔ 30일 이상 기간 확장/축소 시 일차별 날씨·이동거리·예산·체크리스트 연쇄, 빠른 연속 탭(더블 클릭 저장·실행 취소 직후 재삭제·투표 연타), 특수문자·이모지·XSS/수식 문자열·초장문이 공유 링크/카톡 복사/CSV까지 이어지는 파생.

## 요구사항
- 시나리오는 **실행 가능한 구체 절차**(데이터 준비 → 조작 → 기대 결과)로 써라. 각 시나리오에 예상 결함과 **판정 불변식**(숫자 합계, 개수, 화면 문구, 상태)을 명시.
- 코드를 직접 보지 않았으므로 "코드상 이렇게 되어 있으면 결함"처럼 가정을 표시하라. 오탐 가능성이 높은 것은 별도 표시.
- 우선순위(P0~P2)와, 이 앱에서 실제 사용자가 겪을 법한 빈도를 적어라.
- 24~36개 시나리오, 4개 축에 고르게. 표 또는 목록으로, 한국어로.
- 마지막에 "이 앱에서 가장 위험한 3가지"를 근거와 함께 요약.
