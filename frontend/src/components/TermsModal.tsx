import React from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const TermsModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030407]/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-[#080B12] border border-[#1558C9]/45 rounded-2xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl shadow-[#1558C9]/20 space-y-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#1558C9]/25 pb-4">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/>
              <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/>
              <path d="M7 21h10"/>
              <path d="M12 3v18"/>
              <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>
            </svg>
            <h3 className="text-lg font-bold text-slate-100">Terms of Service &amp; Advisory Disclaimer</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18"/>
              <path d="m6 6 12 12"/>
            </svg>
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
          <div className="p-3.5 bg-[#1558C9]/15 border border-[#1558C9]/35 rounded-xl text-slate-200">
            <strong className="text-[#D4FF24]">Advisory Notice:</strong> SAFE HIRE provides automated heuristic and machine-learning risk indicators for advisory guidance. It does not constitute formal legal counsel.
          </div>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">1. Fair Use Policy</h4>
            <p className="text-slate-400 text-xs">
              SAFE HIRE is free for students, job applicants, and recruiters. Automated bots, script spamming, or attempting to bypass rate limits using proxy rotation is strictly prohibited.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">2. Verification Accuracy &amp; Sources</h4>
            <p className="text-slate-400 text-xs">
              MCA CIN verification relies on public Ministry of Corporate Affairs data and regional registry records. While our models operate with over 98% empirical accuracy, candidates are always encouraged to cross-check directly with verified company HR teams before committing to job offers.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">3. Reporting Scam Syndicates</h4>
            <p className="text-slate-400 text-xs">
              Information submitted to the Community Scam Alert Board must reflect genuine fraud incidents. In case of financial extortion, candidates are strongly urged to file official reports with the Indian Cyber Crime Reporting Portal (<a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-[#D4FF24] underline">cybercrime.gov.in</a>).
            </p>
          </section>
        </div>

        <div className="pt-3 border-t border-[#1558C9]/25 text-right">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] font-extrabold text-xs tracking-wide transition-all shadow-[0_0_16px_rgba(212,255,36,0.2)]"
          >
            Agree &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
