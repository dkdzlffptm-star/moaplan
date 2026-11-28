export function Logo({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}icon-192.png`}
      alt="모아플랜 로고"
      width={size}
      height={size}
      className={`rounded-[26%] shadow-[0_2px_6px_rgba(49,134,255,0.28)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
