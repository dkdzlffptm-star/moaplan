/**
 * v23.156 ① — 카카오 공식 스타일 말풍선(인라인 SVG).
 * 06a 마이 백업·복원 카드 2단계 '카카오로 로그인'과 게스트 저장 시트 카카오 버튼에서
 * 로그인 화살표(LogIn) 대신 쓴다 — 노란 버튼 위에서도 어떤 서비스 로그인인지 한눈에 알아본다
 * (무료 · 외부 요청 없음 · aria-hidden 장식 · currentColor 로 버튼 글자색을 따른다).
 */
export function KakaoBubbleIcon({ size = 15, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`.trim()}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      data-testid="kakao-bubble-icon"
    >
      <path d="M12 3C6.477 3 2 6.463 2 10.734c0 2.708 1.595 5.087 4.005 6.545-.176.615-.57 2.236-.653 2.573-.104.43.146.425.307.31.127-.09 2.02-1.37 2.845-1.93.49.07.994.107 1.496.107 5.523 0 10-3.463 10-7.605C20 6.463 17.523 3 12 3z" />
    </svg>
  );
}
