/**
 * 주소 → 보관함 카드에 쓰는 짧은 지역명.
 *
 * 지도 검색·핀에서 받은 긴 주소('서울 성동구 아차산로9길 8')를 그대로 넣으면
 * 카드마다 지역 칩이 길어지므로 시·구·동 단위까지만 남긴다.
 * (보관함에 장소를 1탭으로 담을 때 사용자가 지역을 직접 적지 않아도 되게 한다.)
 */
const SHORT_METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종']);

export function regionFromAddress(address: string): string {
  const parts = (address ?? '').split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0) return '기타';
  // '서울 성동구'처럼 특별시·광역시를 줄여 쓴 주소도 시/도를 알아본다(v23.4).
  const metro = parts.find((part) => /(특별시|광역시|도)$/.test(part)) ?? parts.find((part) => SHORT_METRO.has(part));
  const district = parts.find((part) => /(구|군)$/.test(part));
  const city = parts.find((part) => /시$/.test(part));
  const dong = parts.find((part) => /(동|읍|면|리|가)$/.test(part));

  // 국내 — '서울 성동구', '부산 해운대구'처럼 시/도 + 구.
  const shortMetro = metro?.replace(/(특별시|광역시)$/, '') ?? '';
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
