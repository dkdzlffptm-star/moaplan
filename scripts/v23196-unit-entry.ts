/**
 * v23.204 단위 검증 — 모아플랜 디자인·UI 개편 63탄(토요 컨설팅 Q1·Q3·Q2 · 무료·웹 · 목표 9.5).
 *   ① Q1 Google linkIdentity 복귀 피드백 — classifyOAuthReturn 8케이스(충돌/취소/실패/없음 · 대소문자·공백) ·
 *      markLinkIntent/readLinkIntent/clearLinkIntent(60초 만료) · App.tsx 가 주소 정리 전에 분류·토스트 ·
 *      SettingsScreen·GuestSaveSheet 가 linkGoogle 직전 표식을 남기고 catch 에서 지운다.
 *   ② Q3 백업 JSON 민감정보 경고 — 마이 exportBackup · 05 runBackup 토스트 꼬리 문구 + duration 5200 ·
 *      05 '자세히 보기' 안 한 문장(카드 본문 새 줄 없음).
 *   ③ Q2 홈 로드 오류 상태 — loadError · home-load-error/home-load-retry/home-offline-strip ·
 *      catch 가 setPlans([]) 만 하지 않고 loadError 를 켠다 · online/offline 구독 · home-empty 게이트.
 *   ④ 보너스 정산 리포트 '전' → '송금 전'(잘림 아님·축약 정리 · SplitTab 과 통일).
 *   ⑤ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록 · 단위 20라운드 2차(1,900 · 0x20a2) / A10 32라운드 2차(180 · 0x32a2).
 *
 *   npm run verify:v23196:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import {
  LINK_INTENT_KEY,
  classifyOAuthReturn,
  clearLinkIntent,
  markLinkIntent,
  readLinkIntent,
} from '../src/lib/authErrors';

const store = new Map<string, string>();
try {
  (globalThis as any).sessionStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  };
  (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
} catch {
  /* ignore */
}

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① Q1 classifyOAuthReturn — 충돌/취소/실패/없음 8케이스(대소문자·공백 포함)', () => {
  const conflict = [
    { error: 'identity_already_exists' },
    { error: 'server_error', error_code: 'identity_already_exists', error_description: 'Identity is already linked to another user' },
    { error: 'email_exists', error_code: 'email_exists', error_description: 'A user with this email address has already been registered' },
    { error: '  User_Already_Exists ', error_description: '  already linked  ' },
  ];
  for (const p of conflict) ok(classifyOAuthReturn(p) === 'conflict', `충돌 판정 실패: ${JSON.stringify(p)} → ${classifyOAuthReturn(p)}`);
  ok(classifyOAuthReturn({ error: 'access_denied', error_description: 'User denied access' }) === 'cancelled', 'access_denied → cancelled 아님');
  ok(classifyOAuthReturn({ error: 'server_error', error_description: 'The user cancelled the flow' }) === 'cancelled', 'cancelled 문구 → cancelled 아님');
  ok(classifyOAuthReturn({ error: 'server_error', error_description: 'Something went wrong (500)' }) === 'failed', '그 밖 오류 → failed 아님');
  ok(classifyOAuthReturn({ error: '', error_code: '', error_description: '   ' }) === null, '빈 파라미터 → null 아님');
  ok(classifyOAuthReturn({}) === null, '파라미터 없음 → null 아님');
  return '충돌 4 · 취소 2 · 실패 1 · 없음 2 = 9케이스 통과';
});

check("① Q1 linkIntent 표식 — 60초 만료 · mark/read/clear", () => {
  store.clear();
  ok(readLinkIntent(1000) === null, '표식 없을 때 null 아님');
  markLinkIntent('google', 1000);
  ok(JSON.parse(store.get(LINK_INTENT_KEY) ?? '{}').provider === 'google', '저장된 provider 가 google 이 아니다');
  ok(readLinkIntent(1000 + 59_000) === 'google', '59초 안에 만료됐다');
  ok(readLinkIntent(1000 + 60_001) === null, '60초 넘었는데 살아 있다');
  ok(!store.has(LINK_INTENT_KEY), '만료 표식을 지우지 않았다');
  markLinkIntent('google', 2000);
  clearLinkIntent();
  ok(readLinkIntent(2000) === null && !store.has(LINK_INTENT_KEY), 'clearLinkIntent 가 지우지 않았다');
  store.set(LINK_INTENT_KEY, '{broken');
  ok(readLinkIntent(3000) === null, '손상 표식이 null 이 아니다');
  return '60초 TTL 만료 삭제 · clear · 손상 처리 통과';
});

check('① Q1 App.tsx — 주소 정리 전에 분류·토스트(충돌 7초 · 취소 · 실패 · 성공 4초) · SettingsScreen·GuestSaveSheet 표식', () => {
  const app = code('src/App.tsx');
  const idxOauth = app.indexOf('classifyOAuthReturn({');
  const idxReplace = app.indexOf('window.history.replaceState(');
  ok(idxOauth > 0 && idxReplace > idxOauth, '분류가 replaceState 뒤에 있다');
  ok(app.includes("'이미 다른 계정에 연결된 Google 계정이에요 — 이 일정은 이 기기에 그대로 남아 있어요. 그 Google 계정으로 로그인하거나, 백업 파일로 옮겨 주세요'"), '충돌 문구가 없다');
  ok(app.includes("{ duration: 7000 }"), '충돌 토스트 7초가 없다');
  ok(app.includes("'Google 연결을 취소했어요 — 지금 일정은 이 기기에 그대로 있어요'"), '취소 문구가 없다');
  ok(app.includes("'Google 연결을 마치지 못했어요 — 잠시 후 다시 시도해 주세요'"), '실패 문구가 없다');
  ok(app.includes("'Google 계정과 연결 완료 — 지금 일정 그대로 이어져요'"), '성공 문구가 없다');
  ok(app.includes("{ duration: 4000 }"), '성공 토스트 4초가 없다');
  ok(app.includes("found.provider === 'google' && !found.is_guest"), '성공 조건이 없다');
  ok(app.includes('const linkIntent = readLinkIntent();') && app.includes('clearLinkIntent();'), '표식 읽기/지우기가 없다');
  for (const f of ['src/components/SettingsScreen.tsx', 'src/components/GuestSaveSheet.tsx']) {
    const c = code(f);
    ok(c.includes("markLinkIntent('google');"), `${f} 에 markLinkIntent 가 없다`);
    const iMark = c.indexOf("markLinkIntent('google');");
    const iLink = c.indexOf('await db.linkGoogle?.();');
    ok(iLink > iMark && iMark > 0, `${f} 표식이 linkGoogle 호출 뒤에 있다`);
    ok(c.includes('clearLinkIntent();'), `${f} catch 에 clearLinkIntent 가 없다`);
  }
  return '분류→토스트→주소 정리 순서 · 문구 4종 · 두 화면 표식 통과';
});

/* ② */
check('② Q3 백업 토스트 꼬리 — 마이 exportBackup · 05 runBackup · duration 5200 · EN 동일', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const ko = "tr(' · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요', \" · contains door codes and booking numbers — don't share it\")";
  /* v23.204 ① 계약 갱신 — 마이 exportBackup 은 2줄 인라인 띠의 둘째 줄(warnLine)로 경고를 적는다. 05 는 종전 그대로. */
  const koMe = "tr('숙소 비번·예약번호 포함 — 남에게 보내지 마세요', \"Contains door codes and booking numbers — don't share\")";
  ok(ss.includes(koMe), '마이 exportBackup 경고 줄이 없다');
  ok(gs.includes(ko), '05 runBackup 토스트 꼬리가 없다');
  ok(ss.includes('window.setTimeout(() => setBackupNotice(null), 5200)'), '마이 인라인 알림 5200ms 자동 숨김이 없다');
  ok((gs.match(/\{ duration: 5200 \}/g) ?? []).length >= 1, '05 토스트 duration 5200 이 없다');
  ok(ss.indexOf(koMe) > ss.indexOf('thirdBackupNote'), '마이 경고 줄이 thirdBackupNote 뒤에 있다');
  return '두 경로 경고 꼬리 + 5200ms 통과';
});

check("② Q3 05 자세히 보기 — '지금 해 두면 안전해요' 안에 한 문장 · 카드 본문 새 줄 없음", () => {
  const gs = read('src/components/GuestSaveSheet.tsx');
  ok(gs.includes('이 파일에는 숙소 비밀번호·예약번호도 들어 있으니 다른 사람에게 보내지 마세요.'), '한국어 문장이 없다');
  ok(gs.includes("It also contains door codes and booking numbers, so don't send it to anyone else."), '영어 문장이 없다');
  const iKeep = gs.indexOf("tr('지금 해 두면 안전해요', 'Safe to do now')");
  const iWarn = gs.indexOf('이 파일에는 숙소 비밀번호·예약번호도 들어 있으니 다른 사람에게 보내지 마세요.');
  const iDetails = gs.indexOf('data-testid="guest-sheet-more"');
  ok(iDetails > 0 && iKeep > iDetails && iWarn > iKeep, `문장이 자세히 보기(안전 안내) 안에 있지 않다 (${iDetails}/${iKeep}/${iWarn})`);
  /* 카드 본문(자세히 보기 앞)에는 상세 문장이 없어야 한다 — 390/360 시트 높이 유지. */
  const beforeDetails = gs.slice(0, iDetails);
  ok(!beforeDetails.includes('이 파일에는 숙소 비밀번호'), '카드 본문(자세히 보기 밖)에 상세 문장이 들어갔다');
  return '자세히 보기 안 문장 · 본문 새 줄 0';
});

/* ③ */
check('③ Q2 HomeScreen — loadError · 오류 카드·재시도·오프라인 띠 · online/offline 자동 복구 · home-empty 게이트', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes('const [loadError, setLoadError] = useState(false);'), 'loadError 상태가 없다');
  ok(hs.includes('data-testid="home-load-error"') && hs.includes('role="alert"'), '오류 카드가 없다');
  ok(hs.includes('data-testid="home-load-retry"') && hs.includes("tr('다시 불러오기', 'Try again')"), '재시도 버튼이 없다');
  ok(hs.includes('일정이 지워진 게 아니에요 — 잠시 연결이 끊겼거나 서버가 느린 걸 수 있어요'), '오류 본문 문구가 없다');
  ok(hs.includes('일정을 불러오지 못했어요'), '오류 제목이 없다');
  ok(hs.includes('지금은 오프라인 — 저장해 둔 오프라인 팩은 아래에서 열 수 있어요'), '오프라인 안내 줄이 없다');
  ok(hs.includes('data-testid="home-offline-strip"') && hs.includes('오프라인 · 저장된 사본만 볼 수 있어요'), '오프라인 띠가 없다');
  ok(hs.includes("addEventListener('online'") && hs.includes("addEventListener('offline'"), 'online/offline 구독이 없다');
  ok(hs.includes('인터넷이 연결돼 최신으로 다시 불러왔어요'), '자동 복구 토스트 문구가 없다');
  /* catch 는 setPlans([]) 와 함께 loadError(true) 를 켠다 */
  const plansEmptyIdx = hs.indexOf('setPlans([]);');
  ok(plansEmptyIdx > 0 && /setLoadError\(true\)/.test(hs.slice(plansEmptyIdx, plansEmptyIdx + 120)), 'catch 에서 loadError 를 켜지 않는다');
  /* home-empty 는 loadError 가 아닐 때만 */
  ok(hs.includes('{!loadError && plans !== null && visible.length === 0 && ('), 'home-empty 게이트가 없다');
  ok(hs.includes('{!loadError && !hasAnyPlan && ('), '첫 일정 시작 카드 게이트가 없다');
  return '오류 카드·재시도·오프라인 띠·자동 복구·게이트 통과';
});

/* ④ */
check("④ 보너스 정산 리포트 — '전' 축약 → '송금 전'(SplitTab 통일) · '완료' 유지", () => {
  const sr = code('src/components/plan/SettlementReportSheet.tsx');
  ok(sr.includes("tr('송금 전', 'Due')"), "'송금 전' 라벨이 없다");
  ok(sr.includes("tr('완료', 'Sent')"), "'완료' 라벨이 바뀌었다");
  ok(!/tr\('전', 'Due'\)/.test(sr), "옛 '전' 라벨이 남았다");
  return "'송금 전' 통일 · 축약 제거";
});

/* ⑤ */
check('⑤ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록 · 새 라운드 표본', () => {
  ok(APP_VERSION === '0.8.204' && BUILD_TAG === 'v23.204' && APP_VERSION_LABEL === '0.8.204 (v23.204)' && SW_CACHE_VERSION === 'moaplan-v23.204', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.204', 'package.json 버전');
  ok(pkg.scripts['verify:v23196:unit'] && pkg.scripts['verify:v23196'] && pkg.scripts['v23196-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.204'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b2-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.seed === 0x20a2 && new Set(r20.ids).size === 1900, `round20b2 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set(JSON.parse(read('qa-results/round20b1-ids.json')).ids);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b2 가 1차 표본과 겹친다');
  const r32 = JSON.parse(read('qa-results/a10-r32b2-ids.json'));
  ok(r32.size === 180 && r32.round === 32 && r32.seed === 0x32a2 && new Set(r32.ids).size === 180, `a10-r32b2 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  const prev32 = new Set(JSON.parse(read('qa-results/a10-r32b1-ids.json')).ids);
  ok(r32.ids.every((id: string) => !prev32.has(id)), 'a10-r32b2 가 1차 표본과 겹친다');
  return '0.8.204 (v23.204) · SW moaplan-v23.204 · round20b2 1,900(0x20a2) · a10-r32b2 180(0x32a2)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.204 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
