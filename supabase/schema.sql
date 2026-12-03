-- =====================================================================
-- 모아플랜 (MoaPlan) · Supabase 스키마
-- 실행 방법: Supabase Dashboard > SQL Editor 에 전체 붙여넣고 RUN
-- 구성: users / plans / plan_members / plan_items / expenses (5개 테이블)
--       + RLS 정책 + has_plan_write_access + delete_my_account + like_plan_item
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. users : auth.users 와 1:1 프로필
-- ---------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '나',
  email text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 소셜 로그인 시 프로필 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, name, email)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'nickname', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      '나'
    ),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. plans : 일정(보드)
-- ---------------------------------------------------------------------
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  kind text not null default 'daily' check (kind in ('daily', 'travel')),
  start_date date not null,
  end_date date not null,
  destination text not null default '',
  memo text not null default '',
  emoji text not null default '📅',
  share_slug text not null unique,
  is_public boolean not null default true,
  travel_mode boolean not null default false,
  currency text not null default 'KRW',
  exchange_rate numeric(12, 4) not null default 1,
  checklist jsonb not null default '[]'::jsonb,
  budget_krw integer not null default 0,
  flights jsonb not null default '[]'::jsonb,
  pinned_info jsonb not null default '[]'::jsonb,
  poll jsonb,
  photos jsonb not null default '[]'::jsonb,
  live_status jsonb not null default '{}'::jsonb,
  is_public_template boolean not null default false,
  clones_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_date_order check (end_date >= start_date)
);

create index if not exists plans_owner_idx on public.plans (owner_id);
create index if not exists plans_slug_idx on public.plans (share_slug);

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists plans_touch_updated_at on public.plans;
create trigger plans_touch_updated_at
  before update on public.plans
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 3. plan_members : 일정 참여자 (N빵 정산의 결제자/참여자 단위)
-- ---------------------------------------------------------------------
create table if not exists public.plan_members (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  user_id uuid references public.users (id) on delete cascade,
  name text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now()
);

create index if not exists plan_members_plan_idx on public.plan_members (plan_id);
create unique index if not exists plan_members_plan_user_uidx
  on public.plan_members (plan_id, user_id)
  where user_id is not null;

-- ---------------------------------------------------------------------
-- 4. plan_items : 타임라인 장소
-- ---------------------------------------------------------------------
create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  day_index integer not null default 1 check (day_index >= 1),
  sort_order integer not null default 0,
  time text not null default '10:00',
  title text not null,
  category text not null default 'etc'
    check (category in ('food', 'cafe', 'stay', 'move', 'sight', 'etc')),
  memo text not null default '',
  address text not null default '',
  cost integer not null default 0 check (cost >= 0),
  is_custom_place boolean not null default false,
  likes integer not null default 0 check (likes >= 0),
  lat double precision,
  lng double precision,
  open_hours text not null default '',
  closed_day text not null default '연중무휴',
  voucher jsonb,
  created_at timestamptz not null default now()
);

create index if not exists plan_items_plan_day_idx
  on public.plan_items (plan_id, day_index, sort_order);

-- ---------------------------------------------------------------------
-- 5. expenses : N빵 지출
-- ---------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  payer_id uuid not null references public.plan_members (id) on delete cascade,
  title text not null,
  amount integer not null check (amount > 0),
  participant_ids uuid[] not null default '{}',
  category text not null default 'etc'
    check (category in ('food', 'cafe', 'stay', 'move', 'etc')),
  created_at timestamptz not null default now()
);

create index if not exists expenses_plan_idx on public.expenses (plan_id);

-- ---------------------------------------------------------------------
-- 6. stash_boards / stash_items : 커플·친구 공동 던져두기 보드
-- ---------------------------------------------------------------------
create table if not exists public.stash_boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  members text[] not null default '{}',
  is_shared boolean not null default false,
  invite_slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.stash_items (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.stash_boards (id) on delete cascade,
  user_id uuid references public.users (id) on delete set null,
  added_by text not null default '나',
  region text not null default '기타',
  name text not null,
  category text not null default 'etc'
    check (category in ('food', 'cafe', 'stay', 'move', 'sight', 'etc')),
  source text not null default '직접 던져두기',
  memo text not null default '',
  cost integer not null default 0,
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists stash_items_board_idx on public.stash_items (board_id);

-- 공동보관함 멤버십 — 초대 링크로 수락한 사람(소유자 포함)만 보드를 읽고 담을 수 있다. (2026-12-04)
create table if not exists public.stash_board_members (
  board_id uuid not null references public.stash_boards (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);

create index if not exists stash_board_members_user_idx on public.stash_board_members (user_id);

-- 기존 프로젝트에 컬럼만 추가하는 경우 (idempotent)
alter table public.plans add column if not exists budget_krw integer not null default 0;
alter table public.plans add column if not exists flights jsonb not null default '[]'::jsonb;
alter table public.plans add column if not exists pinned_info jsonb not null default '[]'::jsonb;
alter table public.plans add column if not exists poll jsonb;
alter table public.plans add column if not exists photos jsonb not null default '[]'::jsonb;
alter table public.plans add column if not exists live_status jsonb not null default '{}'::jsonb;
alter table public.plans add column if not exists is_public_template boolean not null default false;
alter table public.plans add column if not exists clones_count integer not null default 0;
alter table public.plans add column if not exists polls jsonb not null default '[]'::jsonb;
alter table public.plans add column if not exists share_guests jsonb not null default '[]'::jsonb;
alter table public.plan_items add column if not exists lat double precision;
alter table public.plan_items add column if not exists lng double precision;
alter table public.plan_items add column if not exists open_hours text not null default '';
alter table public.plan_items add column if not exists closed_day text not null default '연중무휴';
alter table public.stash_items add column if not exists lat double precision;
alter table public.stash_items add column if not exists lng double precision;
alter table public.plan_items add column if not exists voucher jsonb;
alter table public.plan_items add column if not exists memo_pin boolean not null default false;
alter table public.plan_items add column if not exists flight_id text;
alter table public.plan_items add column if not exists flight_leg text check (flight_leg in ('dep', 'arr'));
create unique index if not exists plan_items_flight_leg_uidx
  on public.plan_items (plan_id, flight_id, flight_leg) where flight_id is not null;

-- 7. saved_places : 지도에 없는 나만의 장소(사용자별)
create table if not exists public.saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  category text not null default 'etc'
    check (category in ('food', 'cafe', 'stay', 'move', 'sight', 'etc')),
  memo text not null default '',
  address text not null default '',
  local_address text not null default '',
  region text not null default '',
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);
create index if not exists saved_places_user_idx on public.saved_places (user_id, created_at desc);
alter table public.saved_places enable row level security;
drop policy if exists "saved_places_select" on public.saved_places;
create policy "saved_places_select" on public.saved_places for select using (user_id = auth.uid());
drop policy if exists "saved_places_insert" on public.saved_places;
create policy "saved_places_insert" on public.saved_places for insert with check (user_id = auth.uid());
drop policy if exists "saved_places_update" on public.saved_places;
create policy "saved_places_update" on public.saved_places for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "saved_places_delete" on public.saved_places;
create policy "saved_places_delete" on public.saved_places for delete using (user_id = auth.uid());
grant select, insert, update, delete on public.saved_places to anon, authenticated;
alter table public.expenses add column if not exists category text not null default 'etc';
-- v6~v8에서 추가된 앱 필드 (현지어 주소·차등 정산·환율 스냅샷·포토북 대표사진)
alter table public.plans add column if not exists cover_photo_id text;
alter table public.plan_items add column if not exists local_address text not null default '';
alter table public.expenses add column if not exists split_mode text not null default 'equal';
alter table public.expenses add column if not exists exact_amounts jsonb not null default '{}'::jsonb;
alter table public.expenses add column if not exists original_amount numeric;
alter table public.expenses add column if not exists original_currency text;
alter table public.expenses add column if not exists applied_rate numeric;

-- =====================================================================
-- 접근 권한 판별 함수
-- security definer: RLS 재귀 없이 plans/plan_members 를 조회한다.
-- =====================================================================
create or replace function public.has_plan_write_access(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
           select 1 from public.plans p
           where p.id = p_plan_id and p.owner_id = auth.uid()
         )
      or exists (
           select 1 from public.plan_members m
           where m.plan_id = p_plan_id and m.user_id = auth.uid()
         );
$$;

create or replace function public.has_plan_read_access(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
           select 1 from public.plans p
           where p.id = p_plan_id
             and (p.is_public or p.owner_id = auth.uid())
         )
      or exists (
           select 1 from public.plan_members m
           where m.plan_id = p_plan_id and m.user_id = auth.uid()
         );
$$;

-- =====================================================================
-- RLS 활성화 및 정책
-- =====================================================================
alter table public.users enable row level security;
alter table public.plans enable row level security;
alter table public.plan_members enable row level security;
alter table public.plan_items enable row level security;
alter table public.expenses enable row level security;
alter table public.stash_boards enable row level security;
alter table public.stash_items enable row level security;

-- users ---------------------------------------------------------------
drop policy if exists "users_select_self" on public.users;
create policy "users_select_self" on public.users
  for select using (id = auth.uid());

drop policy if exists "users_insert_self" on public.users;
create policy "users_insert_self" on public.users
  for insert with check (id = auth.uid());

drop policy if exists "users_update_self" on public.users;
create policy "users_update_self" on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());

-- plans ---------------------------------------------------------------
drop policy if exists "plans_select_readable" on public.plans;
create policy "plans_select_readable" on public.plans
  for select using (
    is_public or owner_id = auth.uid() or public.has_plan_write_access(id)
  );

drop policy if exists "plans_insert_owner" on public.plans;
create policy "plans_insert_owner" on public.plans
  for insert with check (owner_id = auth.uid());

drop policy if exists "plans_update_writer" on public.plans;
create policy "plans_update_writer" on public.plans
  for update using (public.has_plan_write_access(id))
  with check (public.has_plan_write_access(id));

drop policy if exists "plans_delete_owner" on public.plans;
create policy "plans_delete_owner" on public.plans
  for delete using (owner_id = auth.uid());

-- plan_members --------------------------------------------------------
-- 참여자 이름·정산 정보는 일정을 편집할 수 있는 사람에게만 공개한다.
-- (공유 링크 열람자에게는 장소만 보이고 참여자 목록은 노출되지 않는다.)
drop policy if exists "plan_members_select" on public.plan_members;
create policy "plan_members_select" on public.plan_members
  for select using (public.has_plan_write_access(plan_id));

drop policy if exists "plan_members_insert" on public.plan_members;
create policy "plan_members_insert" on public.plan_members
  for insert with check (public.has_plan_write_access(plan_id));

drop policy if exists "plan_members_update" on public.plan_members;
create policy "plan_members_update" on public.plan_members
  for update using (public.has_plan_write_access(plan_id))
  with check (public.has_plan_write_access(plan_id));

drop policy if exists "plan_members_delete" on public.plan_members;
create policy "plan_members_delete" on public.plan_members
  for delete using (public.has_plan_write_access(plan_id));

-- plan_items ----------------------------------------------------------
drop policy if exists "plan_items_select" on public.plan_items;
create policy "plan_items_select" on public.plan_items
  for select using (public.has_plan_read_access(plan_id));

drop policy if exists "plan_items_insert" on public.plan_items;
create policy "plan_items_insert" on public.plan_items
  for insert with check (public.has_plan_write_access(plan_id));

drop policy if exists "plan_items_update" on public.plan_items;
create policy "plan_items_update" on public.plan_items
  for update using (public.has_plan_write_access(plan_id))
  with check (public.has_plan_write_access(plan_id));

drop policy if exists "plan_items_delete" on public.plan_items;
create policy "plan_items_delete" on public.plan_items
  for delete using (public.has_plan_write_access(plan_id));

-- expenses ------------------------------------------------------------
drop policy if exists "expenses_select" on public.expenses;
create policy "expenses_select" on public.expenses
  for select using (public.has_plan_write_access(plan_id));

drop policy if exists "expenses_insert" on public.expenses;
create policy "expenses_insert" on public.expenses
  for insert with check (public.has_plan_write_access(plan_id));

drop policy if exists "expenses_update" on public.expenses;
create policy "expenses_update" on public.expenses
  for update using (public.has_plan_write_access(plan_id))
  with check (public.has_plan_write_access(plan_id));

drop policy if exists "expenses_delete" on public.expenses;
create policy "expenses_delete" on public.expenses
  for delete using (public.has_plan_write_access(plan_id));

-- =====================================================================
-- RPC : 공유 일정 좋아요(투표) — 링크를 아는 사람이 1씩 올릴 수 있다.
-- =====================================================================
create or replace function public.like_plan_item(p_item_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan_id uuid;
  v_public boolean;
  v_likes integer;
begin
  select plan_id into v_plan_id from public.plan_items where id = p_item_id;
  if v_plan_id is null then
    raise exception 'plan item not found';
  end if;

  select is_public into v_public from public.plans where id = v_plan_id;
  if not coalesce(v_public, false) and not public.has_plan_write_access(v_plan_id) then
    raise exception 'no access to this plan';
  end if;

  update public.plan_items
     set likes = likes + 1
   where id = p_item_id
  returning likes into v_likes;

  return v_likes;
end;
$$;

revoke all on function public.like_plan_item(uuid) from public;
grant execute on function public.like_plan_item(uuid) to anon, authenticated;

-- stash_boards / stash_items -------------------------------------------
-- 내 보드와 내가 속한(초대된) 보드만 보인다. 보드 소유자만 이름·멤버를 바꾼다.
create or replace function public.has_board_access(p_board_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
           select 1 from public.stash_boards b
            where b.id = p_board_id and b.owner_id = auth.uid()
         )
      or exists (
           select 1 from public.stash_board_members m
            where m.board_id = p_board_id and m.user_id = auth.uid()
         );
$$;

-- 주의: INSERT ... RETURNING 도 SELECT 정책을 통과해야 하므로 정책 안에서 직접 판정한다.
drop policy if exists "stash_boards_select" on public.stash_boards;
create policy "stash_boards_select" on public.stash_boards
  for select using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.stash_board_members m
       where m.board_id = stash_boards.id and m.user_id = auth.uid()
    )
  );

drop policy if exists "stash_boards_insert" on public.stash_boards;
create policy "stash_boards_insert" on public.stash_boards
  for insert with check (owner_id = auth.uid());

drop policy if exists "stash_boards_update" on public.stash_boards;
create policy "stash_boards_update" on public.stash_boards
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "stash_boards_delete" on public.stash_boards;
create policy "stash_boards_delete" on public.stash_boards
  for delete using (owner_id = auth.uid());

drop policy if exists "stash_items_select" on public.stash_items;
create policy "stash_items_select" on public.stash_items
  for select using (public.has_board_access(board_id));

drop policy if exists "stash_items_insert" on public.stash_items;
create policy "stash_items_insert" on public.stash_items
  for insert with check (public.has_board_access(board_id) or user_id = auth.uid());

drop policy if exists "stash_items_update" on public.stash_items;
create policy "stash_items_update" on public.stash_items
  for update using (public.has_board_access(board_id)) with check (public.has_board_access(board_id));

drop policy if exists "stash_items_delete" on public.stash_items;
create policy "stash_items_delete" on public.stash_items
  for delete using (public.has_board_access(board_id));

-- 보드 멤버십 정책 (2026-12-04)
alter table public.stash_board_members enable row level security;

drop policy if exists "stash_board_members_select" on public.stash_board_members;
create policy "stash_board_members_select" on public.stash_board_members
  for select using (user_id = auth.uid());

drop policy if exists "stash_board_members_insert_self" on public.stash_board_members;
create policy "stash_board_members_insert_self" on public.stash_board_members
  for insert with check (user_id = auth.uid());

drop policy if exists "stash_board_members_delete_self" on public.stash_board_members;
create policy "stash_board_members_delete_self" on public.stash_board_members
  for delete using (user_id = auth.uid());

-- 초대 링크 미리보기(로그인 전) / 수락 / 나가기 — SECURITY DEFINER RPC (2026-12-04)
-- get_stash_board_by_invite(text), join_stash_board(text), leave_stash_board(uuid)
-- 전체 정의는 supabase/migrations/2026-12-04-stash-board-invite.sql 참고.

-- 던져두기 좋아요(♥ 같이 가고 싶어요)
create or replace function public.like_stash_item(p_item_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_board_id uuid;
  v_likes integer;
begin
  select board_id into v_board_id from public.stash_items where id = p_item_id;
  if v_board_id is null then
    raise exception 'stash item not found';
  end if;
  if not public.has_board_access(v_board_id) then
    raise exception 'no access to this board';
  end if;

  update public.stash_items
     set likes_count = likes_count + 1
   where id = p_item_id
  returning likes_count into v_likes;

  return v_likes;
end;
$$;

revoke all on function public.like_stash_item(uuid) from public;
grant execute on function public.like_stash_item(uuid) to anon, authenticated;

-- =====================================================================
-- RPC : 회원 탈퇴 (계정 영구 삭제)
-- auth.users 삭제 → users/plans/plan_members/plan_items/expenses CASCADE
-- =====================================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- =====================================================================
-- 참고: 공유 링크(/s/:shareSlug)는 is_public = true 인 일정만 열린다.
--       앱에서 공개를 끄면 plan_items 조회도 즉시 차단된다.
-- =====================================================================


-- =====================================================================
-- v9.1 (2026-11-30): 초대 수락 · 약속 라이브 · 첫 화면 샘플 시드 · Realtime
--   아래 파일 내용을 순서대로 적용하세요 (모두 idempotent).
--     supabase/migrations/2026-11-30-invite-accept-live-seed.sql
--   - users.starter_seeded_at / seed_starter_plans()  : 신규 사용자 첫 화면 샘플 일정 1회
--   - get_plan_by_invite() / accept_plan_invite()      : 공유 링크 미리보기 + 타인 수락(참여자 등록)
--   - set_live_status() / set_share_guest_status()     : 약속 라이브 상태를 한 사람 단위로 안전하게 갱신
--   - supabase_realtime publication(plans·plan_items·plan_members) : A↔B 실시간 동기화
-- =====================================================================
