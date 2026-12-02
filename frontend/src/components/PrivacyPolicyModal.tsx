import React from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030407]/85 backdrop-blur-md animate-fadeIn">
      <div className="bg-[#080B12] border border-[#1558C9]/45 rounded-2xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl shadow-[#1558C9]/20 space-y-5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#1558C9]/25 pb-4">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            <h3 className="text-lg font-bold text-slate-100">Privacy Policy &amp; Data Protection</h3>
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
            <strong className="text-[#D4FF24]">Key Commitment:</strong> SAFE HIRE is built with a <em>Privacy-First</em> architecture. We never store or sell uploaded resumes, offer letters, or personal identifying information.
          </div>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">1. Document &amp; Offer Letter Processing</h4>
            <p className="text-slate-400 text-xs">
              When you upload an offer letter or paste appointment text for forensic analysis, the file is read in volatile memory (RAM) solely for the duration of the NLP and heuristic inspection. The raw document is immediately purged from memory once the audit score is generated.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">2. Account Credentials &amp; Cryptography</h4>
            <p className="text-slate-400 text-xs">
              All passwords are salt-hashed using one-way <strong>Bcrypt</strong> cryptography with high work factors. Verification tokens are signed using 256-bit high-entropy JWT secrets.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">3. Rate Limiting &amp; Anti-Abuse Telemetry</h4>
            <p className="text-slate-400 text-xs">
              Client IP addresses are temporarily logged in in-memory sliding-window caches to mitigate Distributed Denial-of-Service (DDoS) and brute-force password attacks. These records automatically expire every 60 seconds.
            </p>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-slate-100 text-sm">4. Compliance</h4>
            <p className="text-slate-400 text-xs">
              SAFE HIRE operates in full adherence with the Digital Personal Data Protection Act (DPDP) and international data confidentiality guidelines.
            </p>
          </section>
        </div>

        <div className="pt-3 border-t border-[#1558C9]/25 text-right">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] font-extrabold text-xs tracking-wide transition-all shadow-[0_0_16px_rgba(212,255,36,0.2)]"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );
};
