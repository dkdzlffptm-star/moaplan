-- v22.1 (0.7.1) · 여행 패스 권한을 계정에 붙인다 (기기 변경·재설치 복원)
--
-- 배경(2026-12-05 정밀 감사):
--   지금까지 PRO 여부는 브라우저 localStorage 키 하나(`moaplan.pro.v1`)로만 판단했다.
--   그래서 4,900원 여행 패스를 켜도 ① 폰을 바꾸거나 앱을 지우면 권한이 사라지고
--   ② 시크릿 창에서는 무료가 되고 ③ '7일 체험·30일 패스' 기간이 실제로 끝나지 않았다.
--   유료 상품으로 팔 수 없는 구조라, 종료 시각을 계정(users)에 함께 저장하고
--   로그인할 때 기기보다 긴 권한이 있으면 복원하도록 한다(결제 연동 전 단계).
--
--   · 클라이언트는 체험/패스를 켤 때 set_my_pro(종료시각, 종류)를 호출한다.
--   · 로그인 시 my_profile 이 pro_until/pro_kind 를 함께 돌려주고, 앱이 복원한다.
--   · 실제 결제(RevenueCat/Play)가 붙으면 서버가 이 값을 쓰도록 바꾸면 된다.

alter table public.users add column if not exists pro_until timestamptz;
alter table public.users add column if not exists pro_kind text;

create or replace function public.my_profile()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.users;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  select * into v_row from public.users where id = v_uid;
  if v_row.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'handle', v_row.handle,
    'email', coalesce(v_row.email, ''),
    'needs_setup', v_row.handle is null or v_row.handle_set_at is null,
    'pro_until', v_row.pro_until,
    'pro_kind', v_row.pro_kind
  );
end;
$$;

revoke all on function public.my_profile() from public;
grant execute on function public.my_profile() to authenticated;

-- 기기에서 켠 권한을 계정에 저장한다. 이미 더 긴 권한이 있으면 줄이지 않는다.
-- p_until = null 이면 지운다(체험 끄기).
create or replace function public.set_my_pro(p_until timestamptz, p_kind text default 'trial')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := case when coalesce(p_kind, '') = 'pass' then 'pass' else 'trial' end;
  v_row public.users;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  if p_until is null then
    update public.users set pro_until = null, pro_kind = null where id = v_uid;
  else
    update public.users
       set pro_until = greatest(coalesce(pro_until, p_until), p_until),
           pro_kind = case
                        when pro_until is not null and pro_until > p_until then coalesce(pro_kind, 'trial')
                        else v_kind
                      end
     where id = v_uid;
  end if;

  select * into v_row from public.users where id = v_uid;
  return jsonb_build_object('pro_until', v_row.pro_until, 'pro_kind', v_row.pro_kind);
end;
$$;

revoke all on function public.set_my_pro(timestamptz, text) from public;
grant execute on function public.set_my_pro(timestamptz, text) to authenticated;
