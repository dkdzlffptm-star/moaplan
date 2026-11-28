import { ChevronLeft, Mail, ShieldAlert, Smartphone, Trash2 } from 'lucide-react';
import { Logo } from './Logo';
import { navigate } from '../lib/router';

export function AccountDeletionPage() {
  return (
    <div className="app-shell">
      <header className="safe-top sticky top-0 z-30 flex items-center gap-2 border-b border-[#EEF1F5]/70 bg-surface/95 px-3 pb-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]"
          aria-label="뒤로"
        >
          <ChevronLeft size={21} />
        </button>
        <button type="button" onClick={() => navigate('/')} className="flex items-center gap-1.5">
          <Logo size={24} />
          <span className="text-[15px] font-extrabold text-ink">모아플랜</span>
        </button>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-2.5 py-1 text-[10.5px] font-bold text-[#C0392B]">
          <ShieldAlert size={12} /> 계정 및 데이터 삭제
        </span>
        <h1 className="mt-2 text-[21px] font-extrabold tracking-tight text-ink">모아플랜 계정 삭제 안내</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
          모아플랜은 이용자가 언제든 자신의 계정과 데이터를 삭제할 수 있도록 아래 두 가지 방법을 제공합니다. 앱을 설치하지 않아도 이메일로
          요청할 수 있습니다.
        </p>

        <section className="mt-4 rounded-2xl bg-white p-4 shadow-card">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF5FF] text-brand">
              <Smartphone size={16} />
            </span>
            <h2 className="text-[14px] font-bold text-ink">방법 1. 앱에서 바로 삭제 (즉시 처리)</h2>
          </div>
          <ol className="mt-2.5 space-y-1.5 text-[12px] leading-relaxed text-ink-soft">
            <li>1. 모아플랜 앱을 열고 로그인합니다.</li>
            <li>2. 오른쪽 위 톱니바퀴(설정) → 마이페이지로 이동합니다.</li>
            <li>3. 맨 아래 [회원 탈퇴 (계정 영구 삭제)]를 누릅니다.</li>
            <li>4. 삭제되는 데이터를 확인하고 동의에 체크한 뒤, ‘탈퇴’를 입력하고 [계정 영구 삭제]를 누릅니다.</li>
          </ol>
          <p className="mt-2 rounded-lg bg-[#F7F8FA] p-2.5 text-[11px] leading-relaxed text-ink-mute">
            앱에서 탈퇴하면 계정과 모든 데이터가 즉시 삭제되며 복구할 수 없습니다.
          </p>
        </section>

        <section className="mt-3 rounded-2xl bg-white p-4 shadow-card">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF6E5] text-[#9A6A00]">
              <Mail size={16} />
            </span>
            <h2 className="text-[14px] font-bold text-ink">방법 2. 이메일로 삭제 요청 (10일 이내 처리)</h2>
          </div>
          <p className="mt-2.5 text-[12px] leading-relaxed text-ink-soft">
            앱에 로그인할 수 없거나 설치되어 있지 않다면, 가입에 사용한 이메일 주소에서 아래 주소로 ‘계정 삭제 요청’을 보내 주세요.
          </p>
          <a
            href="mailto:dkdzlffptm@gmail.com?subject=%5B%EB%AA%A8%EC%95%84%ED%94%8C%EB%9E%9C%5D%20%EA%B3%84%EC%A0%95%20%EC%82%AD%EC%A0%9C%20%EC%9A%94%EC%B2%AD"
            className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-[#F2F4F6] py-3 text-[13px] font-bold text-ink-soft"
          >
            <Mail size={15} /> dkdzlffptm@gmail.com
          </a>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-mute">
            본인 확인을 위해 가입한 소셜 계정(Google·카카오·애플)의 이메일 주소를 함께 적어 주세요. 확인 후 10일 이내에 삭제를 완료하고
            회신드립니다.
          </p>
        </section>

        <section className="mt-3 rounded-2xl bg-white p-4 shadow-card">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF1F2] text-[#C0392B]">
              <Trash2 size={16} />
            </span>
            <h2 className="text-[14px] font-bold text-ink">삭제되는 데이터</h2>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-[12px] leading-relaxed text-ink-soft">
            <li>· 계정 정보(이름, 이메일, 소셜 로그인 식별자, 프로필 사진)</li>
            <li>· 내가 만든 모든 일정과 타임라인 장소</li>
            <li>· 체크리스트와 예상 비용</li>
            <li>· N빵 정산 내역(지출, 결제자, 참여자)</li>
            <li>· 공유 링크(즉시 만료되어 접근 불가)</li>
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-mute">
            관계 법령에 따라 보존이 필요한 결제·분쟁 기록이 있는 경우 해당 기간 동안 분리 보관 후 파기합니다. 자세한 내용은{' '}
            <button type="button" className="font-semibold text-brand underline underline-offset-2" onClick={() => navigate('/privacy')}>
              개인정보처리방침
            </button>
            을 참고해 주세요.
          </p>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={() => navigate('/privacy')}>
            개인정보처리방침
          </button>
          <button type="button" className="btn-primary" onClick={() => navigate('/')}>
            앱으로 돌아가기
          </button>
        </div>
        <p className="mt-4 text-center text-[10.5px] text-ink-faint">© 2026 MoaPlan · 시행일 2026년 11월 28일</p>
      </main>
    </div>
  );
}
