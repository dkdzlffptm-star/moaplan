-- =====================================================================
-- 모아플랜 · 공동보관함(공동 장소 보관함) 초대 (2026-12-04)
-- 실행 방법: Supabase Dashboard > SQL Editor 에 붙여넣고 RUN (idempotent)
--
-- 문제였던 것
--  1) 초대 링크가 `https://.../stash?board=<slug>` 로 만들어져 GitHub Pages 하위 경로(/moaplan/)가
--     빠지고, 해시 라우팅(#/stash)도 아니라 404 페이지만 떴다. 앱에는 board 파라미터를 읽는 코드가 없었다.
--  2) 보드 멤버십 모델이 없었다. stash_boards.members 는 이름 문자열 배열뿐이고,
--     has_board_access()/stash_boards_select 는 소유자만 통과시켜 초대받은 B 는 보드를 볼 수 없었다.
--
-- 해결: stash_board_members 테이블 + 초대 조회/수락/나가기 SECURITY DEFINER RPC + RLS 확장.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. 보드 멤버십 테이블 (소유자도 한 행으로 기록)
-- ---------------------------------------------------------------------
create table if not exists public.stash_board_members (
  board_id uuid not null references public.stash_boards (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);

create index if not exists stash_board_members_user_idx on public.stash_board_members (user_id);

alter table public.stash_board_members enable row level security;

-- 이미 있는 보드의 소유자를 멤버로 채워 넣는다.
insert into public.stash_board_members (board_id, user_id, role)
select b.id, b.owner_id, 'owner'
  from public.stash_boards b
on conflict (board_id, user_id) do nothing;

-- ---------------------------------------------------------------------
-- 1. 접근 판정: 소유자이거나 초대를 수락한 멤버
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 2. RLS — 보드는 소유자·멤버 모두 읽고, 이름·멤버 변경은 소유자만
-- ---------------------------------------------------------------------
drop policy if exists "stash_boards_select" on public.stash_boards;
-- 주의: INSERT ... RETURNING 도 SELECT 정책을 통과해야 한다.
-- 보드 생성 직후의 새 행은 SECURITY DEFINER 함수(has_board_access)의 스냅샷에서 아직 안 보이므로
-- 정책 안에서 직접 owner_id/멤버십을 본다(예전에 이 부분 때문에 '보드를 만들지 못했어요'가 났다).
create policy "stash_boards_select" on public.stash_boards
  for select using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.stash_board_members m
       where m.board_id = stash_boards.id and m.user_id = auth.uid()
    )
  );

drop policy if exists "stash_board_members_select" on public.stash_board_members;
create policy "stash_board_members_select" on public.stash_board_members
  for select using (user_id = auth.uid());

drop policy if exists "stash_board_members_insert_self" on public.stash_board_members;
create policy "stash_board_members_insert_self" on public.stash_board_members
  for insert with check (user_id = auth.uid());

drop policy if exists "stash_board_members_delete_self" on public.stash_board_members;
create policy "stash_board_members_delete_self" on public.stash_board_members
  for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. 초대 링크 미리보기 (로그인 없이도 보드 이름·멤버·장소 수만)
-- ---------------------------------------------------------------------
create or replace function public.get_stash_board_by_invite(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_board public.stash_boards;
  v_owner text;
begin
  if p_slug is null or length(trim(p_slug)) = 0 then
    return null;
  end if;

  select * into v_board
    from public.stash_boards
   where invite_slug = trim(p_slug)
   limit 1;

  if v_board.id is null then
    return null;
  end if;

  select nullif(trim(name), '') into v_owner from public.users where id = v_board.owner_id;

  return jsonb_build_object(
    'id', v_board.id,
    'owner_id', v_board.owner_id,
    'name', v_board.name,
    'members', v_board.members,
    'is_shared', v_board.is_shared,
    'invite_slug', v_board.invite_slug,
    'created_at', v_board.created_at,
    'owner_name', coalesce(v_owner, '친구'),
    'item_count', (select count(*) from public.stash_items i where i.board_id = v_board.id)
  );
end;
$$;

revoke all on function public.get_stash_board_by_invite(text) from public;
grant execute on function public.get_stash_board_by_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. 초대 수락 — 멤버 행을 넣고 보드 members 이름 목록에 표시 이름을 더한다.
--    여러 번 눌러도 중복되지 않는다.
-- ---------------------------------------------------------------------
create or replace function public.join_stash_board(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_board public.stash_boards;
  v_name text;
  v_owner text;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  select * into v_board
    from public.stash_boards
   where invite_slug = trim(p_slug)
   limit 1;

  if v_board.id is null then
    raise exception 'invite not found';
  end if;

  select nullif(trim(name), '') into v_name from public.users where id = v_uid;
  if v_name is null or v_name = '나' then
    v_name := '친구-' || substr(v_uid::text, 1, 4);
  end if;

  if v_board.owner_id <> v_uid then
    insert into public.stash_board_members (board_id, user_id, role)
    values (v_board.id, v_uid, 'member')
    on conflict (board_id, user_id) do nothing;

    update public.stash_boards
       set members = case
                       when v_name = any (members) then members
                       else array_append(members, v_name)
                     end,
           is_shared = true
     where id = v_board.id
     returning * into v_board;
  end if;

  select nullif(trim(name), '') into v_owner from public.users where id = v_board.owner_id;

  return jsonb_build_object(
    'id', v_board.id,
    'owner_id', v_board.owner_id,
    'name', v_board.name,
    'members', v_board.members,
    'is_shared', v_board.is_shared,
    'invite_slug', v_board.invite_slug,
    'created_at', v_board.created_at,
    'owner_name', coalesce(v_owner, '친구'),
    'item_count', (select count(*) from public.stash_items i where i.board_id = v_board.id)
  );
end;
$$;

revoke all on function public.join_stash_board(text) from public;
grant execute on function public.join_stash_board(text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. 보드 나가기 (초대받은 멤버만)
-- ---------------------------------------------------------------------
create or replace function public.leave_stash_board(p_board_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_board public.stash_boards;
  v_name text;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  select * into v_board from public.stash_boards where id = p_board_id;
  if v_board.id is null then
    raise exception 'board not found';
  end if;
  if v_board.owner_id = v_uid then
    raise exception 'owner cannot leave';
  end if;

  delete from public.stash_board_members
   where board_id = p_board_id and user_id = v_uid;

  select nullif(trim(name), '') into v_name from public.users where id = v_uid;
  if v_name is not null then
    update public.stash_boards
       set members = array_remove(members, v_name)
     where id = p_board_id;
  end if;
end;
$$;

revoke all on function public.leave_stash_board(uuid) from public;
grant execute on function public.leave_stash_board(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Realtime — 보드에 장소가 담기거나 멤버가 늘면 상대 화면에 바로 반영
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stash_boards'
  ) then
    execute 'alter publication supabase_realtime add table public.stash_boards';
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stash_items'
  ) then
    execute 'alter publication supabase_realtime add table public.stash_items';
  end if;
end $$;
