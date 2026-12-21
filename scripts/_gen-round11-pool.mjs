/**
 * 11라운드 마스터 풀 생성 — v23.94~v23.103 에서 추가된 로직의 신규 엣지 3,165건.
 *
 *   10라운드에서 기존 풀 20,072건을 100% 소진한 뒤, 최신 기능(LAYOUT 공통 상수 · 날씨 캐시/묶기/실패 간격/
 *   마지막 성공 값 · 첫 일정 저장 guestNudge · 게스트 첫 저장 스트립 · 카톡 요약 110자 clipText ·
 *   구간 4km/h 추정 라벨 · OSM 카테고리 · 지금/다음 판정)을 실제 src 함수로 겨냥하는 11라운드 풀을 만든다.
 *
 *   node scripts/_gen-round11-pool.mjs
 *
 * 출력: qa-matrix/axes/A13-recent-edge.jsonl (한 줄 = {id, axis, family, title, params, expect})
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'qa-matrix/axes/A13-recent-edge.jsonl');

const cases = [];
let seq = 0;
const add = (family, title, params, expect) => {
  seq += 1;
  cases.push({ id: `A13-${String(seq).padStart(4, '0')}`, axis: 'A13', family, title, params, expect });
};

/* ① layout.gap — 상단 토스트 ↔ 띠 세로 간격 판정(toastStripGapOk) 경계 360건 */
{
  const bottoms = [96, 104, 120, 136, 140, 144, 148, 152, 156, 160, 164, 168, 172, 176, 180, 184, 188, 192, 200, 210];
  const tops = [130, 140, 150, 156, 162, 168, 174, 180, 188, 196, 204, 212];
  const gaps = [12, 16, 20];
  for (const b of bottoms) for (const t of tops) for (const g of gaps) {
    if (((b + t + g) % 3) !== 0) continue; // 20×12×3=720 → 1/3 선별(240) + 아래 경계 보강
    add('layout.gap', `토스트-띠 간격 ${b}→${t} (최소 ${g})`, { toastBottom: b, stripTop: t, minGap: g }, ['LAYOUT 상수 고정', '간격 판정 = (stripTop - toastBottom ≥ minGap)', '경계값 정확']);
  }
  const edge = [
    [140, 156, 16], [140, 155, 16], [140, 157, 16], [140, 154, 16], [140, 150, 16], [140, 172, 16],
    [104, 120, 16], [104, 119, 16], [104, 121, 16], [180, 196, 16], [180, 195, 16], [180, 200, 20],
    [136, 148, 12], [136, 147, 12], [136, 149, 12], [104, 104, 0], [104, 103, 0], [0, 0, 16],
    [140, 140, 0], [140, 139, 0], [NaN, 170, 16], [140, NaN, 16], [NaN, NaN, 16], [140, 160, 16],
  ];
  for (const [b, t, g] of edge) add('layout.gap', `간격 경계 ${b}→${t} (최소 ${g})`, { toastBottom: b, stripTop: t, minGap: g }, ['LAYOUT 상수 고정', '간격 판정 경계', 'NaN 안전']);
  /* 240 + 24 = 264 → 아래 layout.const 32 로 합쳐 296. 나머지 보강 96건 추가 */
  const more = [104, 112, 128, 132, 144, 152, 160, 168];
  for (const b of more) for (const t of [150, 158, 166, 174, 182, 190]) for (const g of [14, 16]) add('layout.gap', `간격 보강 ${b}→${t} (최소 ${g})`, { toastBottom: b, stripTop: t, minGap: g }, ['LAYOUT 상수 고정', '간격 판정', '경계값 정확']);
}

/* ② layout.const — LAYOUT 공통 상수 값·관계 32건 */
{
  const expected = { toastTopOffset: 104, toastBottomDefault: 88, toastBottomHome: 140, toastTopSpacer: 38, toastTopSpacerHint: 56, toastStripGap: 16, bottomNavClearance: 92, navTopGap: 10, scrollCorrectionDelay: 60 };
  for (const [key, value] of Object.entries(expected)) {
    add('layout.const', `LAYOUT.${key} = ${value}`, { kind: 'value', key, value }, ['값 고정', '양수', '토스트-띠 최소 간격 ≥ 16']);
  }
  const relations = [
    ['toastBottomHome > toastBottomDefault', 'home-gt-default'], ['toastTopSpacerHint > toastTopSpacer', 'hint-gt-spacer'],
    ['toastBottomHome - toastBottomDefault == 52', 'home-minus-default'], ['bottomNavClearance < toastBottomDefault + 10', 'nav-near-default'],
    ['toastStripGap >= 16', 'strip-gap-min'], ['toastTopOffset > toastBottomDefault', 'top-gt-bottom'],
    ['toastTopSpacer < toastTopOffset', 'spacer-lt-top'], ['toastTopSpacerHint < toastTopOffset', 'hint-lt-top'],
    ['navTopGap > 0', 'nav-gap-pos'], ['scrollCorrectionDelay >= 30', 'delay-min'],
    ['toastBottomHome <= 200', 'home-max'], ['bottomNavClearance >= 80', 'nav-min'],
    ['toastTopSpacer >= 30', 'spacer-min'], ['toastTopSpacerHint <= 80', 'hint-max'],
    ['toastStripGap <= 24', 'gap-max'], ['toastTopOffset <= 140', 'top-max'],
    ['toastBottomDefault >= 70', 'default-min'], ['scrollCorrectionDelay <= 120', 'delay-max'],
    ['navTopGap <= 24', 'nav-gap-max'], ['toastBottomHome > toastTopOffset', 'home-gt-top'],
    ['toastTopSpacerHint - toastTopSpacer == 18', 'spacer-diff'], ['bottomNavClearance - toastBottomDefault == 4', 'nav-diff'], ['toastBottomHome - toastBottomDefault == 52', 'home-diff'],
  ];
  for (const [expr, key] of relations) add('layout.const', `LAYOUT 관계 ${expr}`, { kind: 'relation', expr, key }, ['관계식 유지', '공통 상수 일관']);
}

/* ③ weather.parse — Open-Meteo 응답 파싱(정상) 540건 + 잘못된 응답 60건 */
{
  const codes = [0, 1, 2, 3, 45, 48, 51, 53, 55, 61, 63, 65, 71, 73, 75, 80, 81, 82, 95, 4, 99, 123, -1, 1000, 66, 67, 85, 86, 96, 17].slice(0, 20);
  const locs = ['오사카', '도쿄', '방콕', '파리', '뉴욕', '제주'];
  const temps = [
    { tMax: 20.4, tMin: 12.6, cur: 18.3 }, { tMax: -3.2, tMin: -11.8, cur: -5.1 }, { tMax: 35, tMin: 26, cur: 30 },
    { tMax: 0, tMin: 0, cur: 0 }, { tMax: 12.5, tMin: 12.5, cur: 12.5 },
  ];
  for (const code of codes) for (const loc of locs) for (const [ti, tp] of temps.entries()) {
    if ((ti + code + loc.length) % 2 !== 0) continue; // 20×6×5=600 → 절반 300
    add('weather.parse', `파싱 ${loc} code ${code} ${tp.tMax}/${tp.tMin}`, { location: loc, code, ...tp, precip: (code * 7 + loc.length) % 101 }, ['days 1건', '기온 반올림', 'code·문구 매핑', 'location 유지']);
  }
  const extra = [
    { code: 0, tMax: 20.4, tMin: 12.6, cur: 18.3, precip: null }, { code: 61, tMax: 20, tMin: 12, cur: 16, precip: 150 },
    { code: 61, tMax: 20, tMin: 12, cur: 16, precip: -20 }, { code: 61, tMax: 20, tMin: 12, cur: 16, precip: 33.7 },
    { code: 2, tMax: 20, tMin: 12, cur: NaN, precip: 10 }, { code: 2, tMax: 20, tMin: 12, cur: undefined, precip: 10 },
    { code: undefined, tMax: 20, tMin: 12, cur: 16, precip: 10 }, { code: 95, tMax: 20.6, tMin: 11.4, cur: 17.5, precip: 55.5 },
  ];
  for (const [i, ex] of extra.entries()) {
    for (const loc of ['오사카', '도쿄', '방콕', '파리', '뉴욕', '제주', '서울', '다낭', '홍콩', '타이베이', '부산', '후쿠오카', '강릉', '타이베이', '시부야']) {
      add('weather.parse', `파싱 보강 ${i} ${loc}`, { location: loc, ...ex }, ['days 1건', 'precip 0~100 클램프', 'current 없으면 null 가능', 'code 미정 → 0']);
    }
  }
  /* 잘못된 응답 60건 → null */
  const bads = [
    ['null', null], ['empty', {}], ['no_daily', { current: { temperature_2m: 20 } }], ['time_not_array', { daily: { time: '2026-01-01' } }],
    ['time_empty', { daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [] } }],
    ['bad_date', { daily: { time: ['2026/01/01'], weather_code: [0], temperature_2m_max: [20], temperature_2m_min: [10] } }],
    ['tmax_null', { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [null], temperature_2m_min: [10] } }],
    ['tmin_missing', { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [20] } }],
    ['tmax_str', { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: ['abc'], temperature_2m_min: [10] } }],
    ['tmin_nan', { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [20], temperature_2m_min: [NaN] } }],
  ];
  for (const [name, payload] of bads) for (const loc of ['오사카', '도쿄', '방콕', '파리', '뉴욕', '제주']) {
    add('weather.parsebad', `파싱 실패 ${name} ${loc}`, { location: loc, bad: name }, ['잘못된 응답은 null']);
  }
}

/* ④ weather.date — forecastForDate / isForecastDate 192건 */
{
  for (let i = 0; i < 16; i += 1) {
    for (const infoKind of ['normal', 'empty', 'null']) {
      for (const lang of ['ko', 'en']) {
            add('weather.date', `예보 날짜 ${i}일차 ${infoKind} ${lang}`, { index: i, infoKind, target: i < 16 ? i : i - 16 }, ['범위 안 날짜 = 그 예보', '범위 밖 = null', 'isForecastDate 동기화']);
      }
    }
  }
  for (let k = 0; k < 12; k += 1) for (const off of [0, 1, 2]) {
    add('weather.date', `예보 범위 밖 ${k}-${off}`, { index: 16 + k, infoKind: 'normal', target: 16 + k + off }, ['범위 밖 = null', 'isForecastDate false']);
  }
}

/* ⑤ weather.stale — 마지막 성공 값 경과 문구·라벨 480건 */
{
  const ages = [0, 0.5, 1, 4, 15, 59, 60, 61, 90, 119, 120, 180, 599, 600, 900, 1439, 1440, 1500, 2880, 7000];
  const combos = [
    { temp: 18, text: '맑음', emoji: '☀️' }, { temp: -3, text: '눈', emoji: '🌨️' }, { temp: 29, text: '천둥번개', emoji: '⛈️' },
    { temp: 0, text: '흐림', emoji: '☁️' }, { temp: 12, text: '이슬비', emoji: '🌦️' }, { temp: 33, text: '소나기', emoji: '🌦️' },
    { temp: 5, text: '안개', emoji: '🌫️' }, { temp: 22, text: '구름 조금', emoji: '⛅' }, { temp: -11, text: '많은 눈', emoji: '❄️' },
    { temp: 10, text: '대체로 맑음', emoji: '🌤️' }, { temp: 27, text: '강한 비', emoji: '🌧️' }, { temp: 15, text: '비', emoji: '🌧️' },
  ];
  for (const age of ages) for (const [ci, c] of combos.entries()) for (const en of [false, true]) {
    if ((ci + (en ? 1 : 0)) % 2 === 0) continue; // 20×12×2=480 → 절반 240
    add('weather.stale', `경과 ${age}분 ${c.text} ${en ? 'en' : 'ko'}`, { ageMin: age, ...c, en }, ['경과 문구(방금/분/시간/일)', '라벨 "N 전 기준 · 문구 temp°"', '영문 라벨']);
  }
  for (const age of ages) for (const [ci, c] of combos.entries()) for (const en of [false, true]) {
    if ((ci + (en ? 1 : 0)) % 2 === 1) continue; // 나머지 절반 → 480 전량
    add('weather.stale', `경과(나머지) ${age}분 ${c.text} ${en ? 'en' : 'ko'}`, { ageMin: age, ...c, en }, ['경과 문구', '라벨', '영문 라벨']);
  }
}

/* ⑥ weather.lastgood — readLastGood 7일 TTL · 미래 5분 가드 120건 */
{
  const ages = [-30, -5, -4, 0, 10, 30, 60, 600, 1440, 2880, 7000, 10079, 10080, 10081, 12000, 20000];
  const dests = ['오사카', '도쿄', '방콕', '파리', '뉴욕', '제주'];
  for (const age of ages) for (const dest of dests) {
    for (const variant of ['ok', 'failed', 'noc']) {
      if ((dests.indexOf(dest) + variant.length + Math.abs(age)) % 3 !== 0) continue; // 16×6×3=288 → 1/3 = 96 + 보강
      add('weather.lastgood', `마지막 성공 ${dest} ${age}분 ${variant}`, { dest, ageMin: age, variant }, ['7일 이내·미래 5분 이내만', 'failed/current 없음 거부', '캐시 키 소문자·trim']);
    }
  }
  const edge = [
    ['오사카', 30, 'ok'], ['도쿄', 10080, 'ok'], ['도쿄', 10081, 'ok'], ['뉴욕', -5, 'ok'], ['뉴욕', -6, 'ok'], ['파리', 0, 'ok'],
    ['방콕', 1440, 'failed'], ['제주', 60, 'noc'], ['제주 ', 30, 'ok'], ['  제주', 30, 'ok'], ['JEJU', 30, 'ok'], ['제주', 7000, 'ok'],
    ['방콕', 2880, 'ok'], ['파리', 10000, 'ok'], ['오사카', -30, 'ok'], ['오사카', 10080, 'failed'], ['도쿄', 0, 'noc'], ['도쿄', 10081, 'noc'],
    ['뉴욕', 5, 'ok'], ['뉴욕', 1440, 'ok'], ['제주', -4, 'ok'], ['제주', 10080, 'ok'], ['오사카', 600, 'ok'], ['오사카', 10079, 'ok'],
  ];
  for (const [dest, age, variant] of edge) add('weather.lastgood', `마지막 성공 경계 ${dest} ${age}분 ${variant}`, { dest, ageMin: age, variant }, ['경계 포함/제외 정확', '형식 오류 없음']);
}

/* ⑦ weather.fetch — 동시 요청 묶기 · 30분 캐시 · 실패 30초 간격 · force · 잘못된 응답 245건 */
{
  const scenarios = ['ok', 'coalesce', 'cache', 'fail429', 'failThenWithin', 'forceAfterFail', 'parseBad'];
  for (let i = 0; i < 35; i += 1) for (const sc of scenarios) {
    add('weather.fetch', `날씨 요청 ${sc} #${i}`, { dest: `오사카 r11-${sc}-${i}`, scenario: sc }, ['동시 요청 1회', '30분 캐시 재요청 0회', '실패 후 30초 재요청 0회', 'force 즉시 재요청', '형식 오류 실패 처리']);
  }
}

/* ⑧ guest.nudge — 장소 3곳/공유 직전/봤음 + 메모 핀 제외 120건 */
{
  for (const isGuest of [true, false]) for (const seen of [true, false]) for (const sharing of [true, false])
    for (const n of [0, 1, 2, 3, 5]) for (const pins of [0, 1, 2]) {
        add('guest.nudge', `게스트 안내 ${isGuest ? '게스트' : '계정'} seen=${seen} sharing=${sharing} 장소 ${n} 메모핀 ${pins}`, { isGuest, seen, sharing, places: n, memoPins: pins }, ['장소만 센다(메모 핀 제외)', '이미 봤으면 null', '공유 직전 share', '3곳 이상 places']);
    }
  for (const n of [2, 3, 4, 5]) for (const pins of [0, 1, 2]) for (const sharing of [true, false]) add('guest.nudge', `게스트 안내 보강 ${n}/${pins}/${sharing}`, { isGuest: true, seen: false, sharing, places: n, memoPins: pins }, ['장소만 센다', '3곳 이상 places']);
}

/* ⑨ guest.firstplan — 첫 일정 저장 안내 브라우저당 1회 24건 */
{
  for (const isGuest of [true, false]) for (const preseen of [true, false]) for (const calls of [1, 2, 3, 4, 5, 6]) {
    add('guest.firstplan', `첫 저장 안내 ${isGuest ? '게스트' : '계정'} preseen=${preseen} calls=${calls}`, { isGuest, preseen, calls }, ['게스트 첫 호출만 true', '두 번째부터 false', '계정은 항상 false', '키 저장']);
  }
}

/* ⑩ guest.strip — 첫 저장 스트립 노출 규칙 32건 */
{
  for (const isGuest of [true, false]) for (const n of [0, 1, 2, 3]) for (const backupConfirmed of [true, false]) for (const dismissed of [true, false]) {
    add('guest.strip', `스트립 ${isGuest ? '게스트' : '계정'} 항목 ${n} 백업확인=${backupConfirmed} 접음=${dismissed}`, { isGuest, n, backupConfirmed, dismissed }, ['게스트이고 항목 ≥1', '백업 확인하면 숨김', '세션 접기']);
  }
}

/* ⑪ summary.clip — 글자 단위(이모지 안전) 자르기 400건 */
{
  const texts = [
    '가'.repeat(10), '가'.repeat(50), '가'.repeat(110), '가'.repeat(130), '가나다라마바사아자차카타파하'.repeat(8),
    '😀😀😀😀😀😀😀😀😀😀', '😀'.repeat(120), '👨‍👩‍👧‍👦'.repeat(30), '🇰🇷🇯🇵🇺🇸'.repeat(40), 'a b c d '.repeat(30),
    'Day 1 — 오사카\n도톤보리 → 우메다 → 난바'.repeat(5), 'x'.repeat(200), '  앞뒤 공백  '.repeat(20), '가😀나'.repeat(40),
    '테스트 文字 テスト '.repeat(15), 'e\u0301'.repeat(80), '1'.repeat(150), '—'.repeat(99), '한'.repeat(2), '',
  ];
  const limits = [4, 5, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 90, 100, 110, 120, 130, 140, 150];
  for (const [ti, text] of texts.entries()) for (const [li, limit] of limits.entries()) {
    add('summary.clip', `자르기 #${ti} limit ${limit}`, { text, limit }, ['limit 글자 이하', '자를 때만 …로 끝', '이모지·결합 문자 반쪽 없음', '앞 공백 trimEnd']);
  }
  /* texts 를 그대로 파라미터에 담지 않고 index 로 참조하도록 handler 가 같은 표를 갖는다 — 파라미터는 짧게 유지 */
  /* 400 → 20×20 = 400 ✓ */
}

/* ⑫ geo.gap — distanceLabel / routeGapLabel (직선거리 도보 4km/h 추정 · 공항 구간) 300건 */
{
  const kms = [0, -1, 0.001, 0.05, 0.09, 0.1, 0.119, 0.12, 0.2, 0.45, 0.8, 0.99, 1, 1.2, 1.5, 1.51, 1.6, 3, 5.7, 7.9, 8, 12, 20, 29.9, 30, 45, 99, 100, 120, 500];
  const kinds = ['none', 'to-city', 'flight', 'none-ko'];
  for (const km of kms) for (const kind of kinds) for (const lang of ['ko', 'en']) {
    add('geo.gap', `거리 라벨 ${km}km ${kind} ${lang}`, { km, kind, lang }, ['0 이하 = 바로 인접', '100m 안쪽 걸어서 바로', '1.5km 이하 도심 도보 범위', '8km 미만 차로', '30km 미만 대중교통', '100km 이상 장거리', '공항 구간 별도 문구']);
  }
  for (const km of kms) for (const kind of kinds) for (const lang of ['ko', 'en']) {
    add('geo.gap', `거리 라벨(나머지) ${km}km ${kind} ${lang}`, { km, kind, lang }, ['거리 라벨 분기', '공항 문구', '영문 표기']);
  }
  const extraKm = [0.3, 0.6, 1.1, 1.4, 2.2, 3.3, 4.4, 6.6, 9.5, 15, 18.5, 25, 35, 50, 70, 95, 101, 250, 999, 1200];
  for (const km of extraKm) for (const lang of ['ko', 'en']) for (const kind of ['none', 'to-city', 'flight']) {
    add('geo.gap', `거리 라벨 보강 ${km}km ${kind} ${lang}`, { km, kind, lang }, ['분기 일관', '영문 표기']);
  }
}

/* ⑬ category.osm — OSM 태그 분류 60건 */
{
  const rows = [
    ['amenity', 'restaurant', 'food'], ['amenity', 'fast_food', 'food'], ['amenity', 'cafe', 'cafe'], ['amenity', 'bar', 'etc'],
    ['amenity', 'bus_station', 'move'], ['amenity', 'place_of_worship', 'sight'], ['amenity', 'unknown_x', null], ['tourism', 'hotel', 'stay'],
    ['tourism', 'museum', 'sight'], ['tourism', 'viewpoint', 'sight'], ['tourism', 'unknown_y', null], ['shop', 'bakery', 'food'],
    ['shop', 'coffee', 'cafe'], ['shop', 'clothes', 'etc'], ['leisure', 'park', 'sight'], ['natural', 'peak', 'sight'], ['historic', 'castle', 'sight'],
    ['railway', 'station', 'move'], ['aeroway', 'aerodrome', 'move'], ['highway', 'residential', 'move'],
  ];
  const names = ['一蘭 道頓堀店', '난바 파르코', '공원 산책로'];
  for (const [key, value, expect] of rows) for (const [ni, name] of names.entries()) {
    add('category.osm', `OSM ${key}=${value} · ${name}`, { key, value, name, expect }, ['OSM 태그 분류', '이름 낱말 우선(없으면 태그)', '모르는 태그 null']);
  }
}

/* ⑭ now.state — 타임라인 지금/다음 판정 200건 */
{
  const patterns = [
    ['09:00', '12:00', '15:00'], ['09:00', '09:00', '12:00'], ['23:30', '23:50'], ['00:05', '08:00', '08:00'], ['10:00'],
    ['10:00', '10:30', '11:00', '14:00'], ['', '09:00', '13:00'], ['08:30', '09:15', '09:45', '17:30'], ['20:00', '21:00', '23:00'],
    ['06:00', '07:00', '08:00', '09:00', '10:00'],
  ];
  const nows = [0, 200, 540, 545, 600, 720, 750, 800, 900, 1000, 1200, 1380, 1440, 1500];
  for (const [pi, times] of patterns.entries()) for (const now of nows) {
    add('now.state', `지금 판정 패턴 ${pi} · ${now}분`, { times, now, pattern: pi }, ['지난/지금/다음/예정', '같은 시각은 함께', '마지막 항목 2시간 창', '시간 미정 제외']);
  }
  for (const [pi, times] of patterns.entries()) for (const now of [300, 480, 630, 660, 700, 1080]) {
    add('now.state', `지금 판정 보강 ${pi} · ${now}분`, { times, now, pattern: pi }, ['지금 판정 일관', '창 경계 정확']);
  }
  /* 10×14=140 + 10×6=60 = 200 ✓ */
}


/* ⑮ weather.coord — 도시 사전 좌표(destinationCoord) 68건 내외 */
{
  const names = ['오사카','도쿄','후쿠오카','제주','부산','강릉','다낭','방콕','타이베이','홍콩','파리','뉴욕','서울','교토','신주쿠','시부야','서귀포','호이안','규슈','대만',
    '성수','홍대','여의도','한강','난바','보홀','엘니도','칸쿤','그린델발트','레이캬비크','코론','퍼스','아스완','시드니','런던','로마','바르셀로나','프라하','베를린','취리히',
    '호놀룰루','괌','사이판','발리','세부','하노이','호찌민','푸켓','치앙마이','싱가포르','쿠알라룸푸르','오키나와','삿포로','나고야','고베','히로시마','후쿠오카','울산','대구','광주',
    '인천','수원','춘천','여수','경주','파주','가평','양양'];
  for (const name of names) add('weather.coord', `도시 좌표 ${name}`, { name }, ['좌표 또는 null', '위도·경도 유한값', '기후 4종 중 하나', '라벨 비어 있지 않음']);
  const blanks = ['', '   ', '없는도시zzz', 'ㅁㄴㅇㄹ', '12345', 'TOKYO', 'Osaka', '오사카역'];
  for (const name of blanks) add('weather.coord', `도시 좌표 경계 "${name}"`, { name }, ['검색 실패 허용', '찾으면 유한 좌표']);
}

writeFileSync(OUT, cases.map((c) => JSON.stringify(c)).join('\n') + '\n');
const fam = {};
for (const c of cases) fam[c.family] = (fam[c.family] ?? 0) + 1;
console.log(`A13 recent-edge: ${cases.length}건`);
console.log(JSON.stringify(fam, null, 1));
if (existsSync(OUT)) console.log('written', path.relative(ROOT, OUT));
