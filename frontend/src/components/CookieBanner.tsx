import React, { useState, useEffect } from 'react';

export const CookieBanner: React.FC = () => {
  const [showBanner, setShowBanner] = useState<boolean>(false);

  useEffect(() => {
    const consent = localStorage.getItem('safehire_cookie_consent');
    if (!consent) {
      setShowBanner(true);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('safehire_cookie_consent', 'accepted');
    setShowBanner(false);
  };

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-8 md:right-auto md:max-w-md z-50 animate-fadeIn">
      <div className="backdrop-blur-xl bg-[#080B12]/95 border border-[#1558C9]/45 rounded-2xl p-5 shadow-2xl shadow-[#1558C9]/20 text-slate-200 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#1558C9]/15 border border-[#1558C9]/40 text-[#D4FF24] shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[#D4FF24]">
              Cookie &amp; Security Storage Notice
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              We use essential encrypted session storage and security tokens to maintain your verified session and protect against brute-force attacks. No tracking telemetry is sold.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={handleAccept}
            className="flex-1 py-2 px-4 rounded-lg text-xs font-extrabold text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] shadow-[0_0_16px_rgba(212,255,36,0.2)] transition-all text-center"
          >
            Accept Security Storage
          </button>
          <button
            onClick={() => setShowBanner(false)}
            className="py-2 px-3 rounded-lg text-xs font-semibold text-slate-400 hover:text-white bg-[#030407] border border-[#1558C9]/30 hover:border-[#1558C9]/60 transition-all"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
