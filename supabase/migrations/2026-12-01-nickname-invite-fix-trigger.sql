-- =====================================================================
-- 모아플랜 v9.4.1 · 신규 가입 트리거가 고유 닉네임 UNIQUE 인덱스와 충돌하던 문제 수정
--
-- 증상: 닉네임 UNIQUE 인덱스(users_nickname_lower_uidx) 적용 후, 이름이 같은 신규 사용자가
--       가입하면 handle_new_user 트리거가 '나' 를 그대로 넣어 duplicate key 로 500(auth/v1/signup 실패).
--       → 로그인 없이 둘러보기(익명 로그인) 자체가 막혔다.
--
-- 수정: 트리거가 겹치지 않는 기본 닉네임을 만들어 넣는다(예: '나', '나 2', '나 3' …).
--       경합이 나도 unique_violation 을 잡아 한 번 더 시도한다.
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text;
  v_name text;
  v_try int := 1;
  v_attempt int := 0;
begin
  v_base := coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'nickname', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    '나'
  );
  v_base := left(btrim(v_base), 20);
  v_name := v_base;

  loop
    v_attempt := v_attempt + 1;
    begin
      insert into public.users (id, name, email)
      values (new.id, v_name, new.email)
      on conflict (id) do nothing;
      return new;
    exception when unique_violation then
      -- 닉네임이 겹쳤다 → 뒤에 번호를 붙여 다시 시도한다.
      v_try := v_try + 1;
      v_name := left(v_base, 15) || ' ' || v_try;
      if v_attempt >= 40 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

-- 같은 이름의 기존 사용자가 있어도 대비: public.users 의 기본값도 겹치지 않는 값으로 둔다.
alter table public.users alter column name set default '나';
