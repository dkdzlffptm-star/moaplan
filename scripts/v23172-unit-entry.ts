/**
 * v23.188 단위 검증 — 디자인·UI 개편 40탄 (무료·웹 범위 · 정기 회차).
 *   ① 06a 구분선 줄바꿈 — '카카오는 새 계정이에요'를 nowrap 한 조각으로(390 어색한 '새 / 계정이에요' 해소 · 읽히는 문장 동일)
 *      + 펼침 배너 버튼 '2 로그인(Google 유지 · 카카오 새 계정)'으로 구분선과 정합.
 *   ② 05h 슬림 띠 — 예보 범위 밖에서도 '현재' 표기(12px · compactWeatherNow) + 밤(현지 is_day=0) 아이콘 전환
 *      (Open-Meteo current=...,is_day · 0/1→🌙 · 2→☁️ · 이슬비/소나기→🌧️) + 360 여백(간격 촘촘 · ≤380 시계 아이콘 숨김).
 *   ③ 05b — '계속 무료' 목록에 투표·준비물(라이브·공유·투표·준비물·지도·N빵 정산 · tracking -0.02em)
 *      + 공정 사용 고지(pro-fair-use) + 이용약관·개인정보·고객센터 직링크(pro-legal-links · LegalModal)
 *      + 펼친 뒤 '아래로 더 내려가요 ▾'(pro-scroll-more).
 *   ④ 목적지 접두어 정규화 — planDestinationLabel('일본 오사카') → '오사카' (KO) · EN 은 'Osaka, Japan' 그대로.
 *   ⑤ 버전 0.8.188 (v23.188) · SW moaplan-v23.188 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23172:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { setLang } from '../src/lib/i18n';
import { planDestinationLabel } from '../src/lib/timezone';
import { nightWeatherEmoji, parseOpenMeteo } from '../src/lib/weather';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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
check("① 06a 구분선 줄바꿈(카카오는 새 계정이에요 nowrap) + 펼침 배너 '2 로그인(Google 유지 · 카카오 새 계정)' 정합", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("{tr('또는 · Google은 지금 일정 그대로 이어져요', 'or · Google keeps your plans here')}"), '06a 구분선 첫 조각이 바뀌었다');
  ok(ss.includes("<span className=\"whitespace-nowrap\">{tr('카카오는 새 계정이에요', 'Kakao starts a new account')}</span>"), "06a '카카오는 새 계정이에요' nowrap 조각이 없다");
  ok(ss.includes("<span aria-hidden=\"true\" className=\"text-ink-faint\">·</span>{' '}"), '06a 구분선 가운뎃점 조각이 없다');
  ok(!ss.includes("tr('또는 · Google은 지금 일정 그대로 이어져요 · 카카오는 새 계정이에요'"), '옛 한 문장 06a 구분선이 남았다');
  ok(ss.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), '펼침 배너 버튼 문구가 구분선과 정합되지 않았다');
  ok(!ss.includes('2 로그인(Google·카카오)'), "옛 '2 로그인(Google·카카오)' 문구가 남았다");
  return "구분선 = 두 조각(마지막 nowrap) · 배너 = '2 로그인(Google 유지 · 카카오 새 계정)'";
});

/* ② */
check("② 05h 슬림 띠 — 범위 밖에도 '현재' 표기 · 밤 아이콘(is_day=0 → 🌙/☁️/🌧️) · 360 여백(간격·≤380 시계 숨김)", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  const compactAt = tb.indexOf('data-compact="1"');
  ok(compactAt > 0, '슬림 띠가 없다');
  const compactBlock = tb.slice(compactAt);
  ok(compactBlock.includes('{compactWeatherNow && ('), "슬림 띠 '현재' 표기가 예보 범위 밖에서 숨겨진다(!outOfForecastNote 가 남았다)");
  ok(!compactBlock.includes('compactWeatherNow && !outOfForecastNote'), '옛 현재 조건이 남았다');
  ok(compactBlock.includes('text-[12px] font-bold leading-4 text-ink-faint') && compactBlock.includes('data-testid="travelbar-weather-now"'), "'현재' 표기 스타일이 다르다");
  ok(compactBlock.includes('data-testid="travelbar-row"') && /data-testid="travelbar-row"/.test(compactBlock), 'travelbar-row 가 없다');
  ok(tb.includes('className="flex min-w-0 flex-1 items-center gap-x-0.5 whitespace-nowrap text-[12px] leading-4" data-testid="travelbar-row"'), '슬림 띠 row 간격이 다르다');
  ok(tb.includes('<Clock size={11} className="shrink-0 text-brand max-[380px]:hidden" />'), '≤380 시계 아이콘 숨김이 없다');
  ok(tb.includes('className="mx-4 mb-1 flex items-center overflow-hidden rounded-[14px] border border-[#E9EDF2] bg-white px-1.5 py-1 shadow-card max-[380px]:px-0.5"'), '슬림 띠 컨테이너 패딩이 다르다');
  ok(tb.includes('data-testid="travelbar-weather-emoji"') && tb.includes('className={`shrink-0 text-[12px] leading-none ${weather.night ?'), '슬림 띠 이모지 크기가 다르다');
  const w = code('src/lib/weather.ts');
  ok(w.includes("'&current=temperature_2m,weather_code,is_day'"), 'Open-Meteo current 에 is_day 가 없다');
  ok(w.includes('export function nightWeatherEmoji(code: number, dayEmoji: string): string'), 'nightWeatherEmoji 가 없다');
  ok(nightWeatherEmoji(0, '☀️') === '🌙' && nightWeatherEmoji(1, '🌤️') === '🌙' && nightWeatherEmoji(2, '⛅') === '🌙' && nightWeatherEmoji(80, '🌦️') === '🌧️' && nightWeatherEmoji(3, '☁️') === '☁️' && nightWeatherEmoji(95, '⛈️') === '⛈️', '밤 아이콘 매핑이 다르다');
  const payload = (isDay?: number) => ({ current: { temperature_2m: 5, weather_code: 0, ...(isDay === undefined ? {} : { is_day: isDay }) }, daily: { time: ['2026-12-31'], weather_code: [0], temperature_2m_max: [8], temperature_2m_min: [2] } });
  ok(parseOpenMeteo(payload(0), '오사카')?.current?.emoji === '🌙', 'is_day=0 맑음이 🌙가 아니다');
  ok(parseOpenMeteo(payload(1), '오사카')?.current?.emoji === '☀️', 'is_day=1 맑음이 ☀️가 아니다');
  ok(parseOpenMeteo(payload(undefined), '오사카')?.current?.emoji === '☀️', 'is_day 없음(옛 캐시)이 ☀️로 떨어진다');
  return "현재(12px) + 예보 밖 공존 · gap-x-0.5 · is_day 밤 아이콘 🌙/☁️/🌧️";
});

/* ③ */
check("③ 05b — 계속 무료에 투표·준비물 · 공정 사용 고지 · 이용약관/개인정보/고객센터 직링크 · 펼침 뒤 '아래로 더 내려가요'", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), '계속 무료 목록이 바뀌지 않았다');
  ok(!pm.includes("'약속 라이브·공유·기본 지도·N빵 정산'"), '옛 계속 무료 목록이 남았다');
  ok(pm.includes('min-w-0 truncate font-semibold tracking-[-0.02em] text-ink-soft'), '계속 무료 자간 조정이 없다');
  ok(pm.includes('data-testid="pro-fair-use"') && pm.includes("'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · ") && pm.includes("tr('자동화·대량 사용은', 'automation or bulk use')") && pm.includes("tr('제한될 수 있어요', 'may be limited')"), '공정 사용 고지가 없다');
  ok(pm.includes('data-testid="pro-legal-links"') && pm.includes('data-testid="pro-link-terms"') && pm.includes('data-testid="pro-link-privacy"') && pm.includes('data-testid="pro-link-support"'), '05b 직링크 3개가 없다');
  ok(pm.includes("import { LegalModal } from './LegalModal'") && pm.includes('<LegalModal open={legalDoc !== null} docId={legalDoc ?? \'terms\'} onClose={() => setLegalDoc(null)} />'), '05b LegalModal 연결이 없다');
  ok(pm.includes('data-testid="pro-scroll-more"') && pm.includes("tr('아래로 더 내려가요', 'More below')"), "'아래로 더 내려가요' 단서가 없다");
  ok(pm.includes('{hasMoreBelow && hintJumped && ('), 'pro-scroll-more 노출 조건이 다르다');
  /* v23.188 교차리뷰 반영 — 약관 모달이 위에 있을 때 아래 05b 모달은 Esc·Tab 가둠을 멈춘다(포커스 가둠 충돌 방지). */
  ok(pm.includes('inactive={legalDoc !== null}') && code('src/components/ui/Modal.tsx').includes('if (!open || inactive) return;'), 'Modal inactive(중첩 모달 키 핸들러 잠금)가 없다');
  ok(pm.includes('data-testid="pro-terms-groups"') && (pm.match(/<li>/g) ?? []).length >= 12, '약관 12불릿이 깨졌다');
  return "무료 목록 6가지(투표·준비물) · 공정 사용 고지 · 직링크 3(약관·개인정보·고객센터) · 아래로 더 내려가요";
});

/* ④ */
check("④ 목적지 접두어 정규화 — KO '일본 오사카' → '오사카'(홈·일정 헤더 공통) · '성수동'·'제주' 그대로 · EN 'Osaka, Japan' 그대로", () => {
  const tz = code('src/lib/timezone.ts');
  ok(tz.includes('const knownKo = findDestination(raw);') && tz.includes('(raw === knownKo.label || raw === `${knownKo.country} ${knownKo.city}`)) return knownKo.city;'), 'planDestinationLabel 접두어 정규화(정확 라벨 한정)가 없다');
  setLang('ko');
  ok(planDestinationLabel({ destination: '일본 오사카' }) === '오사카', `일본 오사카 → ${planDestinationLabel({ destination: '일본 오사카' })}`);
  ok(planDestinationLabel({ destination: '오사카' }) === '오사카', '오사카가 그대로가 아니다');
  ok(planDestinationLabel({ destination: '성수동' }) === '성수동', `성수동 → ${planDestinationLabel({ destination: '성수동' })}`);
  ok(planDestinationLabel({ destination: '제주' }) === '제주', '제주가 그대로가 아니다');
  ok(planDestinationLabel({ destination: '프랑스 파리' }) === '파리', `프랑스 파리 → ${planDestinationLabel({ destination: '프랑스 파리' })}`);
  ok(planDestinationLabel({ destination: '하와이' }) === '하와이', '사전 라벨과 다르게 적은 지명은 그대로여야 한다');
  ok(planDestinationLabel({ destination: '' }) === '', '빈 목적지가 빈 문자열이 아니다');
  setLang('en');
  ok(planDestinationLabel({ destination: '일본 오사카' }) === 'Osaka, Japan', `EN → ${planDestinationLabel({ destination: '일본 오사카' })}`);
  setLang('ko');
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes('목적지 ${planDestinationLabel(plan)}') && hs.includes('목적지 ${planDestinationLabel(hero)}'), '홈 카드가 planDestinationLabel 을 쓰지 않는다');
  return "KO '일본 오사카'→'오사카' · 성수동/제주 그대로 · EN 'Osaka, Japan' 그대로";
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.188 (v23.188) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.188' && pkg.version === '0.8.188', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23172:unit'] === 'string', 'verify:v23172:unit 미등록');
  ok(typeof scripts['verify:v23172'] === 'string', 'verify:v23172 미등록');
  ok(typeof scripts['v23172-live-shots'] === 'string', 'v23172-live-shots 미등록');
  ok(typeof scripts['verify:v23171:unit'] === 'string' && typeof scripts['verify:v23171'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23172 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.188 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
