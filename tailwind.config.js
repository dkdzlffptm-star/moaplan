/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          /* v23.143 ① — 브랜드 강조색 저대비 90건 정비(3자 공통 1순위).
             DEFAULT #3186FF(흰 3.51:1 · brand-50 3.20:1 · canvas 3.24:1 · 흰 글씨 on 브랜드 3.51:1) →
             #175FD6(흰 5.76:1 · brand-50 5.25:1 · canvas 5.32:1 · subtle 5.09:1 · #E9EDF3 4.90:1) — WCAG AA 4.5:1 이상.
             밝은 #3186FF 는 500(장식·그라데이션 전용 — 글씨에 쓰지 않는다)으로 남겨 브랜드 인상을 유지한다. */
          DEFAULT: '#175FD6',
          50: '#EEF5FF',
          100: '#D9E8FF',
          200: '#B9D6FF',
          300: '#8CBEFF',
          400: '#5A9EFF',
          500: '#3186FF',
          600: '#1B6BE8',
          700: '#1655BA',
          800: '#164592',
          900: '#173C78',
        },
        /* v23.142 ① — 잔여 저대비 캡션 토큰 정비: mute #8B95A1(3.04:1) → #576372(흰 바탕 6.12:1 · #F4F6F9 5.65:1 · #EEF1F6 5.40:1),
           faint #B0B8C1(2.01:1) → #5F6B7A(흰 바탕 5.43:1 · #F4F6F9 5.01:1 · #EEF1F6 4.79:1). 둘 다 WCAG AA 4.5:1 이상. */
        ink: {
          DEFAULT: '#191F28',
          soft: '#4E5968',
          mute: '#576372',
          faint: '#5F6B7A',
        },
        surface: '#F4F6F9',
        /* ── v15 디자인 시스템 (제미나이 협업 설계안) ─────────────────
         * 표면 3계층: canvas(배경) → surface(카드/시트) → subtle(서브배경)
         * 보더: hairline(1px 카드 외곽선) / strongline(포커스·선택 강조)
         * 텍스트 4단계는 기존 ink(DEFAULT/soft/mute/faint)를 그대로 쓰고,
         * 다크모드용 -dark 토큰을 함께 둔다. */
        canvas: { DEFAULT: '#F4F6F9', dark: '#0E1116' },
        subtle: { DEFAULT: '#EEF1F6', dark: '#1F2630' },
        elevated: { DEFAULT: '#FFFFFF', dark: '#242C37' },
        hairline: { DEFAULT: '#E6E9EF', dark: '#28313E' },
        strongline: { DEFAULT: '#D1D6DF', dark: '#394556' },
        /* v23.143 ① — 상태 글자색 토큰(ink) 추가: 옅은 틴트 배경 위에서도 AA 4.5:1 이상.
           ok.ink #0B6E3B(틴트 #E8F7EF 5.74:1 · #F7F8FA 5.97:1 · 흰 6.35:1) ·
           warn.ink #7A5200(#FFF6E5 6.45:1 · #FFF3D6 6.28:1 · 흰 6.92:1) ·
           danger.ink #B92F2F(#FFECEE 5.27:1 · #FFF1F2 5.45:1 · 흰 5.98:1).
           이전 하드코딩 #0F8A4B(4.41/3.99) · #9A6A00(4.73/4.41) · #D14343(4.57/4.02) 는 AA 미달이었다. */
        ok: { DEFAULT: '#14A44D', dark: '#34D374', soft: '#E9F8EF', 'soft-dark': '#132E20', ink: '#0B6E3B' },
        warn: { DEFAULT: '#E58A00', dark: '#FBB03B', soft: '#FFF4E2', 'soft-dark': '#332510', ink: '#7A5200' },
        danger: { DEFAULT: '#F04452', dark: '#FF6470', soft: '#FFECEE', 'soft-dark': '#38181C', ink: '#B92F2F' },
        /* 카테고리 6종 — 이모지 대신 lucide 아이콘 + 저채도 틴트 */
        cat: {
          /* v23.143 ① — 식당·명소·이동 잉크를 틴트 배경 위 AA 4.5:1 로 조정(이전 3.48/4.38/3.93:1). */
          'food-bg': '#FFF1E8', 'food-ink': '#B5480A', 'food-bg-dark': '#362015', 'food-ink-dark': '#FF965C',
          'cafe-bg': '#F7F1E7', 'cafe-ink': '#8C5A2B', 'cafe-bg-dark': '#2F251A', 'cafe-ink-dark': '#D8A878',
          'sight-bg': '#EBF3FF', 'sight-ink': '#1F63D0', 'sight-bg-dark': '#172944', 'sight-ink-dark': '#6FA8FF',
          'stay-bg': '#F3EEFF', 'stay-ink': '#6E46D6', 'stay-bg-dark': '#261C40', 'stay-ink-dark': '#B194FF',
          'move-bg': '#E8F7F2', 'move-ink': '#0B6E52', 'move-bg-dark': '#132E26', 'move-ink-dark': '#4AD4A9',
          'etc-bg': '#EEF1F6', 'etc-ink': '#4E5968', 'etc-bg-dark': '#1F2630', 'etc-ink-dark': '#B8C1CE',
        },
      },
      fontSize: {
        /* 타이포 7단계 — 숫자(시간·금액·D-day)는 tabular-nums 와 함께 쓴다. */
        t1: ['26px', { lineHeight: '34px', letterSpacing: '-0.03em', fontWeight: '700' }],
        t2: ['22px', { lineHeight: '30px', letterSpacing: '-0.025em', fontWeight: '700' }],
        t3: ['18px', { lineHeight: '25px', letterSpacing: '-0.02em', fontWeight: '700' }],
        t4: ['16px', { lineHeight: '22px', letterSpacing: '-0.015em', fontWeight: '600' }],
        t5: ['14px', { lineHeight: '20px', letterSpacing: '-0.01em', fontWeight: '500' }],
        t6: ['13px', { lineHeight: '18px', letterSpacing: '-0.005em', fontWeight: '500' }],
        t7: ['11px', { lineHeight: '15px', letterSpacing: '0em', fontWeight: '600' }],
      },
      borderRadius: {
        /* v23.133 — 전면 디자인 개편: 카드·시트 곡률을 한 단계 키워 부드러운 여행 앱 톤으로 통일 */
        hero: '26px',
        card: '22px',
        box: '16px',
        btn: '16px',
        /* 기존 키 유지 */
        '2xl': '1rem',
        '3xl': '1.25rem',
        '4xl': '1.75rem',
      },
      fontFamily: {
        sans: [
          'Pretendard',
          '-apple-system',
          'BlinkMacSystemFont',
          "'Apple SD Gothic Neo'",
          "'Malgun Gothic'",
          "'Noto Sans KR'",
          'sans-serif',
        ],
      },
      boxShadow: {
        /* v23.133 — 그림자를 얇고 넓게: 카드가 배경 위에 떠 보이게(이전보다 2배 부드럽게) */
        card: '0 1px 2px rgba(17, 24, 39, 0.03), 0 6px 18px rgba(17, 24, 39, 0.06)',
        float: '0 8px 24px rgba(49, 134, 255, 0.28)',
        sheet: '0 -8px 32px rgba(17, 24, 39, 0.12)',
        hero: '0 10px 28px rgba(49, 134, 255, 0.13)',
        fab: '0 8px 22px rgba(49, 134, 255, 0.34)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'sheet-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop': {
          '0%': { transform: 'scale(0.92)', opacity: '0' },
          '60%': { transform: 'scale(1.02)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 260ms ease-out both',
        'sheet-up': 'sheet-up 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 200ms ease-out both',
        pop: 'pop 220ms ease-out both',
      },
    },
  },
  plugins: [],
};
