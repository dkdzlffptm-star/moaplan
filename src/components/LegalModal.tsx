import { useEffect, useState } from 'react';
import { LEGAL_DISCLAIMER, LEGAL_DOCS } from '../content/legal';
import { Modal } from './ui/Modal';

export function LegalModal({
  open,
  docId,
  onClose,
}: {
  open: boolean;
  docId: 'privacy' | 'terms';
  onClose: () => void;
}) {
  const [current, setCurrent] = useState<'privacy' | 'terms'>(docId);

  useEffect(() => {
    if (open) setCurrent(docId);
  }, [open, docId]);

  const doc = LEGAL_DOCS.find((d) => d.id === current) ?? LEGAL_DOCS[0];

  return (
    <Modal open={open} onClose={onClose} label={doc.title}>
      <div className="flex gap-1 rounded-xl bg-[#F2F4F6] p-1">
        {LEGAL_DOCS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setCurrent(d.id)}
            className={`flex-1 rounded-lg py-2 text-[12.5px] font-semibold transition-all ${
              current === d.id ? 'bg-white text-ink shadow-sm' : 'text-ink-mute'
            }`}
          >
            {d.title}
          </button>
        ))}
      </div>

      <h2 className="mt-4 text-[18px] font-extrabold text-ink">{doc.title}</h2>
      <p className="mt-0.5 text-[11.5px] text-ink-faint">최종 업데이트 {doc.updated}</p>
      <p className="mt-3 rounded-xl bg-[#F7F8FA] p-3 text-[12px] leading-relaxed text-ink-soft">{doc.intro}</p>

      <div className="mt-4 space-y-4">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h3 className="text-[13.5px] font-bold text-ink">{section.heading}</h3>
            <div className="mt-1.5 space-y-1">
              {section.body.map((line) => (
                <p key={line} className="text-[12px] leading-[1.75] text-ink-soft">
                  {line}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-5 rounded-xl border border-[#FFE2B8] bg-[#FFF8EC] p-3 text-[11.5px] leading-relaxed text-[#8A5A12]">
        {LEGAL_DISCLAIMER}
      </p>

      <button type="button" className="btn-ghost mt-4 w-full" onClick={onClose}>
        확인했습니다
      </button>
    </Modal>
  );
}
