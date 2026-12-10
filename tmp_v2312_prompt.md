너는 모바일 웹앱 '모아플랜'의 QA 설계자다. 아래 앱 구조를 읽고, **실사용에서 이어지는 파생·연쇄 결함**을 잡아낼 테스트 시나리오를 설계해 줘.

# 앱 개요
- 모바일 퍼스트(390×844) 일상·여행 타임라인 공유 플래너. React+TS, Supabase(실서버) / localStorage(데모) 두 모드.
- 일정(Plan): title, kind('daily'|'travel'), start_date, end_date, destination(+destination_meta: city/cityEn/country/countryEn/cc/tz/currency), currency, exchange_rate, travel_mode, checklist[], budget_krw, flights[], pinned_info[], polls[], photos[], live_status{}, share_guests[], is_public, share_slug, split_settled{}.
- 일정 항목(PlanItem): day_index(1~N), sort_order, time('HH:MM' 또는 ''), title, category(food/cafe/stay/move/sight/etc), memo, address, cost(원 단위 정수), lat/lng, memo_pin, flight_id/flight_leg.
- 멤버(Member): name, is_me, is_owner, role, live_status('준비중'|'출발함'|'도착완료'), group_tag.
- 지출(Expense): plan_id, member_id(또는 payer), amount(+통화·환율), category, split 대상/비율(exact split), receipt 사진.
- 투표(PlanPoll): question, options[], mode('single'|'multi'), closed, 투표자 기록. 일정 상세 안에서 카드로 노출.
- 공동 보관함(StashBoard): 공유 보드 + 초대 링크, StashItem(region, name, category, added_by).
- 공개 코스 템플릿(Explore): 다른 사용자가 공개한 일정을 '내 일정으로 퍼가기'(clone).
- AI: 새 일정 화면에서 목적지·기간으로 AI 일정 자동 생성(generate-plan Edge Function), 빈 일정에서 '코스 채우기'(내장 인기 코스), '장소 이어 담기'.
- 오프라인 팩: 여행 패스(Pro)에서 일정을 HTML 사본으로 저장 → 비행기 모드에서도 열람.
- 공유 링크: 일정 스냅샷을 URL 해시로 압축, 숙소 비밀번호·예약번호 등 민감 정보는 마스킹.
- 날짜 변경: 기간을 줄이면 사라지는 Day의 항목을 '합치기(merge)' 또는 '삭제(delete)' 중 고르게 한다. 합치면 마지막 Day 뒤로 옮기고 실제 시각 순으로 재정렬.
- 일정 복제(clonePlan): 항목·체크리스트·투표·멤버까지 복사, 공유 링크는 새로 발급.
- EN 모드: 저장값은 한국어 그대로, 화면 표시만 영문(도시·공항·지역·카테고리·상태 문구). 사용자가 쓴 제목·태그·메모는 그대로.

# 이번 회차에 이미 고친 것(중복 제안 금지)
- 공항명 접미어('국제공항'→'International Airport')와 주요 도시 사전 확장, 탐색 코스 템플릿의 영문 제목·지역·태그, '1 nights' 단수 표기.
- 이미 있는 테스트: 목적지 표기, 48곳 추천 장소 영문, 보관함 지역 칩, 플랜 B 시트, 옛 공유 링크, 기초 CRUD, 30일 일정, 깨진 링크.

# 요청
다음 6개 축에서 **서로 다른 시나리오 30개**를 만들어 줘. 같은 시나리오의 반복은 금지.
1. 정산(Split): 다통화 지출, 인원 추가/삭제 후 잔액, 정확 분할(exact) 잔차, 정산 완료 표시와 재계산, 영수증 스캔→지출 반영.
2. 투표(Poll): 생성·투표·재투표·마감, 마감 후 투표 시도, 옵션 1개, 동률, 멤버 삭제 후 투표 기록.
3. 공동 보관함(Shared stash): 초대 링크, 참여자 추가/나가기, 담은 사람 표시, 지역 칩 필터와 새 지역, 보관함→일정 담기.
4. AI 일정 생성: 목적지·기간 변경 후 생성, 생성 실패(오프라인/한도), 생성 결과를 다시 생성, AI 결과와 기존 항목 충돌.
5. 오프라인/온라인 전환: 오프라인 팩 저장 → 오프라인에서 열람 → 온라인 복귀 후 최신 반영, 오프라인 중 편집 시도, 공유 링크를 오프라인에서 열기.
6. 일정 복제/날짜 이동: 복제본의 항목·투표·체크리스트·공유 슬러그, 복제 후 원본 수정 격리, 기간 축소 시 merge/delete, Day 이동 후 시간 정렬, 항공편 공항 일정 동기화.

각 시나리오는 아래 형식으로:
- **ID / 축**
- **전제(데이터)**
- **단계(3~6줄)**
- **기대 결과(화면에 보여야 하는 값·상태 포함)**
- **깨질 수 있는 지점(왜 이게 위험한가)**

마지막에 "이 중 실제 코드를 보지 않고는 판단이 어려운 것" 3개와 "오탐 가능성이 높은 것" 3개를 표시해 줘. 전체는 마크다운으로, 30개를 빠짐없이.
