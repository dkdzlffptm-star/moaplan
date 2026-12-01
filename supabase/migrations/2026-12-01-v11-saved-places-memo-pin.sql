-- v11: 나만의 장소 저장(saved_places) + 지도 메모 핀(memo_pin)
-- 1) 지도에 없는 나만의 장소(카페·맛집·숙소 등)를 사용자별로 저장한다.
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

create index if not exists saved_places_user_idx
  on public.saved_places (user_id, created_at desc);

alter table public.saved_places enable row level security;

drop policy if exists "saved_places_select" on public.saved_places;
create policy "saved_places_select" on public.saved_places
  for select using (user_id = auth.uid());

drop policy if exists "saved_places_insert" on public.saved_places;
create policy "saved_places_insert" on public.saved_places
  for insert with check (user_id = auth.uid());

drop policy if exists "saved_places_update" on public.saved_places;
create policy "saved_places_update" on public.saved_places
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "saved_places_delete" on public.saved_places;
create policy "saved_places_delete" on public.saved_places
  for delete using (user_id = auth.uid());

grant select, insert, update, delete on public.saved_places to anon, authenticated;

-- 2) 상호가 없는 위치도 '메모 핀' 일정으로 구분해 저장한다.
alter table public.plan_items add column if not exists memo_pin boolean not null default false;
