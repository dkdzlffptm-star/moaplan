/**
 * 주소 → 보관함 카드에 쓰는 짧은 지역명.
 *
 * 지도 검색·핀에서 받은 긴 주소('서울 성동구 아차산로9길 8')를 그대로 넣으면
 * 카드마다 지역 칩이 길어지므로 시·구·동 단위까지만 남긴다.
 * (보관함에 장소를 1탭으로 담을 때 사용자가 지역을 직접 적지 않아도 되게 한다.)
 */
import { findDestination } from '../data/destinations';
import { dataText, getLang } from './i18n';
const SHORT_METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종']);
export function regionFromAddress(address: string): string {
  const parts = (address ?? '').split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return '기타';
  // '서울 성동구'처럼 특별시·광역시를 줄여 쓴 주소도 시/도를 알아본다(v23.4).
  // '세종특별자치시'·'제주특별자치도' 처럼 특별자치 명칭도 시/도로 알아본다(v23.15).
  const metro = parts.find((part) => /(특별시|광역시|특별자치시|특별자치도|도)$/.test(part)) ?? parts.find((part) => SHORT_METRO.has(part));
  const district = parts.find((part) => /(구|군)$/.test(part));
  const city = parts.find((part) => /시$/.test(part));
  const dong = parts.find((part) => /(동|읍|면|리|가)$/.test(part));

  // 국내 — '서울 성동구', '부산 해운대구'처럼 시/도 + 구.
  // 특별자치시·도는 접미사를 떼어 '세종'·'제주' 로 — '경기도' 같은 도 이름은 그대로 둔다(짧게 줄이면 '경상북' 이 된다).
  const shortMetro = metro?.replace(/(특별시|광역시|특별자치시|특별자치도)$/, '') ?? '';
  // 짧은 시/도 이름 자체는 '서울'로 둔다(위 replace 는 '특별시'만 떼므로 그대로 남는다).
  if (shortMetro) return district && district !== metro ? `${shortMetro} ${district}` : shortMetro;
  // 해외 — '일본 오사카시 주오구 …'는 도시까지만('오사카'). 지역 칩이 길어지지 않게.
  if (city && district && district !== city) {
    const shortCity = city.replace(/시$/, '');
    return shortCity || district;
  }
  if (district) return district;
  if (city) return city.replace(/시$/, '') || city;
  if (dong) return dong;
  return parts[0];
}

/**
 * 구·군 이름의 영문 표기 — 지도 주소에서 만든 지역 칩('서울 성동구')을 EN 화면에서
 * 'Seoul Seongdong-gu' 로 보여 주기 위한 표다(v23.11).
 * 표에 없는 지역은 원래 글자를 그대로 둔다(없는 이름을 지어내지 않는다).
 */
const DISTRICT_EN: Record<string, string> = {
  종로구: 'Jongno-gu',
  중구: 'Jung-gu',
  용산구: 'Yongsan-gu',
  성동구: 'Seongdong-gu',
  광진구: 'Gwangjin-gu',
  동대문구: 'Dongdaemun-gu',
  중랑구: 'Jungnang-gu',
  성북구: 'Seongbuk-gu',
  강북구: 'Gangbuk-gu',
  도봉구: 'Dobong-gu',
  노원구: 'Nowon-gu',
  은평구: 'Eunpyeong-gu',
  서대문구: 'Seodaemun-gu',
  마포구: 'Mapo-gu',
  양천구: 'Yangcheon-gu',
  강서구: 'Gangseo-gu',
  구로구: 'Guro-gu',
  금천구: 'Geumcheon-gu',
  영등포구: 'Yeongdeungpo-gu',
  동작구: 'Dongjak-gu',
  관악구: 'Gwanak-gu',
  서초구: 'Seocho-gu',
  강남구: 'Gangnam-gu',
  송파구: 'Songpa-gu',
  강동구: 'Gangdong-gu',
  해운대구: 'Haeundae-gu',
  수영구: 'Suyeong-gu',
  사하구: 'Saha-gu',
  부산진구: 'Busanjin-gu',
  동래구: 'Dongnae-gu',
  남구: 'Nam-gu',
  연제구: 'Yeonje-gu',
  금정구: 'Geumjeong-gu',
  기장군: 'Gijang-gun',
  수성구: 'Suseong-gu',
  달서구: 'Dalseo-gu',
  유성구: 'Yuseong-gu',
  서구: 'Seo-gu',
};

/**
 * 보관함 지역 칩의 화면 표기.
 * 저장값(region)은 한국어 그대로 두고, EN 화면에서만 영문 도시·구 이름으로 바꾼다(v23.11).
 *   '오사카' → 'Osaka' · '서울 성동구' → 'Seoul Seongdong-gu' · '기타' → 'Other'
 */
export function regionDisplayLabel(region: string): string {
  const raw = (region ?? '').trim();
  if (!raw) return '';
  if (getLang() !== 'en') return raw;
  if (raw === '기타') return 'Other';
  const known = findDestination(raw);
  if (known && (raw === known.city || raw === known.label)) return known.cityEn || known.city;
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    // 시/도 + 구·군 — 시/도는 사전의 영문 도시명, 구·군은 표가 있으면 영문으로.
    const metro = findDestination(parts[0]);
    const rest = parts.slice(1).map((part) => DISTRICT_EN[part] ?? part);
    if (metro && metro.city === parts[0]) return [metro.cityEn || metro.city, ...rest].join(' ');
  }
  if (known) return known.cityEn || known.city;
  return dataText(raw);
}
