-- 일정 항목별 한 줄 코멘트 (IMP-08) — 제미나이 코드 초안을 이 저장소 규칙(public. 스키마·has_plan_write_access)에 맞춰 반영.
-- 장소 카드의 💬 N 뱃지 → 경량 시트에서 동행이 140자 이내 한 줄 의견을 남긴다.

create table if not exists public.plan_item_comments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  item_id uuid not null references public.plan_items (id) on delete cascade,
  user_id uuid not null,
  author_name text not null default '나',
  body text not null check (char_length(body) between 1 and 140),
  created_at timestamptz not null default now()
);

create index if not exists plan_item_comments_item_created_idx
  on public.plan_item_comments (item_id, created_at);

alter table public.plan_item_comments enable row level security;

-- 일정을 볼 수 있는 사람(주최자·멤버)은 코멘트를 읽는다.
drop policy if exists plan_item_comments_select on public.plan_item_comments;
create policy plan_item_comments_select on public.plan_item_comments
  for select using (
    public.has_plan_write_access(plan_id)
    or exists (
      select 1 from public.plan_members pm
      where pm.plan_id = plan_item_comments.plan_id and pm.user_id = auth.uid()
    )
  );

-- 본인 이름으로, 쓰기 권한이 있는 일정에만 등록한다.
drop policy if exists plan_item_comments_insert on public.plan_item_comments;
create policy plan_item_comments_insert on public.plan_item_comments
  for insert with check (user_id = auth.uid() and public.has_plan_write_access(plan_id));

-- 내가 쓴 코멘트만 지운다.
drop policy if exists plan_item_comments_delete on public.plan_item_comments;
create policy plan_item_comments_delete on public.plan_item_comments
  for delete using (user_id = auth.uid());

grant select, insert, delete on table public.plan_item_comments to authenticated;
