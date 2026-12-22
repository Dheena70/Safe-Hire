import React, { useState, useEffect } from 'react';
import {
  getScams,
  reportScam,
  voteScam,
  ScamRecord,
  ReportScamRequest,
  describeApiError,
} from '../services/api';

const SCAM_CATEGORIES = [
  'All',
  'Data Entry',
  'Telegram Task',
  'Fake MNC',
  'Abroad Job',
  'Fee Demand',
  'Other',
];

interface CommunityScamBoardProps {
  onExploreSafe?: () => void;
  isAuthenticated?: boolean;
  onRequireAuth?: (reason?: string) => void;
}

export const CommunityScamBoard: React.FC<CommunityScamBoardProps> = ({
  onExploreSafe,
  isAuthenticated = true,
  onRequireAuth,
}) => {
  const [scams, setScams] = useState<ScamRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());

  // Form state
  const [companyName, setCompanyName] = useState<string>('');
  const [jobTitle, setJobTitle] = useState<string>('');
  const [scamType, setScamType] = useState<string>('Data Entry');
  const [description, setDescription] = useState<string>('');
  const [contactInfo, setContactInfo] = useState<string>('');
  const [demandedAmount, setDemandedAmount] = useState<string>('');
  const [reportedBy, setReportedBy] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchScams = async (q = searchQuery, cat = selectedCategory) => {
    setLoading(true);
    try {
      const res = await getScams({
        q: q.trim() || undefined,
        category: cat !== 'All' ? cat : undefined,
      });
      setScams(res.scams);
    } catch (err) {
      console.error('Failed to load scam feed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScams(searchQuery, selectedCategory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth('Sign in to search the Community Scam Registry.');
      return;
    }
    fetchScams(searchQuery, selectedCategory);
  };

  const handleVote = async (scamId: string) => {
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth('Sign in to upvote and confirm scam reports.');
      return;
    }
    if (votedIds.has(scamId)) return;
    try {
      const res = await voteScam(scamId);
      setVotedIds((prev) => new Set(prev).add(scamId));
      setScams((prev) =>
        prev.map((s) => (s.id === scamId ? { ...s, votes: res.votes } : s))
      );
    } catch (err) {
      console.error('Voting failed:', err);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!companyName.trim() || !description.trim()) {
      setFormError('Company Name and Description are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: ReportScamRequest = {
        company_name: companyName.trim(),
        job_title: jobTitle.trim() || undefined,
        scam_type: scamType,
        description: description.trim(),
        contact_info: contactInfo.trim() || undefined,
        demanded_amount: demandedAmount.trim() || undefined,
        reported_by: reportedBy.trim() || 'Anonymous Reporter',
      };

      const res = await reportScam(payload);
      setScams((prev) => [res.scam, ...prev]);
      setSuccessMsg('Scam incident successfully posted! Thank you for protecting job seekers.');
      setCompanyName('');
      setJobTitle('');
      setDescription('');
      setContactInfo('');
      setDemandedAmount('');
      setReportedBy('');
      setTimeout(() => {
        setIsReportModalOpen(false);
        setSuccessMsg(null);
      }, 1500);
    } catch (err: any) {
      setFormError(describeApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#080B12] border border-[#1558C9]/45 p-6 sm:p-8 shadow-2xl shadow-[#1558C9]/15">
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-rose-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-[#1558C9]/20 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              <span>Live Fraud Feed</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              <span className="font-serif italic font-semibold text-[#D4FF24] pr-1.5">Community</span>
              Scam Alert Board
            </h2>
            <p className="text-sm text-slate-400 max-w-xl">
              Public crowd-sourced recruitment fraud registry. Search verified job scam syndicates, fake consultancy firms, and warn fellow candidates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onExploreSafe && (
              <button
                onClick={onExploreSafe}
                className="px-4 py-3 rounded-xl font-bold text-xs tracking-wide text-[#D4FF24] bg-[#D4FF24]/10 hover:bg-[#D4FF24]/20 border border-[#D4FF24]/35 transition-all flex items-center gap-2"
              >
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="2"/>
                  <path d="M7 7h10"/>
                  <path d="M7 12h10"/>
                  <path d="M7 17h10"/>
                </svg>
                <span>Search Safe Companies (7.99L)</span>
              </button>
            )}

            <button
              onClick={() => {
                if (!isAuthenticated && onRequireAuth) {
                  onRequireAuth('Sign in to report a fraudulent company or job scam.');
                  return;
                }
                setIsReportModalOpen(true);
              }}
              className="px-5 py-3 rounded-xl font-extrabold text-xs tracking-wide text-white bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-orange-500 shadow-lg shadow-rose-500/25 transition-all flex items-center gap-2"
            >
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 11 18-5v12L3 14v-3z"/>
                <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>
              </svg>
              <span>Report a Scam</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search suspect company, job role, phone, Telegram handle, or keyword..."
              className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-4 py-3 pl-10 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24] transition-all"
            />
            <span className="absolute left-3.5 top-3.5 text-[#1558C9] pointer-events-none">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <path d="m21 21-4.35-4.35"/>
              </svg>
            </span>
          </div>
          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] font-extrabold text-xs tracking-wide transition-all shadow-[0_0_16px_rgba(212,255,36,0.2)]"
          >
            Search
          </button>
        </form>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
          {SCAM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                if (cat !== 'All' && !isAuthenticated && onRequireAuth) {
                  onRequireAuth(`Sign in to filter "${cat}" scam reports.`);
                  return;
                }
                setSelectedCategory(cat);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat
                  ? 'bg-[#D4FF24] text-[#030407] font-bold shadow-sm'
                  : 'bg-[#030407] text-slate-400 border border-[#1558C9]/30 hover:text-white hover:border-[#1558C9]/65'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Scams Feed Grid */}
      {loading ? (
        <div className="text-center py-16 space-y-3">
          <div className="w-8 h-8 mx-auto border-2 border-[#1558C9]/30 border-t-[#D4FF24] rounded-full animate-spin"></div>
          <p className="text-sm font-medium text-slate-400">Loading Community Scam Alerts...</p>
        </div>
      ) : scams.length === 0 ? (
        <div className="bg-[#080B12]/70 border border-[#1558C9]/30 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#030407] border border-[#1558C9]/40 flex items-center justify-center text-[#D4FF24]">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-200">No scams found matching your query</h3>
          <p className="text-xs text-slate-400">Try searching for a different keyword or category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {scams.map((scam) => {
            const hasVoted = votedIds.has(scam.id);
            return (
              <div
                key={scam.id}
                className="bg-[#080B12]/90 border border-[#1558C9]/35 hover:border-[#1558C9]/70 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 uppercase tracking-wider">
                          {scam.scam_type}
                        </span>
                        {scam.verified_fraud && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                            <svg className="w-3 h-3 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                            Verified Scam
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-white leading-snug">
                        {scam.company_name}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">
                        Role: <span className="text-slate-300">{scam.job_title}</span>
                      </p>
                    </div>

                    {scam.demanded_amount && scam.demanded_amount !== 'N/A' && (
                      <div className="text-right shrink-0 bg-rose-950/40 border border-rose-800/40 px-2.5 py-1 rounded-lg">
                        <div className="text-[10px] font-semibold text-rose-400 uppercase">Demanded Fee</div>
                        <div className="text-xs font-bold text-rose-300">{scam.demanded_amount}</div>
                      </div>
                    )}
                  </div>

                  {/* Modus Operandi Description */}
                  <div className="p-3.5 bg-[#030407] border border-[#1558C9]/25 rounded-xl text-xs text-slate-300 leading-relaxed font-sans">
                    {scam.description}
                  </div>

                  {/* Contact / Channel */}
                  {scam.contact_info && scam.contact_info !== 'Not provided' && (
                    <div className="text-xs text-slate-400 flex items-center gap-1.5 font-mono">
                      <svg className="w-3.5 h-3.5 text-[#1558C9] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                      <span className="text-slate-300 truncate">{scam.contact_info}</span>
                    </div>
                  )}
                </div>

                {/* Card Footer: Metadata & Upvote */}
                <div className="pt-3 border-t border-[#1558C9]/20 flex items-center justify-between text-xs text-slate-500">
                  <div className="space-y-0.5">
                    <div>Reported by: <span className="text-slate-400 font-medium">{scam.reported_by}</span></div>
                    <div className="text-[10px] text-slate-600">{scam.date}</div>
                  </div>

                  <button
                    onClick={() => handleVote(scam.id)}
                    disabled={hasVoted}
                    className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1.5 ${
                      hasVoted
                        ? 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/40'
                        : 'bg-[#030407] hover:bg-[#1558C9]/20 text-slate-300 border border-[#1558C9]/35'
                    }`}
                  >
                    {hasVoted ? (
                      <>
                        <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        <span>Upvoted</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-3.5 h-3.5 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m18 15-6-6-6 6"/>
                        </svg>
                        <span>Confirm Scam</span>
                      </>
                    )}
                    <span className="px-1.5 py-0.5 rounded bg-[#080B12] text-[11px] font-mono">
                      {scam.votes}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030407]/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#080B12] border border-[#1558C9]/45 rounded-2xl w-full max-w-lg p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#1558C9]/25 pb-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <svg className="w-5 h-5 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3 11 18-5v12L3 14v-3z"/>
                    <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>
                  </svg>
                  <span>Report a Recruitment Scam</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Help warn other candidates by documenting fraudulent recruiters or demands.
                </p>
              </div>
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 p-1"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18"/>
                  <path d="m6 6 12 12"/>
                </svg>
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs rounded-xl font-medium">
                {formError}
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-[#D4FF24]/10 border border-[#D4FF24]/30 text-[#D4FF24] text-xs rounded-xl font-medium">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Suspect Company / Consultancy Name *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Apex Global Solutions / Impersonating TCS"
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Offered Job Role
                  </label>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Data Entry Operator"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Scam Category
                  </label>
                  <select
                    value={scamType}
                    onChange={(e) => setScamType(e.target.value)}
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                  >
                    <option value="Data Entry">Data Entry Fraud</option>
                    <option value="Telegram Task">Telegram Task / Review Scam</option>
                    <option value="Fake MNC">Fake MNC Impersonation</option>
                    <option value="Abroad Job">Abroad Visa Scam</option>
                    <option value="Fee Demand">Upfront Fee Demand</option>
                    <option value="Other">Other Fraud</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Demanded Payment / Deposit Amount
                </label>
                <input
                  type="text"
                  value={demandedAmount}
                  onChange={(e) => setDemandedAmount(e.target.value)}
                  placeholder="e.g. Rs. 3,500 registration or laptop fee"
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  How did the scam happen? (Modus Operandi) *
                </label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the scam process (e.g. contacted on WhatsApp, sent fake stamp paper agreement, asked for UPI payment)..."
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24] leading-relaxed font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Scammer Contact / Email / Handle
                  </label>
                  <input
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="e.g. +91 98451... / @telegram_bot"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={reportedBy}
                    onChange={(e) => setReportedBy(e.target.value)}
                    placeholder="e.g. Anonymous / Karthik"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24]"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#030407] border border-[#1558C9]/35 hover:border-[#1558C9]/70 text-slate-300 font-bold text-xs transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-orange-500 text-white font-bold text-xs tracking-wide transition-all shadow-md disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Publish Scam Alert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
