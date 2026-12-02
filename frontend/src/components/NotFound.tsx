import React from 'react';

interface Props {
  onBackToHome: () => void;
}

export const NotFound: React.FC<Props> = ({ onBackToHome }) => {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-xl w-full text-center space-y-6 bg-[#080B12]/90 backdrop-blur-xl border border-[#1558C9]/40 rounded-3xl p-8 sm:p-12 shadow-2xl shadow-[#1558C9]/20 relative overflow-hidden">
        {/* Glow ambient background */}
        <div className="absolute -top-16 -left-16 w-40 h-40 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -right-16 w-40 h-40 bg-[#1558C9]/25 rounded-full blur-3xl pointer-events-none"></div>

        {/* 404 Glitch Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold font-mono tracking-widest uppercase">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
          Error 404 • Sector Quarantined
        </div>

        {/* Big Glitch Title */}
        <div className="space-y-2">
          <h1 className="text-6xl sm:text-8xl font-black font-mono tracking-tighter bg-gradient-to-r from-[#D4FF24] via-white to-[#2D72E8] bg-clip-text text-transparent">
            404
          </h1>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-100">
            Security <span className="font-serif italic text-[#D4FF24]">Vector</span> Not Found
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
            The endpoint or resource you are looking for has been moved, blocked by firewall heuristics, or does not exist in the SAFE HIRE defense grid.
          </p>
        </div>

        {/* Terminal Box */}
        <div className="text-left bg-[#030407] border border-[#1558C9]/30 rounded-xl p-4 font-mono text-xs space-y-1.5 text-slate-400">
          <div className="flex items-center gap-1.5 text-slate-500 pb-1 border-b border-[#1558C9]/20">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#1558C9]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#D4FF24]"></span>
            <span className="ml-2 text-[10px] text-slate-400">DIAGNOSTIC_TRACE</span>
          </div>
          <p className="text-rose-400">ERR_ROUTING_TARGET_UNDEFINED: 0x404_SEC_BREACH</p>
          <p className="text-slate-500">&gt; Scanning active modules... [VERIFY, SCANNER, SCAM_FEED]</p>
          <p className="text-[#D4FF24]">&gt; Recommendation: Return to core verification terminal.</p>
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <button
            onClick={onBackToHome}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-extrabold text-sm text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] shadow-[0_0_24px_rgba(212,255,36,0.25)] transition-all transform hover:-translate-y-0.5"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>
            <span>Return to Security Hub</span>
          </button>
        </div>
      </div>
    </div>
  );
};
