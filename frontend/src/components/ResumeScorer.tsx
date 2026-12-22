import React, { useState, useRef } from 'react';
import Tesseract from 'tesseract.js';
import { scoreResume, ResumeScoreResponse, describeApiError } from '../services/api';

interface Props {
  onSwitchToOfferScan?: () => void;
  isAuthenticated?: boolean;
  onRequireAuth?: (reason?: string) => void;
}

export const ResumeScorer: React.FC<Props> = ({
  onSwitchToOfferScan,
  isAuthenticated = true,
  onRequireAuth,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState<string>('');
  const [targetCompany, setTargetCompany] = useState<string>('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [ocrStatusText, setOcrStatusText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResumeScoreResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const POPULAR_ROLES = [
    'Java Full Stack Developer',
    'Python Developer',
    'Frontend React',
    'Backend Engineer',
    'Data Scientist',
    'DevOps Engineer'
  ];

  const POPULAR_COMPANIES = [
    'Zoho',
    'TCS',
    'Infosys',
    'Wipro',
    'Cognizant',
    'Amazon',
    'Google',
    'L&T'
  ];

  const handleCopyPoint = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2500);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const isImageResume = (file: File) => {
    return file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
  };

  const isAllowedResumeFile = (file: File) => {
    const name = file.name.toLowerCase();
    return (
      name.endsWith('.pdf') ||
      name.endsWith('.txt') ||
      name.endsWith('.docx') ||
      name.endsWith('.doc') ||
      isImageResume(file)
    );
  };

  const validateAndSelectResume = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setError('Resume file exceeds 10MB limit. Please upload a file under 10MB.');
      return;
    }
    if (isAllowedResumeFile(file)) {
      setSelectedFile(file);
      setError(null);
    } else {
      setError('Please upload a valid PDF (.pdf), Word (.docx), Photo / Screenshot (.jpg, .png, .webp), or Text (.txt) resume file.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth('Sign in to upload & score your Resume.');
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSelectResume(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAuthenticated && onRequireAuth) {
      e.target.value = '';
      onRequireAuth('Sign in to upload & score your Resume.');
      return;
    }
    if (e.target.files && e.target.files.length > 0) {
      validateAndSelectResume(e.target.files[0]);
    }
  };

  const handleScore = async () => {
    setError(null);
    if (!isAuthenticated && onRequireAuth) {
      onRequireAuth('Sign in to score your Resume & audit Aadhaar/PAN privacy leaks.');
      return;
    }
    if (!selectedFile) {
      setError('Please select or drag-and-drop a resume file (PDF, DOCX, Image/Photo, or TXT) to score.');
      return;
    }

    setLoading(true);
    setOcrStatusText('');
    try {
      let ocrText = '';
      if (isImageResume(selectedFile)) {
        setOcrStatusText('Reading resume image via Optical Character Recognition (OCR)...');
        try {
          const { data } = await Tesseract.recognize(selectedFile, 'eng', {
            logger: (m) => {
              if (m.status === 'recognizing text' && typeof m.progress === 'number') {
                setOcrStatusText(`OCR Reading Resume Photo: ${Math.round(m.progress * 100)}%`);
              }
            }
          });
          ocrText = data.text || '';
        } catch (ocrErr) {
          console.warn('Resume OCR warning:', ocrErr);
        }
      }
      setOcrStatusText('Analyzing Resume ATS Structure & Privacy Shield...');
      const res = await scoreResume(selectedFile, targetRole.trim(), targetCompany.trim(), '', ocrText);
      setResult(res);
    } catch (err: any) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
      setOcrStatusText('');
    }
  };

  const handleReset = () => {
    setResult(null);
    setSelectedFile(null);
    setTargetRole('');
    setTargetCompany('');
    setError(null);
    setCopiedIdx(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-[#D4FF24]';
    if (score >= 60) return 'text-[#2D72E8]';
    if (score >= 45) return 'text-amber-400';
    return 'text-rose-400';
  };

  const getScoreBg = (score: number) => {
    if (score >= 80) return 'bg-[#D4FF24]/15 border-[#D4FF24]/40 text-[#D4FF24]';
    if (score >= 60) return 'bg-[#1558C9]/20 border-[#1558C9]/45 text-blue-300';
    if (score >= 45) return 'bg-amber-500/10 border-amber-500/30 text-amber-300';
    return 'bg-rose-500/10 border-rose-500/30 text-rose-300';
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#080B12] border border-[#1558C9]/45 p-6 sm:p-8 shadow-2xl shadow-[#1558C9]/15">
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#1558C9]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#1558C9]/15 text-[#D4FF24] border border-[#1558C9]/40">
              <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
              <span>ATS Readiness &amp; Privacy Shield</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              <span className="font-serif italic font-semibold text-[#D4FF24] pr-1.5">Precision</span>
              AI Resume Scorer &amp; Privacy Auditor
            </h2>
            <p className="text-sm text-slate-400 max-w-xl">
              Evaluate your resume for ATS parsability, impact metrics, strong action verbs, and section completeness while auditing against identity theft (Aadhaar &amp; PAN card leakage).
            </p>
          </div>
        </div>
      </div>

      {!result ? (
        /* Input & Upload View */
        <div className="bg-[#080B12]/95 backdrop-blur-xl border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-start gap-3 animate-fadeIn">
              <svg className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <div className="flex-1 font-medium">{error}</div>
            </div>
          )}

          {/* Dual Target Selection: Role & Company */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Target Role Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Target Job Role (Optional)
                </label>
                {targetRole && (
                  <button
                    type="button"
                    onClick={() => setTargetRole('')}
                    className="text-[11px] text-slate-500 hover:text-slate-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Java Full Stack Developer"
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24] transition-all font-medium"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-slate-500 mr-1">Popular:</span>
                {POPULAR_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setTargetRole(role)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                      targetRole.toLowerCase() === role.toLowerCase()
                        ? 'bg-[#D4FF24] text-[#030407] font-bold shadow-[0_0_12px_rgba(212,255,36,0.2)]'
                        : 'bg-[#030407] hover:bg-[#1558C9]/20 text-slate-300 border border-[#1558C9]/30'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Company Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Target Hiring Company (Optional)
                </label>
                {targetCompany && (
                  <button
                    type="button"
                    onClick={() => setTargetCompany('')}
                    className="text-[11px] text-slate-500 hover:text-slate-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  placeholder="e.g. Zoho, TCS, Infosys, Amazon"
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24] transition-all font-medium"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-slate-500 mr-1">Top MNCs:</span>
                {POPULAR_COMPANIES.map((co) => (
                  <button
                    key={co}
                    type="button"
                    onClick={() => setTargetCompany(co)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                      targetCompany.toLowerCase() === co.toLowerCase()
                        ? 'bg-[#1558C9] text-white font-bold shadow-md shadow-[#1558C9]/30'
                        : 'bg-[#030407] hover:bg-[#1558C9]/20 text-slate-300 border border-[#1558C9]/30'
                    }`}
                  >
                    {co}
                  </button>
                ))}
              </div>
            </div>
          </div>

            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.txt,.docx,.doc,.png,.jpg,.jpeg,.webp"
                className="hidden"
              />
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => {
                  if (!isAuthenticated && onRequireAuth) {
                    onRequireAuth('Sign in to upload & score your Resume.');
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center gap-4 ${
                  isDragging
                    ? 'border-[#D4FF24] bg-[#D4FF24]/5 scale-[0.99]'
                    : selectedFile
                    ? 'border-[#D4FF24]/60 bg-[#D4FF24]/5'
                    : 'border-[#1558C9]/45 bg-[#030407]/70 hover:border-[#D4FF24]/70 hover:bg-[#1558C9]/10'
                }`}
              >
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg transition-transform duration-300 ${
                  selectedFile
                    ? 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/40'
                    : 'bg-[#1558C9]/15 text-[#D4FF24] border border-[#1558C9]/45'
                }`}>
                  {selectedFile ? (
                    <svg className="w-8 h-8 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                      <path d="m9 15 2 2 4-4"/>
                    </svg>
                  ) : (
                    <svg className="w-8 h-8 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="17 8 12 3 7 8"/>
                      <line x1="12" y1="3" x2="12" y2="15"/>
                    </svg>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-base font-bold text-slate-200">
                    {selectedFile ? selectedFile.name : 'Click to upload or drag & drop your Resume'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {selectedFile
                      ? `${(selectedFile.size / 1024).toFixed(1)} KB — Ready for ATS analysis`
                      : 'Supports PDF (.pdf), Word (.docx), Photos / Screenshots (.jpg, .png, .webp), and Plain Text (.txt) up to 10MB'}
                  </p>
                </div>

                {selectedFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 underline font-medium"
                  >
                    Remove File
                  </button>
                )}
              </div>
            </div>

          {/* Action Button */}
          <div className="pt-2">
            <button
              onClick={handleScore}
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-xl font-extrabold text-sm tracking-wide text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] focus:ring-4 focus:ring-[#D4FF24]/25 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_24px_rgba(212,255,36,0.25)] transition-all duration-300 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-[#030407]" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>{ocrStatusText || 'Analyzing Resume ATS Structure & Privacy Shield...'}</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                  </svg>
                  <span>Score My Resume &amp; Audit Privacy</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* Results View */
        <div className="space-y-6 animate-fadeIn">
          {/* 100% Decisive Binary Verdict Banner (OK vs NOT READY) */}
          {(() => {
            const isReady = result.readiness_status === 'READY' || result.overall_score >= 70;
            return (
              <div
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xl transition-all ${
                  isReady
                    ? 'bg-[#080B12] border-[#D4FF24]/60 text-white shadow-[#D4FF24]/10'
                    : 'bg-gradient-to-r from-amber-950/95 via-[#080B12] to-rose-950/70 border-amber-500/60 text-amber-200 shadow-amber-950/50'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${
                      isReady ? 'bg-[#D4FF24] text-[#030407]' : 'bg-amber-500 text-[#030407]'
                    }`}
                  >
                    {isReady ? (
                      <svg className="w-7 h-7 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                        <path d="m9 12 2 2 4-4"/>
                      </svg>
                    ) : (
                      <svg className="w-7 h-7 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                    )}
                  </div>
                  <div>
                    <div className={`text-[11px] font-extrabold uppercase tracking-widest ${isReady ? 'text-[#D4FF24]' : 'opacity-80'}`}>
                      Application Readiness Verdict
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                      {isReady ? 'RESUME STATUS: OK (READY TO APPLY)' : 'RESUME STATUS: NOT READY (ADD SUGGESTED SECTIONS)'}
                    </h3>
                    <p className="text-xs text-slate-300 max-w-xl pt-0.5">
                      {isReady
                        ? 'Your resume possesses competitive ATS formatting, quantifiable metrics, and section depth required to pass automated recruiter screeners.'
                        : 'Your resume lacks critical standard sections or quantified metrics. ATS parsers will likely filter this out before human review. Follow the action plan below.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                  <span
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shadow-md ${
                      isReady
                        ? 'bg-[#D4FF24] text-[#030407]'
                        : 'bg-amber-500 text-[#030407] animate-pulse'
                    }`}
                  >
                    {isReady ? 'APPROVED / READY' : 'ACTION REQUIRED'}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Top Score Banner */}
          <div className="rounded-2xl p-6 sm:p-8 border shadow-2xl relative overflow-hidden bg-[#080B12] border-[#1558C9]/45 shadow-[#1558C9]/15">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-block w-3 h-3 rounded-full bg-[#D4FF24] animate-pulse" />
                  <span className="text-xs font-bold tracking-wider uppercase text-slate-400">
                    ATS Audit Verdict
                  </span>
                  {result.target_role && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#1558C9]/20 text-blue-300 border border-[#1558C9]/45">
                      Role: {result.target_role}
                    </span>
                  )}
                  {result.target_company && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35">
                      Company: {result.target_company}
                    </span>
                  )}
                </div>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  ATS Score: <span className={getScoreColor(result.overall_score)}>{result.overall_score}/100</span>
                </h3>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className={`px-3 py-1 rounded-xl text-xs font-bold border ${getScoreBg(result.overall_score)}`}>
                    Grade: {result.grade}
                  </span>
                  <span className="text-xs text-slate-400">
                    {result.word_count} words | {result.action_verbs_count} action verbs | {result.metrics_count} quantified achievements
                  </span>
                </div>
              </div>

              {/* Radial Score Circle */}
              <div className="flex items-center gap-4 bg-[#030407] p-4 rounded-2xl border border-[#1558C9]/35 shrink-0">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-800"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className={getScoreColor(result.overall_score)}
                      strokeDasharray={`${result.overall_score}, 100`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-slate-100">
                      {result.overall_score}%
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-400 uppercase">ATS Rank</div>
                  <div className="text-sm font-bold text-[#D4FF24]">
                    {result.overall_score >= 80 ? 'Elite Ready' : result.overall_score >= 60 ? 'Competitive' : 'Needs Optimization'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Target Company Recruiter Shortlisting Card */}
          {result.company_match && (
            <div className="bg-[#080B12] border border-[#1558C9]/45 rounded-2xl p-6 shadow-xl space-y-4 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1558C9]/20 border border-[#1558C9]/45 flex items-center justify-center text-[#D4FF24] font-black text-sm">
                    {result.company_match.target_company.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#D4FF24]">
                      Company Recruiter Shortlisting Audit
                    </div>
                    <h4 className="text-lg font-black text-white">
                      {result.company_match.target_company} Evaluation
                    </h4>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-3.5 py-1.5 rounded-xl text-xs font-black border ${
                    result.company_match.shortlist_probability === 'HIGH'
                      ? 'bg-[#D4FF24]/15 text-[#D4FF24] border-[#D4FF24]/40'
                      : result.company_match.shortlist_probability === 'MODERATE'
                      ? 'bg-[#1558C9]/20 text-blue-300 border-[#1558C9]/45'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}>
                    SHORTLIST CHANCE: {result.company_match.shortlist_probability} ({result.company_match.company_match_score}%)
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="text-xs font-bold text-slate-300">
                  Engineering Focus at {result.company_match.target_company}:
                </div>
                <p className="text-xs text-blue-200 leading-relaxed">
                  {result.company_match.company_focus}
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Hiring Culture &amp; Recruiter Expectations:
                </div>
                <ul className="space-y-1.5">
                  {result.company_match.culture_fit_notes.map((note, idx) => (
                    <li key={idx} className="text-xs text-slate-300 flex items-start gap-2.5">
                      <svg className="w-3.5 h-3.5 text-[#D4FF24] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span className="leading-relaxed">{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Target Role Tech Stack & Gap Analysis */}
          {result.role_match && (
            <div className="bg-[#080B12]/90 border border-[#1558C9]/40 rounded-2xl p-6 shadow-xl space-y-5 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#1558C9]/20 border border-[#1558C9]/40 flex items-center justify-center text-[#D4FF24]">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="16 18 22 12 16 6"/>
                      <polyline points="8 6 2 12 8 18"/>
                    </svg>
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#2D72E8]">
                      Target Role Technical Alignment
                    </div>
                    <h4 className="text-base font-black text-white">
                      {result.role_match.target_role} Match
                    </h4>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl text-xs font-bold bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/45">
                  Role Fit: {result.role_match.role_match_score}%
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Matched Skills */}
                <div className="p-4 bg-[#030407] border border-[#D4FF24]/25 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#D4FF24]">
                    <span>Matched Role Skills ({result.role_match.matched_role_skills.length})</span>
                    <span className="text-[10px] text-[#D4FF24]/80 font-semibold">Found in Resume</span>
                  </div>
                  {result.role_match.matched_role_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {result.role_match.matched_role_skills.map((s, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#D4FF24]/10 border border-[#D4FF24]/30 text-[#D4FF24]">
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">No specific role keywords detected in resume.</p>
                  )}
                </div>

                {/* Missing Skills */}
                <div className="p-4 bg-[#030407] border border-rose-500/25 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-400">
                    <span>Missing Skills for Role ({result.role_match.missing_role_skills.length})</span>
                    <span className="text-[10px] text-rose-300 font-semibold">Add to Qualify</span>
                  </div>
                  {result.role_match.missing_role_skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {result.role_match.missing_role_skills.map((s, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-950/40 border border-rose-800/60 text-rose-300">
                          + Add {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#D4FF24] font-semibold">All core skills for this role are covered!</p>
                  )}
                </div>
              </div>

              {/* Role recommendations */}
              {result.role_match.role_recommendations && result.role_match.role_recommendations.length > 0 && (
                <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                  <div className="text-xs font-bold text-slate-300">Role Optimization Advice:</div>
                  <ul className="space-y-1 text-xs text-slate-400 pl-4 list-disc">
                    {result.role_match.role_recommendations.map((rec, idx) => (
                      <li key={idx} className="leading-relaxed">{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* High-Converting Shortlisting Key Points to Add */}
          {result.key_points_to_shortlist && result.key_points_to_shortlist.length > 0 && (
            <div className="bg-[#080B12]/90 border border-[#D4FF24]/35 rounded-2xl p-6 shadow-xl space-y-4 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <h4 className="text-sm font-bold text-[#D4FF24] flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                    </svg>
                    <span>High-Impact Key Points to Shortlist Your Resume</span>
                  </h4>
                  <p className="text-xs text-slate-400">
                    Recruiters and automated ATS scanners look for these exact high-converting bullet points. Click to copy and paste them into your resume experience or project sections:
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {result.key_points_to_shortlist.map((point, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl flex items-start justify-between gap-3 group hover:border-[#D4FF24]/50 transition"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-[#D4FF24]/15 text-[#D4FF24] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <p className="text-xs text-slate-200 leading-relaxed font-mono">
                        {point}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyPoint(point, idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition ${
                        copiedIdx === idx
                          ? 'bg-[#D4FF24] text-[#030407] font-black'
                          : 'bg-[#080B12] hover:bg-[#1558C9]/20 text-slate-300 border border-[#1558C9]/35'
                      }`}
                    >
                      {copiedIdx === idx ? 'Copied' : 'Copy Point'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Privacy & Anti-Scam Shield Alert */}
          {result.privacy_alerts && result.privacy_alerts.length > 0 ? (
            <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-rose-300">
                <svg className="w-5 h-5 text-rose-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <path d="m9 12 2 2 4-4"/>
                </svg>
                <span>CRITICAL PRIVACY WARNING: Sensitive Identity Information Detected</span>
              </div>
              <ul className="space-y-1.5 text-xs text-rose-200/90 pl-7 list-disc">
                {result.privacy_alerts.map((alert, idx) => (
                  <li key={idx} className="leading-relaxed">{alert}</li>
                ))}
              </ul>
              <p className="text-xs text-rose-300 font-semibold pt-1">
                Tip: Scammers run fake recruitment drives specifically to harvest Aadhaar and PAN cards for loan fraud and SIM-box laundering. Never include government identity numbers in resumes submitted to public portals.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#D4FF24]/10 border border-[#D4FF24]/30 text-[#D4FF24] flex items-center gap-3">
              <svg className="w-5 h-5 text-[#D4FF24] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="m9 12 2 2 4-4"/>
              </svg>
              <div className="text-xs">
                <span className="font-bold">Privacy Shield Verified: </span>
                No sensitive identity card numbers (Aadhaar or PAN) detected. Safe to share with prospective employers.
              </div>
            </div>
          )}

          {/* Candidate Profile Summary */}
          <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              <span>Parsed Candidate Profile &amp; Metadata</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Candidate Name</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.candidate.name || 'Not Identified'}
                </div>
              </div>
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Email Address</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.candidate.email || 'Not Found'}
                </div>
              </div>
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Phone Contact</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.candidate.phone || 'Not Found'}
                </div>
              </div>
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Word Count</div>
                <div className="text-sm font-semibold text-[#D4FF24] mt-1">
                  {result.word_count} words
                </div>
              </div>
            </div>
          </div>

          {/* Section Breakdown Grid (5 Pillars) */}
          <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <svg className="w-4 h-4 text-[#2D72E8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v18h18"/>
                <path d="m19 9-5 5-4-4-3 3"/>
              </svg>
              <span>ATS Scoring Pillars Breakdown</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Section Coverage</span>
                  <span className="font-bold text-slate-200">{result.section_scores.sections_coverage}/25</span>
                </div>
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div className="bg-[#1558C9] h-full rounded-full" style={{ width: `${(result.section_scores.sections_coverage / 25) * 100}%` }}></div>
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Action Verbs</span>
                  <span className="font-bold text-slate-200">{result.section_scores.action_verbs}/20</span>
                </div>
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div className="bg-[#2D72E8] h-full rounded-full" style={{ width: `${(result.section_scores.action_verbs / 20) * 100}%` }}></div>
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Metrics Impact</span>
                  <span className="font-bold text-slate-200">{result.section_scores.quantifiable_impact}/20</span>
                </div>
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div className="bg-[#D4FF24] h-full rounded-full" style={{ width: `${(result.section_scores.quantifiable_impact / 20) * 100}%` }}></div>
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Keywords &amp; Skills</span>
                  <span className="font-bold text-slate-200">{result.section_scores.technical_keywords}/20</span>
                </div>
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div className="bg-[#D4FF24] h-full rounded-full" style={{ width: `${(result.section_scores.technical_keywords / 20) * 100}%` }}></div>
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Length &amp; Structure</span>
                  <span className="font-bold text-slate-200">{result.section_scores.length_formatting}/15</span>
                </div>
                <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
                  <div className="bg-[#1558C9] h-full rounded-full" style={{ width: `${(result.section_scores.length_formatting / 15) * 100}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          {/* Extracted Skills Cloud */}
          {result.skills && result.skills.length > 0 && (
            <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 18 22 12 16 6"/>
                  <polyline points="8 6 2 12 8 18"/>
                </svg>
                <span>Detected Technical Skills &amp; Tooling ({result.skills.length})</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {result.skills.map((skill, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded-lg text-xs font-semibold bg-[#030407] border border-[#1558C9]/35 text-[#D4FF24] hover:border-[#D4FF24]/60 transition"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Section Found / Missing Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#080B12]/90 border border-[#D4FF24]/25 rounded-2xl p-6 shadow-xl space-y-3">
              <h4 className="text-sm font-bold text-[#D4FF24] flex items-center gap-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Found ATS Sections ({result.sections_found.length})</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {result.sections_found.map((sec, idx) => (
                  <span key={idx} className="px-3 py-1 rounded-lg text-xs font-medium bg-[#030407] border border-[#D4FF24]/30 text-[#D4FF24] capitalize">
                    {sec}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-[#080B12]/90 border border-amber-500/25 rounded-2xl p-6 shadow-xl space-y-3">
              <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <span>Missing Suggested Sections ({result.sections_missing.length})</span>
              </h4>
              {result.sections_missing.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {result.sections_missing.map((sec, idx) => (
                    <span key={idx} className="px-3 py-1 rounded-lg text-xs font-medium bg-amber-950/40 border border-amber-900/50 text-amber-300 capitalize">
                      Add {sec}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">All essential ATS sections are present in your resume!</p>
              )}
            </div>
          </div>

          {/* Strengths & Improvement Plan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Strengths */}
            <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-bold text-[#D4FF24] flex items-center gap-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Key Resume Strengths ({result.strengths.length})</span>
              </h4>
              <ul className="space-y-2">
                {result.strengths.map((str, idx) => (
                  <li key={idx} className="text-xs text-slate-200 bg-[#030407] border border-[#1558C9]/25 p-3 rounded-xl flex items-start gap-2.5">
                    <svg className="w-4 h-4 text-[#D4FF24] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    <span className="leading-relaxed">{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Improvements */}
            <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-bold text-[#2D72E8] flex items-center gap-2">
                <svg className="w-4 h-4 text-[#2D72E8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="16" x2="12" y2="12"/>
                  <line x1="12" y1="8" x2="12.01" y2="8"/>
                </svg>
                <span>Actionable ATS Improvements ({result.improvements.length})</span>
              </h4>
              <ul className="space-y-2">
                {result.improvements.map((imp, idx) => (
                  <li key={idx} className="text-xs text-slate-200 bg-[#030407] border border-[#1558C9]/25 p-3 rounded-xl flex items-start gap-2.5">
                    <svg className="w-4 h-4 text-[#2D72E8] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12"/>
                      <polyline points="12 5 19 12 12 19"/>
                    </svg>
                    <span className="leading-relaxed">{imp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Reset / Rescore Button & Offer Letter Switch */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={handleReset}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#080B12] hover:bg-[#1558C9]/20 text-slate-200 text-xs font-bold tracking-wide transition-all border border-[#1558C9]/40 shadow-md"
            >
              <svg className="w-4 h-4 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
                <path d="M21 3v5h-5"/>
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/>
                <path d="M8 16H3v5"/>
              </svg>
              <span>Score Another Resume</span>
            </button>

            {onSwitchToOfferScan && (
              <button
                onClick={onSwitchToOfferScan}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] text-xs font-extrabold tracking-wide transition-all shadow-[0_0_20px_rgba(212,255,36,0.2)]"
              >
                <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                <span>Received an Offer Letter? Verify It Here</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
