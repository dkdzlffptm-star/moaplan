import { useEffect, useMemo, useRef, useState } from 'react';
import { AtSign, Check, Loader2, UserRound, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { useLang, useTranslate } from '../lib/i18n';
import type { AppUser } from '../types';

/** 닉네임에서 쓸 수 있는 아이디 후보를 만든다. 한글 이름이면 무작위 꼬리를 붙인다. */
export function suggestHandle(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  if (ascii.length >= 3) return ascii;
  return 'moa' + Math.floor(1000 + Math.random() * 9000);
}

function errorMessage(raw: string, tr: (ko: string, en: string) => string): string {
  const text = raw.toLowerCase();
  if (text.includes('nickname already taken') || text.includes('이미 사용 중인 닉네임')) {
    return tr('이미 사용 중인 닉네임이에요. 다른 닉네임을 정해 주세요.', 'That nickname is already taken. Please pick another.');
  }
  if (text.includes('handle already taken') || text.includes('이미 사용 중인 아이디')) {
    return tr('이미 사용 중인 아이디예요. 다른 아이디를 정해 주세요.', 'That handle is already taken. Please pick another.');
  }
  if (text.includes('reserved')) {
    return tr('사용할 수 없는 아이디예요. 다른 아이디를 정해 주세요.', 'That handle is reserved. Please pick another.');
  }
  if (text.includes('handle must be') || text.includes('아이디는')) {
    return tr('아이디는 영문 소문자·숫자·밑줄 3~20자로 정해 주세요.', 'Use 3-20 lowercase letters, numbers or _ for the handle.');
  }
  if (text.includes('nickname must be') || text.includes('닉네임은')) {
    return tr('닉네임은 1~20자로 정해 주세요.', 'Nickname must be 1-20 characters.');
  }
  return raw;
}

/**
 * 최초 닉네임·@아이디 설정(그리고 마이페이지 수정).
 * v10: 표시 닉네임은 중복을 허용하고, @아이디만 고유하게 유지한다(QA #6).
 *      흔한 이름('지민')이 첫 화면에서 막히지 않도록, 겹치는 사람은 `닉네임 (@아이디)` 로 구분한다.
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
  useLang();
  const toast = useToast();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleOk, setHandleOk] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [touchedHandle, setTouchedHandle] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // 열릴 때 현재 값(또는 추천값)을 채운다.
  useEffect(() => {
    if (!open) return;
    const base = user.name && user.name !== '나' ? user.name : user.is_guest ? '게스트' : '';
    setName(base);
    setHandle(user.handle || suggestHandle(base));
    setHandleOk(null);
    setTouchedHandle(Boolean(user.handle));
    setError('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 150);
    return () => window.clearTimeout(timer);
  }, [open, user.id, user.name, user.handle, user.is_guest]);

  const handleFormatOk = /^[a-z0-9_]{3,20}$/.test(handle.trim().replace(/^@+/, ''));
  /** 닉네임은 형식(1~20자)만 본다 — 중복은 허용. */
  const nameFormatOk = name.trim().length >= 1 && name.trim().length <= 20;

  // 400ms 디바운스로 @아이디 중복만 미리 확인한다(닉네임은 중복 허용).
  useEffect(() => {
    if (!open) return;
    const vName = name.trim();
    const vHandle = handle.trim().replace(/^@+/, '').toLowerCase();
    if (!nameFormatOk || !handleFormatOk) {
      setHandleOk(null);
      return;
    }
    setChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const result = await db.checkProfile(vName, vHandle);
        setHandleOk(result.handle_ok);
      } catch {
        // 확인 호출이 실패하면 제출할 때 서버가 다시 검사한다.
        setHandleOk(null);
      } finally {
        setChecking(false);
      }
    }, 400);
    return () => {
      window.clearTimeout(timer);
      setChecking(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, name, handle, handleFormatOk, nameFormatOk]);

  const canSubmit = useMemo(() => {
    if (!nameFormatOk || !handleFormatOk || saving || checking) return false;
    return handleOk !== false;
  }, [nameFormatOk, handleFormatOk, saving, checking, handleOk]);

  const submit = async () => {
    const vName = name.trim();
    const vHandle = handle.trim().replace(/^@+/, '').toLowerCase();
    if (!vName) {
      setError(tr('닉네임을 적어 주세요.', 'Please enter a nickname.'));
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(vHandle)) {
      setError(tr('아이디는 영문 소문자·숫자·밑줄 3~20자로 정해 주세요.', 'Use 3-20 lowercase letters, numbers or _ for the handle.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const updated = await db.setMyProfile(vName, vHandle);
      if (!updated) throw new Error(tr('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not save. Please try again.'));
      toast.show(
        firstTime
          ? tr(`환영해요, ${updated.name}님! @${updated.handle}로 초대받을 수 있어요.`, `Welcome, ${updated.name}! People can invite you as @${updated.handle}.`)
          : tr('닉네임·아이디를 저장했어요.', 'Nickname and handle saved.'),
        'success',
      );
      onDone(updated);
      onClose?.();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setError(errorMessage(raw, tr));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => onClose?.()}
      dismissable
      label={tr('닉네임과 아이디 정하기', 'Set your nickname and handle')}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-extrabold tracking-tight text-ink">
            {firstTime ? tr('닉네임과 아이디를 정해 주세요', 'Choose your nickname and handle') : tr('닉네임·아이디 수정', 'Edit nickname and handle')}
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
            {firstTime
              ? tr(
                  '일행에게 보일 이름과, 초대받을 때 쓰는 고유 아이디예요. 닉네임은 겹쳐도 되고, 초대는 @아이디로 구분해요.',
                  'This is the name your group sees plus the unique handle people use to invite you. Nicknames can repeat — the @handle tells people apart.',
                )
              : tr(
                  '바꾸면 함께하는 일정의 명단에도 바로 반영돼요. 닉네임은 겹쳐도 되고 @아이디만 고유해요.',
                  'Changes show up in every plan you share. Nicknames can repeat; only the @handle is unique.',
                )}
          </p>
        </div>
        {!firstTime && (
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-full p-1.5 text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('닫기', 'Close')}
          >
            <X size={18} />
          </button>
        )}
        {firstTime && (
          <button
            type="button"
            onClick={() => onClose?.()}
            className="shrink-0 rounded-full p-1.5 text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('나중에 정하기', 'Decide later')}
            data-testid="profile-skip"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-ink">
            <UserRound size={12} className="text-brand" /> {tr('닉네임 (일행에게 보이는 이름)', 'Nickname (shown to your group)')}
          </span>
          <input
            ref={inputRef}
            className="input mt-1 py-2.5 text-[15px] font-semibold"
            value={name}
            maxLength={20}
            placeholder={tr('예: 지민', 'e.g. Jimin')}
            onChange={(e) => {
              const next = e.target.value;
              setName(next);
              if (!touchedHandle) {
                setHandle(suggestHandle(next));
                setHandleOk(null);
              }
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
              <Check size={11} strokeWidth={3} /> {tr('이 이름으로 시작할 수 있어요 · 같은 이름을 여럿이 써도 돼요', 'You can use this name — nicknames do not have to be unique')}
            </span>
          )}
        </label>

        <label className="block">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-ink">
            <AtSign size={12} className="text-brand" /> {tr('아이디 (초대받을 때 쓰는 고유 아이디)', 'Handle (unique ID for invites)')}
          </span>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] font-bold text-ink-faint">@</span>
            <input
              className="input py-2.5 pl-7 text-[15px] font-semibold lowercase"
              value={handle}
              maxLength={20}
              placeholder="jimin"
              onChange={(e) => {
                setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                setHandleOk(null);
                setTouchedHandle(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void submit();
                }
              }}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              data-testid="profile-handle"
            />
            {checking && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint">
                <Loader2 size={14} className="animate-spin" />
              </span>
            )}
          </div>
          <span className="mt-1 block text-[10px] leading-relaxed text-ink-faint">
            {tr('영문 소문자·숫자·밑줄 3~20자 · 대소문자 구분 없이 겹칠 수 없어요', 'Lowercase letters, numbers or _ · 3-20 characters, unique')}
          </span>
          {handle.trim() && !handleFormatOk && (
            <span className="mt-0.5 block text-[10.5px] font-semibold text-[#C2410C]">
              {tr('3~20자, 영문 소문자·숫자·밑줄만 쓸 수 있어요.', 'Use 3-20 lowercase letters, numbers or _.')}
            </span>
          )}
          {handleFormatOk && handleOk === false && (
            <span className="mt-0.5 block text-[10.5px] font-semibold text-[#D14343]" data-testid="profile-handle-taken">
              {tr('이미 사용 중인 아이디예요. 다른 아이디를 정해 주세요.', 'That handle is already taken. Please pick another.')}
            </span>
          )}
          {handleFormatOk && handleOk === true && (
            <span className="mt-0.5 flex items-center gap-0.5 text-[10.5px] font-semibold text-[#0F8A4B]">
              <Check size={11} strokeWidth={3} /> {tr('사용할 수 있는 아이디예요', 'This handle is available')}
            </span>
          )}
        </label>

        {error && (
          <p className="rounded-xl bg-[#FFF1F2] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-[#B42318]" data-testid="profile-error">
            {error}
          </p>
        )}
      </div>

      <button
        type="button"
        className="btn-primary mt-4"
        disabled={!canSubmit}
        onClick={() => void submit()}
        data-testid="profile-save"
      >
        {saving ? tr('저장하는 중…', 'Saving…') : firstTime ? tr('이대로 시작하기', 'Start with this') : tr('저장하기', 'Save')}
      </button>
      {firstTime && (
        <>
          <button
            type="button"
            className="mt-2 w-full rounded-xl py-2.5 text-[12.5px] font-semibold text-ink-mute active:bg-[#F2F4F6]"
            onClick={() => {
              // 버튼 라벨과 결과를 맞춘다 — 누르면 지금 이름(게스트0000) 그대로 둘러보고, 그 사실을 알린다(v23.22).
              toast.show(
                tr(
                  `${name.trim() || user.name} 이름 그대로 둘러볼게요 · 마이에서 언제든 바꿀 수 있어요.`,
                  `Browsing as ${name.trim() || user.name} · you can change it in My anytime.`,
                ),
                'default',
              );
              onClose?.();
            }}
            data-testid="profile-later"
          >
            {tr('지금 이름 그대로 둘러보기', 'Browse with the current name')}
          </button>
          <p className="mt-1 text-center text-[10.5px] leading-relaxed text-ink-faint">
            {tr('나중에 마이페이지에서 언제든 바꿀 수 있어요.', 'You can change this anytime in My.')}
          </p>
        </>
      )}
    </Modal>
  );
}
