import React, { useState } from 'react';
import { AuthResponse, getMe, getVisitorCount, trackActivity } from './services/api';
import AuthForm from './components/AuthForm';
import { ScannerHub } from './components/ScannerHub';
import { ResumeScorer } from './components/ResumeScorer';
import { SafeCompanyExplorer } from './components/SafeCompanyExplorer';
import { CommunityScamBoard } from './components/CommunityScamBoard';
import AdminDashboard from './components/AdminDashboard';
import { CookieBanner } from './components/CookieBanner';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { TermsModal } from './components/TermsModal';
import { NotFound } from './components/NotFound';
import { Footer } from './components/Footer';
import shieldLogo from './assets/safe-hire-shield.png';

function App() {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<'verify' | 'offer-scan' | 'resume' | 'safe-companies' | 'scam-board'>('offer-scan');
  const [selectedSafeCompany, setSelectedSafeCompany] = useState<{ company_name: string; cin?: string } | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [checkingSession, setCheckingSession] = useState(() =>
    typeof window !== 'undefined' ? Boolean(localStorage.getItem('token')) : false
  );
  const [visitorCount, setVisitorCount] = useState(0);

  const handleAuthSuccess = (userData: AuthResponse) => {
    setUser(userData);
    setShowAuthModal(false);
    setAuthPromptReason(null);
    localStorage.setItem('token', userData.access_token);
  };

  const requireAuth = (reason?: string) => {
    setAuthPromptReason(reason || 'Sign in to run verification checks, scans, and company searches.');
    setShowAuthModal(true);
  };

  React.useEffect(() => {
    const onAuthRequired = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string }>).detail;
      setUser(null);
      setShowAdmin(false);
      localStorage.removeItem('token');
      requireAuth(detail?.reason);
    };
    window.addEventListener('safehire:auth-required', onAuthRequired);
    return () => window.removeEventListener('safehire:auth-required', onAuthRequired);
  }, []);

  const handleLogout = () => {
    setUser(null);
    setShowAdmin(false);
    setIsNotFound(false);
    localStorage.removeItem('token');
  };

  const toggleAdminView = () => {
    setIsNotFound(false);
    setShowAdmin(!showAdmin);
  };

  // Restore session from token on startup
  React.useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setCheckingSession(false);
      return;
    }

    getMe(token)
      .then((me) => {
        setUser({ access_token: token, user: me });
      })
      .catch(() => {
        localStorage.removeItem('token');
      })
      .finally(() => setCheckingSession(false));
  }, []);

  // Fetch visitor count on startup
  React.useEffect(() => {
    getVisitorCount().then((count) => setVisitorCount(count));
  }, []);

  // Track which top-level section visitors & users open
  React.useEffect(() => {
    if (showAdmin || isNotFound || showAuthModal) return;
    const sectionLabels: Record<string, string> = {
      'offer-scan': 'Defense Hub',
      'resume': 'Resume ATS',
      'safe-companies': 'Safe Companies (8L MCA)',
      'scam-board': 'Scam Alerts Board',
      'verify': 'Job Verifier',
    };
    const label = sectionLabels[activeTab] || activeTab;
    trackActivity('Viewed Page', label, `Opened ${label} tab`);
  }, [activeTab, user, showAdmin, isNotFound, showAuthModal]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#030407] flex flex-col items-center justify-center">
        <div className="relative flex items-center justify-center mb-4">
          <div className="absolute w-24 h-24 bg-[#1558C9]/30 rounded-full blur-2xl animate-pulse"></div>
          <div className="w-12 h-12 border-4 border-[#1558C9]/40 border-t-[#D4FF24] rounded-full animate-spin"></div>
        </div>
        <p className="text-slate-400 font-medium tracking-wide text-sm">Initializing SAFE HIRE Security Core...</p>
      </div>
    );
  }

  const isAdmin = Boolean(user && user.user.role === 'admin');
  const isAuthenticated = Boolean(user);

  return (
    <div className="min-h-screen bg-[#030407] text-slate-100 relative overflow-x-hidden flex flex-col justify-between">
      {/* Electric Cobalt Blue ambient background glow effects */}
      <div className="fixed -top-24 left-1/4 w-[28rem] h-[28rem] bg-[#1558C9]/20 rounded-full blur-[120px] pointer-events-none -z-10"></div>
      <div className="fixed bottom-0 right-1/4 w-[26rem] h-[26rem] bg-[#1558C9]/15 rounded-full blur-[120px] pointer-events-none -z-10"></div>
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[16rem] bg-[#D4FF24]/[0.03] rounded-full blur-[130px] pointer-events-none -z-10"></div>

      <div>
        {/* Sleek Single-Row Midnight Glass Navbar */}
        <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#030407]/90 border-b border-[#1558C9]/25 shadow-2xl shadow-black/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3 h-16">
              {/* Left: Brand Logo + Compact Live Dot */}
              <div 
                className="flex items-center gap-2.5 cursor-pointer group shrink-0"
                onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('offer-scan'); }}
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1558C9] via-[#2D72E8] to-[#D4FF24] p-0.5 shadow-lg shadow-[#1558C9]/30 flex items-center justify-center transition-transform group-hover:scale-105">
                  <div className="w-full h-full bg-[#030407] rounded-[10px] flex items-center justify-center p-1">
                    <img src={shieldLogo} alt="SAFE HIRE" className="w-full h-full object-contain" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-black tracking-tight text-white whitespace-nowrap">
                    SAFE <span className="font-serif italic font-semibold text-[#D4FF24]">Hire</span>
                  </span>
                  <span
                    className="hidden xl:inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 bg-[#080B12] text-slate-300 border border-[#1558C9]/35 rounded-full"
                    title="Live Verifications"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF24] animate-pulse" />
                    <span className="font-mono text-[#D4FF24]">{visitorCount.toLocaleString()}</span>
                  </span>
                </div>
              </div>

              {/* Center: Single-Row Floating Navigation Pill */}
              {!isNotFound && (
                <nav className="hidden lg:flex items-center bg-[#080B12]/95 border border-[#1558C9]/35 rounded-full p-1 gap-0.5 shadow-inner">
                  <button
                    type="button"
                    onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('offer-scan'); }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                      !showAdmin && activeTab === 'offer-scan'
                        ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.25)]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1558C9]/15'
                    }`}
                  >
                    Defense Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('resume'); }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                      !showAdmin && activeTab === 'resume'
                        ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.25)]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1558C9]/15'
                    }`}
                  >
                    Resume ATS
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('safe-companies'); }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                      !showAdmin && activeTab === 'safe-companies'
                        ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.25)]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1558C9]/15'
                    }`}
                  >
                    Safe Companies
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('scam-board'); }}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                      !showAdmin && activeTab === 'scam-board'
                        ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.25)]'
                        : 'text-slate-400 hover:text-white hover:bg-[#1558C9]/15'
                    }`}
                  >
                    Scam Alerts
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={toggleAdminView}
                      className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                        showAdmin
                          ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.25)]'
                          : 'text-slate-400 hover:text-[#D4FF24] hover:bg-[#1558C9]/15'
                      }`}
                    >
                      Analytics
                    </button>
                  )}
                </nav>
              )}

              {/* Right: Unified Account + Logout Capsule OR Sign In CTA */}
              <div className="flex items-center shrink-0">
                {user ? (
                  <div className="flex items-center bg-[#080B12] border border-[#1558C9]/35 rounded-full pl-1.5 pr-1 py-1 gap-2 shadow-inner">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#1558C9] to-[#D4FF24] flex items-center justify-center text-xs font-extrabold text-[#030407] shrink-0">
                      {user.user.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="hidden sm:inline text-xs font-semibold text-slate-200 max-w-[130px] truncate">
                      {user.user.name}
                    </span>
                    {isAdmin && (
                      <span className="hidden md:inline-block text-[9px] uppercase font-bold bg-[#D4FF24]/15 text-[#D4FF24] px-1.5 py-0.5 rounded-full border border-[#D4FF24]/40">
                        Admin
                      </span>
                    )}
                    <span className="h-4 w-px bg-[#1558C9]/30" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-rose-300 hover:bg-rose-500/15 rounded-full transition whitespace-nowrap"
                      title="Sign Out"
                    >
                      Logout
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthPromptReason(null);
                      setShowAuthModal(true);
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] text-xs font-extrabold tracking-wide shadow-[0_0_16px_rgba(212,255,36,0.25)] transition whitespace-nowrap"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>

            {/* Mobile / Tablet Compact Pill Bar (hidden on desktop lg+) */}
            {!isNotFound && (
              <div className="flex lg:hidden items-center gap-1.5 border-t border-[#1558C9]/20 py-2 overflow-x-auto scrollbar-none">
                <button
                  type="button"
                  onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('offer-scan'); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    !showAdmin && activeTab === 'offer-scan' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Defense Hub
                </button>
                <button
                  type="button"
                  onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('resume'); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    !showAdmin && activeTab === 'resume' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Resume ATS
                </button>
                <button
                  type="button"
                  onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('safe-companies'); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    !showAdmin && activeTab === 'safe-companies' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Safe Companies
                </button>
                <button
                  type="button"
                  onClick={() => { setIsNotFound(false); setShowAdmin(false); setActiveTab('scam-board'); }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                    !showAdmin && activeTab === 'scam-board' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Scam Alerts
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={toggleAdminView}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                      showAdmin ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-[#D4FF24]'
                    }`}
                  >
                    Analytics
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main App Content */}
        <main className="relative py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
          {isNotFound ? (
            <NotFound onBackToHome={() => setIsNotFound(false)} />
          ) : showAdmin && isAdmin && user ? (
            <AdminDashboard token={user.access_token} />
          ) : activeTab === 'resume' ? (
            <div className="max-w-4xl mx-auto">
              <ResumeScorer
                isAuthenticated={isAuthenticated}
                onRequireAuth={requireAuth}
                onSwitchToOfferScan={() => {
                  setActiveTab('offer-scan');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          ) : activeTab === 'safe-companies' ? (
            <SafeCompanyExplorer
              isAuthenticated={isAuthenticated}
              onRequireAuth={requireAuth}
              onSelectCompany={(compName, cin) => {
                setSelectedSafeCompany({ company_name: compName, cin });
                setActiveTab('offer-scan');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activeTab === 'scam-board' ? (
            <CommunityScamBoard
              isAuthenticated={isAuthenticated}
              onRequireAuth={requireAuth}
              onExploreSafe={() => {
                setActiveTab('safe-companies');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : (
            <ScannerHub
              isAuthenticated={isAuthenticated}
              onRequireAuth={requireAuth}
              initialCompanyData={selectedSafeCompany}
              onOpenSafeCompanies={() => {
                setActiveTab('safe-companies');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenScamBoard={() => {
                setActiveTab('scam-board');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </main>
      </div>

      {/* Global Modern Footer */}
      <Footer
        onOpenPrivacy={() => setIsPrivacyOpen(true)}
        onOpenTerms={() => setIsTermsOpen(true)}
        onSelectTab={(tab) => {
          setIsNotFound(false);
          setShowAdmin(false);
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onTrigger404={() => {
          setIsNotFound(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Non-destructive Sign In Overlay Modal (preserves active inputs/uploads) */}
      {showAuthModal && !user && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#030407]/85 backdrop-blur-md">
          <AuthForm
            isModal
            promptBanner={authPromptReason}
            onAuthSuccess={handleAuthSuccess}
            onCancel={() => {
              setShowAuthModal(false);
              setAuthPromptReason(null);
            }}
          />
        </div>
      )}

      {/* Global Modals & Banner */}
      <CookieBanner />
      <PrivacyPolicyModal isOpen={isPrivacyOpen} onClose={() => setIsPrivacyOpen(false)} />
      <TermsModal isOpen={isTermsOpen} onClose={() => setIsTermsOpen(false)} />
    </div>
  );
}

export default App;
