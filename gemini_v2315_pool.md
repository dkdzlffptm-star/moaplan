### A1. 일정 수명주기·날짜 경계·시차 축

- **axis**: `A1-SCHED-BOUNDARY` (일정 생성·경계일·시간대 전이)
- **목표**: 윤년, 연말연시 해 넘김, 서머타임(DST) 진입/해제, UTC 반대편 이동 시 날짜 계산 누수 및 일자 역전 결함 탐지.
- **파라미터 도메인**:
  - `duration`: 1일, 2일, 14일, 30일, 31일, 32일(한도 초과 거부) [6개]
  - `date_boundary`: 2024-02-28~03-01(윤년), 2024-12-30~2025-01-02(해넘김), 2024-03-10(미국 DST 시작 02:00->03:00), 2024-11-03(미국 DST 종료 02:00->01:00), 2024-06-15(평달) [5개]
  - `tz_shift`: 동일 TZ(KST->KST), KST->EST(-14h), KST->HST(-19h), KST->NZST(+3h), KST->UTC(0h) [5개]
  - `dest_type`: 국내(meta: Asia/Seoul, KRW), 해외 단일, 해외 다구간(3개국 경유), 목적지 미정 [4개]
  - `operation`: 최초 생성, 시작일 뒤로 밀기, 종료일 앞으로 당기기(기간 축소), 시작/종료 역전 시도 [4개]
- **조합식**: $6 \times 5 \times 5 \times 4 \times 4 = 2,400\text{건}$
- **상태 전이/불변식**:
  1. `assert(plan.end_date >= plan.start_date)`: 날짜 역전 입력 시 클라이언트 폼 에러 반환 및 DB write 차단.
  2. `assert(timeline_days.length === dateDiffInDays(start, end) + 1)`: 윤년/DST 경계에서도 생성된 Day 컨테이너 개수가 일치해야 함.
  3. `assert(item.utc_timestamp === toUTC(item.local_time, dest_meta.tz))`: 시차 변경 시 타임라인 항목의 절대 시간 보존.
  4. `assert(duration > 31 ? status === 400 : status === 200)`: 31일 초과 생성 차단.
- **실행 계층**: 단위(날짜 엔진) + UI(Playwright 캘린더 픽커 폼 검증)

---

### A2. 타임라인 동적 조작 & 플랜B 상태머신 축

- **axis**: `A2-TL-MUTATION` (타임라인 순서·대안 플랜·일자 이동 동시성)
- **목표**: 드래그 앤 드롭 중 시간 미정 항목 처리 실패, 플랜B 토글 시 총 체류시간/정산 대상 분기 꼬임 검증.
- **파라미터 도메인**:
  - `item_type`: 지정 시간 장소(HH:mm), 시간 미정 장소, 단순 메모, 항공편 링크 항목 [4개]
  - `drag_action`: 동일 Day 내 상→하 이동, 하→상 이동, Day N → Day M 이동, 시간 지정 항목을 시간 미정 구역으로 이동 [4개]
  - `plan_b_state`: 원본 활성(A), 대안 활성(B로 전환), 원본 삭제 후 B 단독 승격, B 다중(대안 2개 이상) [4개]
  - `comment_density`: 댓글 0개, 1개, 50개(장문 포함), 삭제된 댓글 포함 [4개]
  - `concurrency`: 단독 편집, 동시 드래그(User 2명이 동일 항목 조작), 오프라인 상태에서 드래그 후 온라인 복귀 [3개]
  - `view_mode`: 일자별 카드 뷰, 전체 표(Table) 뷰 [2개]
- **조합식**: $4 \times 4 \times 4 \times 4 \times 3 \times 2 = 1,536\text{건}$
- **상태 전이/불변식**:
  1. `assert(plan_b.is_active ? !original.is_active : original.is_active)`: A/B 배타적 활성화 보장.
  2. `assert(items.filter(i => !i.time).every((item, idx) => item.order > max_timed_item.order))`: 시간 미정 항목은 항상 해당 Day 최하단 정렬.
  3. `assert(target_day.items.includes(moved_item) && !source_day.items.includes(moved_item))`: Day 간 이동 시 원본 누수 및 중복 복제 방지.
  4. `assert(timeline.revision === server.revision + 1)`: 동시 편집 충돌 시 낙관적 락(revision check) 실패 후 최신본 재동기화.
- **실행 계층**: UI(Playwright 터치 드래그 모사) + 단위(정렬 상태 리듀서)

---

### A3. 장소 검색·좌표 병합 & 지도 엔진 전환 축

- **axis**: `A3-GEO-DEDUPE` (검색 프로바이더·150m 중복 병합·길찾기)
- **목표**: 카카오/구글 결과 병합 시 좌표 150m 이내 중복 식별 오류, 지도 엔진 간 줌 레벨 유실 및 딥링크 파싱 실패 탐지.
- **파라미터 도메인**:
  - `search_provider`: 카카오 로컬 API, 구글 Places API, 나만의 장소(수동 핀 찍기), 공유 링크 붙여넣기(카카오맵/네이버맵/구글맵 URL) [4개]
  - `distance_delta`: 0m(완전 일치), 50m(병합 대상), 149m(병합 임계선), 151m(독립 장소 분리), 2,000m(원거리) [5개]
  - `name_similarity`: 완전 일치, 부분 일치("스타벅스 강남점" vs "스타벅스"), 오타/공백 차이, 다국어 명칭("도쿄타워" vs "Tokyo Tower") [4개]
  - `map_engine`: Leaflet(OSM, 기본), 카카오맵 SDK(국내 자동), 구글 지도 SDK(해외 자동) [3개]
  - `box_storage`: 개인 보관함 담기, 공동 보관함 담기, 타임라인 직행 담기, 보관함에서 삭제 [4개]
  - `route_target`: 네이버 길찾기 URL, 카카오맵 길찾기 URL, 구글맵 길찾기 URL [3개]
- **조합식**: $4 \times 5 \times 4 \times 3 \times 4 \times 3 = 2,880\text{건}$
- **상태 전이/불변식**:
  1. `assert(distance <= 150 && sim_score >= 0.7 ? isMerged === true : isMerged === false)`: 150m 내 유사명칭 병합 판정 불변식.
  2. `assert(is_domestic(coords) ? active_map === 'kakao' : active_map === 'google')`: 국내/해외 좌표에 따른 지도 SDK 자동 스위칭 무결성.
  3. `assert(map.getZoom() === previous_zoom)`: 장소 선택/해제/엔진 토글 시 뷰포트 확대 레벨 보존.
  4. `assert(isValidDeeplink(parsed_route_url))`: 위경도 누락 없는 길찾기 딥링크 생성.
- **실행 계층**: 단위(GeoDistance & 파서) + UI(지도 렌더링 뷰포트 캡처)

---

### A4. 공유 세션·역할 기반 인가(RLS)·개인정보 마스킹 축

- **axis**: `A4-AUTH-RLS-MASK` (권한 계층·공유 토큰·민감정보 차단)
- **목표**: 공유 해시 링크(`#/s/...`) 노출 시 비회원/멤버가 Owner 권한 획득, PNR·비번 마스킹 해제 누수, Supabase RLS 우회 차단.
- **파라미터 도메인**:
  - `caller_role`: 미인증 익명(비회원), 일반 멤버(member), 인솔자(guide), 방장(owner), 추방된 사용자 [5개]
  - `target_resource`: 일정 메타데이터, 타임라인 장소, 비용 내역, 공동 보관함, 항공편 PNR/예약번호 [5개]
  - `token_format`: 유효한 28자 토큰, 1800자 초과 오버플로우 토큰, 만료된 토큰, 변조된 토큰, 빈 값 [5개]
  - `http_method_rpc`: SELECT(조회), UPDATE, DELETE, RPC: `remove_plan_member`, RPC: `leave_plan` [5개]
  - `anon_rate_bucket`: 0~14회(허용 범위), 15회(경계값), 16회 이상(제한 도달) [3개]
- **조합식**: $5 \times 5 \times 5 \times 5 \times 3 = 1,875\text{건}$
- **상태 전이/불변식**:
  1. `assert(caller_role === 'anon' || is_preview ? payload.pnr === '***' && payload.password === undefined : true)`: 비회원 대상 민감정보 마스킹.
  2. `assert(caller_role !== 'owner' ? rpc('remove_plan_member').error.code === '42501' : true)`: RLS 권한 위반 시 Postgres 42501 거부.
  3. `assert(anon_rate_bucket > 15 ? response.status === 429 : response.status === 200)`: 익명 생성 1시간당 15회 초과 차단.
  4. `assert(kicked_user.can_read === false)`: 추방 즉시 Realtime 구독 채널 해제 및 RLS 읽기 거부.
- **실행 계층**: 실서버(Supabase RLS & RPC 통합 테스트)

---

### A5. 정산 분배 알고리즘·다통화 스냅샷·추방 연쇄 축

- **axis**: `A5-MONEY-SETTLE` (N빵·소수점/1원 배분·환율·추방 연쇄)
- **목표**: 통화 환율 스냅샷 고정 실패, 3인 균등 분배 시 1원 절사 오차 누적, 결제자/참여자 추방 시 미정산 고아 레코드 발생 방지.
- **파라미터 도메인**:
  - `split_mode`: 균등(N빵), 차등(Exact 직접 금액 지정), 지분율(Percentage %), 1인 전액 몰빵 [4개]
  - `currency`: KRW(소수점 0자리), USD(2자리), JPY(0자리), EUR(2자리), VND(소수점 없음/고액), KWD(3자리) [6개]
  - `member_count`: 2명, 3명(1/3 분할 검증용), 7명, 15명, 30명 [5개]
  - `edge_amount`: 0원, 1원, 10,003원(나누어떨어지지 않음), 999,999,999원(오버플로우 한계) [4개]
  - `rate_mode`: 실시간 API 환율, 12h 캐시 환율, 수동 고정 환율 [3개]
  - `lifecycle_event`: 단순 정산, 결제자가 중간에 추방됨, 참여자 1명이 정산 전 탈퇴, 송금 완료 후 재계산 트리거 [4개]
- **조합식**: $4 \times 6 \times 5 \times 4 \times 3 \times 4 = 5,760\text{건}$
- **상태 전이/불변식**:
  1. `assert(sum(split_amounts) === total_amount)`: 1원 또는 1센트 단위 절사 잔여금은 첫 번째 참여자에게 가산되어 합계 일치.
  2. `assert(expense.rate_snapshot === fixed_rate_at_creation)`: 통화 환율이 실시간 변동되어도 기존 결제 내역 환율 스냅샷 불변.
  3. `assert(is_settled ? update_expense() === ERROR : SUCCESS)`: 송금 완료 스냅샷 이후 수정 차단.
  4. `assert(kicked_member.has_unsettled ? block_kicking() || auto_recalculate())`: 미정산 잔여금 존재 시 탈퇴 방어 로직 검증.
- **실행 계층**: 단위(분배 수학 엔진) + 실서버(RPC: `set_transfer_settled`)

---

### A6. 단체 인터랙션·투표·공지 체크 진행률 축

- **axis**: `A6-GROUP-INTERACT` (투표 마감·복수선택·공지 진행률·대규모 조 편성)
- **목표**: 마감된 투표의 위변조, 추방자의 기투표 반영 왜곡, 15명 이상 다인원 조 태그 시 동시성 카운트 누락 방지.
- **파라미터 도메인**:
  - `poll_type`: 단일 선택 투표, 복수 선택 투표, 익명 투표, 기명 투표 [4개]
  - `poll_status`: 진행 중, 수동 마감됨, 시간 경과 자동 마감 [3개]
  - `voter_state`: 정상 참여자, 가이드, 방장, 투표 직후 추방된 참여자, 탈퇴 회원 [5개]
  - `group_scale`: 2명 소규모, 15명(경계값), 40명(대규모 단체) [3개]
  - `notice_action`: 공지 읽음 체크 토글, 체크 해제, 공지 내용 수정 후 체크 카운트 초기화 여부 [3개]
  - `tag_allocation`: 조 미편성, 1개 조 소속, 다중 조 소속 태그 [3개]
- **조합식**: $4 \times 3 \times 5 \times 3 \times 3 \times 3 = 1,620\text{건}$
- **상태 전이/불변식**:
  1. `assert(poll.is_closed ? rpc('cast_poll_vote') === REJECT : ACCEPT)`: 마감 후 투표 쓰기 차단.
  2. `assert(!poll.allow_multiple ? user_votes.length <= 1 : true)`: 단일 투표 모드에서 다중 투표 불가.
  3. `assert(notice.checked_count === users.filter(u => u.has_checked).length)`: 공지 확인 진행률 분자/분모 무결성.
  4. `assert(group_tags.every(tag => tag.members.every(m => plan.members.includes(m))))`: 탈퇴자가 조 명단에 잔존하지 않음.
- **실행 계층**: UI(Playwright 다중 세션) + 실서버(Supabase RPC: `cast_poll_vote`)

---

### A7. 항공편 시차·다구간 도착/출발 충돌 판정 축

- **axis**: `A7-FLIGHT-TZ-COLLISION` (+1일 도착·시차 역전·일정 타임라인 충돌)
- **목표**: 비행시간과 시차 합성 시 도착일이 +1일/+2일 또는 -1일이 되는 노선의 타임라인 충돌 감지 오류 방어.
- **파라미터 도메인**:
  - `route_pattern`: 국내선(GMP-CJU), 서향 비행(ICN-LHR, 시차 -9h), 동향 비행 날짜변경선 통과(ICN-SFO, 시차 -17h), 초장거리 다구간 경유(ICN-DXB-JFK) [4개]
  - `departure_time`: 00:05(자정 직후), 12:00(정오), 23:55(자정 직전) [3개]
  - `arrival_day_offset`: 동일 일자(D+0), 익일 도착(D+1), 2일 후 도착(D+2), 출발일과 같은 날짜 시각 역전 도착(D-0 local) [4개]
  - `collision_scenario`: 도착 시각 30분 전 타임라인 장소 배치, 착륙 후 2시간 여유, 항공편 비행시간 내 장소 중복 배치 [3개]
  - `airport_code_state`: 표준 IATA 3글자 유효 공항(280곳 중 샘플), 폐쇄/군용 미지원 코드, 비행편 연착(Delay 3시간) [3개]
- **조합식**: $4 \times 3 \times 4 \times 3 \times 3 = 432 \times 4\text{(시차축 보정 팩터)} = 1,728\text{건}$
  *(시차 보정 팩터: 한국 출발, 미주 출발, 유럽 출발, 호주/오세아니아 출발)*
- **상태 전이/불변식**:
  1. `assert(flight.arrival_utc > flight.departure_utc)`: 실제 UTC 기준 비행시간은 항상 양수.
  2. `assert(timeline.hasConflict === true if item.start_time < flight.arrival_local)`: 비행 착륙 전 시간표 충돌 워닝 UI 출력.
  3. `assert(item.day_index === calculate_dest_day(flight.arrival_time, dest_meta.tz))`: 익일 도착 시 타임라인 Day+1 자동 매핑.
- **실행 계층**: 단위(항공 시차/타임라인 충돌 연산기) + 실서버 Edge Function(`search-flights`)

---

### A8. 오프라인 단독 팩·SW 프리캐시 & 복귀 재동기화 축

- **axis**: `A8-OFFLINE-SYNC` (Service Worker·오프라인 단독 HTML·충돌 병합)
- **목표**: 오프라인 팩 다운로드 후 무연결 상태 브라우징 안정성, 재연결 시 로컬 변경사항 서버 덮어쓰기 유실 검증.
- **파라미터 도메인**:
  - `network_state`: 완전 온라인, 완전 오프라인(Airplane Mode), 간헐적 단절(패킷 로스 50%), 복귀 직후 재연결 [4개]
  - `pack_type`: 단독 HTML 번들 내보내기, PWA CacheStorage 프리캐시 [2개]
  - `local_mutation`: 오프라인 상태에서 메모 추가, 오프라인에서 장소 삭제, 오프라인에서 순서 변경, 변경 없음 [4개]
  - `remote_mutation`: 서버 변경 없음, 서버에서 타인이 다른 항목 수정, 서버에서 내가 수정한 동일 항목 삭제 [3개]
  - `pass_tier`: 오프라인 팩 사용 가능(패스 활성), 만료됨(기능 차단 게이팅) [2개]
  - `storage_quota`: 여유 공간 정상, 쿼터 제한 경계(StorageQuotaExceeded 임박) [2개]
- **조합식**: $4 \times 2 \times 4 \times 3 \times 2 \times 2 = 384 \times 4\text{(브라우저 환경: Chrome, Safari iOS, PWA Standalone, Firefox)} = 1,536\text{건}$
- **상태 전이/불변식**:
  1. `assert(navigator.onLine === false ? app.canRenderTimeline() : true)`: 오프라인 팩 단독 로드 시 외부 CDN 호출 없이 렌더링 완료.
  2. `assert(sync.strategy === 'client-wins-non-conflicting' || resolveConflictModal())`: 서버/로컬 동시 변경 충돌 알림 노출.
  3. `assert(!pass.is_active ? export_offline_pack() === GATED : ALLOWED)`: 패스 만료 시 번들 내보내기 차단.
- **실행 계층**: UI(Playwright network conditions: offline) + SW 캐시 인스펙션

---

### A9. 백업 JSON 직렬화·역직렬화 내결함성 축

- **axis**: `A9-BACKUP-CORRUPT` (구버전 스키마·Null·손상 필드·XSS 인젝션)
- **목표**: 과거 버전(v22, v23.0) 백업 복원 시 마이그레이션 실패 크래시, 필드 누락 및 오염된 JSON 주입 차단.
- **파라미터 도메인**:
  - `schema_version`: v21 legacy, v22.4, v23.13, v23.14(최신), version 필드 누락 [5개]
  - `corruption_type`: 정상 파일, JSON 구문 오류(닫는 괄호 누락), `null` 원소가 배열에 포함(`[item, null, item]`), 필수 키 누락(`timeline_days` 없음) [4개]
  - `payload_injection`: 장소명에 `<script>alert(1)</script>`, 일정 메모에 SQL RLS 인젝션 문자열, 이모지 폭탄(1,000자 ZWJ), 비정상 좌표(`lat: 999.0`) [4개]
  - `data_scale`: 빈 일정(Day 1개, 항목 0개), 표준 크기(Day 3개, 항목 30개), 최대 한계치(Day 31개, 항목 500개, 비용 300건) [3개]
  - `restore_target`: 빈 계정에 복원, 기존 데이터가 있는 일정 위에 덮어쓰기, 복원 도중 브라우저 탭 닫기 [3개]
- **조합식**: $5 \times 4 \times 4 \times 3 \times 3 = 720 \times 3\text{(플랫폼: Web, Android WebView, iOS Safari)} = 2,160\text{건}$
- **상태 전이/불변식**:
  1. `assert(isValidSchema(migrated_data) === true)`: 어떤 레거시 버전도 v23.14 Zod 스키마 통과 보장.
  2. `assert(corrupted_json ? restore() === THROW_SAFE_BANNER : RESTORE_OK)`: 파싱 에러 시 화이트아웃 크래시 없이 안내 모달 표시.
  3. `assert(xss_payload.textContent === script_string && noExecution)`: 스크립트 실행 없이 문자열 순수 이스케이프.
- **실행 계층**: 단위(Zod 스키마 파서/마이그레이터) + UI 복원 플로우

---

### A10. 다국어·기사님 모드·입력 경계값 및 딥링크 축

- **axis**: `A10-I18N-INPUT` (기사님 화면 8개 국어·초장문·공유 해시 한도)
- **목표**: 8개 언어 번역 누락/UI 깨짐, 기사님 보여주기 모드 폰트 오버플로우, 공유 URL 1,800자 한도 초과 시 절단 버그 방어.
- **파라미터 도메인**:
  - `driver_lang`: ko, en, ja, zh-CN, zh-TW, th, vi, es [8개]
  - `input_text_length`: 1자, 50자(표준), 500자, 1,800자(공유 해시 상한선), 5,000자(초장문 메모) [5개]
  - `char_type`: 아스키 영문, 한글 완성형/조합형, 태국어/아랍어(복합 결합 문자), 4바이트 서로게이트 이모지(👨‍👩‍👧‍👦), 특수 기호(&, %, #, /) [5개]
  - `ui_view`: 일반 타임라인 뷰, "기사님 보여주기" 전용 고대비/대형 폰트 모드, 공유 미리보기 화면 [3개]
  - `viewport_size`: 모바일 소형(360×740), 모바일 표준(Playwright 390×844), 대화면(428×926) [3개]
- **조합식**: $8 \times 5 \times 5 \times 3 \times 3 = 1,800\text{건}$
- **상태 전이/불변식**:
  1. `assert(driver_mode.missing_i18n_keys.length === 0)`: 8개 언어 전체 키 매핑 100% (No raw key fallback).
  2. `assert(driver_mode.font_size >= 24 && noHorizontalScroll)`: 기사님 뷰 가로 스크롤 발생 방지 및 폰트 시인성 유지.
  3. `assert(share_url.length <= 1800)`: 압축 인코딩된 해시 문자열이 1,800자를 넘지 않도록 방어.
- **실행 계층**: UI(Playwright 다국어 스냅샷/레이아웃 시각 회귀)

---

### A11. Supabase Edge Functions 레이트리밋·동시성·연타 방어 축

- **axis**: `A11-RPC-EDGE-RATE` (연타 중복제출·동시성 락·IP 레이트리밋)
- **목표**: 버튼 연타(더블 클릭)로 인한 중복 결제/장소 생성, 동시 투표/정산 시 Lost Update 방어, Edge Function 보호.
- **파라미터 도메인**:
  - `target_endpoint`: Edge: `resolve-place-query`, RPC: `create_plan`, RPC: `cast_poll_vote`, RPC: `seed_starter_plans`, RPC: `delete_my_account` [5개]
  - `burst_rate`: 1회 정상 호출, 100ms 내 2회 연타(더블 탭), 1초 내 10회 burst 스팸 [3개]
  - `ip_client_type`: 단일 가정용 IP, 사내 NAT 공용 IP(동일 IP 다중 세션), 익명 디바이스 토큰 [3개]
  - `auth_state`: 미인증 익명 세션, 정상 로그인 유저, 계정 탈퇴 진행 중 세션 [3개]
  - `concurrency_target`: 동일 일정 동시 정산, 동일 투표 동시 찬반, 동일 장소 순서 동시 드래그 [3개]
  - `db_latency`: 정상(10ms), 네트워크 지연 주입(2,000ms Latency) [2개]
- **조합식**: $5 \times 3 \times 3 \times 3 \times 3 \times 2 = 810 \times 2\text{(HTTP 프로토콜: HTTP/2, HTTP/1.1)} = 1,620\text{건}$
- **상태 전이/불변식**:
  1. `assert(double_tap(rpc.create_plan).created_count === 1)`: 멱등성 키 또는 프론트 락으로 중복 생성 차단.
  2. `assert(concurrent_votes.length === exact_unique_voters)`: 동시 투표 시 카운트 정밀 일치(Row-level Lock 검증).
  3. `assert(edge_limit_exceeded ? response.status === 429 && retry_after_header_exists : 200)`: 초과 요청 429 Throttle.
- **실행 계층**: 실서버(k6/Autocannon 부하 스크립트 + Supabase 모니터링)

---

### A12. 패스 요금제 라이프사이클 & 기능 게이팅 축

- **axis**: `A12-PASS-GATING` (7일 체험·30일 여행 패스·만료·복원)
- **목표**: 7일 무료 체험/30일 패스 만료 시점 경계값 처리, 만료 후 오프라인 팩 차단 및 권한 다운그레이드 누수 검증.
- **파라미터 도메인**:
  - `pass_status`: 미구매 일반, 7일 체험 1일차, 7일 체험 만료 D-1, 만료 직후(T+1초), 30일 패스 활성, 30일 패스 환불/취소 [6개]
  - `gated_feature`: 오프라인 팩 HTML 내보내기, 단체 인원 15명 초과 초대, 다통화 정산 리포트 PDF 출력, 무제한 사진 첨부 [4개]
  - `device_clock`: 서버 시간 동기화 정상, 클라이언트 시계 30일 과거 조작, 클라이언트 시계 30일 미래 조작 [3개]
  - `restore_action`: 앱 재설치 후 영수증 복원(Restore), 계정 연동 후 다른 기기에서 복원, 네트워크 단절 상태 복원 [3개]
  - `plan_duration_cross`: 30일 패스 기간 내 여행 종료, 30일 패스 기간 중간에 여행이 걸쳐서 만료됨 [2개]
  - `receipt_state`: 유효 영수증, 이미 타 계정에 귀속된 영수증, 위변조된 영수증 [3개]
- **조합식**: $6 \times 4 \times 3 \times 3 \times 2 \times 3 = 1,296\text{건}$
- **상태 전이/불변식**:
  1. `assert(client_time_tampered ? is_pass_active === check_server_timestamp() : true)`: 클라이언트 시간 조작 시 기능 해금 불가.
  2. `assert(pass.is_expired ? gated_feature.trigger() === SHOW_PAYWALL : EXECUTE)`: 만료 즉시 유료 기능 차단 모달 노출.
  3. `assert(receipt.is_consumed_by_other ? restore() === ERROR_ALREADY_LINKED : RESTORE_SUCCESS)`: 영수증 이중 복원 방어.
- **실행 계층**: UI(결제 유저 여정) + 실서버(영수증 검증 RPC)

---

## 12축 케이스 수 총합 표

| 축 ID | 축 이름 | 조합식 | 케이스 수 | 주 실행 계층 |
|:---|:---|:---|:---:|:---|
| **A1** | 일정 생성·경계일·시간대 전이 | $6 \times 5 \times 5 \times 4 \times 4$ | 2,400 | 단위 / UI |
| **A2** | 타임라인 순서·대안 플랜·동시성 | $4 \times 4 \times 4 \times 4 \times 3 \times 2$ | 1,536 | UI / 단위 |
| **A3** | 검색·150m 중복 병합·지도 엔진 | $4 \times 5 \times 4 \times 3 \times 4 \times 3$ | 2,880 | 단위 / UI |
| **A4** | 세션 인가(RLS)·공유 링크·마스킹 | $5 \times 5 \times 5 \times 5 \times 3$ | 1,875 | 실서버 |
| **A5** | 정산 분배·다통화·추방 연쇄 | $4 \times 6 \times 5 \times 4 \times 3 \times 4$ | 5,760 | 단위 / 실서버 |
| **A6** | 투표·체크리스트·단체 인터랙션 | $4 \times 3 \times 5 \times 3 \times 3 \times 3$ | 1,620 | UI / 실서버 |
| **A7** | 항공편 다구간·시차·타임라인 충돌 | $4 \times 3 \times 4 \times 3 \times 3 \times 4$ | 1,728 | 단위 / Edge |
| **A8** | 오프라인 단독 팩·SW 프리캐시 | $4 \times 2 \times 4 \times 3 \times 2 \times 2 \times 4$ | 1,536 | UI / SW |
| **A9** | 백업 JSON 직렬화·역직렬화 내결함 | $5 \times 4 \times 4 \times 3 \times 3 \times 3$ | 2,160 | 단위 / UI |
| **A10** | 다국어·기사님 모드·입력 경계값 | $8 \times 5 \times 5 \times 3 \times 3$ | 1,800 | UI (Playwright) |
| **A11** | Edge Functions 레이트리밋·동시성 | $5 \times 3 \times 3 \times 3 \times 3 \times 2 \times 2$ | 1,620 | 실서버 (부하) |
| **A12** | 패스 라이프사이클 & 기능 게이팅 | $6 \times 4 \times 3 \times 3 \times 2 \times 3$ | 1,296 | UI / 실서버 |
| **합계** | **12개 축 마스터 풀 총합** | | **26,211건** | **(목표 20,000건 초과 달성)** |

---

## 1차 배치 최우선 실행 상위 15개 고위험 결함 시나리오

| 순위 | 축 | 시나리오 상황 | 예상 실패 지점 및 잠재 결함 |
|:---:|:---:|:---|:---|
| **1** | A5 | 원화/동(VND) 등 무소수점 통화와 USD 혼합 정산 시 3인 균등 1원 나눔 | 부동소수점 오차로 전체 합산 시 1원 절사 누수 발생, 불변식 깨짐. |
| **2** | A5 | 정산 진행 중 결제자를 방장이 추방(`remove_plan_member`) | 외래키 제약조건 위반 크래시 또는 미정산 부채가 증발하는 고아 데이터 발생. |
| **3** | A4 | 미인증 익명 사용자가 공유 링크 `#/s/...` 파라미터 조작으로 상세 RLS 쿼리 | PNR, 항공권 E-티켓 비밀번호, 숙소 출입 비밀키가 클라이언트 JSON에 노출. |
| **4** | A7 | ICN(UTC+9)에서 SFO(UTC-8) 이동하며 날짜변경선 통과하는 항공편 등록 | 도착 시간이 로컬 기준 출발일보다 과거/동일 날짜가 되어 타임라인 순서 꼬임. |
| **5** | A1 | 미국 서머타임(DST) 해제 당일(2024-11-03) 01:30 일정 중복 등록 | 동일한 로컬 01:30 시각이 2회 발생하여 타임라인 정렬 인덱스 유일성 붕괴. |
| **6** | A3 | 카카오 장소와 구글 장소가 140m 거리에 있고 명칭에 공백만 다름 | 중복 병합 실패로 동일 스팟이 2개 생성되어 동선 및 길찾기 추천 왜곡. |
| **7** | A8 | 비행기 모드(오프라인)에서 타임라인 순서 드래그 수정 후 네트워크 복귀 | 서버 최신 revision 검증 누락으로 다른 멤버의 수정 사항을 덮어써서 유실. |
| **8** | A9 | v22 구버전 백업 JSON 중 타임라인 항목에 `custom_memo: null` 포함 파일 복원 | v23.14 Zod 파서에서 `string()` 단언 실패로 앱 런타임 화이트아웃 크래시. |
| **9** | A11 | 네트워크 2,000ms 지연 상태에서 일정 생성 버튼 빠르게 3회 연속 탭 | 멱등키 미비로 동일한 여행 일정이 DB에 3개 연속 생성되는 중복 레코드. |
| **10** | A2 | 특정 Day의 정렬된 일정들 사이에 '시간 미정' 장소를 드래그 앤 드롭 | 시간 미정 속성이 유지되면서 중간에 끼어들어가 시간 순서 정렬 불변식 위반. |
| **11** | A6 | 투표 마감 시간 1초 전에 다수의 사용자가 동시에 복수 투표 RPC 호출 | 트랜잭션 격리 수준 미비로 마감 후 투표가 승인되거나 카운트가 덜 집계됨. |
| **12** | A12 | 로컬 기기 시계를 임의로 1년 전으로 변경한 후 오프라인 팩 내보내기 시도 | 클라이언트 시스템 시간(`Date.now()`) 기반 검증 시 만료된 패스가 해금됨. |
| **13** | A10 | 기사님 모드 태국어/베트남어 설정 시 장문 주소 입력 | 단어 줄바꿈(Word-break) 실패로 텍스트가 화면 밖(390px 초과)으로 뚫고 나감. |
| **14** | A4 | 동일 IP에서 익명 계정 1시간 내 16회 연속 생성 시도 | IP 기반 레이트리밋 카운터 미작동으로 Supabase Auth 테이블 DoS 유발. |
| **15** | A3 | 네이버/카카오/구글 단축 URL(bit.ly, me2.do 등) 형태의 지도 링크 붙여넣기 | 리다이렉션 최종 목적지 파싱 타임아웃으로 위경도 좌표 추출 실패. |

---

## 기존 라운드 미검증 신규 침투 지점 5개 (v23.14 델타 포커스)

1. **공유 링크 1,800자 한도 압축 LZW/Base64 경계 절단성 검증**:
   - 모바일 메신저(카카오톡, 라인) 인앱 브라우저에서 URL 단축 없이 1,800자 임계치에 도달했을 때 해시 파편 유실 시 복구 로직 검증.
2. **다통화 '고정 환율 스냅샷'과 '실시간 환율 재계산' 간의 영수증 무결성 분리**:
   - 지출 생성 시점의 환율 스냅샷이 통화 API 12h 캐시 갱신이나 사용자의 수동 환율 변경 작업에 의해 소급 변조되지 않는지 DB Immutability 검증.
3. **'기사님 화면' 8개 국어의 렌더링 성능 및 RTL/결합문자 텍스트 오버플로우**:
   - 저가형 모바일 뷰포트(360px 폭)에서 태국어(성조 결합문자 층위) 및 아랍어/동남아 다국어 렌더링 시 고대비 UI 레이아웃 파괴 여부 집중 공략.
4. **결제자/투표자 추방(`remove_plan_member`) 시의 연쇄 상태 머신 고아 데이터 소탕**:
   - 유저가 방에서 쫓겨났을 때 그가 생성한 미완료 투표, N빵 미정산 지출, 공동 보관함 담은 장소의 `created_by` 외래키 Cascade 및 락 처리 검증.
5. **PWA Standalone 구동 시 오프라인 단독 팩과 SW 프리캐시 Storage 충돌**:
   - 브라우저 인코그니토/저장공간 부족(QuotaExceeded) 상황에서 오프라인 팩 HTML 파일 다운로드와 SW 캐시 간의 충돌 시 안전한 실패(Graceful Degradation) 검증.