/**
 * 날씨 맞춤 준비물 추천.
 *
 * 여행 기간(예보가 있으면 Day별 최저·최고·강수확률, 없으면 현재 날씨 하루)을 읽고
 * 비·추위·더위에 맞는 준비물을 골라 준다. 이미 체크리스트에 같은 물건이 있으면
 * (예: '우산' 이 있는데 '접이식 우산' 을 또 추천하지 않도록) 키워드로 걸러 낸다.
 */

export interface PackingDay {
  date?: string;
  tMin: number;
  tMax: number;
  /** 최대 강수확률 (%) */
  precip: number;
  /** WMO weather code */
  code: number;
}

export interface PackingItemDef {
  ko: string;
  en: string;
  /** 중복 판정용 키워드 — 기존 항목에 이 말이 들어 있으면 추천하지 않는다 */
  keys: string[];
}

export type PackingGroupId = 'rain' | 'cold' | 'hot';

export interface PackingGroup {
  id: PackingGroupId;
  emoji: string;
  labelKo: string;
  labelEn: string;
  reasonKo: string;
  reasonEn: string;
  items: PackingItemDef[];
}

const RAIN_CODES = new Set([51, 53, 55, 61, 63, 65, 80, 81, 82, 95]);
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);

const GROUPS: Record<PackingGroupId, { emoji: string; labelKo: string; labelEn: string; items: PackingItemDef[] }> = {
  rain: {
    emoji: '☔',
    labelKo: '비·눈 대비',
    labelEn: 'Rain & snow',
    items: [
      { ko: '접이식 우산', en: 'Folding umbrella', keys: ['우산', '양산'] },
      { ko: '방수 겉옷/우비', en: 'Rain jacket / poncho', keys: ['우비', '방수', '레인코트', '판초'] },
    ],
  },
  cold: {
    emoji: '🧣',
    labelKo: '추위 대비',
    labelEn: 'Cold weather',
    items: [
      { ko: '두꺼운 외투', en: 'Warm coat', keys: ['외투', '패딩', '코트', '자켓', '재킷', '점퍼', '다운'] },
      { ko: '목도리·장갑', en: 'Scarf & gloves', keys: ['목도리', '머플러', '장갑', '귀마개', '넥워머'] },
      { ko: '보습제·립밤', en: 'Lotion & lip balm', keys: ['보습', '립밤', '로션', '핸드크림'] },
    ],
  },
  hot: {
    emoji: '🧴',
    labelKo: '더위·햇볕 대비',
    labelEn: 'Heat & sun',
    items: [
      { ko: '선크림', en: 'Sunscreen', keys: ['선크림', '썬크림', '자외선', '선스프레이'] },
      { ko: '선글라스·모자', en: 'Sunglasses & hat', keys: ['선글라스', '모자', '캡', '햇빛가리개'] },
      { ko: '휴대용 선풍기·쿨링시트', en: 'Mini fan / cooling sheet', keys: ['선풍기', '쿨링', '부채', '아이스팩'] },
    ],
  },
};

export function isWetCode(code: number): boolean {
  return RAIN_CODES.has(code) || SNOW_CODES.has(code);
}

export function isSnowCode(code: number): boolean {
  return SNOW_CODES.has(code);
}

/** 소문자·공백·기호 제거 — '접이식 우산'과 '우산 '을 같은 말로 보기 위해. */
export function normalizeItemText(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[\s()[\]{}·.,/\\|'"`~!@#$%^&*+=_-]/g, '');
}

export function hasItemLike(existing: string[], item: PackingItemDef): boolean {
  const haystack = existing.map(normalizeItemText).filter(Boolean);
  const needle = normalizeItemText(item.ko);
  // 영어 화면에서 담은 항목('Umbrella', 'Rain jacket')도 같은 물건으로 본다.
  // 예전에는 한글 키워드만 봐서 영어로 담으면 같은 우산을 계속 추천했다(v23.0).
  const needleEn = normalizeItemText(item.en);
  return haystack.some((text) => {
    if (text === needle) return true;
    if (needle.includes(text) && text.length >= 2) return true;
    if (needleEn && (text.includes(needleEn) || (needleEn.includes(text) && text.length >= 4))) return true;
    return item.keys.some((key) => {
      const k = normalizeItemText(key);
      return k.length >= 1 && text.includes(k);
    });
  });
}

/**
 * 날짜별 날씨 → 준비물 묶음.
 * - 비/눈: 강수확률 40% 이상이거나 비·눈 코드
 * - 추위: 최저 8°C 이하
 * - 더위: 최고 26°C 이상
 *
 * v23.186 ③ — basis 를 'now'(예보 범위 밖 · 현지 현재 날씨 하루)로 넘기면 그 날의 tMin·tMax 가 둘 다
 *   현재 기온이라 "최저 7°" 로 적으면 사실과 다르다(현재 기온을 일 최저로 오독). 이때는 '현재 7°' 로 적는다.
 *   기본값은 'forecast' 라 기존 호출·계약은 그대로다.
 */
export function recommendPacking(days: PackingDay[], existing: string[] = [], basis: 'forecast' | 'now' = 'forecast'): PackingGroup[] {
  if (!Array.isArray(days) || days.length === 0) return [];
  const valid = days.filter(
    (day) => Number.isFinite(day.tMin) && Number.isFinite(day.tMax),
  );
  if (valid.length === 0) return [];

  const minLow = Math.min(...valid.map((day) => day.tMin));
  const maxHigh = Math.max(...valid.map((day) => day.tMax));
  const wettest = valid.reduce(
    (best, day) => (Math.max(day.precip, isWetCode(day.code) ? Math.max(day.precip, 50) : 0) > best.value
      ? { value: Math.max(day.precip, isWetCode(day.code) ? Math.max(day.precip, 50) : 0), day }
      : best),
    { value: -1, day: valid[0] },
  );
  const wetDays = valid.filter((day) => day.precip >= 40 || isWetCode(day.code));
  const snow = wetDays.some((day) => isSnowCode(day.code));

  const out: PackingGroup[] = [];
  const push = (id: PackingGroupId, reasonKo: string, reasonEn: string) => {
    const items = GROUPS[id].items.filter((item) => !hasItemLike(existing, item));
    if (items.length === 0) return;
    out.push({
      id,
      emoji: GROUPS[id].emoji,
      labelKo: GROUPS[id].labelKo,
      labelEn: GROUPS[id].labelEn,
      reasonKo,
      reasonEn,
      items,
    });
  };

  if (wetDays.length > 0) {
    const maxPrecip = Math.max(...wetDays.map((day) => day.precip));
    const reasonKo = snow && maxPrecip < 40 ? '눈 예보' : `비 예보 최대 ${maxPrecip}%`;
    const reasonEn = snow && maxPrecip < 40 ? 'Snow expected' : `Rain up to ${maxPrecip}%`;
    push('rain', reasonKo, reasonEn);
  }
  if (minLow <= 8) {
    push(
      'cold',
      basis === 'now' ? `현재 ${Math.round(minLow)}°` : `최저 ${Math.round(minLow)}°`,
      basis === 'now' ? `Now ${Math.round(minLow)}°` : `Low ${Math.round(minLow)}°`,
    );
  }
  if (maxHigh >= 26) {
    push(
      'hot',
      basis === 'now' ? `현재 ${Math.round(maxHigh)}°` : `최고 ${Math.round(maxHigh)}°`,
      basis === 'now' ? `Now ${Math.round(maxHigh)}°` : `High ${Math.round(maxHigh)}°`,
    );
  }

  // wettest 는 눈·비 판단에 함께 쓰지만 위에서 이미 계산했다 — 참조만 남겨 lint 를 피한다.
  void wettest;
  return out;
}

/** 추천 묶음을 한 번에 담을 때 쓸 전체 개수. */
export function packingCount(groups: PackingGroup[]): number {
  return groups.reduce((sum, group) => sum + group.items.length, 0);
}
