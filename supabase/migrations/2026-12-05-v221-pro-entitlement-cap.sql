-- v22.1 후속 · 여행 패스 권한 요청을 기간 상한으로 제한
--
-- 배경(제미나이 유료 감사 P0): set_my_pro 는 로그인 사용자면 누구나 호출할 수 있어,
-- 콘솔에서 10년짜리 종료 시각을 넣어 무료로 PRO 를 얻을 수 있었다. 실제 결제 검증은
-- RevenueCat/Play Billing 이 붙을 때 서버가 하게 되지만, 그 전이라도 상품 정의
-- (체험 7일 · 패스 30일)를 넘는 요청은 서버에서 잘라 둔다.

create or replace function public.set_my_pro(p_until timestamptz, p_kind text default 'trial')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text := case when coalesce(p_kind, '') = 'pass' then 'pass' else 'trial' end;
  v_max_days int := case when coalesce(p_kind, '') = 'pass' then 31 else 7 end;
  v_until timestamptz := least(coalesce(p_until, now()), now() + make_interval(days => v_max_days));
  v_row public.users;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  if p_until is null then
    update public.users set pro_until = null, pro_kind = null where id = v_uid;
  elsif v_until > now() then
    update public.users
       set pro_until = greatest(coalesce(pro_until, v_until), v_until),
           pro_kind = case
                        when pro_until is not null and pro_until > v_until then coalesce(pro_kind, 'trial')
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
