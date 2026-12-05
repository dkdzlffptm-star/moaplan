import { findDestination } from '../data/destinations';

export interface PlaceCoord {
  label: string;
  lat: number;
  lng: number;
  climate: 'temperate' | 'subtropical' | 'tropical' | 'cold';
}

export interface WeatherInfo {
  temp: number;
  text: string;
  emoji: string;
  location: string;
  source: 'live' | 'estimate';
}

const PLACES: { keys: string[]; coord: PlaceCoord }[] = [
  { keys: ['오사카', '교토', '난바'], coord: { label: '오사카', lat: 34.6937, lng: 135.5023, climate: 'temperate' } },
  { keys: ['도쿄', '신주쿠', '시부야'], coord: { label: '도쿄', lat: 35.6762, lng: 139.6503, climate: 'temperate' } },
  { keys: ['후쿠오카', '규슈'], coord: { label: '후쿠오카', lat: 33.5904, lng: 130.4017, climate: 'temperate' } },
  { keys: ['제주', '서귀포'], coord: { label: '제주', lat: 33.4996, lng: 126.5312, climate: 'subtropical' } },
  { keys: ['부산'], coord: { label: '부산', lat: 35.1796, lng: 129.0756, climate: 'temperate' } },
  { keys: ['강릉'], coord: { label: '강릉', lat: 37.7519, lng: 128.8761, climate: 'temperate' } },
  { keys: ['다낭', '호이안'], coord: { label: '다낭', lat: 16.0544, lng: 108.2022, climate: 'tropical' } },
  { keys: ['방콕', '태국'], coord: { label: '방콕', lat: 13.7563, lng: 100.5018, climate: 'tropical' } },
  { keys: ['타이베이', '대만'], coord: { label: '타이베이', lat: 25.033, lng: 121.5654, climate: 'subtropical' } },
  { keys: ['홍콩'], coord: { label: '홍콩', lat: 22.3193, lng: 114.1694, climate: 'subtropical' } },
  { keys: ['파리'], coord: { label: '파리', lat: 48.8566, lng: 2.3522, climate: 'temperate' } },
  { keys: ['뉴욕'], coord: { label: '뉴욕', lat: 40.7128, lng: -74.006, climate: 'cold' } },
  { keys: ['서울', '성수', '홍대', '여의도', '한강'], coord: { label: '서울', lat: 37.5665, lng: 126.978, climate: 'temperate' } },
];

export function destinationCoord(destination: string): PlaceCoord | null {
  // 나라·도시 사전에 있으면 그 좌표를 그대로 — 보홀·엘니도·칸쿤처럼 새로 추가된 곳도 날씨가 나온다.
  const known = findDestination(destination);
  if (known) {
    const abs = Math.abs(known.lat);
    const climate: PlaceCoord['climate'] =
      abs < 23.5 ? 'tropical' : abs < 35 ? 'subtropical' : abs < 50 ? 'temperate' : 'cold';
    return { label: known.city, lat: known.lat, lng: known.lng, climate };
  }
  const t = (destination || '').toLowerCase();
  for (const p of PLACES) {
    if (p.keys.some((k) => t.includes(k.toLowerCase()))) return p.coord;
  }
  return null;
}

const WEATHER_CODE: Record<number, { text: string; emoji: string }> = {
  0: { text: '맑음', emoji: '☀️' },
  1: { text: '대체로 맑음', emoji: '🌤️' },
  2: { text: '구름 조금', emoji: '⛅' },
  3: { text: '흐림', emoji: '☁️' },
  45: { text: '안개', emoji: '🌫️' },
  48: { text: '안개', emoji: '🌫️' },
  51: { text: '이슬비', emoji: '🌦️' },
  53: { text: '이슬비', emoji: '🌦️' },
  55: { text: '이슬비', emoji: '🌦️' },
  61: { text: '비', emoji: '🌧️' },
  63: { text: '비', emoji: '🌧️' },
  65: { text: '강한 비', emoji: '🌧️' },
  71: { text: '눈', emoji: '🌨️' },
  73: { text: '눈', emoji: '🌨️' },
  75: { text: '많은 눈', emoji: '❄️' },
  80: { text: '소나기', emoji: '🌦️' },
  81: { text: '소나기', emoji: '🌦️' },
  82: { text: '강한 소나기', emoji: '⛈️' },
  95: { text: '천둥번개', emoji: '⛈️' },
};

function estimateWeather(climate: PlaceCoord['climate'], month: number): WeatherInfo {
  // 위도·계절 기반의 현실적인 추정값 (API 실패 시 표시)
  const seasonal: Record<string, number[]> = {
    temperate: [1, 3, 9, 16, 21, 25, 28, 29, 24, 18, 10, 3],
    subtropical: [6, 8, 12, 17, 21, 25, 29, 30, 26, 21, 15, 9],
    tropical: [24, 25, 27, 29, 30, 30, 30, 30, 29, 27, 26, 24],
    cold: [0, 1, 6, 12, 18, 23, 26, 25, 21, 14, 8, 3],
  };
  const arr = seasonal[climate];
  const temp = arr[Math.max(0, Math.min(11, month - 1))];
  return {
    temp,
    text: climate === 'tropical' ? '대체로 맑음' : '구름 조금',
    emoji: climate === 'tropical' ? '🌤️' : '⛅',
    location: '',
    source: 'estimate',
  };
}

export async function fetchWeather(destination: string): Promise<WeatherInfo | null> {
  const coord = destinationCoord(destination);
  if (!coord) return null;
  const fallback = (): WeatherInfo => ({
    ...estimateWeather(coord.climate, new Date().getMonth() + 1),
    location: coord.label,
  });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat}&longitude=${coord.lng}&current=temperature_2m,weather_code&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return fallback();
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (typeof temp !== 'number') return fallback();
    const meta = (typeof code === 'number' && WEATHER_CODE[code]) || { text: '맑음', emoji: '☀️' };
    return { temp: Math.round(temp), text: meta.text, emoji: meta.emoji, location: coord.label, source: 'live' };
  } catch {
    return fallback();
  }
}
