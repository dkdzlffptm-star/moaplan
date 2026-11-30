# 모아플랜 v9.2 · 제미나이 Pro 7차 QA — 1인 / 2~6인 / 15~40인 규모 확장 검증

- 대화방: <https://gemini.google.com/app/c824c17a85a75c4f> (`어플(모아플랜) 개발`, Neon 모드, 박성우 Pro 계정)
- 라이브: <https://dkdzlffptm-star.github.io/moaplan/> (v9.2)
- 요청: 2026-11-30 09:45 (KST) → 답변 완료 09:52 (KST)
- 전달한 전제: v9.2 구현 상태(Supabase 테이블 7개·RPC·RLS·Realtime·15초 폴링, plans JSONB 컬럼, 약속 라이브 flex-wrap 칩, owner/member 2역할)와 이번 라운드 검증 대상(15인+ 패키지·단체 여행), 제약(React18+TS+Tailwind, 무료 Supabase, 1인 UI 무영향)

> 아래는 제미나이 응답 원문(텍스트 추출)입니다. 표는 셀 단위로 줄바꿈되어 있습니다.

---

## 1. 규모별 적합성 판정 및 한계 전수 (v9.2 기준)

| 검증 영역 | 1인 단독 (현재: 적합) | 2~6인 가족·친구 (현재: 적합) | 15~40인 패키지·단체 (현재: 부적합 · 개선 필요) |
|---|---|---|---|
| (a) 약속 라이브 UI | [사실] 내 상태 1개만 표시, 쾌적 | [사실] 칩 2~6개 한눈에 파악 가능 | [사실] flex-wrap 칩 40개가 화면 2스크롤을 덮음. 인솔자가 '미도착 3명'을 즉시 찾을 수 없음 |
| (b) 공지·출석/탑승 체크 | 불필요 (숨김 유지) | 고정 공용 정보로 충분 | [사실] 집합시간·버스 번호 공지 및 버스 탑승 인원 체크(32/40명) 수단 전무 |
| (c) N빵 정산 | 예산·지출 기록으로 충분 | [사실] 다대다 최소 이체 정산 쾌적 | [추론] 30명 다대다 송금 화살표는 혼란. 단체는 총무 1인 회비 수금 + 미입금자 필터가 필요 |
| (d) 다수 투표 집계 | 불필요 | [사실] 투표자·미투표자 확인 가능 | [추론] plans.polls JSONB 전체 덮어쓰기 시 30명이 동시 투표하면 표 유실(Lost Update) 발생 |
| (e) 포토북·보관함 용량 | 5~10장 소량이라 무관 | [추론] 20장 넘으면 plans 행 수 MB 비대화 | [사실] plans.photos JSONB data_url(장당 ~240KB) 40장이면 행 1개가 10MB → 무료 DB·브라우저 OOM 크래시 |
| (f) 초대 링크·명단 관리 | 불필요 | [사실] 재발급·제거 충분 | [추론] 동명이인(김민수 2명) 구분 불가, 40명 명단 검색·조/버스 배정 태그 없음 |
| (g) DB·Realtime 부하 | 무시 가능 | [추론] 소량이라 무료 플랜 여유 | [사실] plans의 replica identity full + 15초 폴링 → 40명 동시 상태 변경 시 수 GB Egress 폭주(무료 5GB 즉시 초과) |
| (h) 첫 화면 가독성 | [사실] 깔끔함 | [사실] 2~6명 칩은 부담 적음 | [추론] 40명 멤버 목록·투표자 명단이 펼쳐지면 타임라인 진입 전 스크롤 피로 극심 |

## 2. P0/P1 규모 확장 보완 목록

| 번호 | 심각도 | 화면·위치 | 현상 ([사실]/[추론]) | 기대 동작 | 구현 위치 |
|---|---|---|---|---|---|
| 1 | P0 치명 | plans Realtime / DB | [사실] plans.live_status 수정 때마다 replica identity full로 plans 행 전체(사진 포함)가 40명에게 브로드캐스트되어 무료 Egress 5GB 즉시 소진 | 상태 변경 시 100바이트 내외의 plan_members 1행만 전송 | SQL·RPC + 프론트 |
| 2 | P0 치명 | plans.photos JSONB | [사실] base64 data_url을 plans JSONB에 저장해 15명+가 사진 30~50장만 올려도 쿼리 타임아웃 및 메모리 크래시 | 사진 바이너리는 Supabase Storage(plan-photos), 메타만 plan_photos 테이블에 분리 | SQL + Storage + 프론트 |
| 3 | P0 치명 | TimelineTab → 약속 라이브 | [사실] 15~40명 flex-wrap 칩 폭주로 인솔자가 미도착 인원을 못 찾고, 실수로 남의 칩을 탭해 상태 변경 | 7명 이상일 때만 도착 N · 출발 N · 미도착 N 요약 바 + 미도착만 보기 필터 + 검색으로 자동 전환(1~6인은 기존 유지) | 프론트 |
| 4 | P0 치명 | 단체 공지·탑승 체크 | [사실] 인솔자가 "14:20 2호차 앞 집합" 공지를 띄우고 40명 중 누가 확인·탑승했는지 체크할 수단 없음 | plan_notices 고정 공지 카드 + 참가자 1탭 확인/탑승 + 인솔자 미확인 N명 명단·대리 체크 | SQL·RPC + 프론트 |
| 5 | P1 중요 | polls 동시 투표 | [추론] 15~40명이 동시에 투표 시 프론트에서 plans.polls JSONB 전체를 UPDATE하면 먼저 저장한 표가 덮어써져 유실 | cast_poll_vote() 원자적 RPC로 본인 ballot만 안전하게 병합(테이블 분리 없이 경합 해결) | SQL·RPC |
| 6 | P1 중요 | SplitTab (15인+ 정산) | [추론] 15인+에서 다대다 이체 화살표와 긴 멤버 체크리스트가 깨지고, 총무가 미입금자만 추려 독촉하기 어려움 | 7인 이상에서 총무 회비 정산 요약(1인당 금액 · 입금완료/미입금 필터 · 미입금자 명단 1탭 복사) 자동 제공 | 프론트 |
| 7 | P1 중요 | App.tsx (15초 폴링) | [사실] Realtime이 정상 연결된 상태에서도 40명이 15초마다 폴링해 분당 160회 불필요한 DB 조회 발생 | Realtime SUBSCRIBED 상태에서는 폴링 중지, CHANNEL_ERROR/TIMED_OUT 시에만 30초 폴백 가동 | 프론트 |
| 8 | P1 중요 | plan_members 명단·역할 | [사실] owner/member 2종뿐이라 30명 단체에서 부인솔자·가이드에게 공지/출석 체크 권한을 위임할 수 없고, 동명이인 구분 불가 | role에 guide 추가 + tag(예: 1호차, A조) 선택 필드로 동명이인·조별 구분 | SQL·RPC + 프론트 |

## 3. 데이터 모델 변경안 & Idempotent SQL (마이그레이션·RLS 포함)

**JSONB 유지 vs 테이블 분리 기준**

- 테이블 분리 필수(부하·동시성 핵심): `plans.live_status` → `plan_members` 컬럼 승격 / `plans.photos` → `plan_photos` + Storage / 공지·탑승 체크 → `plan_notices` + `plan_notice_acks`
- JSONB 유지(과설계 방지): `checklist`, `flights`, `pinned_info`, `polls`(단, 동시 투표 경합은 원자적 RPC `cast_poll_vote`로 제거)

```sql
-- 1) plan_members: 역할 확장(owner | guide | member) + live_status 컬럼 분리 + 조/버스 태그
alter table public.plan_members drop constraint if exists plan_members_role_check;
alter table public.plan_members add constraint plan_members_role_check check (role in ('owner', 'guide', 'member'));
alter table public.plan_members
  add column if not exists live_status text not null default 'confirmed'
    check (live_status in ('confirmed', 'ready', 'moving', 'arrived')),
  add column if not exists live_updated_at timestamptz not null default now(),
  add column if not exists group_tag text;

-- 기존 plans.live_status JSONB 데이터를 plan_members로 안전 이관
update public.plan_members pm
set live_status = case (p.live_status -> pm.user_id::text ->> 'status')
    when '준비중' then 'ready' when '출발함' then 'moving'
    when '이동 중' then 'moving' when '도착완료' then 'arrived' when '도착' then 'arrived'
    else pm.live_status end
from public.plans p
where p.id = pm.plan_id and p.live_status ? pm.user_id::text;

-- 2) 인솔자/가이드 공지 + 출석/버스 탑승 체크 테이블
create table if not exists public.plan_notices (
  id uuid default gen_random_uuid() primary key,
  plan_id uuid references public.plans(id) on delete cascade not null,
  author_id uuid references public.users(id) on delete set null,
  title text not null,
  body text,
  notice_type text not null default 'notice' check (notice_type in ('notice', 'checkin')),
  is_pinned boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.plan_notice_acks (
  notice_id uuid references public.plan_notices(id) on delete cascade not null,
  plan_id uuid references public.plans(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  acked_by uuid references public.users(id) on delete set null,
  acked_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);

-- 3) 포토북 테이블 분리 (plans.photos JSONB 비대화 제거 → Storage 경로만 저장)
create table if not exists public.plan_photos (
  id uuid default gen_random_uuid() primary key,
  plan_id uuid references public.plans(id) on delete cascade not null,
  item_id uuid references public.plan_items(id) on delete set null,
  uploader_id uuid references public.users(id) on delete set null,
  uploader_name text not null default '참여자',
  caption text,
  storage_path text not null,
  public_url text not null,
  comp_kb int not null default 0,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- 4) 권한 헬퍼 함수 (인솔자/가이드 판별)
create or replace function public.is_plan_staff(target_plan_id uuid)
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.plans where id = target_plan_id and owner_id = auth.uid())
      or exists (select 1 from public.plan_members
                  where plan_id = target_plan_id and user_id = auth.uid() and role in ('owner', 'guide'));
$$;

-- 5) RLS 정책
alter table public.plan_notices enable row level security;
alter table public.plan_notice_acks enable row level security;
alter table public.plan_photos enable row level security;
create policy "Notices select" on public.plan_notices for select using (public.has_plan_write_access(plan_id));
create policy "Notices staff write" on public.plan_notices for all using (public.is_plan_staff(plan_id));
create policy "Acks select" on public.plan_notice_acks for select using (public.has_plan_write_access(plan_id));
create policy "Acks self or staff" on public.plan_notice_acks for all using (user_id = auth.uid() or public.is_plan_staff(plan_id));
create policy "Photos select" on public.plan_photos for select using (public.has_plan_write_access(plan_id));
create policy "Photos insert member" on public.plan_photos for insert with check (public.has_plan_write_access(plan_id));
create policy "Photos delete owner or staff" on public.plan_photos for delete using (uploader_id = auth.uid() or public.is_plan_staff(plan_id));

-- 6) 경량 상태 변경 RPC (plans 행 대신 plan_members 1행만 갱신)
create or replace function public.set_participant_status_v2(
  p_plan_id uuid, p_status text, p_target_user_id uuid default auth.uid()
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_target_user_id <> auth.uid() and not public.is_plan_staff(p_plan_id) then
    raise exception 'Permission denied';
  end if;
  update public.plan_members
     set live_status = p_status, live_updated_at = now()
   where plan_id = p_plan_id and user_id = p_target_user_id;
end; $$;

-- 7) 다수 동시 투표 Lost Update 방지용 원자적 RPC
create or replace function public.cast_poll_vote(
  p_plan_id uuid, p_poll_id text, p_option_ids jsonb, p_voter_name text
) returns void language plpgsql security definer set search_path = public as $$
declare v_polls jsonb; v_uid text := auth.uid()::text;
begin
  if not public.has_plan_write_access(p_plan_id) then raise exception 'Permission denied'; end if;
  select polls into v_polls from public.plans where id = p_plan_id for update;
  update public.plans set polls = (
    select jsonb_agg(
      case when poll->>'id' = p_poll_id then
        jsonb_set(poll, '{ballots}',
          coalesce((select jsonb_agg(b) from jsonb_array_elements(coalesce(poll->'ballots','[]'::jsonb)) b
                     where b->>'voter_id' <> v_uid), '[]'::jsonb)
          || jsonb_build_array(jsonb_build_object(
               'voter_id', v_uid, 'voter', p_voter_name,
               'option_ids', p_option_ids, 'voted_at', now())))
      else poll end)
    from jsonb_array_elements(coalesce(v_polls, '[]'::jsonb)) poll)
  where id = p_plan_id;
end; $$;

-- 8) Realtime: plans의 replica identity full 해제, 경량 테이블만 구독
alter table public.plans replica identity default;
alter publication supabase_realtime add table public.plan_notices;
alter publication supabase_realtime add table public.plan_notice_acks;
```

## 4. 바로 붙일 수 있는 프론트 코드 스니펫 (1인 UI 무영향 · 7인+ 자동 전환)

### ① 7인 이상 자동 전환 '약속 라이브 & 미도착 필터' (`src/components/plan/GroupLiveBoard.tsx`)

원칙: `members.length < 7`이면 기존 flex-wrap 칩 그대로 렌더링해 1인·소규모 UI를 전혀 건드리지 않는다.

```tsx
export type LiveStatus = 'confirmed' | 'ready' | 'moving' | 'arrived';
const NEXT_STATUS: Record<LiveStatus, LiveStatus> = { confirmed:'ready', ready:'moving', moving:'arrived', arrived:'ready' };
const LABEL: Record<LiveStatus, string> = { confirmed:'확인함', ready:'준비중', moving:'이동 중', arrived:'도착완료' };

export function GroupLiveBoard({ members, currentUserId, isStaff, onChangeStatus }: Props) {
  const [filter, setFilter] = useState<'missing'|'all'|'arrived'>('missing');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const isLargeGroup = members.length >= 7;
  const counts = useMemo(() => {
    const arrived = members.filter(m => m.live_status === 'arrived').length;
    const moving = members.filter(m => m.live_status === 'moving').length;
    return { arrived, moving, missing: members.length - arrived };
  }, [members]);

  if (!isLargeGroup) { /* 기존 flex-wrap 칩 그대로 */ }

  const filtered = members.filter(m => {
    if (filter === 'missing' && m.live_status === 'arrived') return false;
    if (filter === 'arrived' && m.live_status !== 'arrived') return false;
    if (query.trim() && !`${m.name} ${m.group_tag ?? ''}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-2">
      {/* 미도착 N명 · 도착 N명 · 전체 N명 요약 바 */}
      {/* 펼치면 이름/조 검색 + 목록 + 상태 변경 */}
    </div>
  );
}
```

### ② Realtime 정상 시 15초 폴링 자동 중지 (`PlanScreen` 구독 훅)

40명 단체 기준 무료 Supabase DB 읽기 트래픽 90% 이상 절감.

```tsx
const [rtHealthy, setRtHealthy] = useState(false);
useEffect(() => {
  if (dataMode !== 'supabase' || !supabase) return;
  const channel = client.channel(`moaplan-plan-${planId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_items', filter: `plan_id=eq.${planId}` }, () => later(refreshItems))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_members', filter: `plan_id=eq.${planId}` }, () => later(refreshMembers))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'plan_notices', filter: `plan_id=eq.${planId}` }, () => later(refreshNotices))
    .subscribe((status) => setRtHealthy(status === 'SUBSCRIBED'));
  return () => { void client.removeChannel(channel); };
}, [planId]);

useEffect(() => {
  if (rtHealthy) return;       // Realtime 정상이면 폴링 중단
  const id = window.setInterval(refreshPlan, 30000);
  return () => window.clearInterval(id);
}, [rtHealthy]);
```

## 5. 15+ 전용 3역할 최소 도입안 & 권한 매트릭스

1~6인 소규모 일정은 기존 owner/member 2역할만 보이고, 7인 이상이 되거나 주최자가 멤버 관리에서 가이드 지정을 켤 때만 guide 역할이 활성화된다.

| 기능 | owner (인솔자·방장) | guide (가이드·총무) | member (참가자) |
|---|---|---|---|
| 일정 삭제 · 공유 링크 재발급 · 역할 지정 | O | X | X |
| 일정 제목·날짜·장소·순서 편집 | O | O | 7인+ 시 읽기 전용 (2~6인은 편집 허용) |
| 공지 발행(plan_notices) · 출석/탑승 대리 체크 | O | O | 본인 확인·탑승 체크만 |
| 남의 약속 라이브 상태 변경 · 멤버 내보내기 | O | 상태 변경만 O | 본인 상태만 O |
| 투표 참여 · 포토북 사진 업로드 · 본인 사진 삭제 | O | O | O |
| N빵 정산 지출 등록 · 송금 완료 체크 | O | O | 2~6인은 O / 15인+는 총무(owner·guide) 중심 |

## 6. 과설계 방지: 지금 손대지 말아야 할 것 5가지

1. **앱 내 단체 채팅방 구현** — 한국 단체 여행·모임은 이미 카카오톡 단톡방이 있으므로 채팅을 넣으면 유지보수·신고 관리 부담만 폭증한다. 공지·투표·정산 결과를 카톡으로 1탭 복사하는 연동이 훨씬 실용적이다.
2. **실시간 GPS 위치 추적(지도 위 40명 핀)** — 배터리 광탈, 백그라운드 위치 권한 심사, 위치정보법 규제 리스크가 크다. 준비중/이동 중/도착완료 + 버스 탑승 체크만으로 인솔자 문제의 90%가 해결된다.
3. **단체 회비 PG 결제/송금 API 직접 연동** — 계좌번호 복사 + 입금 완료 체크만으로 충분하며, PG 정산·에스크로 연동은 수수료·세무 복잡도가 급증한다.
4. **checklist·flights·polls의 과도한 테이블 정규화** — polls는 원자적 RPC 1개로 40명 동시 투표 경합이 해결되므로 지금 테이블을 쪼개지 않는다.
5. **별도 PC 인솔자 관리자 웹 콘솔** — 반응형 모바일 웹에서 7인+ 요약 바·미도착 필터·공지 카드만 깔끔하게 접고 펴면 별도 어드민 없이도 40명 인솔이 가능하다.

---

## 7. 이번 작업에서 실제 반영한 항목 (2026-11-30, v9.3)

9인/16인 실제 다계정 라이브 테스트와 위 제안을 대조해 **P0 4건 + 핵심 P1 4건**을 구현했습니다. 상세는 `README.md`의 v9.3 절과 `verify-group-scale` 결과 참고.

| 제미나이 번호 | 반영 | 구현 방식(실제 코드) |
|---|---|---|
| #1 상태 변경 시 plans 행 전체 브로드캐스트 | 반영 | `plan_members.live_status` 컬럼 승격 + `set_participant_status` 가 멤버 행만 갱신. 프론트는 멤버 행 상태를 우선 읽고 실시간도 `plan_members` 구독으로 처리 |
| #2 photos JSONB 비대화 | 부분 반영 | 단체 일정 사진 상한(12장)·장당 압축 유지, 포토북은 탭 진입 시 로드. Storage 분리는 출시 전 남은 일(README 유지) |
| #3 15+ 칩 폭주 | 반영 | 7인 이상이면 `GroupLiveBoard`(미도착/도착/전체 요약 · 필터 · 검색 · 접기/펼치기). 1~6인은 기존 칩 그대로 |
| #4 공지·출석/탑승 체크 | 반영 | `plan_notices` + `plan_notice_checks` 테이블, 공지 카드(타임라인 상단) · 1탭 확인 · 인솔자 대리 체크 · 미확인 N명 · 명단 복사 |
| #5 동시 투표 유실 | 반영 | `cast_poll_vote` 원자적 RPC(행 잠금 + 본인 ballot만 병합). 미투표자 수·진행률 표시 추가. ※ 제미나이 원문 SQL은 `UPDATE ... SET polls = (select jsonb_agg(...))` 형태라 Postgres가 `aggregate functions are not allowed in UPDATE`로 거부합니다. 집계를 변수(`v_next`)에서 먼저 끝낸 뒤 UPDATE 하도록 고쳐 적용했습니다 |
| #6 15+ 정산 | 반영 | 7인 이상 '총무 정산' 요약(1인당·입금 완료/미입금·미입금자 복사), 참여자별 낸 돈/부담/잔액 표 + 미정산 필터, 송금 완료를 서버 공유 상태로 |
| #7 Realtime 중 15초 폴링 | 반영 | 구독 `SUBSCRIBED` 면 폴링 중지, 끊김 시 30초 폴백. 폴링도 일정(사진 포함) 전체 대신 장소·명단·지출만 갱신 |
| #8 역할·조 태그 | 반영 | role `guide` 추가 + `set_member_role`(주최자 전용) · `set_member_group`(조/호차) · 명단 시트에서 지정, 검색에 조 태그 포함 |
