-- =====================================================================
-- v22.0 (2026-12-04): 일정 공유 링크 슬러그를 짧은 ASCII 로 통일
--
--  - 새 일정·복제 일정은 앱이 slugifyAscii('오사카 2박 3일' → 'osaka-2n3d-9f2c')로 만든다.
--  - '링크 다시 만들기'(rotate_share_slug)도 같은 규칙을 쓰도록 p_base 를 받는다.
--    (DB 는 한글을 로마자로 옮길 수 없어 앱이 만든 ASCII 본문을 넘긴다.)
--  - 예전 한글 슬러그는 그대로 두어 이미 보낸 링크가 계속 열린다.
--  - p_base 가 없거나 ASCII 가 아니면 기존 슬러그의 ASCII 접두부, 그것도 없으면 'moaplan' 을 쓴다.
-- =====================================================================

create or replace function public.rotate_share_slug(p_plan_id uuid, p_base text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
  v_base text;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then
    raise exception 'plan not found';
  end if;
  if v_plan.owner_id <> auth.uid() then
    raise exception 'only the host can reset the invite link';
  end if;

  -- 앱이 넘긴 ASCII 본문(최대 24자)을 우선 쓰고, 없으면 기존 슬러그에서 ASCII 접두부만 남긴다.
  v_base := lower(coalesce(p_base, ''));
  v_base := regexp_replace(v_base, '[^a-z0-9-]', '', 'g');
  v_base := trim(both '-' from v_base);
  if v_base = '' then
    v_base := lower(coalesce(v_plan.share_slug, ''));
    v_base := regexp_replace(v_base, '-[a-z0-9]{4,8}$', '');
    v_base := regexp_replace(v_base, '[^a-z0-9-]', '', 'g');
    v_base := trim(both '-' from v_base);
  end if;
  if v_base = '' then
    v_base := 'moaplan';
  end if;
  v_base := left(v_base, 24);

  v_slug := v_base || '-' || substr(md5(random()::text), 1, 6);

  update public.plans set share_slug = v_slug where id = p_plan_id;
  return v_slug;
end;
$$;

revoke all on function public.rotate_share_slug(uuid, text) from public;
grant execute on function public.rotate_share_slug(uuid, text) to authenticated;

-- 예전 1-인자 호출(구버전 앱이 열려 있는 경우)도 계속 동작하게 남겨 둔다.
-- (2-인자 함수에 default 를 주면 1-인자 호출이 모호해지므로, 별도 래퍼로 둔다.)
create or replace function public.rotate_share_slug(p_plan_id uuid)
returns text
language sql
security definer
set search_path = public
as $$
  select public.rotate_share_slug(p_plan_id, null::text);
$$;

revoke all on function public.rotate_share_slug(uuid) from public;
grant execute on function public.rotate_share_slug(uuid) to authenticated;
