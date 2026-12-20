import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, UserRound, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { errorMessage } from '../lib/format';
import type { AppUser } from '../types';

/**
 * 닉네임 설정·수정(v23.25).
 *
 * 예전에는 닉네임과 @아이디 두 칸을 함께 물었다. 사용자에게 @아이디는 외우거나 고를 이유가 없는
 * 내부 식별자였고, 초대도 닉네임 중심으로 바뀌어 화면에서는 한 칸(닉네임)만 묻는다.
 * 서버·초대 호환에 필요한 고유 아이디는 닉네임에서 자동으로 만들고, 이미 있으면 그대로 둔다.
 */
export function ProfileSetupModal({
  open,
  user,
  onDone,
  onClose,
  firstTime = false,
}: {
  open: boolean;
  user: AppUser;
  onDone: (user: AppUser) => void;
  onClose?: () => void;
  firstTime?: boolean;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const base = user.name && user.name !== '나' && !/^(게스트|Guest)\d*$/.test(user.name) ? user.name : '';
    setName(base);
    setError('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 150);
    return () => window.clearTimeout(timer);
  }, [open, user.id, user.name]);

  const nameFormatOk = name.trim().length >= 1 && name.trim().length <= 20;
  const canSubmit = useMemo(() => nameFormatOk && !saving, [nameFormatOk, saving]);

  /** 닉네임 → 내부 아이디(화면에 노출하지 않음). 한글 이름이면 무작위 꼬리. */
  const handleFor = (value: string) => {
    if (user.handle) return user.handle;
    const ascii = value
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 14);
    return ascii.length >= 3 ? ascii : `moa${Math.floor(1000 + Math.random() * 9000)}`;
  };

  const submit = async () => {
    const value = name.trim();
    if (!value) {
      setError(tr('닉네임을 적어 주세요.', 'Please enter a nickname.'));
      return;
    }
    setSaving(true);
    setError('');
    let handle = handleFor(value);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const updated = await db.setMyProfile(value, handle);
        if (!updated) throw new Error(tr('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not save. Please try again.'));
        toast.show(
          firstTime ? tr(`환영해요, ${updated.name}님!`, `Welcome, ${updated.name}!`) : tr('닉네임을 저장했어요.', 'Nickname saved.'),
          'success',
        );
        onDone(updated);
        onClose?.();
        return;
      } catch (err) {
        // Supabase 오류는 Error 인스턴스가 아니라 {message} 객체다 — errorMessage 로 꺼내야 문구가 산다.
        const raw = errorMessage(err);
        if (!user.handle && /handle/i.test(raw) && /taken|사용 중/i.test(raw)) {
          handle = `moa${Math.floor(1000 + Math.random() * 9000)}`;
          continue;
        }
        if (/handle/i.test(raw) && /taken|사용 중/i.test(raw)) {
          setError(tr('이미 쓰고 있는 이름이에요. 이름을 조금 바꿔서 저장해 주세요.', 'That name is already taken. Try a slightly different one.'));
          return;
        }
        setError(raw || tr('저장하지 못했어요.', 'Could not save.'));
        return;
      } finally {
        setSaving(false);
      }
    }
    setError(tr('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not save. Please try again.'));
  };

  return (
    <Modal open={open} onClose={() => onClose?.()} dismissable label={tr('닉네임 정하기', 'Set your nickname')}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">
            {firstTime ? tr('닉네임을 정해 주세요', 'Choose your nickname') : tr('닉네임 수정', 'Edit nickname')}
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
            {firstTime
              ? tr('일행에게 보일 이름이에요. 겹쳐도 괜찮아요.', 'This is the name your group sees. Duplicates are fine.')
              : tr('바꾸면 함께하는 일정의 명단에도 바로 반영돼요.', 'Changes show up in every plan you share.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onClose?.()}
          className="shrink-0 rounded-full p-1.5 text-ink-faint active:bg-[#F2F4F6]"
          aria-label={tr('닫기', 'Close')}
          data-testid="profile-skip"
        >
          <X size={18} />
        </button>
      </div>

      <label className="mt-4 block">
        <span className="flex items-center gap-1 text-[11.5px] font-bold text-ink">
          <UserRound size={12} className="text-brand" /> {tr('닉네임', 'Nickname')}
        </span>
        <input
          ref={inputRef}
          className="input mt-1 py-2.5 text-[15px] font-semibold"
          value={name}
          maxLength={20}
          placeholder={tr('예: 지민', 'e.g. Jimin')}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void submit();
            }
          }}
          data-testid="profile-name"
        />
        {nameFormatOk && (
          <span className="mt-1 flex items-center gap-0.5 text-[10.5px] font-semibold text-[#0F8A4B]" data-testid="profile-name-ok">
            <Check size={11} strokeWidth={3} /> {tr('이 이름으로 시작할 수 있어요', 'You can use this name')}
          </span>
        )}
      </label>

      {error && (
        <p className="mt-3 rounded-xl bg-[#FFF1F2] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-[#B42318]" data-testid="profile-error">
          {error}
        </p>
      )}

      <button type="button" className="btn-primary mt-4" disabled={!canSubmit} onClick={() => void submit()} data-testid="profile-save">
        {saving ? (
          <>
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> {tr('저장하는 중…', 'Saving…')}
          </>
        ) : firstTime ? (
          tr('이대로 시작하기', 'Start with this')
        ) : (
          tr('저장하기', 'Save')
        )}
      </button>
    </Modal>
  );
}

/** 하위 호환 — 예전 화면이 아이디 후보를 만들 때 쓰던 함수. */
export function suggestHandle(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  if (ascii.length >= 3) return ascii;
  return 'moa' + Math.floor(1000 + Math.random() * 9000);
}
