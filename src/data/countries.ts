/**
 * 나라 표 — 전 세계 도시를 골랐을 때 **통화·현지 시간대·기사님 화면 언어·국기**를 정하는 근거.
 *
 * `data/destinations.ts` 의 사전은 한국인이 자주 가는 도시만 담고 있고, 사전에 없는 도시는
 * 실시간 글로벌 검색(`lib/globalCities.ts`)이 이 표로 국가 정보를 채운다.
 *   - 통화: ISO2 → 통화 코드 (`types.ts` CURRENCY_RATES 에 환율이 있어야 실제 환산이 된다)
 *   - 시간대: 나라 기본 시간대. **여러 시간대를 쓰는 나라(multiZone)** 는 도시 좌표로 확정한다
 *     (예: 호주 퍼스 Australia/Perth, 미국 포틀랜드 America/Los_Angeles).
 *     기본값은 나라 중심점 기준이라 어디까지나 **즉시 보여 주는 잠정값**이다.
 *   - 기사님 화면 언어: 일본 ja · 대만/홍콩/마카오 zh-TW · 중국 zh-CN · 베트남 vi · 태국 th · 인도네시아 id · 그 외 en
 *
 * 표는 공개 데이터(mledoze/countries)의 ISO2·한글명·통화를 쓰고, 기본 시간대는 Open-Meteo
 * (`timezone=auto`)로 나라 중심점에서 확인해 채웠다(2026-12-05). 생성기: scripts/.gen-v225-data.mjs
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
  ['AW','아루바','Aruba','AWG','America/Aruba',0,'en'],
  ['AF','아프가니스탄','Afghanistan','AFN','Asia/Kabul',0,'en'],
  ['AO','앙골라','Angola','AOA','Africa/Luanda',0,'en'],
  ['AI','앵귈라','Anguilla','XCD','America/Anguilla',0,'en'],
  ['AX','올란드 제도','Åland Islands','EUR','Europe/Mariehamn',0,'en'],
  ['AL','알바니아','Albania','ALL','Europe/Tirane',0,'en'],
  ['AD','안도라','Andorra','EUR','Europe/Andorra',0,'en'],
  ['AE','아랍에미리트','United Arab Emirates','AED','Asia/Dubai',0,'en'],
  ['AR','아르헨티나','Argentina','ARS','America/Argentina/Cordoba',0,'en'],
  ['AM','아르메니아','Armenia','AMD','Asia/Yerevan',0,'en'],
  ['AS','아메리칸사모아','American Samoa','USD','Etc/GMT+11',0,'en'],
  ['AG','앤티가 바부다','Antigua and Barbuda','XCD','America/Antigua',0,'en'],
  ['AU','호주','Australia','AUD','Australia/Adelaide',1,'en'],
  ['AT','오스트리아','Austria','EUR','Europe/Vienna',0,'en'],
  ['AZ','아제르바이잔','Azerbaijan','AZN','Asia/Baku',0,'en'],
  ['BI','부룬디','Burundi','BIF','Africa/Bujumbura',0,'en'],
  ['BE','벨기에','Belgium','EUR','Europe/Brussels',0,'en'],
  ['BJ','베냉','Benin','XOF','Africa/Porto-Novo',0,'en'],
  ['BF','부르키나파소','Burkina Faso','XOF','Africa/Ouagadougou',0,'en'],
  ['BD','방글라데시','Bangladesh','BDT','Asia/Dhaka',0,'en'],
  ['BG','불가리아','Bulgaria','EUR','Europe/Sofia',0,'en'],
  ['BH','바레인','Bahrain','BHD','Asia/Bahrain',0,'en'],
  ['BS','바하마','Bahamas','BSD','America/Nassau',0,'en'],
  ['BA','보스니아 헤르체고비나','Bosnia and Herzegovina','BAM','Europe/Sarajevo',0,'en'],
  ['BL','생바르텔레미','Saint Barthélemy','EUR','America/Anguilla',0,'en'],
  ['SH','세인트헬레나','Saint Helena, Ascension and Tristan da Cunha','GBP','Atlantic/St_Helena',0,'en'],
  ['BY','벨라루스','Belarus','BYN','Europe/Minsk',0,'en'],
  ['BZ','벨리즈','Belize','BZD','America/Belize',0,'en'],
  ['BM','버뮤다','Bermuda','BMD','Atlantic/Bermuda',0,'en'],
  ['BO','볼리비아','Bolivia','BOB','America/La_Paz',0,'en'],
  ['BQ','카리브 네덜란드','Caribbean Netherlands','USD','America/Kralendijk',0,'en'],
  ['BR','브라질','Brazil','BRL','America/Cuiaba',1,'en'],
  ['BB','바베이도스','Barbados','BBD','America/Barbados',0,'en'],
  ['BN','브루나이','Brunei','BND','Asia/Brunei',0,'en'],
  ['BT','부탄','Bhutan','BTN','Asia/Thimphu',0,'en'],
  ['BW','보츠와나','Botswana','BWP','Africa/Gaborone',0,'en'],
  ['CF','중앙아프리카 공화국','Central African Republic','XAF','Africa/Bangui',0,'en'],
  ['CA','캐나다','Canada','CAD','America/Rankin_Inlet',1,'en'],
  ['CH','스위스','Switzerland','CHF','Europe/Zurich',0,'en'],
  ['CL','칠레','Chile','CLP','America/Santiago',1,'en'],
  ['CN','중국','China','CNY','Asia/Shanghai',0,'zh-CN'],
  ['CI','코트디부아르','Ivory Coast','XOF','Africa/Abidjan',0,'en'],
  ['CM','카메룬','Cameroon','XAF','Africa/Douala',0,'en'],
  ['CD','콩고 민주 공화국','DR Congo','CDF','Africa/Lubumbashi',0,'en'],
  ['CG','콩고','Congo','XAF','Africa/Brazzaville',0,'en'],
  ['CK','쿡 제도','Cook Islands','CKD','Pacific/Rarotonga',0,'en'],
  ['CO','콜롬비아','Colombia','COP','America/Bogota',0,'en'],
  ['KM','코모로','Comoros','KMF','Indian/Comoro',0,'en'],
  ['CV','카보베르데','Cape Verde','CVE','Atlantic/Cape_Verde',0,'en'],
  ['CR','코스타리카','Costa Rica','CRC','America/Costa_Rica',0,'en'],
  ['CU','쿠바','Cuba','CUP','America/Havana',0,'en'],
  ['CW','퀴라소','Curaçao','XCG','America/Curacao',0,'en'],
  ['KY','케이맨 제도','Cayman Islands','KYD','Etc/GMT+5',0,'en'],
  ['CY','키프로스','Cyprus','EUR','Asia/Nicosia',0,'en'],
  ['CZ','체코','Czechia','CZK','Europe/Prague',0,'en'],
  ['DE','독일','Germany','EUR','Europe/Berlin',0,'en'],
  ['DJ','지부티','Djibouti','DJF','Africa/Djibouti',0,'en'],
  ['DM','도미니카연방','Dominica','XCD','America/Dominica',0,'en'],
  ['DK','덴마크','Denmark','DKK','Europe/Copenhagen',0,'en'],
  ['DO','도미니카 공화국','Dominican Republic','DOP','America/Santo_Domingo',0,'en'],
  ['DZ','알제리','Algeria','DZD','Africa/Algiers',0,'en'],
  ['EC','에콰도르','Ecuador','USD','America/Guayaquil',1,'en'],
  ['EG','이집트','Egypt','EGP','Africa/Cairo',0,'en'],
  ['ER','에리트레아','Eritrea','ERN','Africa/Asmara',0,'en'],
  ['ES','스페인','Spain','EUR','Europe/Madrid',1,'en'],
  ['EE','에스토니아','Estonia','EUR','Europe/Tallinn',0,'en'],
  ['ET','에티오피아','Ethiopia','ETB','Africa/Addis_Ababa',0,'en'],
  ['FI','핀란드','Finland','EUR','Europe/Helsinki',0,'en'],
  ['FJ','피지','Fiji','FJD','Pacific/Fiji',0,'en'],
  ['FK','포클랜드 제도','Falkland Islands','FKP','Atlantic/Stanley',0,'en'],
  ['FR','프랑스','France','EUR','Europe/Paris',0,'en'],
  ['FO','페로 제도','Faroe Islands','DKK','Atlantic/Faroe',0,'en'],
  ['FM','미크로네시아','Micronesia','USD','Pacific/Pohnpei',1,'en'],
  ['GA','가봉','Gabon','XAF','Africa/Libreville',0,'en'],
  ['GB','영국','United Kingdom','GBP','Europe/London',0,'en'],
  ['GE','조지아','Georgia','GEL','Asia/Tbilisi',0,'en'],
  ['GG','건지 섬','Guernsey','GBP','Europe/Guernsey',0,'en'],
  ['GH','가나','Ghana','GHS','Africa/Accra',0,'en'],
  ['GI','지브롤터','Gibraltar','GIP','Europe/Gibraltar',0,'en'],
  ['GN','기니','Guinea','GNF','Africa/Conakry',0,'en'],
  ['GP','과들루프','Guadeloupe','EUR','America/Guadeloupe',0,'en'],
  ['GM','감비아','Gambia','GMD','Africa/Banjul',0,'en'],
  ['GW','기니비사우','Guinea-Bissau','XOF','Africa/Bissau',0,'en'],
  ['GQ','적도 기니','Equatorial Guinea','XAF','Africa/Malabo',0,'en'],
  ['GR','그리스','Greece','EUR','Europe/Athens',0,'en'],
  ['GD','그레나다','Grenada','XCD','America/Grenada',0,'en'],
  ['GL','그린란드','Greenland','DKK','America/Nuuk',1,'en'],
  ['GT','과테말라','Guatemala','GTQ','America/Guatemala',0,'en'],
  ['GF','프랑스령 기아나','French Guiana','EUR','America/Cayenne',0,'en'],
  ['GU','괌','Guam','USD','Pacific/Guam',0,'en'],
  ['GY','가이아나','Guyana','GYD','America/Guyana',0,'en'],
  ['HK','홍콩','Hong Kong','HKD','Asia/Hong_Kong',0,'zh-TW'],
  ['HN','온두라스','Honduras','HNL','America/Tegucigalpa',0,'en'],
  ['HR','크로아티아','Croatia','EUR','Europe/Zagreb',0,'en'],
  ['HT','아이티','Haiti','HTG','America/Port-au-Prince',0,'en'],
  ['HU','헝가리','Hungary','HUF','Europe/Budapest',0,'en'],
  ['ID','인도네시아','Indonesia','IDR','Asia/Makassar',1,'id'],
  ['IM','맨섬','Isle of Man','GBP','Europe/Isle_of_Man',0,'en'],
  ['IN','인도','India','INR','Asia/Kolkata',0,'en'],
  ['IE','아일랜드','Ireland','EUR','Europe/Dublin',0,'en'],
  ['IR','이란','Iran','IRR','Asia/Tehran',0,'en'],
  ['IQ','이라크','Iraq','IQD','Asia/Baghdad',0,'en'],
  ['IS','아이슬란드','Iceland','ISK','Atlantic/Reykjavik',0,'en'],
  ['IL','이스라엘','Israel','ILS','Asia/Jerusalem',0,'en'],
  ['IT','이탈리아','Italy','EUR','Europe/Rome',0,'en'],
  ['JM','자메이카','Jamaica','JMD','America/Jamaica',0,'en'],
  ['JE','저지 섬','Jersey','GBP','Europe/Jersey',0,'en'],
  ['JO','요르단','Jordan','JOD','Asia/Amman',0,'en'],
  ['JP','일본','Japan','JPY','Asia/Tokyo',0,'ja'],
  ['KZ','카자흐스탄','Kazakhstan','KZT','Asia/Almaty',1,'en'],
  ['KE','케냐','Kenya','KES','Africa/Nairobi',0,'en'],
  ['KG','키르기스스탄','Kyrgyzstan','KGS','Asia/Bishkek',0,'en'],
  ['KH','캄보디아','Cambodia','KHR','Asia/Phnom_Penh',0,'en'],
  ['KI','키리바시','Kiribati','AUD','Pacific/Tarawa',1,'en'],
  ['KN','세인트키츠 네비스','Saint Kitts and Nevis','XCD','America/St_Kitts',0,'en'],
  ['KR','한국','South Korea','KRW','Asia/Seoul',0,'ko'],
  ['XK','코소보','Kosovo','EUR','Europe/Belgrade',0,'en'],
  ['KW','쿠웨이트','Kuwait','KWD','Asia/Baghdad',0,'en'],
  ['LA','라오스','Laos','LAK','Asia/Vientiane',0,'en'],
  ['LB','레바논','Lebanon','LBP','Asia/Beirut',0,'en'],
  ['LR','라이베리아','Liberia','LRD','Africa/Monrovia',0,'en'],
  ['LY','리비아','Libya','LYD','Africa/Tripoli',0,'en'],
  ['LC','세인트루시아','Saint Lucia','XCD','America/St_Lucia',0,'en'],
  ['LI','리히텐슈타인','Liechtenstein','CHF','Europe/Vaduz',0,'en'],
  ['LK','스리랑카','Sri Lanka','LKR','Asia/Colombo',0,'en'],
  ['LS','레소토','Lesotho','LSL','Africa/Maseru',0,'en'],
  ['LT','리투아니아','Lithuania','EUR','Europe/Vilnius',0,'en'],
  ['LU','룩셈부르크','Luxembourg','EUR','Europe/Luxembourg',0,'en'],
  ['LV','라트비아','Latvia','EUR','Europe/Riga',0,'en'],
  ['MO','마카오','Macau','MOP','Asia/Macau',0,'zh-TW'],
  ['MF','생마르탱','Saint Martin','EUR','Etc/GMT+4',0,'en'],
  ['MA','모로코','Morocco','MAD','Africa/Casablanca',0,'en'],
  ['MC','모나코','Monaco','EUR','Europe/Paris',0,'en'],
  ['MD','몰도바','Moldova','MDL','Europe/Chisinau',0,'en'],
  ['MG','마다가스카르','Madagascar','MGA','Indian/Antananarivo',0,'en'],
  ['MV','몰디브','Maldives','MVR','Indian/Maldives',0,'en'],
  ['MX','멕시코','Mexico','MXN','America/Mexico_City',1,'en'],
  ['MH','마셜 제도','Marshall Islands','USD','Etc/GMT-11',1,'en'],
  ['MK','북마케도니아','North Macedonia','MKD','Europe/Skopje',0,'en'],
  ['ML','말리','Mali','XOF','Africa/Bamako',0,'en'],
  ['MT','몰타','Malta','EUR','Europe/Malta',0,'en'],
  ['MM','미얀마','Myanmar','MMK','Asia/Yangon',0,'en'],
  ['ME','몬테네그로','Montenegro','EUR','Europe/Podgorica',0,'en'],
  ['MN','몽골','Mongolia','MNT','Asia/Ulaanbaatar',0,'en'],
  ['MP','북마리아나 제도','Northern Mariana Islands','USD','Pacific/Saipan',0,'en'],
  ['MZ','모잠비크','Mozambique','MZN','Africa/Maputo',0,'en'],
  ['MR','모리타니','Mauritania','MRU','Africa/Nouakchott',0,'en'],
  ['MS','몬트세랫','Montserrat','XCD','America/Montserrat',0,'en'],
  ['MQ','마르티니크','Martinique','EUR','America/Martinique',0,'en'],
  ['MU','모리셔스','Mauritius','MUR','Indian/Mauritius',0,'en'],
  ['MW','말라위','Malawi','MWK','Africa/Blantyre',0,'en'],
  ['MY','말레이시아','Malaysia','MYR','Asia/Kuala_Lumpur',0,'en'],
  ['YT','마요트','Mayotte','EUR','Indian/Mayotte',0,'en'],
  ['NA','나미비아','Namibia','NAD','Africa/Windhoek',0,'en'],
  ['NC','누벨칼레도니','New Caledonia','XPF','Pacific/Noumea',0,'en'],
  ['NE','니제르','Niger','XOF','Africa/Niamey',0,'en'],
  ['NG','나이지리아','Nigeria','NGN','Africa/Lagos',0,'en'],
  ['NI','니카라과','Nicaragua','NIO','America/Managua',0,'en'],
  ['NU','니우에','Niue','NZD','Pacific/Niue',0,'en'],
  ['NL','네덜란드','Netherlands','EUR','Europe/Amsterdam',0,'en'],
  ['NO','노르웨이','Norway','NOK','Europe/Oslo',0,'en'],
  ['NP','네팔','Nepal','NPR','Asia/Kathmandu',0,'en'],
  ['NR','나우루','Nauru','AUD','Pacific/Nauru',0,'en'],
  ['NZ','뉴질랜드','New Zealand','NZD','Pacific/Auckland',1,'en'],
  ['OM','오만','Oman','OMR','Asia/Muscat',0,'en'],
  ['PK','파키스탄','Pakistan','PKR','Asia/Karachi',0,'en'],
  ['PA','파나마','Panama','PAB','America/Panama',0,'en'],
  ['PE','페루','Peru','PEN','America/Lima',0,'en'],
  ['PH','필리핀','Philippines','PHP','Asia/Manila',0,'en'],
  ['PW','팔라우','Palau','USD','Pacific/Palau',0,'en'],
  ['PG','파푸아뉴기니','Papua New Guinea','PGK','Pacific/Port_Moresby',0,'en'],
  ['PL','폴란드','Poland','PLN','Europe/Warsaw',0,'en'],
  ['PR','푸에르토리코','Puerto Rico','USD','America/Puerto_Rico',0,'en'],
  ['KP','조선','North Korea','KPW','Asia/Pyongyang',0,'en'],
  ['PT','포르투갈','Portugal','EUR','Europe/Lisbon',1,'en'],
  ['PY','파라과이','Paraguay','PYG','America/Asuncion',0,'en'],
  ['PS','팔레스타인','Palestine','EGP','Asia/Hebron',0,'en'],
  ['PF','프랑스령 폴리네시아','French Polynesia','XPF','Pacific/Tahiti',1,'en'],
  ['QA','카타르','Qatar','QAR','Asia/Qatar',0,'en'],
  ['RE','레위니옹','Réunion','EUR','Indian/Reunion',0,'en'],
  ['RO','루마니아','Romania','RON','Europe/Bucharest',0,'en'],
  ['RU','러시아','Russia','RUB','Asia/Krasnoyarsk',1,'en'],
  ['RW','르완다','Rwanda','RWF','Africa/Kigali',0,'en'],
  ['SA','사우디아라비아','Saudi Arabia','SAR','Asia/Riyadh',0,'en'],
  ['SD','수단','Sudan','SDG','Africa/Khartoum',0,'en'],
  ['SN','세네갈','Senegal','XOF','Africa/Dakar',0,'en'],
  ['SG','싱가포르','Singapore','SGD','Asia/Singapore',0,'en'],
  ['SJ','스발바르 얀마옌 제도','Svalbard and Jan Mayen','NOK','Arctic/Longyearbyen',0,'en'],
  ['SB','솔로몬 제도','Solomon Islands','SBD','Pacific/Guadalcanal',0,'en'],
  ['SL','시에라리온','Sierra Leone','SLE','Africa/Freetown',0,'en'],
  ['SV','엘살바도르','El Salvador','USD','America/El_Salvador',0,'en'],
  ['SM','산마리노','San Marino','EUR','Europe/Rome',0,'en'],
  ['SO','소말리아','Somalia','SOS','Africa/Mogadishu',0,'en'],
  ['PM','생피에르 미클롱','Saint Pierre and Miquelon','EUR','America/Miquelon',0,'en'],
  ['RS','세르비아','Serbia','RSD','Europe/Belgrade',0,'en'],
  ['SS','남수단','South Sudan','SSP','Africa/Juba',0,'en'],
  ['ST','상투메 프린시페','São Tomé and Príncipe','STN','Africa/Sao_Tome',0,'en'],
  ['SR','수리남','Suriname','SRD','America/Paramaribo',0,'en'],
  ['SK','슬로바키아','Slovakia','EUR','Europe/Bratislava',0,'en'],
  ['SI','슬로베니아','Slovenia','EUR','Europe/Ljubljana',0,'en'],
  ['SE','스웨덴','Sweden','SEK','Europe/Stockholm',0,'en'],
  ['SZ','에스와티니','Eswatini','SZL','Africa/Mbabane',0,'en'],
  ['SX','신트마르턴','Sint Maarten','XCG','America/Lower_Princes',0,'en'],
  ['SC','세이셸','Seychelles','SCR','Indian/Mahe',0,'en'],
  ['SY','시리아','Syria','SYP','Asia/Damascus',0,'en'],
  ['TC','터크스 케이커스 제도','Turks and Caicos Islands','USD','America/Grand_Turk',0,'en'],
  ['TD','차드','Chad','XAF','Africa/Ndjamena',0,'en'],
  ['TG','토고','Togo','XOF','Africa/Lome',0,'en'],
  ['TH','태국','Thailand','THB','Asia/Bangkok',0,'th'],
  ['TJ','타지키스탄','Tajikistan','TJS','Asia/Dushanbe',0,'en'],
  ['TK','토켈라우','Tokelau','NZD','Pacific/Fakaofo',0,'en'],
  ['TM','투르크메니스탄','Turkmenistan','TMT','Asia/Ashgabat',0,'en'],
  ['TL','동티모르','Timor-Leste','USD','Asia/Dili',0,'en'],
  ['TO','통가','Tonga','TOP','Pacific/Tongatapu',0,'en'],
  ['TT','트리니다드 토바고','Trinidad and Tobago','TTD','America/Port_of_Spain',0,'en'],
  ['TN','튀니지','Tunisia','TND','Africa/Tunis',0,'en'],
  ['TR','튀르키예','Türkiye','TRY','Europe/Istanbul',0,'en'],
  ['TV','투발루','Tuvalu','AUD','Etc/GMT-12',0,'en'],
  ['TW','대만','Taiwan','TWD','Asia/Taipei',0,'zh-TW'],
  ['TZ','탄자니아','Tanzania','TZS','Africa/Dar_es_Salaam',0,'en'],
  ['UG','우간다','Uganda','UGX','Africa/Kampala',0,'en'],
  ['UA','우크라이나','Ukraine','UAH','Europe/Kyiv',0,'en'],
  ['UM','미국령 군소 제도','United States Minor Outlying Islands','USD','Pacific/Wake',1,'en'],
  ['UY','우루과이','Uruguay','UYU','America/Montevideo',0,'en'],
  ['US','미국','United States','USD','America/Chicago',1,'en'],
  ['UZ','우즈베키스탄','Uzbekistan','UZS','Asia/Tashkent',0,'en'],
  ['VA','바티칸','Vatican City','EUR','Europe/Rome',0,'en'],
  ['VC','세인트빈센트 그레나딘','Saint Vincent and the Grenadines','XCD','America/St_Vincent',0,'en'],
  ['VE','베네수엘라','Venezuela','VES','America/Caracas',0,'en'],
  ['VG','영국령 버진아일랜드','British Virgin Islands','USD','America/Tortola',0,'en'],
  ['VI','미국령 버진아일랜드','United States Virgin Islands','USD','America/St_Thomas',0,'en'],
  ['VN','베트남','Vietnam','VND','Asia/Ho_Chi_Minh',0,'vi'],
  ['VU','바누아투','Vanuatu','VUV','Pacific/Efate',0,'en'],
  ['WF','왈리스 퓌튀나','Wallis and Futuna','XPF','Pacific/Wallis',0,'en'],
  ['WS','사모아','Samoa','WST','Pacific/Apia',0,'en'],
  ['YE','예멘','Yemen','YER','Asia/Aden',0,'en'],
  ['ZA','남아프리카','South Africa','ZAR','Africa/Johannesburg',0,'en'],
  ['ZM','잠비아','Zambia','ZMW','Africa/Lusaka',0,'en'],
  ['ZW','짐바브웨','Zimbabwe','BWP','Africa/Harare',0,'en'],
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

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\s+/g, '');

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
  if (!/^[A-Z]{2}$/.test(cc) || !BY_CC.has(cc)) return '🌍';
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** 모든 나라(단위 테스트·검색용) */
export function allCountries(): CountryMeta[] {
  return [...BY_CC.values()];
}
