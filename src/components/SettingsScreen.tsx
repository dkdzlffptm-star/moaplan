import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Crown,
  Database,
  FileText,
  Info,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { BottomNav } from './BottomNav';
import { LegalModal } from './LegalModal';
import { ProModal } from './ProModal';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { db, dataMode, modeLabel } from '../services/db';
import { usePro } from '../lib/pro';
import type { AppUser } from '../types';

const PROVIDER_LABEL: Record<AppUser['provider'], string> = {
  google: 'Google 로그인',
  kakao: '카카오 로그인',
  apple: 'Apple 로그인',
  guest: '게스트 (둘러보기)',
};

export function SettingsScreen({
  user,
  onBack,
  onSignedOut,
}: {
  user: AppUser;
  onBack: () => void;
  onSignedOut: () => void;
}) {
  const toast = useToast();
  const pro = usePro();
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [agreed, setAgreed] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [stats, setStats] = useState<{ plans: number; items: number }>({ plans: 0, items: 0 });

  useEffect(() => {
    (async () => {
      try {
        const plans = await db.listPlans();
        const counts = await Promise.all(plans.map(async (p) => (await db.listItems(p.id)).length));
        setStats({ plans: plans.length, items: counts.reduce((a, b) => a + b, 0) });
      } catch {
        /* 통계는 없어도 화면은 동작 */
      }
    })();
  }, []);

  const openDelete = () => {
    setStep(1);
    setAgreed(false);
    setConfirmText('');
    setDeleteOpen(true);
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await db.deleteAccount();
      setDeleteOpen(false);
      toast.show('계정과 모든 데이터를 삭제했어요.', 'success');
      onSignedOut();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '탈퇴 처리에 실패했어요.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const logout = async () => {
    try {
      await db.signOut();
      toast.show('로그아웃했어요.');
      onSignedOut();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '로그아웃에 실패했어요.', 'error');
    }
  };

  return (
    <div className="app-shell">
      <header className="safe-top sticky top-0 z-30 flex items-center gap-1 border-b border-[#EEF1F5]/70 bg-surface/95 px-2 pb-2 backdrop-blur-md">
        <button type="button" onClick={onBack} className="rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label="뒤로">
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[16px] font-extrabold text-ink">마이페이지</h1>
      </header>

      <main className="flex-1 space-y-3 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+92px)] pt-3">
        <section className="card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3186FF] to-[#7B61FF] text-[22px] font-extrabold text-white">
              {user.name.slice(0, 1) || '나'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-[17px] font-extrabold text-ink">{user.name}</h2>
                {user.is_guest ? (
                  <span className="chip bg-[#F2F4F6] text-ink-mute">게스트</span>
                ) : (
                  <ShieldCheck size={14} className="text-brand" />
                )}
              </div>
              <p className="mt-0.5 truncate text-[12px] text-ink-mute">{user.email || '이메일 없이 둘러보는 중'}</p>
              <p className="mt-0.5 text-[10.5px] text-ink-faint">{PROVIDER_LABEL[user.provider]}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-[#F7F8FA] px-3 py-2.5">
              <p className="text-[10.5px] font-semibold text-ink-mute">내 일정</p>
              <p className="mt-0.5 text-[17px] font-extrabold text-ink">{stats.plans}개</p>
            </div>
            <div className="rounded-xl bg-[#F7F8FA] px-3 py-2.5">
              <p className="text-[10.5px] font-semibold text-ink-mute">모은 장소</p>
              <p className="mt-0.5 text-[17px] font-extrabold text-ink">{stats.items}곳</p>
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setProOpen(true)}
          className="press flex w-full items-center gap-3 rounded-2xl bg-gradient-to-br from-[#1F2A44] to-[#111827] p-4 text-left text-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
            <Crown size={19} className="text-[#FFD76B]" />
          </span>
          <span className="flex-1">
            <span className="block text-[14px] font-bold">{pro ? '모아플랜 PRO 이용 중' : '모아플랜 PRO'}</span>
            <span className="mt-0.5 block text-[11px] text-white/65">{pro ? '포토북 무제한 · 플랜 B · AI 코스' : 'AI 무제한 · 여행 모드 · 7일 무료 체험'}</span>
          </span>
          <ChevronRight size={17} className="text-white/50" />
        </button>

        <section className="card overflow-hidden">
          <MenuRow icon={<FileText size={17} />} label="이용약관" onClick={() => setLegal('terms')} />
          <Divider />
          <MenuRow icon={<ShieldCheck size={17} />} label="개인정보처리방침" onClick={() => setLegal('privacy')} />
          <Divider />
          <MenuRow
            icon={<Database size={17} />}
            label="데이터 저장 방식"
            value={modeLabel}
            onClick={() =>
              toast.show(
                dataMode === 'demo'
                  ? '데모 모드예요. 모든 일정은 이 기기 브라우저에만 저장되고 서버로 전송되지 않아요.'
                  : 'Supabase와 연결되어 기기 간에 일정이 동기화돼요.',
              )
            }
          />
          <Divider />
          <MenuRow icon={<Info size={17} />} label="앱 버전" value="0.2.0 (v3 기능)" onClick={() => undefined} />
        </section>

        <section className="card overflow-hidden">
          <MenuRow icon={<UserRound size={17} />} label="로그아웃" onClick={logout} />
          <Divider />
          <MenuRow icon={<Trash2 size={17} />} label="회원 탈퇴 (계정 영구 삭제)" danger onClick={openDelete} />
        </section>

        {dataMode === 'demo' && (
          <p className="px-1 text-[10.5px] leading-relaxed text-ink-faint">
            지금은 데모 버전이에요. Supabase 환경변수를 설정하면 로그인과 데이터가 서버에 저장되고, 여러 기기에서 같은 일정을 볼 수
            있어요.
          </p>
        )}
        <p className="pb-2 text-center text-[10.5px] text-ink-faint">© 2026 MoaPlan · 문의 dkdzlffptm@gmail.com</p>
      </main>

      <BottomNav active="me" />
      <LegalModal open={legal !== null} docId={legal ?? 'privacy'} onClose={() => setLegal(null)} />
      <ProModal open={proOpen} onClose={() => setProOpen(false)} />

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        label="회원 탈퇴"
        dismissable={!deleting}
      >
        {step === 1 ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFECEE] text-[#D14343]">
                <AlertTriangle size={20} />
              </span>
              <h2 className="text-[17px] font-bold text-ink">회원 탈퇴 전 확인해 주세요</h2>
            </div>
            <ul className="mt-3 space-y-1.5 rounded-xl bg-[#FFF7F7] p-3 text-[12px] leading-relaxed text-[#8A2B2B]">
              <li>· 내 일정 {stats.plans}개와 장소 {stats.items}곳이 모두 삭제돼요.</li>
              <li>· 체크리스트, N빵 정산 내역도 함께 사라져요.</li>
              <li>· 공유 링크가 즉시 만료되어 친구도 볼 수 없어요.</li>
              <li>· 삭제된 데이터는 어떤 방법으로도 복구할 수 없어요.</li>
            </ul>
            <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-xl border border-[#EEF1F5] p-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#D14343]"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span className="text-[12px] leading-relaxed text-ink-soft">
                위 내용을 확인했고, 계정과 모든 데이터가 영구 삭제되는 것에 동의합니다.
              </span>
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setDeleteOpen(false)}>
                취소
              </button>
              <button
                type="button"
                disabled={!agreed}
                onClick={() => setStep(2)}
                className="flex flex-1 items-center justify-center rounded-xl bg-[#D14343] py-3 text-[14px] font-bold text-white disabled:opacity-40"
              >
                계속
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h2 className="text-[17px] font-bold text-ink">마지막 확인이에요</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              계정을 영구 삭제하려면 아래에 <strong className="text-[#D14343]">탈퇴</strong>를 입력해 주세요.
            </p>
            <input
              className="input mt-3"
              placeholder="탈퇴"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
            />
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setStep(1)} disabled={deleting}>
                이전
              </button>
              <button
                type="button"
                disabled={confirmText.trim() !== '탈퇴' || deleting}
                onClick={doDelete}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#D14343] py-3 text-[14px] font-bold text-white disabled:opacity-40"
              >
                <Trash2 size={15} /> {deleting ? '삭제 중…' : '계정 영구 삭제'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function MenuRow({
  icon,
  label,
  value,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-[#F7F8FA]">
      <span className={danger ? 'text-[#D14343]' : 'text-ink-mute'}>{icon}</span>
      <span className={`flex-1 text-[13.5px] font-semibold ${danger ? 'text-[#D14343]' : 'text-ink'}`}>{label}</span>
      {value && <span className="text-[11.5px] text-ink-faint">{value}</span>}
      <ChevronRight size={16} className="text-ink-faint" />
    </button>
  );
}

function Divider() {
  return <div className="mx-4 h-px bg-[#F2F4F6]" />;
}
