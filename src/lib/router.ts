export type Route =
  | { name: 'home' }
  | { name: 'plan'; id: string }
  | { name: 'share'; slug: string }
  | { name: 'me' }
  | { name: 'stash'; invite?: string; to?: string; day?: number }
  | { name: 'explore' }
  | { name: 'login' }
  | { name: 'legal'; doc: 'privacy' | 'terms' }
  | { name: 'account-deletion' };

/**
 * GitHub Pages 처럼 하위 경로(/moaplan/)에 배포되면 Vite 의 BASE_URL 이 '/moaplan/' 이 된다.
 * 라우터는 이 접두사를 떼고 나서 경로를 해석하고, 이동할 때는 접두사 + 해시 경로로 다시 만든다.
 *
 * 해시 경로를 쓰는 이유: GitHub Pages 는 없는 경로에 404 상태의 404.html 을 돌려주기 때문에
 * 경로형 URL 은 새로고침마다 404 가 한 번씩 찍힌다. 해시(#/plan/xxx)는 항상 200 으로
 * index.html 을 받고, 카카오톡 등 링크 미리보기도 정상 동작한다.
 * 경로형 URL(/moaplan/plan/xxx)도 dist/404.html 폴백으로 그대로 열린다.
 */
const BASE = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

function stripBase(pathname: string): string {
  if (BASE && (pathname === BASE || pathname.startsWith(`${BASE}/`))) {
    return pathname.slice(BASE.length) || '/';
  }
  return pathname;
}

function withBase(path: string): string {
  if (!BASE) return path;
  return path === '/' ? `${BASE}/` : `${BASE}${path}`;
}

/** 앱 내부 경로 → 실제 브라우저 URL(경로 + 해시). */
function toBrowserUrl(inner: string, search = '', hash = ''): string {
  if (inner === '/' || inner === '') return `${withBase('/')}${search}${hash}`;
  return `${withBase('/')}#${inner}${search}${hash}`;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // 카톡·문자에서 잘린 링크(`#/s/%E0%A4%A`)는 URIError 로 앱 전체를 하얗게 만들 수 있다.
    // 해독할 수 없으면 받은 글자를 그대로 써서 '일정을 찾을 수 없어요' 안내로 넘긴다(v23.7).
    return value;
  }
}

function fromPath(path: string, params: URLSearchParams = new URLSearchParams()): Route {
  if (path.startsWith('/s/')) {
    const slug = path.slice(3).split('/')[0];
    if (slug) return { name: 'share', slug: safeDecode(slug) };
  }
  if (path.startsWith('/plan/')) {
    const id = path.slice(6).split('/')[0];
    if (id) return { name: 'plan', id: safeDecode(id) };
  }
  if (path === '/me') return { name: 'me' };
  if (path === '/stash') {
    const board = (params.get('board') || '').trim();
    // to=일정 id — 일정 화면에서 '보관함에서 담기'로 들어온 경우(v23.25)
    const to = (params.get('to') || '').trim();
    const dayRaw = Number(params.get('day') || '');
    return {
      name: 'stash',
      invite: board || undefined,
      to: to || undefined,
      day: Number.isFinite(dayRaw) && dayRaw >= 1 ? Math.floor(dayRaw) : undefined,
    };
  }
  if (path === '/explore') return { name: 'explore' };
  if (path === '/login') return { name: 'login' };
  if (path === '/privacy') return { name: 'legal', doc: 'privacy' };
  if (path === '/terms') return { name: 'legal', doc: 'terms' };
  if (path === '/account-deletion' || path === '/delete-account') return { name: 'account-deletion' };
  return { name: 'home' };
}

export function parseLocation(): Route {
  const path = stripBase(window.location.pathname).replace(/\/+$/, '') || '/';
  const search = new URLSearchParams(window.location.search);
  if (path !== '/') return fromPath(path, search);
  // 서브패스 루트에서도 해시 경로(#/plan/xxx, #/stash?board=xxx)를 그대로 받아 준다.
  const hash = window.location.hash.replace(/^#/, '');
  if (hash.startsWith('/')) {
    const [hashPath, hashQuery = ''] = hash.split('?');
    return fromPath(hashPath.replace(/\/+$/, '') || '/', new URLSearchParams(hashQuery));
  }
  return { name: 'home' };
}

export function currentUrl(): string {
  return `${window.location.origin}${withBase('/')}`;
}

export function routePath(route: Route): string {
  switch (route.name) {
    case 'share':
      return `/s/${route.slug}`;
    case 'plan':
      return `/plan/${route.id}`;
    case 'me':
      return '/me';
    case 'stash':
      return '/stash';
    case 'explore':
      return '/explore';
    case 'login':
      return '/login';
    case 'legal':
      return route.doc === 'privacy' ? '/privacy' : '/terms';
    case 'account-deletion':
      return '/account-deletion';
    default:
      return '/';
  }
}

export function navigate(to: string, options: { replace?: boolean } = {}) {
  const target = new URL(to, window.location.origin);
  const next = toBrowserUrl(target.pathname, target.search, target.hash);
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== next) {
    if (options.replace) window.history.replaceState({}, '', next);
    else window.history.pushState({}, '', next);
    window.dispatchEvent(new Event('moaplan:navigate'));
  }
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

/**
 * 공유 링크. `payload`(데모 모드의 일정 스냅샷)가 있으면 검색 파라미터 `?d=` 로 함께 보낸다.
 * 예) https://.../moaplan/?d=1z... #/s/osaka-2n3d
 */
export function shareUrl(slug: string, payload?: string): string {
  const base = `${window.location.origin}${withBase('/')}`;
  const search = payload ? `?d=${encodeURIComponent(payload)}` : '';
  return `${base}${search}#/s/${encodeURIComponent(slug)}`;
}

/**
 * 공동보관함 초대 링크.
 * GitHub Pages 하위 경로(/moaplan/)와 해시 라우팅을 그대로 지켜야 링크가 열린다.
 * 예) https://dkdzlffptm-star.github.io/moaplan/#/stash?board=jeju-9f2c
 */
export function stashInviteUrl(slug: string): string {
  const base = `${window.location.origin}${withBase('/')}`;
  return `${base}#/stash?board=${encodeURIComponent(slug)}`;
}

/** 현재 주소에 담겨 온 공유 스냅샷 코드 (없으면 null). */
export function sharePayloadCode(): string | null {
  const code = new URLSearchParams(window.location.search).get('d');
  return code && code.trim() ? code.trim() : null;
}
