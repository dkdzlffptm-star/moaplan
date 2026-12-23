/**
 * 앱 버전 한 곳.
 *
 * 예전에는 마이페이지 표시(`0.8.19 (v23.19)`)와 백업 파일 `version` 이 각자 하드코딩돼
 * 서로 다른 값이 찍혔다(v23.19 감사: 백업은 0.8.9). 배포 때 `package.json`·`public/sw.js`
 * 와 함께 이 파일만 고치면 화면·백업·서비스워커가 같은 값을 쓴다.
 *
 * `scripts/v239-unit-entry.ts` 가 `package.json`·`public/sw.js` 와 이 값을 대조한다.
 */
export const APP_VERSION = '0.8.112';
export const BUILD_TAG = 'v23.112';
export const APP_VERSION_LABEL = `${APP_VERSION} (${BUILD_TAG})`;
export const SW_CACHE_VERSION = `moaplan-${BUILD_TAG}`;
