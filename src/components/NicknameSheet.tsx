import { useEffect, useRef, useState } from 'react';
import { Loader2, UserRound } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { useTranslate } from '../lib/i18n';
import { errorMessage } from '../lib/format';
import type { AppUser } from '../types';

/** 닉네임에서 초대용 내부 아이디를 만든다(화면에는 드러내지 않는다). */
function handleFor(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  if (ascii.length >= 3) return ascii;
  return `moa${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * 협업 동작(편집·투표·도착 현황·코멘트)을 처음 시도할 때 한 칸으로 묻는 닉네임 시트(v23.25).
 *
 * - 첫 진입에서는 뜨지 않는다. 실제로 무언가를 하려 할 때만 나온다.
 * - @아이디 입력 칸은 없다 — 내부 식별자는 닉네임에서 자동으로 만들고 화면에 노출하지 않는다.
 * - '나중에'를 누르면 이 기기에서는 다시 묻지 않고, 게스트 이름 그대로 쓴다.
 */
export function NicknameSheet({
  open,
  user,
  onDone,
  onClose,
}: {
  open: boolean;
  user: AppUser;
  onDone: (user: AppUser) => void;
  onClose: () => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(user.name && user.name !== '나' && !/^(게스트|Guest)\d*$/.test(user.name) ? user.name : '');
    setError('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 180);
    return () => window.clearTimeout(timer);
  }, [open, user.name]);

  const save = async () => {
    const value = name.trim();
    if (!value) {
      setError(tr('일행에게 보일 이름을 한 칸만 적어 주세요.', 'Just type the name your group will see.'));
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    setError('');
    let handle = user.handle || handleFor(value);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const updated = await db.setMyProfile(value, handle);
        if (!updated) throw new Error(tr('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not save. Please try again.'));
        toast.show(tr(`이제 ${updated.name}님으로 함께 써요.`, `You're now ${updated.name} for everyone.`), 'success');
        onDone(updated);
        return;
      } catch (err) {
        // Supabase 오류는 Error 인스턴스가 아니라 {message} 객체다 — errorMessage 로 꺼내야 문구가 산다.
        const raw = errorMessage(err);
        if (/handle/i.test(raw) && /taken|사용 중/i.test(raw)) {
          // 자동으로 만든 아이디가 이미 쓰이면 다른 꼬리로 한 번 더 시도한다.
          handle = `moa${Math.floor(1000 + Math.random() * 9000)}`;
          continue;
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
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('일행에게 보일 이름', 'The name your group sees')}
      subtitle={tr('한 칸이면 충분해요 · 나중에 마이에서 바꿀 수 있어요.', 'One field is enough — change it anytime in My.')}
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={() => void save()} data-testid="nickname-save">
          {saving ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> : <UserRound size={15} />}
          {saving ? tr('저장하는 중…', 'Saving…') : tr('이 이름으로 함께 쓰기', 'Use this name')}
        </button>
      }
    >
      <label className="block">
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
              void save();
            }
          }}
          data-testid="nickname-name"
        />
      </label>
      {error && (
        <p className="mt-2 rounded-xl bg-[#FFF1F2] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-[#B42318]" data-testid="nickname-error">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-2 w-full rounded-xl py-2.5 text-[12px] font-semibold text-ink-mute active:bg-[#F2F4F6]"
        data-testid="nickname-later"
      >
        {tr(`지금 이름(${user.name}) 그대로 쓸게요`, `Keep ${user.name} for now`)}
      </button>
    </Sheet>
  );
}
