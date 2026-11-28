import { ChevronLeft, FileText, ShieldCheck } from 'lucide-react';
import { LEGAL_DISCLAIMER, LEGAL_DOCS } from '../content/legal';
import { Logo } from './Logo';
import { navigate } from '../lib/router';

export function LegalPage({ doc }: { doc: 'privacy' | 'terms' }) {
  const current = LEGAL_DOCS.find((d) => d.id === doc) ?? LEGAL_DOCS[0];
  const other = LEGAL_DOCS.find((d) => d.id !== doc) ?? LEGAL_DOCS[1];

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
        <span className="ml-auto rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-ink-mute shadow-sm">
          공식 문서
        </span>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] pt-4">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF5FF] text-brand">
            {doc === 'privacy' ? <ShieldCheck size={18} /> : <FileText size={18} />}
          </span>
          <div>
            <h1 className="text-[20px] font-extrabold tracking-tight text-ink">{current.title}</h1>
            <p className="text-[11px] text-ink-faint">최종 업데이트 {current.updated}</p>
          </div>
        </div>

        <p className="mt-4 rounded-2xl bg-white p-4 text-[12.5px] leading-[1.8] text-ink-soft shadow-card">{current.intro}</p>

        <article className="mt-3 space-y-5 rounded-2xl bg-white p-4 shadow-card">
          {current.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-[13.5px] font-bold text-ink">{section.heading}</h2>
              <div className="mt-1.5 space-y-1">
                {section.body.map((line) => (
                  <p key={line} className="text-[12px] leading-[1.8] text-ink-soft">
                    {line}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </article>

        <p className="mt-3 rounded-2xl border border-[#FFE2B8] bg-[#FFF8EC] p-3 text-[11.5px] leading-relaxed text-[#8A5A12]">
          {LEGAL_DISCLAIMER}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={() => navigate(doc === 'privacy' ? '/terms' : '/privacy')}>
            {other.title}
          </button>
          <button type="button" className="btn-ghost" onClick={() => navigate('/account-deletion')}>
            계정 삭제 안내
          </button>
        </div>

        <p className="mt-5 text-center text-[10.5px] leading-relaxed text-ink-faint">
          문의: dkdzlffptm@gmail.com
          <br />© 2026 MoaPlan
        </p>
      </main>
    </div>
  );
}
