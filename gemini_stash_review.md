제시해주신 코드와 아키텍처(React + Supabase + GitHub Pages 단일 페이지 앱)를 바탕으로, 모바일 환경(390x844)에서 발생할 수 있는 주요 빈틈과 버그를 4가지로 요약해 드립니다.

---

### 1. 초대 링크 포맷 불일치로 인한 무한 로딩/오류 (라우터 vs 생성기)
* **증상**: 웹 브라우저 주소창에 사용자가 `https://.../s/slug` 형태의 공유 링크로 직접 진입하거나 공유받았을 때, 초대 수락 시트가 뜨지 않고 일반 홈 화면이나 빈 페이지로 빠집니다.
* **원인**: `stashInviteUrl(slug)` 생성기는 해시 기반(`/#/stash?board=slug`)으로 링크를 만드는데, 라우터의 `fromPath`는 `/s/slug` 경로를 `share` 라우트로 처리합니다. 정작 화면(`useEffect`)은 `route.name === 'stash'`이면서 `invite` 파라미터가 있는 경우를 감지하도록 설계되어 있어 경로 해석의 접점(`route` 객체 매핑)이 어긋납니다.
* **고칠 점**: `fromPath`에서 `/s/` 경로를 처리할 때 `stash` 라우트(`{ name: 'stash', invite: slug }`)를 반환하도록 통일하거나, 두 URL 포맷(`/#/stash?board=`와 `/s/`) 중 하나로 완전히 단일화해야 합니다.

### 2. 비로그인 상태에서 초대 수락 시도 시 예외 처리 누락
* **증상**: 로그아웃 상태인 유저가 친구가 보낸 초대 링크를 눌러 미리보기를 본 뒤 '수락하기'를 누르면, UI가 멈추거나 콘솔에 `login required` 에러 토스트만 뜬 채 로그인 화면으로 유도되지 않습니다.
* **원인**: `join_stash_board` RPC 함수 내부에서는 `if (v_uid is null) raise exception 'login required';`로 차단하지만, 프론트엔드 `acceptInvite` 함수는 에러를 받아서 일반적인 에러 토스트(`Couldn't accept the invite.`)만 띄울 뿐 로그인 페이지로 리다이렉트하는 분기(guard)가 없습니다.
* **고칠 점**: `acceptInvite`의 `catch` 블록에서 에러 메시지가 `login required`이거나 세션이 없는 경우, 현재 `inviteSlug`를 세션 스토리지 등에 임시 저장(또는 로그인 후 복귀할 수 있도록)한 뒤 `navigate('/login', { replace: true })`로 유도합니다.

### 3. GitHub Pages 라우팅 특성에 따른 `navigate(..., { replace: true })` 후 상태 동기화 누락
* **증상**: 초대를 수락하고 `navigate('/stash', { replace: true })`로 이동할 때, 390x844 모바일 화면에서 주소창의 쿼리/해시(`?board=slug`)가 깔끔하게 지워지지 않거나 컴포넌트가 재마운트되면서 `inviteSlug` 상태가 남아 다시 초대 팝업이 깜빡이고 뜰 수 있습니다.
* **원인**: SPA(GitHub Pages) 환경에서 해시(`#/stash?board=slug`)를 사용할 때, 단순히 `navigate('/stash')`를 호출하면 해시 뒤의 쿼리 스트링(`?board=...`)이 라우터 파싱 로직에 잔류하여 `inviteSlug`가 다시 감지될 수 있습니다.
* **고칠 점**: `acceptInvite` 성공 직후 URL의 해시/쿼리 파라미터를 명시적으로 초기화(`window.location.hash = '/stash'`)하거나, 프론트엔드 라우터 상태에서 초대 처리가 완료된 `inviteSlug`를 `null`로 강제 리셋하는 클린업 로직을 보강합니다.

### 4. RLS(`stash_board_members_insert_self`)와 RPC 보안 컨텍스트 중복 충돌 가능성
* **증상**: 동시 접속 중인 사용자가 초대 링크를 광클(중복 탭/연타)하거나 네트워크가 불안정할 때, 가끔 `409 Conflict` 또는 RLS 위반 에러가 발생하며 수락이 실패합니다.
* **원인**: `join_stash_board`는 `SECURITY DEFINER`로 실행되어 소유자 권한으로 동작하지만, 내부에서 `insert into stash_board_members`를 수행합니다. 이때 만약 프론트엔드 로직이나 다른 컴포넌트가 동시다발적으로 클라이언트 사이드에서 직접 `stash_board_members` 테이블에 insert를 시도하면 RLS 정책(`stash_board_members_insert_self`)과 충돌할 수 있습니다.
* **고칠 점**: 클라이언트에서는 직접 `stash_board_members`를 조작하지 않고 오직 `db.joinBoard()` RPC 호출에만 의존하도록 역할을 엄격히 분리하고, SQL 함수 내부는 `on conflict (board_id, user_id) do nothing`으로 안전하게 처리되어 있으므로 클라이언트 측 중복 요청(Debounce/Loading Lock)을 철저히 막습니다.