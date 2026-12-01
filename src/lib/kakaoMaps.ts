/**
 * 카카오맵 JS SDK 로더(공용).
 *
 * - 카카오 디벨로퍼스 > 내 애플리케이션 > 앱 키 > **JavaScript 키**.
 *   플랫폼 > Web 에 `https://dkdzlffptm-star.github.io` 를 등록하고, 제품 설정 > 카카오맵 을 **사용 ON** 해야 한다.
 * - `autoload=false` + `kakao.maps.load()` 로 초기화한다(동적 script 주입 시 기본 document.write 가 차단됨).
 * - 지도(`KakaoMapView`)와 장소 검색(`lib/geocode.ts` 의 `searchKakao`)이 같은 로더를 공유한다.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { KAKAO_MAPS_API_KEY } from './mapTiles';

export type Kakao = any;

declare global {
  interface Window {
    kakao?: Kakao;
    /** 검증 스크립트가 클릭 이벤트를 흉내 낼 때 쓰는 참조. */
    __moaplanKakaoMap?: any;
  }
}

let loader: Promise<Kakao> | null = null;

export function loadKakaoMaps(): Promise<Kakao> {
  if (window.kakao?.maps?.services) return Promise.resolve(window.kakao);
  if (!KAKAO_MAPS_API_KEY) return Promise.reject(new Error('kakao key missing'));
  if (loader) return loader;
  loader = new Promise<Kakao>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('kakao maps timeout')), 9000);
    const script = document.createElement('script');
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
      KAKAO_MAPS_API_KEY,
    )}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = () => {
      window.clearTimeout(timer);
      const kakao = window.kakao;
      if (!kakao?.maps?.load) return reject(new Error('kakao maps unavailable'));
      kakao.maps.load(() => resolve(kakao));
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('kakao maps load error'));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    loader = null;
    throw error;
  });
  return loader;
}

/** 이미 로드된 카카오 SDK(없으면 null) — 검색 1순위 판단용. */
export function kakaoMapsReady(): boolean {
  return Boolean(window.kakao?.maps?.services);
}
