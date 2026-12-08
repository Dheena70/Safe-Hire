import React, { useState } from 'react';
import { predictJob, fetchJobUrl, scoreResume, PredictionRequest, PredictionResponse, ResumeScoreResponse, describeApiError } from '../services/api';
import { generateSecurityAuditPDF } from '../utils/pdfGenerator';
import bgImage from '../assets/safe-hire-bg.png';

interface VerificationFormProps {
  initialData?: { company_name?: string; cin?: string } | null;
  hideHero?: boolean;
}

const VerificationForm: React.FC<VerificationFormProps> = ({ initialData, hideHero = false }) => {
  const [formData, setFormData] = useState<PredictionRequest>({
    company_name: initialData?.company_name || '',
    title: '',
    description: '',
    email: '',
    website: '',
    cin: initialData?.cin || '',
  });

  React.useEffect(() => {
    if (initialData?.company_name) {
      setFormData((prev) => ({
        ...prev,
        company_name: initialData.company_name || prev.company_name,
        cin: initialData.cin || prev.cin,
      }));
    }
  }, [initialData]);

  const [jobUrl, setJobUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [urlSuccess, setUrlSuccess] = useState<string | null>(null);

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeMatchResult, setResumeMatchResult] = useState<ResumeScoreResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showNotification, setShowNotification] = useState(false);

  const MAX_DESCRIPTION_LENGTH = 2000;

  // Preset Sample Scenarios for 1-Click Testing
  const SAMPLE_PRESETS = {
    realCin: {
      company_name: 'Microsoft India Private Limited',
      title: 'Software Development Engineer Intern',
      description: 'We are looking for a Software Development Engineer Intern to join our Azure cloud engineering team. Responsibilities include building scalable distributed backend services, designing APIs, and writing automated unit tests. Qualifications: proficiency in C#, Java, or Python, data structures, and algorithms.',
      email: 'careers@microsoft.com',
      website: 'https://www.microsoft.com',
      cin: 'U74140DL1995PTC067938',
    },
    realNoEmailWeb: {
      company_name: 'Tata Consultancy Services Limited',
      title: 'Cloud Infrastructure Associate',
      description: 'TCS is hiring Cloud Infrastructure Engineers. Responsibilities involve configuring secure enterprise networks, monitoring Kubernetes deployments, and collaborating on global client projects. Bachelor degree in Engineering required.',
      email: '',
      website: '',
      cin: 'U72200MH1945PLC006822',
    },
    scam: {
      company_name: 'Quick Money Solutions',
      title: 'Work From Home Data Entry Intern',
      description: 'Urgent requirement! Earn 5000 per day from home with zero experience. Simple copy-paste and form filling work. Immediate hiring with no interview required. Weekly guaranteed payment directly to bank account.',
      email: 'quickmoneysolutions@gmail.com',
      website: '',
      cin: '',
    }
  };

  const handleLoadPreset = (presetKey: 'realCin' | 'realNoEmailWeb' | 'scam') => {
    setFormData(SAMPLE_PRESETS[presetKey]);
    setResult(null);
    setError(null);
  };

  const handleClear = () => {
    setFormData({
      company_name: '',
      title: '',
      description: '',
      email: '',
      website: '',
      cin: '',
    });
    setJobUrl('');
    setUrlSuccess(null);
    setResumeFile(null);
    setResumeMatchResult(null);
    setResult(null);
    setError(null);
  };

  const handleFetchJobUrl = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const raw = jobUrl.trim();
    if (!raw || fetchingUrl) return;

    // Auto-extract URL if user pasted mobile share message containing extra text (e.g. WhatsApp, LinkedIn)
    const match = raw.match(/https?:\/\/[^\s]+/i);
    let target = match ? match[0] : raw;
    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      target = 'https://' + target;
    }

    setJobUrl(target);
    setFetchingUrl(true);
    setError(null);
    setUrlSuccess(null);

    try {
      const fetched = await fetchJobUrl(target);
      setFormData((prev) => ({
        ...prev,
        company_name: fetched.company_name || prev.company_name,
        title: fetched.title || prev.title,
        description: fetched.description || prev.description,
        email: fetched.email || prev.email,
        website: fetched.website || prev.website,
        cin: fetched.cin || prev.cin,
      }));
      const portalLabel = fetched.platform ? ` from ${fetched.platform}` : '';
      const cinLabel = fetched.cin ? ` (MCA CIN Auto-Linked: ${fetched.cin})` : '';
      setUrlSuccess(`Auto-filled details for "${fetched.company_name}" - ${fetched.title}${portalLabel}!${cinLabel}`);
      setTimeout(() => setUrlSuccess(null), 8000);
    } catch (err: any) {
      setError(describeApiError(err));
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'description' && value.length > MAX_DESCRIPTION_LENGTH) {
      return;
    }
    // Auto-uppercase for CIN field
    const finalValue = name === 'cin' ? value.toUpperCase().trim() : value;
    setFormData(prev => ({ ...prev, [name]: finalValue }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setResumeMatchResult(null);
    setShowNotification(false);

    try {
      const jobPromise = predictJob(formData);
      const resumePromise = resumeFile
        ? scoreResume(resumeFile, formData.title, formData.description).catch(() => null)
        : Promise.resolve(null);

      const [response, resumeMatch] = await Promise.all([jobPromise, resumePromise]);
      setResult(response);
      if (resumeMatch) {
        setResumeMatchResult(resumeMatch);
      }
      setShowNotification(true);
      setTimeout(() => setShowNotification(false), 5000);
    } catch (err: any) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const reportText = `=====================================================
SAFE HIRE - VERIFICATION & FRAUD ANALYSIS REPORT
=====================================================
Generated At: ${new Date().toLocaleString()}
Company Name: ${formData.company_name}
Job Title:    ${formData.title}
MCA CIN:      ${formData.cin || 'Not Provided'}
Contact Email: ${formData.email || 'Not Provided'}
Website:      ${formData.website || 'Not Provided'}

-----------------------------------------------------
VERIFICATION ASSESSMENT
-----------------------------------------------------
Final Result:             ${result.prediction}
Confidence in Legitimacy: ${(result.probability * 100).toFixed(1)}%
Risk Level:               ${result.risk_level}
Suspicious Score:         ${result.suspicious_score}/10
Verification Status:      ${result.verification_status}
CIN Verification:         ${result.cin_verified} ${result.registered_company_name ? `(${result.registered_company_name})` : ''}
Regional Registry:        ${result.tamil_nadu_registered === true ? 'Verified Registered Entity' : (result.tamil_nadu_registered === false ? 'Not Found in Registry' : 'Unknown')}
Scam Database Check:      ${result.scam_status}

-----------------------------------------------------
KEY DIAGNOSTIC SIGNALS
-----------------------------------------------------
${result.reasons && result.reasons.length > 0
  ? result.reasons.map((r, i) => `${i + 1}. ${r}`).join('\n')
  : 'All automated security heuristics passed without issue.'}

=====================================================
DISCLAIMER: SAFE HIRE provides automated risk detection
signals for advisory purposes. Always verify employment
contracts with official registered corporate sources.
=====================================================`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const sanitizedName = formData.company_name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.download = `safe_hire_audit_${sanitizedName}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const confidencePct = result ? (result.probability * 100) : 0;

  return (
    <div className={hideHero ? 'relative' : 'min-h-screen relative py-12 px-4 sm:px-6 lg:px-8'}>
      {!hideHero && (
        <>
          {/* Background Graphic with Midnight Black overlay */}
          <div 
            className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat opacity-10 pointer-events-none"
            style={{ backgroundImage: `url(${bgImage})` }}
          />
          <div className="fixed inset-0 -z-10 bg-gradient-to-b from-[#030407]/85 via-[#030407]/95 to-[#030407] pointer-events-none" />
        </>
      )}

      {/* Floating Notification Toast */}
      {showNotification && (
        <div className="fixed top-20 right-6 z-50 transition-all duration-300 transform translate-y-0">
          <div className="backdrop-blur-xl bg-[#080B12]/95 border-l-4 border-[#D4FF24] text-[#D4FF24] p-4 rounded-xl shadow-2xl border border-[#1558C9]/40 max-w-md flex items-center space-x-3">
            <svg className="w-6 h-6 text-[#D4FF24] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>
            <div>
              <p className="font-bold text-white text-sm">Verification Complete</p>
              <p className="text-xs text-slate-300">AI ensemble, CIN lookup &amp; rule diagnostics calculated.</p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-6 relative">
        {!hideHero && (
        <div className="text-center space-y-4 relative">
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-[34rem] h-48 bg-[#1558C9]/20 rounded-full blur-[100px] pointer-events-none -z-10" />

          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#1558C9]/15 border border-[#1558C9]/45 text-[#D4FF24] text-xs font-semibold tracking-wide shadow-inner">
            <span className="w-2 h-2 rounded-full bg-[#D4FF24] animate-ping"></span>
            <span>AI-Powered Job Scam &amp; Company Verification Core • v2.2</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-[1.1]">
            <span className="font-serif italic font-semibold text-[#D4FF24] pr-2.5">Verify</span>
            Legitimacy Before You Apply
          </h1>
          <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Cross-reference job offers with MCA Corporate Identification Numbers (CIN), regional registries, TF-IDF NLP text classifiers, and live fraud databases.
          </p>

          {/* Key Security Pillars Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <span className="text-xs font-medium px-3 py-1.5 bg-[#080B12] border border-[#1558C9]/35 rounded-lg text-slate-300 flex items-center space-x-1.5">
              <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/>
                <path d="M7 7h.01"/>
              </svg>
              <span>Official MCA CIN Lookup</span>
            </span>
            <span className="text-xs font-semibold px-3 py-1.5 bg-[#D4FF24]/10 border border-[#D4FF24]/35 rounded-lg text-[#D4FF24] flex items-center space-x-1.5">
              <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="18" height="18" x="3" y="3" rx="2"/>
                <path d="M7 7h10"/>
                <path d="M7 12h10"/>
                <path d="M7 17h10"/>
              </svg>
              <span>MCA South India Registry (8L+ Entities)</span>
            </span>
            <span className="text-xs font-medium px-3 py-1.5 bg-[#1558C9]/15 border border-[#1558C9]/40 rounded-lg text-slate-200 flex items-center space-x-1.5">
              <svg className="w-3.5 h-3.5 text-[#2D72E8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="16" height="16" x="4" y="4" rx="2"/>
                <rect width="6" height="6" x="9" y="9" rx="1"/>
                <path d="M15 2v2"/>
                <path d="M15 20v2"/>
                <path d="M2 15h2"/>
                <path d="M2 9h2"/>
                <path d="M20 15h2"/>
                <path d="M20 9h2"/>
                <path d="M9 2v2"/>
                <path d="M9 20v2"/>
              </svg>
              <span>NLP TF-IDF Ensemble (4 Models)</span>
            </span>
            <span className="text-xs font-medium px-3 py-1.5 bg-[#080B12] border border-[#1558C9]/35 rounded-lg text-slate-300 flex items-center space-x-1.5">
              <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
              <span>Fraud Pattern Heuristics</span>
            </span>
          </div>
        </div>
        )}

        {/* 1-Click Job URL Auto-Fetcher (15+ Platforms Supported) */}
        <div className="backdrop-blur-xl bg-[#080B12]/90 border border-[#1558C9]/45 rounded-2xl p-5 shadow-xl shadow-[#1558C9]/15 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="2" y1="12" x2="22" y2="12"/>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                1-Click Job URL Auto-Fetcher
              </h3>
            </div>
            <span className="text-[10px] text-[#D4FF24] bg-[#1558C9]/20 px-2.5 py-0.5 rounded-full border border-[#1558C9]/40 font-mono">
              SSRF &amp; Anti-Scrape Hardened
            </span>
          </div>

          <form onSubmit={handleFetchJobUrl} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <input
                type="text"
                value={jobUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = val.match(/https?:\/\/[^\s]+/i);
                  setJobUrl(match ? match[0] : val);
                }}
                placeholder="Paste job link (e.g., LinkedIn, Naukri)"
                autoComplete="off"
                spellCheck={false}
                className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/40 focus:border-[#D4FF24] font-mono pr-8 transition"
              />
              {jobUrl && (
                <button
                  type="button"
                  onClick={() => setJobUrl('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
                  title="Clear URL"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              )}
            </div>
            <button
              type="submit"
              onClick={handleFetchJobUrl}
              disabled={fetchingUrl || !jobUrl.trim()}
              className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] disabled:opacity-50 transition-all flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(212,255,36,0.2)] shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {fetchingUrl ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-[#030407]/30 border-t-[#030407] rounded-full animate-spin"></div>
                  <span>Extracting Details...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                  </svg>
                  <span>Auto-Fill Form</span>
                </>
              )}
            </button>
          </form>

          {urlSuccess && (
            <div className="text-xs text-[#D4FF24] bg-[#D4FF24]/10 border border-[#D4FF24]/30 p-2.5 rounded-xl font-medium flex items-center gap-2 animate-fadeIn">
              <svg className="w-4 h-4 text-[#D4FF24] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              <span>{urlSuccess}</span>
            </div>
          )}
        </div>

        {/* 1-Click Interactive Test Preset Loaders */}
        <div className="backdrop-blur-xl bg-[#080B12]/80 border border-[#1558C9]/30 rounded-2xl p-4 shadow-xl">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2 text-xs font-semibold text-slate-300 uppercase tracking-wider">
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              <span>Instant Test Presets:</span>
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleLoadPreset('realCin')}
                className="px-3 py-1.5 text-xs font-semibold bg-[#D4FF24]/10 hover:bg-[#D4FF24]/20 text-[#D4FF24] border border-[#D4FF24]/35 rounded-lg transition duration-200 flex items-center space-x-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-[#D4FF24]"></span>
                <span>Real Job + CIN (Microsoft)</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('realNoEmailWeb')}
                className="px-3 py-1.5 text-xs font-semibold bg-[#1558C9]/15 hover:bg-[#1558C9]/25 text-blue-300 border border-[#1558C9]/45 rounded-lg transition duration-200 flex items-center space-x-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-[#2D72E8]"></span>
                <span>Real Job (No Email/Web)</span>
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('scam')}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/35 rounded-lg transition duration-200 flex items-center space-x-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                <span>Scam Job (Data Entry)</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#030407] hover:bg-slate-900 text-slate-400 hover:text-white border border-[#1558C9]/30 rounded-lg transition flex items-center gap-1"
                title="Clear all fields"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 6 6 18"/>
                  <path d="m6 6 12 12"/>
                </svg>
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Verification Card */}
        <div className="backdrop-blur-2xl bg-[#080B12]/95 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-10 shadow-2xl shadow-[#1558C9]/15 relative overflow-hidden">
          {/* Top Accent Gradient */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1558C9] via-[#D4FF24] to-[#1558C9]"></div>

          <div className="flex items-center justify-between mb-8 pb-4 border-b border-[#1558C9]/25">
            <div>
              <h2 className="text-2xl font-bold text-white flex items-center space-x-2.5">
                <svg className="w-6 h-6 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/>
                  <path d="m21 21-4.35-4.35"/>
                </svg>
                <span>Company &amp; Job Verification Form</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">Company name, job title, and description are required. CIN, email, and website are optional.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 2-Column Grid: Company Name & Job Title */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Company Name */}
              <div>
                <label htmlFor="company_name" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center justify-between">
                  <span>Company Name <span className="text-rose-400">*</span></span>
                  <span className="text-[10px] text-slate-500 font-normal">Official / Trading Name</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#1558C9]">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="16" height="20" x="4" y="2" rx="2" ry="2"/>
                      <path d="M9 22v-4h6v4"/>
                      <path d="M8 6h.01"/>
                      <path d="M16 6h.01"/>
                      <path d="M8 10h.01"/>
                      <path d="M16 10h.01"/>
                      <path d="M8 14h.01"/>
                      <path d="M16 14h.01"/>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id="company_name"
                    name="company_name"
                    required
                    value={formData.company_name}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm transition"
                    placeholder="e.g., Microsoft India Private Limited"
                  />
                </div>
              </div>

              {/* Job Title */}
              <div>
                <label htmlFor="title" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center justify-between">
                  <span>Job Title <span className="text-rose-400">*</span></span>
                  <span className="text-[10px] text-slate-500 font-normal">Designation</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#1558C9]">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="20" height="14" x="2" y="7" rx="2" ry="2"/>
                      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id="title"
                    name="title"
                    required
                    value={formData.title}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm transition"
                    placeholder="e.g., Software Development Engineer Intern"
                  />
                </div>
              </div>
            </div>

            {/* CIN (Corporate Identification Number) - Optional */}
            <div>
              <label htmlFor="cin" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/>
                    <path d="M7 7h.01"/>
                  </svg>
                  <span>MCA CIN (Corporate Identification Number)</span>
                  <span className="text-[10px] text-[#D4FF24] bg-[#1558C9]/20 px-2 py-0.5 rounded border border-[#1558C9]/40">Optional</span>
                </span>
                <span className="text-[10px] text-slate-500 font-normal">21-character MCA Reg. No.</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#1558C9] text-sm font-mono">
                  #
                </div>
                <input
                  type="text"
                  id="cin"
                  name="cin"
                  value={formData.cin || ''}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-3 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm font-mono tracking-wider transition"
                  placeholder="e.g., U74140DL1995PTC067938 or U72900TN2022PTC155100"
                />
              </div>
            </div>

            {/* Job Description with Dynamic Character Counter */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center space-x-1.5">
                  <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                  <span>Job Description &amp; Offer Details <span className="text-rose-400">*</span></span>
                </label>
                <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                  formData.description.length >= MAX_DESCRIPTION_LENGTH - 50
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-[#030407] text-slate-400 border-[#1558C9]/35'
                }`}>
                  {formData.description.length} / {MAX_DESCRIPTION_LENGTH} chars
                </span>
              </div>
              <textarea
                id="description"
                name="description"
                required
                value={formData.description}
                onChange={handleChange}
                rows={5}
                className="w-full p-4 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm transition resize-y leading-relaxed font-sans"
                placeholder="Paste the complete job description, roles, requirements, salary claims, or offer letter excerpts here..."
              />
              <div className="w-full bg-[#030407] rounded-full h-1.5 mt-2 overflow-hidden border border-[#1558C9]/20">
                <div 
                  className={`h-full transition-all duration-300 ${
                    formData.description.length > 300 ? 'bg-[#D4FF24]' : 'bg-[#1558C9]'
                  }`}
                  style={{ width: `${Math.min(100, (formData.description.length / 300) * 100)}%` }}
                />
              </div>
            </div>

            {/* 2-Column Grid: Contact Email & Website (Both Optional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Contact Email */}
              <div>
                <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center justify-between">
                  <span className="flex items-center space-x-1.5">
                    <span>Contact Email</span>
                    <span className="text-[10px] text-slate-400 bg-[#030407] border border-[#1558C9]/30 px-1.5 py-0.2 rounded">Optional</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-normal">HR / Recruiter Email</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#1558C9]">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="20" height="16" x="2" y="4" rx="2"/>
                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                    </svg>
                  </div>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email || ''}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm transition"
                    placeholder="e.g., careers@microsoft.com (optional)"
                  />
                </div>
              </div>

              {/* Company Website */}
              <div>
                <label htmlFor="website" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2 flex items-center justify-between">
                  <span className="flex items-center space-x-1.5">
                    <span>Company Website</span>
                    <span className="text-[10px] text-slate-400 bg-[#030407] border border-[#1558C9]/30 px-1.5 py-0.2 rounded">Optional</span>
                  </span>
                  <span className="text-[10px] text-slate-500 font-normal">Official Domain URL</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#1558C9]">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="2" y1="12" x2="22" y2="12"/>
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id="website"
                    name="website"
                    value={formData.website || ''}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-3 bg-[#030407] border border-[#1558C9]/35 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24] focus:ring-2 focus:ring-[#D4FF24]/20 text-sm transition"
                    placeholder="e.g., https://www.microsoft.com (optional)"
                  />
                </div>
              </div>
            </div>

            {/* Optional Resume Upload for Job-Fit Compatibility Analysis */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#1558C9]/10 border border-[#1558C9]/35 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                  <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                  <span>Upload Resume for Job-Fit Compatibility</span>
                  <span className="text-[10px] text-[#D4FF24] bg-[#030407] px-2 py-0.5 rounded border border-[#1558C9]/40">Optional</span>
                </label>
                <span className="text-[11px] text-slate-400">
                  Checks if your resume matches this job opening
                </span>
              </div>

              {!resumeFile ? (
                <label className="border border-dashed border-[#1558C9]/50 hover:border-[#D4FF24]/80 rounded-xl p-4 text-center cursor-pointer bg-[#030407]/70 hover:bg-[#1558C9]/15 transition flex flex-col sm:flex-row items-center justify-center gap-3 group">
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc,.txt"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setResumeFile(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  <div className="w-8 h-8 rounded-lg bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="17 8 12 3 7 8"/>
                      <line x1="12" y1="3" x2="12" y2="15"/>
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-slate-200 group-hover:text-[#D4FF24] transition-colors">
                      Attach your Resume (PDF, DOCX, or TXT)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      AI analyzes whether your skills &amp; experience fit this job alongside legitimacy verification
                    </p>
                  </div>
                </label>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#030407] border border-[#D4FF24]/40">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <svg className="w-4 h-4 text-[#D4FF24] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                      <polyline points="9 15 11 17 15 13"/>
                    </svg>
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-100 truncate">{resumeFile.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">{(resumeFile.size / 1024).toFixed(1)} KB — Attached for Job-Fit matching</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResumeFile(null)}
                    className="text-xs text-rose-400 hover:text-rose-300 font-semibold px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 transition shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full relative group overflow-hidden bg-[#D4FF24] hover:bg-[#E0FF5C] disabled:opacity-50 text-[#030407] font-extrabold py-4 px-6 rounded-xl transition duration-300 shadow-[0_0_28px_rgba(212,255,36,0.28)] flex items-center justify-center text-base tracking-wide"
            >
              {loading ? (
                <div className="flex items-center space-x-3">
                  <div className="w-5 h-5 border-2 border-[#030407]/30 border-t-[#030407] rounded-full animate-spin"></div>
                  <span>Running Deep ML, CIN &amp; Registry Forensic Analysis...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    <path d="m9 12 2 2 4-4"/>
                  </svg>
                  <span>Run AI Verification Analysis</span>
                </div>
              )}
            </button>

            {/* Error Message */}
            {error && (
              <div className="bg-rose-500/10 border-l-4 border-rose-500 text-rose-300 p-4 rounded-xl border border-rose-500/30 text-sm">
                <p className="font-bold flex items-center space-x-2">
                  <svg className="w-4 h-4 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="15" y1="9" x2="9" y2="15"/>
                    <line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                  <span>Analysis Request Failed</span>
                </p>
                <p className="mt-1 text-xs text-rose-200">{error}</p>
              </div>
            )}
          </form>
        </div>

        {/* High-Tech Results Visualizer Card */}
        {result && (
          <div className="backdrop-blur-2xl bg-[#080B12]/95 border border-[#1558C9]/45 rounded-3xl p-6 sm:p-10 shadow-2xl shadow-[#1558C9]/20 relative overflow-hidden animate-fade-in space-y-8">
            {/* Ambient Result Glow */}
            <div className={`absolute top-0 right-0 w-80 h-80 rounded-full blur-3xl pointer-events-none -z-10 ${
              result.prediction === 'REAL' ? 'bg-[#D4FF24]/10' : 'bg-rose-500/15'
            }`} />

            {/* Result Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-6 border-b border-[#1558C9]/25 gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-[#D4FF24]">Security Audit Result</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">{formData.company_name}</h3>
                <p className="text-xs text-slate-400">{formData.title}</p>
              </div>
              <div className="flex items-center space-x-3">
                <span className={`px-4 py-2 rounded-xl text-sm font-black tracking-wide uppercase border flex items-center space-x-2 ${
                  result.prediction === 'REAL'
                    ? 'bg-[#D4FF24] text-[#030407] border-[#D4FF24] shadow-[0_0_20px_rgba(212,255,36,0.25)]'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-lg shadow-rose-500/10'
                }`}>
                  {result.prediction === 'REAL' ? (
                    <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                      <polyline points="22 4 12 14.01 9 11.01"/>
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="15" y1="9" x2="9" y2="15"/>
                      <line x1="9" y1="9" x2="15" y2="15"/>
                    </svg>
                  )}
                  <span>{result.prediction === 'REAL' ? 'VERIFIED LEGITIMATE (REAL)' : 'DETECTED FRAUDULENT (FAKE)'}</span>
                </span>
              </div>
            </div>

            {/* Visual Confidence Gauge & Risk Level */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Confidence Meter */}
              <div className="bg-[#030407] border border-[#1558C9]/30 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Legitimacy Confidence</span>
                  <div className="flex items-baseline space-x-2 mt-2">
                    <span className="text-4xl font-extrabold text-[#D4FF24] font-mono">{confidencePct.toFixed(1)}%</span>
                    <span className="text-xs text-slate-500">score</span>
                  </div>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-2.5 mt-4 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      confidencePct >= 70 ? 'bg-[#D4FF24]' : confidencePct >= 40 ? 'bg-amber-400' : 'bg-rose-500'
                    }`}
                    style={{ width: `${confidencePct}%` }}
                  />
                </div>
              </div>

              {/* Risk Level Badge */}
              <div className="bg-[#030407] border border-[#1558C9]/30 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Threat / Risk Tier</span>
                  <div className="flex items-center space-x-3 mt-2">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${
                      result.risk_level === 'High' ? 'bg-rose-500' : result.risk_level === 'Medium' ? 'bg-amber-400' : 'bg-[#D4FF24]'
                    }`}></span>
                    <div>
                      <p className={`text-2xl font-bold ${
                        result.risk_level === 'High' ? 'text-rose-400' : result.risk_level === 'Medium' ? 'text-amber-400' : 'text-[#D4FF24]'
                      }`}>
                        {result.risk_level} Risk
                      </p>
                      <p className="text-[11px] text-slate-500">Status: {result.verification_status}</p>
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 mt-3 pt-3 border-t border-[#1558C9]/20 font-mono">
                  Suspicion Index: {result.suspicious_score} / 10
                </div>
              </div>

              {/* MCA CIN & Registry Matrix */}
              <div className="bg-[#030407] border border-[#1558C9]/30 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">MCA CIN Verification</span>
                  <p className="text-sm font-semibold text-white mt-2 leading-snug">
                    {result.cin_verified === true ? (
                      <span className="text-[#D4FF24] font-bold flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-[#D4FF24] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        Verified Government MCA CIN
                      </span>
                    ) : (
                      result.cin_verified === 'Not Provided' ? (
                        <span className="text-slate-400">CIN Not Provided (Registry Lookup Used)</span>
                      ) : (
                        <span className="text-amber-400">{result.cin_verified}</span>
                      )
                    )}
                  </p>
                  {result.registered_company_name && (
                    <p className="text-[11px] text-blue-300 mt-1 truncate">
                      Entity: {result.registered_company_name}
                    </p>
                  )}
                </div>
                <div className="text-xs text-slate-400 mt-3 pt-3 border-t border-[#1558C9]/20 flex items-center justify-between">
                  <span>Registry Status:</span>
                  <span className={`font-semibold ${result.tamil_nadu_registered === true ? 'text-[#D4FF24]' : 'text-slate-400'}`}>
                    {result.tamil_nadu_registered === true ? 'Registered' : (result.tamil_nadu_registered === false ? 'Not Found' : 'Unknown')}
                  </span>
                </div>
              </div>
            </div>

            {/* Key Diagnostic Signals */}
            <div className="bg-[#030407] border border-[#1558C9]/30 p-6 rounded-2xl space-y-4">
              <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/>
                  <path d="m21 21-4.35-4.35"/>
                </svg>
                <span>Automated Forensic Signals</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.reasons && result.reasons.length > 0 ? (
                  result.reasons.map((reason, idx) => (
                    <div key={idx} className="flex items-start space-x-2.5 bg-[#080B12] p-3 rounded-xl border border-[#1558C9]/25">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D4FF24] mt-1.5 shrink-0"></span>
                      <p className="text-xs text-slate-300 leading-relaxed">{reason}</p>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-400">All standard security checks cleared.</div>
                )}
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-[#1558C9]/25">
              <button
                type="button"
                onClick={() => generateSecurityAuditPDF(formData, result)}
                className="flex-1 bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] font-extrabold py-3.5 px-6 rounded-xl transition shadow-[0_0_20px_rgba(212,255,36,0.2)] flex items-center justify-center space-x-2 text-sm"
              >
                <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                <span>Download Official Audit Certificate (PDF)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                className="px-5 py-3.5 bg-[#030407] hover:bg-[#1558C9]/15 text-slate-300 hover:text-white font-semibold rounded-xl transition border border-[#1558C9]/35 flex items-center justify-center space-x-2 text-xs"
                title="Download raw forensic log"
              >
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="8" y1="6" x2="21" y2="6"/>
                  <line x1="8" y1="12" x2="21" y2="12"/>
                  <line x1="8" y1="18" x2="21" y2="18"/>
                  <line x1="3" y1="6" x2="3.01" y2="6"/>
                  <line x1="3" y1="12" x2="3.01" y2="12"/>
                  <line x1="3" y1="18" x2="3.01" y2="18"/>
                </svg>
                <span>Audit Log (.txt)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  handleClear();
                }}
                className="px-5 py-3.5 bg-[#030407] hover:bg-[#1558C9]/15 text-slate-300 hover:text-white font-semibold rounded-xl transition border border-[#1558C9]/35 text-xs"
              >
                Verify Another Listing
              </button>
            </div>
          </div>
        )}

        {/* Optional Role & Resume Compatibility Card */}
        {result && resumeMatchResult && (
          <div className="backdrop-blur-2xl bg-[#080B12]/95 border border-[#1558C9]/50 rounded-3xl p-6 sm:p-10 shadow-2xl space-y-6 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1558C9]/25">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1558C9]/20 border border-[#1558C9]/45 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40 font-mono">
                      AI Job &amp; Resume Compatibility Analysis
                    </span>
                    <span className="text-xs text-slate-400 font-mono truncate max-w-[200px]">{resumeFile?.name}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    Role Match: &quot;{formData.title || 'Target Job'}&quot; at {formData.company_name}
                  </h3>
                </div>
              </div>

              {/* Match Score Badge */}
              <div className="flex items-center gap-3 bg-[#030407] px-4 py-2.5 rounded-2xl border border-[#1558C9]/40 shrink-0">
                <div className="text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Fit Level</div>
                  <div className="text-xs font-bold text-slate-200">
                    {resumeMatchResult.job_match?.fit_label || resumeMatchResult.grade}
                  </div>
                </div>
                <div className="text-2xl font-black text-[#D4FF24] font-mono">
                  {resumeMatchResult.job_match?.match_score ?? resumeMatchResult.overall_score}%
                </div>
              </div>
            </div>

            {/* Match Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Matching Skills */}
              <div className="p-4 rounded-2xl bg-[#030407] border border-[#1558C9]/30 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#D4FF24] uppercase">
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span>Skills Matching This Job Description</span>
                  </span>
                  <span>{resumeMatchResult.job_match?.matched_count ?? resumeMatchResult.skills.length} detected</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {((resumeMatchResult.job_match?.matched_skills && resumeMatchResult.job_match.matched_skills.length > 0)
                    ? resumeMatchResult.job_match.matched_skills
                    : resumeMatchResult.skills.slice(0, 8)
                  ).map((skill, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#D4FF24]/10 text-[#D4FF24] border border-[#D4FF24]/30">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Missing Skills from Job Description */}
              <div className="p-4 rounded-2xl bg-[#030407] border border-[#1558C9]/30 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-amber-400 uppercase">
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="12" y1="8" x2="12" y2="12"/>
                      <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <span>Requirements to Add to Your Resume</span>
                  </span>
                  <span>{resumeMatchResult.job_match?.missing_count ?? 0} gap(s)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {resumeMatchResult.job_match?.missing_skills && resumeMatchResult.job_match.missing_skills.length > 0 ? (
                    resumeMatchResult.job_match.missing_skills.map((skill, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        + {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">No critical missing keywords! Strong candidate alignment.</span>
                  )}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            {resumeMatchResult.improvements && resumeMatchResult.improvements.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#1558C9]/10 border border-[#1558C9]/30 space-y-1.5">
                <p className="text-xs font-bold text-[#D4FF24] uppercase tracking-wide">
                  Strategic Advice to Get Shortlisted for This Opening:
                </p>
                <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                  {resumeMatchResult.improvements.slice(0, 3).map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default VerificationForm;
