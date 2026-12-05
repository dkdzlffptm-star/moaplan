/**
 * countries.json → src/data/countries.ts (1회용 생성기).
 * 사람이 읽고 고칠 수 있는 표 형태로 낸다 — 생성 뒤에는 손으로 다듬어도 된다.
 */
import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync('.tmp-data/countries.json', 'utf8'));

/** Open-Meteo 가 국경 근처에서 이웃 나라 시간대를 준 경우 등 — 손으로 바로잡는다. */
const TZ_FIX = {
  FJ: 'Pacific/Fiji',
  PF: 'Pacific/Tahiti',
  VN: 'Asia/Ho_Chi_Minh',
  MY: 'Asia/Kuala_Lumpur',
  UZ: 'Asia/Tashkent',
};
/** 여러 시간대를 쓰는 나라 — 도시 좌표로 현지 시간대를 확정한다. */
const MULTI = new Set(['US', 'CA', 'AU', 'RU', 'ID', 'MX', 'BR', 'CL', 'EC', 'NZ', 'ES', 'PT', 'GL', 'KZ', 'FM', 'KI', 'PF', 'MH', 'UM']);

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const lines = [];
for (const r of rows) {
  const tz = TZ_FIX[r.cc] ?? r.tz;
  const multi = MULTI.has(r.cc) ? 1 : 0;
  lines.push(`  ['${r.cc}','${esc(r.ko)}','${esc(r.en)}','${r.currency}','${tz}',${multi},'${r.lang}'],`);
}

const body = `/**
 * 나라 표 — 전 세계 도시를 골랐을 때 **통화·현지 시간대·기사님 화면 언어·국기**를 정하는 근거.
 *
 * \`data/destinations.ts\` 의 사전은 한국인이 자주 가는 도시만 담고 있고, 사전에 없는 도시는
 * 실시간 글로벌 검색(\`lib/globalCities.ts\`)이 이 표로 국가 정보를 채운다.
 *   - 통화: ISO2 → 통화 코드 (\`types.ts\` CURRENCY_RATES 에 환율이 있어야 실제 환산이 된다)
 *   - 시간대: 나라 기본 시간대. **여러 시간대를 쓰는 나라(multiZone)** 는 도시 좌표로 확정한다
 *     (예: 호주 퍼스 Australia/Perth, 미국 포틀랜드 America/Los_Angeles).
 *     기본값은 나라 중심점 기준이라 어디까지나 **즉시 보여 주는 잠정값**이다.
 *   - 기사님 화면 언어: 일본 ja · 대만/홍콩/마카오 zh-TW · 중국 zh-CN · 베트남 vi · 태국 th · 인도네시아 id · 그 외 en
 *
 * 표는 공개 데이터(mledoze/countries)의 ISO2·한글명·통화를 쓰고, 기본 시간대는 Open-Meteo
 * (\`timezone=auto\`)로 나라 중심점에서 확인해 채웠다(2026-12-05). 생성기: scripts/.gen-v225-data.mjs
 */
export type CountryLang = 'ko' | 'en' | 'ja' | 'zh-TW' | 'zh-CN' | 'vi' | 'th' | 'id';

export interface CountryMeta {
  /** ISO 3166-1 alpha-2 (예: PH) */
  cc: string;
  /** 한국어 나라 이름 (예: 필리핀) */
  ko: string;
  /** 영문 나라 이름 (예: Philippines) */
  en: string;
  /** ISO 4217 통화 코드 (예: PHP) */
  currency: string;
  /** 나라 기본 시간대(IANA) — 여러 시간대 국가는 잠정값 */
  tz: string;
  /** 한 나라가 여러 시간대를 쓰는가 (미국·캐나다·호주·러시아·인도네시아·멕시코·브라질…) */
  multiZone: boolean;
  /** 기사님께 보여주기 기본 언어 */
  driverLang: CountryLang;
}

const ROWS: Array<[string, string, string, string, string, 0 | 1, CountryLang]> = [
${lines.join('\n')}
];

const BY_CC = new Map<string, CountryMeta>();
for (const [cc, ko, en, currency, tz, multiZone, driverLang] of ROWS) {
  BY_CC.set(cc, { cc, ko, en, currency, tz, multiZone: Boolean(multiZone), driverLang });
}

/** ISO2 → 나라 정보. 모르는 코드면 null. */
export function countryByCode(code?: string | null): CountryMeta | null {
  const cc = (code ?? '').trim().toUpperCase();
  if (cc.length !== 2) return null;
  return BY_CC.get(cc) ?? null;
}

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\\s+/g, '');

/** 나라 이름(한글·영문)으로 찾기 — 나라 이름만 입력했을 때 통화·시간대를 정한다. */
export function countryByName(name?: string | null): CountryMeta | null {
  const key = normalize(name ?? '');
  if (key.length < 2) return null;
  for (const row of BY_CC.values()) {
    if (normalize(row.ko) === key || normalize(row.en) === key) return row;
  }
  // '남아프리카공화국'→'남아프리카', 'United States of America'→'United States' 처럼 덧붙은 말을 뺀다.
  for (const row of BY_CC.values()) {
    if (key.includes(normalize(row.ko)) || normalize(row.ko).includes(key)) return row;
    if (key.includes(normalize(row.en)) || normalize(row.en).includes(key)) return row;
  }
  return null;
}

/**
 * 국기 이모지 — ISO2 두 글자를 지역 표시 문자(🇦~🇿)로 바꾼다.
 * 별도 표가 필요 없고, 어떤 나라 코드든 바로 나온다(모르는 코드는 지구본).
 */
export function flagOf(code?: string | null): string {
  const cc = (code ?? '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return '🌍';
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** 모든 나라(단위 테스트·검색용) */
export function allCountries(): CountryMeta[] {
  return [...BY_CC.values()];
}
`;

fs.writeFileSync('src/data/countries.ts', body);
console.log(`countries.ts rows=${lines.length} bytes=${body.length}`);
