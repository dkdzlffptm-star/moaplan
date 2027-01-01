/**
 * v23.43 단위 검증 — ① 홈 저장 안내 '분담'(중복 제거) ② 페이월 CTA 한 뜻 ③ 홈 첫 문장 협업 가치
 *   + 패스 게이트 문구 정합 · 마이 게스트 표기 정리 · 버전 표기
 *
 *   ① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)
 *   ② 홈 저장 안내 분담 — 상단 배너는 '저장 위치'만(로그인·동기화 없음), 하단은 '백업' 행동 한 줄
 *   ③ 마이 노란 배너 한 곳 — 로그인 전환 안내는 여기서만 말한다
 *   ④ 홈 첫 문장 — 인사말 대신 협업 가치(링크 하나로 함께 짜는 일정)
 *   ⑤ 페이월 CTA 한 뜻 — CTA·헤드라인·카드가 모두 '지금은 무료', 3,900원은 '정식 출시 후' 한 곳
 *   ⑥ 패스 게이트 문구 — 오프라인 팩·정산 리포트 게이트도 같은 뜻(베타 무료, 3,900원은 출시 후)
 *   ⑦ 마이 표기 — 게스트는 이름·배지·제공자 줄이 '게스트'를 세 번 말하지 않는다
 *   ⑧ i18n — 옛 홈 하단 문구 키 제거, 새 인사말이 ko/en 양쪽에 있다
 *
 *   npm run verify:v2343:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import * as i18n from '../src/lib/i18n';
/** 사전은 모듈 내부 상수라, 키 조회는 제품 경로(t)로 확인한다. */
const koOf = (key: string) => i18n.t(key);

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

/* ① */
check('① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 홈 저장 안내 분담 — 상단은 저장 위치만 · 하단은 백업 행동 한 줄', () => {
  const home = read('src/components/HomeScreen.tsx');
  const noteBlock = home.split('const storeNote =')[1]?.slice(0, 900) ?? '';
  ok(noteBlock.includes("dataMode === 'demo'"), '데모 분기 없음');
  ok(noteBlock.includes('user.is_guest'), '게스트 분기 없음');
  ok(/저장/.test(noteBlock), '저장 위치 문구 없음');
  /* 로그인 전환·동기화 안내는 상단 배너에서 뺀다(마이 노란 배너 한 곳) */
  ok(!/로그인|동기화/.test(noteBlock), `상단 배너가 로그인/동기화를 말한다: ${noteBlock.match(/[^\n]*로그인[^\n]*/)?.[0] ?? ''}`);
  /* 하단은 <p> 문장이 아니라 백업 버튼 한 줄 */
  const footer = home.split('data-testid="home-store-footer"')[0]?.split('<button')[1] ?? '';
  ok(Boolean(footer), 'home-store-footer 가 버튼이 아니다');
  ok(/navigate\('\/me'\)/.test(home.slice(home.indexOf('home-store-footer') - 600, home.indexOf('home-store-footer'))), '백업 줄이 마이로 가지 않는다');
  ok(/백업/.test(home.split('data-testid="home-store-footer"')[1]?.slice(0, 160) ?? ''), '버튼 문구에 백업이 없다');
  ok(!home.includes('home.footerDemo') && !home.includes('home.footerLive'), '옛 하단 저장 문구를 아직 쓴다');
  return '상단=저장 위치 · 하단=백업 파일로 내보내기(마이)';
});

/* ③ */
check('③ 마이 노란 배너 — 로그인 전환 안내는 이 한 곳', () => {
  const me = read('src/components/SettingsScreen.tsx');
  ok(me.includes('data-testid="guest-save-warning"'), '노란 배너 없음');
  const dictSrc = read('src/lib/i18n.ts');
  const body = dictSrc.split("'me.guestWarnBody'")[1]?.slice(0, 1400) ?? '';
  /* v23.90 ② — 배너 슬림화: '1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원' 흐름은 유지(상세 경로는 시트로 위임). */
  /* v23.189 ② — 본문은 경고 한 문장, 1→2→3 순서는 배너 버튼(guest-warn-next) 한 곳에만 둔다. */
  ok(/이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요\./.test(body), `배너 경고 한 문장이 없다: ${body.slice(0, 120)}`);
  ok(me.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), '배너 버튼에 로그인 전환 안내가 없다');
  ok(me.includes('카카오는 새 계정이에요'), '카카오 새 계정 안내 없음');
  return 'guest-save-warning = Google 연결 시 이어짐 · 카카오는 새 계정';
});

/* ④ */
check('④ 홈 첫 문장 — 협업 가치(링크 하나로 함께)', () => {
  const withLang = (lang: 'ko' | 'en', key: string) => {
    i18n.setLang(lang);
    return i18n.t(key);
  };
  const g = { ko: withLang('ko', 'home.greetingGuest'), en: withLang('en', 'home.greetingGuest') };
  const n = { ko: withLang('ko', 'home.greeting'), en: withLang('en', 'home.greeting') };
  i18n.setLang('ko');
  ok(/함께 짜는/.test(g.ko), `게스트 첫 문장: ${g.ko}`);
  ok(/링크/.test(g.ko), '게스트 첫 문장에 링크 가치 없음');
  ok(/함께 짜는/.test(n.ko) && n.ko.includes('{name}'), `이름 인사: ${n.ko}`);
  ok(!/가볍게 모아볼까요/.test(g.ko + n.ko), '옛 모호한 문장이 남았다');
  ok(!!g.en && g.en !== 'home.greetingGuest' && !!n.en && n.en !== 'home.greeting', 'EN 문구 없음');
  return `${g.ko} / ${n.ko}`;
});

/* ⑤ */
check('⑤ 페이월 CTA 한 뜻 — 지금은 무료, 3,900원은 정식 출시 후', () => {
  const pro = read('src/components/ProModal.tsx');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기'") || pro.includes("tr('결제 없이 30일 체험 켜기'") || pro.includes("tr('베타 기간 무료로 써 보기'") || pro.includes("tr('베타 무료 체험 30일 켜기'"), 'CTA 라벨이 결제 없이 30일 체험 켜기(v23.99)로 바뀌지 않았다');
  ok(!pro.includes("tr('팀 패스 30일 켜기'"), '옛 CTA 라벨이 남았다');
  const head = pro.split('headline ??')[1]?.slice(0, 700) ?? '';
  ok(/팀\s*패스/.test(head), '헤드라인에 팀 패스 표기 없음(v23.82 ④ 무료 반복 제거)');
  ok(!/3,900원으로/.test(head), '헤드라인이 아직 3,900원으로 시작한다');
  const option = pro.split("id: 'team'")[1]?.slice(0, 900) ?? '';
  ok(/price: \{ ko: '지금 무료'/.test(option), `카드 가격이 무료가 아니다: ${option.slice(0, 160)}`);
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 3,900원/.test(pro) && !/정식 출시 후 유료(?! 전환 예정)/.test(pro), '기준 줄에 출시 후 가격 표기 · 옵션 부제는 없어야 한다(v23.82 ④)');
  const koMoney = (pro.replace(/\/\*[\s\S]*?\*\//g, '').match(/3,900원/g) ?? []).length;
  ok(koMoney <= 2, `한국어 화면에 3,900원 표기가 너무 많다(${koMoney}회)`);
  ok(/data-testid="pro-beta-note"/.test(pro), 'CTA 위 고지 없음');
  ok(/실결제 없음|누르면 바로 켜져요|정식 요금은 출시 때 따로 안내|자동 갱신도 해지도 없어요|갱신·해지 없음/.test(pro), '고지가 지금 조건(실결제 없이 30일·출시 후 안내)을 말하지 않는다');
  return 'CTA = 결제 없이 30일 체험 켜기 · 카드 = 무료/정식 출시 후 유료(금액은 기준 줄 한 곳)';
});

/* ⑥ */
check('⑥ 패스 게이트 문구 — 오프라인 팩·정산 리포트도 베타 무료', () => {
  const sheet = read('src/components/plan/OfflinePackSheet.tsx');
  const view = read('src/components/plan/OfflinePackView.tsx');
  const report = read('src/components/plan/SettlementReportSheet.tsx');
  ok(/베타 무료/.test(sheet) && /베타라 무료/.test(sheet), '오프라인 팩 시트 문구');
  ok(!/3,900원으로 저장하기/.test(sheet), '옛 저장 버튼 문구(3,900원) 잔존');
  ok(/베타 무료/.test(view), '오프라인 팩 미리보기 하단 문구');
  ok(/베타 무료/.test(report), '정산 리포트 버튼 문구');
  ok(!/내보내기 \(3,900원\)/.test(report), '옛 리포트 버튼 문구 잔존');
  return '세 게이트 모두 베타 무료 + 출시 후 가격';
});

/* ⑦ */
check('⑦ 마이 표기 — 게스트는 제공자 줄을 그리지 않는다', () => {
  const me = read('src/components/SettingsScreen.tsx');
  const at = me.indexOf('PROVIDER_LABEL[user.provider]');
  ok(at > 0, '제공자 줄을 찾지 못함');
  const before = me.slice(Math.max(0, at - 320), at);
  ok(/!user\.is_guest/.test(before), `게스트 조건 없이 제공자 줄을 그린다: ${before.slice(-160)}`);
  return '게스트: 이름·배지 2회로 정리';
});

/* ⑧ */
check('⑧ i18n — 옛 하단 키 제거 · 새 인사말 ko/en', () => {
  const src = read('src/lib/i18n.ts');
  ok(!src.includes("'home.footerDemo'") && !src.includes("'home.footerLive'"), '옛 하단 문구 키가 남았다');
  for (const key of ['home.greetingGuest', 'home.greeting', 'me.guestWarnBody', 'me.guestWarnCta']) {
    for (const lang of ['ko', 'en'] as const) {
      i18n.setLang(lang);
      ok(i18n.t(key) !== key && i18n.t(key).length > 0, `${key} ${lang} 누락`);
    }
  }
  i18n.setLang('ko');
  return 'footerDemo/footerLive 제거 · 인사말·배너 양쪽 언어';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2343 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
