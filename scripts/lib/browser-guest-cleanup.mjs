/**
 * 테스트 브라우저가 남긴 익명 게스트를 지운다 (v23.37).
 *
 * 왜 필요했나 — `verify:invite`·`v2334-check` 는 REST 로 만든 계정 A·B 는 finally 에서
 * `delete_my_account` 로 지웠지만, **브라우저 화면이 스스로 만든 익명 게스트**는 그대로 남아
 * DB 에 시드 일정과 함께 쌓였다(2026-12-14 12:09~12:10 에 4개). 계정 정리 규칙은
 * "검사가 만든 계정은 검사가 지운다"이므로, 페이지의 세션 토큰으로 같은 RPC 를 호출한다.
 *
 * 사용: finally 에서 `await deleteBrowserGuests([pageA, pageB], { url, key })`
 *   - url·key 는 .env 의 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (브라우저에 이미 노출되는 공개 키)
 *   - supabase-js 가 저장한 `sb-<ref>-auth-token` 의 access_token 만 쓴다(비밀키 없음)
 */
export async function deleteBrowserGuests(pages, { url, key, log = console.log } = {}) {
  const out = [];
  if (!url || !key) return out;
  for (const page of pages.filter(Boolean)) {
    const token = await page
      .evaluate(() => {
        for (const k of Object.keys(localStorage)) {
          if (!/-auth-token$/.test(k)) continue;
          try {
            const raw = JSON.parse(localStorage.getItem(k) ?? 'null');
            const t = raw?.access_token ?? raw?.currentSession?.access_token ?? null;
            if (t) return t;
          } catch {
            /* 다음 키 */
          }
        }
        return null;
      })
      .catch(() => null);
    if (!token) {
      out.push({ deleted: false, status: 0, note: '세션 없음' });
      continue;
    }
    const res = await fetch(`${url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    const status = res?.status ?? 0;
    out.push({ deleted: status === 200 || status === 204, status });
    log(`  · 브라우저 게스트 정리: delete_my_account ${status || '(실패)'}`);
  }
  return out;
}
