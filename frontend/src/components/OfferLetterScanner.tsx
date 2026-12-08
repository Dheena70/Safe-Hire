import React, { useState, useRef, useEffect } from 'react';
import Tesseract from 'tesseract.js';
import { scanOfferLetter, OfferScanResponse, describeApiError } from '../services/api';
import { generateOfferLetterAuditPDF, getOfferDecisionBasis } from '../utils/pdfGenerator';
import { ResumeScorer } from './ResumeScorer';

interface Props {
  initialDocumentType?: 'offer-letter' | 'resume-score';
  onSwitchToResume?: () => void;
  hideTopBanner?: boolean;
  onQuickSwitchMode?: (mode: 'upi' | 'image' | 'company', sampleKey?: string) => void;
}

const SAMPLE_LEGIT_OFFER_TEXT = `STANVORN IT SOLUTIONS LLC
PROVISIONAL OFFER LETTER - Offer of Employment: Python Developer
Reference No: STV/IND/2026/0842 | Date: 07 December 2026
Candidate Name: Anuciya Srinivasan | Candidate Email: anuciya.dev@gmail.com

Dear Anuciya Srinivasan,
We are pleased to extend an offer of employment for the position of Python Developer at Stanvorn IT Solutions LLC.
Your Annual Cost to Company (CTC) will be INR 6,80,000 per annum.
Basic Salary: Rs. 32,825 (Monthly) | Rs. 3,93,900 (Annual)
Variable / Performance Pay: Rs. 84,000 (Annual)

The Company does not charge any fee from candidates at any stage of recruitment or onboarding.
Documents required: Birth Affidavit on Rs. 100 stamp paper only if birth certificate is not in English.
ANNEXURE A - Return of Company Property: Upon resignation or termination, employees must return all Company assets. Failure to do so may result in salary deductions or legal action.
For official onboarding queries, contact HR: alex.hr@stanvornitsolutions.com`;

const SAMPLE_SCAM_OFFER_TEXT = `TATA CONSULTANCY SERVICES (TCS) - URGENT APPOINTMENT LETTER
Dear Candidate,
You are selected for the position of Junior Data Analyst with package Rs. 9,50,000 per annum.
Mandatory Requirement: Pay a refundable security deposit of Rs. 4,500 and registration fee within 24 hours via UPI / GPay for laptop insurance and training kit.
Failure to pay within 24 hours will forfeit offer and lead to legal action.
Confirm immediately to HR Desk: hr@tcs-careers-india.com`;

export const OfferLetterScanner: React.FC<Props> = ({
  initialDocumentType = 'offer-letter',
  onSwitchToResume,
  hideTopBanner = false,
  onQuickSwitchMode,
}) => {
  const [docType, setDocType] = useState<'offer-letter' | 'resume-score'>(initialDocumentType);
  const [activeMode, setActiveMode] = useState<'upload' | 'paste'>('upload');
  const [analysisDepth, setAnalysisDepth] = useState<'basic' | 'standard' | 'deep'>('standard');

  useEffect(() => {
    if (initialDocumentType) {
      setDocType(initialDocumentType);
    }
  }, [initialDocumentType]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [pastedText, setPastedText] = useState<string>('');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatusText, setOcrStatusText] = useState<string>('');
  const [extractedOcrText, setExtractedOcrText] = useState<string>('');
  const [showOcrText, setShowOcrText] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OfferScanResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) {
        URL.revokeObjectURL(imagePreviewUrl);
      }
    };
  }, [imagePreviewUrl]);

  const isImageFile = (file: File) => {
    return file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(file.name);
  };

  const isAllowedFile = (file: File) => {
    const name = file.name.toLowerCase();
    return (
      name.endsWith('.pdf') ||
      name.endsWith('.txt') ||
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.webp') ||
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'text/plain'
    );
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const onSelectFile = (file: File) => {
    if (isAllowedFile(file)) {
      setSelectedFile(file);
      setError(null);
      if (isImageFile(file)) {
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        const url = URL.createObjectURL(file);
        setImagePreviewUrl(url);
        const img = new Image();
        img.onload = () => {
          setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
        };
        img.src = url;
      } else {
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        setImagePreviewUrl(null);
        setImageDimensions(null);
      }
    } else {
      setError('Please upload a valid PDF (.pdf), Photo / Image (.jpg, .png, .jpeg, .webp), or Text (.txt) offer letter.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onSelectFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onSelectFile(e.target.files[0]);
    }
  };

  const handleScan = async () => {
    setError(null);
    if (activeMode === 'upload' && !selectedFile) {
      setError('Please select or drag-and-drop an offer letter (PDF, photo/image, or text) to scan.');
      return;
    }
    if (activeMode === 'paste' && (!pastedText.trim() || pastedText.trim().length < 20)) {
      setError('Please paste the full text of your offer letter (minimum 20 characters).');
      return;
    }

    setLoading(true);
    setOcrProgress(0);
    try {
      let ocrText = '';
      if (activeMode === 'upload' && selectedFile && isImageFile(selectedFile)) {
        setOcrStatusText('Initializing Optical Character Recognition (OCR)...');
        setOcrProgress(5);
        try {
          const { data } = await Tesseract.recognize(selectedFile, 'eng', {
            logger: (m) => {
              if (m.status === 'recognizing text' && typeof m.progress === 'number') {
                setOcrProgress(Math.round(m.progress * 100));
                setOcrStatusText(`OCR Scanning Document: ${Math.round(m.progress * 100)}%`);
              } else if (m.status) {
                setOcrStatusText(`AI Engine: ${m.status.replace(/_/g, ' ')}...`);
              }
            }
          });
          ocrText = data.text || '';
          setExtractedOcrText(ocrText);
        } catch (ocrErr: any) {
          console.warn('Browser OCR error:', ocrErr);
        }
      }

      const input = activeMode === 'upload' ? selectedFile! : pastedText;
      const res = await scanOfferLetter(input, ocrText, analysisDepth);
      setResult(res);
    } catch (err: any) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
      setOcrStatusText('');
      setOcrProgress(0);
    }
  };

  const handleRunQuickSample = async (sampleType: 'legit' | 'scam') => {
    const sampleText = sampleType === 'legit' ? SAMPLE_LEGIT_OFFER_TEXT : SAMPLE_SCAM_OFFER_TEXT;
    setActiveMode('paste');
    setPastedText(sampleText);
    setSelectedFile(null);
    setError(null);
    setLoading(true);
    try {
      const res = await scanOfferLetter(sampleText, '', analysisDepth);
      setResult(res);
    } catch (err: any) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setSelectedFile(null);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    setImageDimensions(null);
    setPastedText('');
    setExtractedOcrText('');
    setShowOcrText(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDownloadTextReport = () => {
    if (!result) return;
    const { isReal, summaryHeadline, primaryReasons, checks } = getOfferDecisionBasis(result);
    const companyName = result.extracted_details?.company_name || 'Unknown Entity';
    const jobTitle = result.extracted_details?.job_title || 'Position Not Specified';

    const reportText = `=====================================================
SAFE HIRE - OFFER LETTER FORENSIC AUDIT REPORT
=====================================================
Generated At: ${new Date().toLocaleString()}
File Scanned: ${result.filename || 'Offer Letter Text'}
Company Name: ${companyName}
Role / Title: ${jobTitle}
Location:     ${result.extracted_details?.location || 'India'}
Offer Date:   ${result.extracted_details?.offer_date || 'Recent'}
MCA CIN:      ${result.extracted_details?.cin || 'Not Found'}
Recruiter Email(s): ${
      result.extracted_details?.emails && result.extracted_details.emails.length > 0
        ? result.extracted_details.emails.join(', ')
        : 'None Detected'
    }

-----------------------------------------------------
FORENSIC VERIFICATION VERDICT
-----------------------------------------------------
Final Verdict:     ${isReal ? 'REAL (GENUINE OFFER)' : 'FAKE (FRAUD / SCAM RISK)'}
Status Label:      ${result.status_label}
Legitimacy Score:  ${result.legitimacy_score}%
Risk Score:        ${result.risk_score} / 100
OCR Extracted:     ${result.ocr_extracted ? 'Yes' : 'No'}

-----------------------------------------------------
${isReal ? 'WHY IT IS VERIFIED AS REAL (DECISION BASIS)' : 'WHY IT IS FLAGGED AS FAKE (TRIGGER REASONS & PROOF)'}
-----------------------------------------------------
Summary: ${summaryHeadline}
${primaryReasons.map((reason, i) => `${i + 1}. ${reason}`).join('\n')}

-----------------------------------------------------
DETECTION BASIS: 6 FORENSIC PARAMETERS EVALUATED
-----------------------------------------------------
${checks.map((c) => `- ${c.label}: [${c.statusText}] -> ${c.detail}`).join('\n')}

-----------------------------------------------------
COMPENSATION & BENCHMARK SUMMARY
-----------------------------------------------------
Base Salary:       ${result.compensation?.base_salary || result.extracted_details?.salary || 'Not Specified'}
Performance Bonus: ${result.compensation?.bonus || 'Rs. 0'}
Signing Bonus:     ${result.compensation?.signing_bonus || 'Rs. 0'}
Total Equity:      ${result.compensation?.total_stocks || 'Rs. 0'}
Total CTC:         ${result.compensation?.ctc || result.extracted_details?.salary || 'Not Specified'}
${
  result.market_benchmark
    ? `Market Benchmark (${result.market_benchmark.benchmark_role}): Median Base ${result.market_benchmark.median_base_display} | Median CTC ${result.market_benchmark.median_ctc_display} (${result.market_benchmark.salary_gap_percent}% vs Market)`
    : ''
}

-----------------------------------------------------
LEGITIMATE INDICATORS (${result.green_flags?.length ?? 0})
-----------------------------------------------------
${
  result.green_flags && result.green_flags.length > 0
    ? result.green_flags.map((g, i) => `${i + 1}. ${g}`).join('\n')
    : 'Limited positive signals detected.'
}

-----------------------------------------------------
RED FLAGS & SUSPICIOUS SIGNALS (${result.red_flags?.length ?? 0})
-----------------------------------------------------
${
  result.red_flags && result.red_flags.length > 0
    ? result.red_flags.map((r, i) => `${i + 1}. ${r}`).join('\n')
    : 'No explicit fraud red flags detected.'
}

-----------------------------------------------------
RECOMMENDED CANDIDATE ACTIONS
-----------------------------------------------------
${
  result.recommendations && result.recommendations.length > 0
    ? result.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')
    : 'Cross-verify employment formalities via the official employer portal.'
}

=====================================================
DISCLAIMER: SAFE HIRE provides automated forensic
risk signals for advisory purposes. Never transfer money
or pay deposits for job offers.
=====================================================`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const sanitizedName = companyName.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'offer_letter';
    link.download = `safe_hire_offer_audit_${sanitizedName}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (docType === 'resume-score') {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-6 animate-fadeIn">
        {/* Top Segmented Mode Switcher */}
        <div className="flex p-1.5 bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl gap-2 shadow-xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setDocType('offer-letter')}
            className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all text-slate-400 hover:text-white hover:bg-[#1558C9]/15"
          >
            <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span>Verify Offer Letter</span>
          </button>
          <button
            type="button"
            onClick={() => setDocType('resume-score')}
            className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all bg-[#D4FF24] text-[#030407] shadow-[0_0_20px_rgba(212,255,36,0.25)]"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            <span>Score Resume / CV</span>
          </button>
        </div>

        <ResumeScorer onSwitchToOfferScan={() => setDocType('offer-letter')} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {!hideTopBanner && (
        <>
          {/* Top Segmented Mode Switcher */}
          <div className="flex p-1.5 bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl gap-2 shadow-xl backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setDocType('offer-letter')}
              className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all bg-[#D4FF24] text-[#030407] shadow-[0_0_20px_rgba(212,255,36,0.25)]"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
              <span>Verify Offer Letter</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (onSwitchToResume) onSwitchToResume();
                setDocType('resume-score');
              }}
              className="flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all text-slate-400 hover:text-white hover:bg-[#1558C9]/15"
            >
              <svg className="w-4 h-4 text-[#2D72E8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
              </svg>
              <span>Score Resume / CV</span>
            </button>
          </div>

          {/* Header Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-[#080B12] border border-[#1558C9]/45 p-6 sm:p-8 shadow-2xl shadow-[#1558C9]/15">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#1558C9]/20 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#1558C9]/15 text-[#D4FF24] border border-[#1558C9]/40">
                  <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                    <polyline points="14 2 14 8 20 8"/>
                  </svg>
                  <span>AI Document Forensics</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  <span className="font-serif italic font-semibold text-[#D4FF24] pr-1.5">Forensic</span>
                  Offer Letter Fraud Scanner
                </h2>
                <p className="text-sm text-slate-400 max-w-xl">
                  Upload your appointment or offer letter to instantly detect fake security deposit demands, generic webmail HR accounts, lookalike MNC domains, and corporate impersonation.
                </p>
              </div>
            </div>
          </div>

          {/* Switch to Resume Scorer Banner */}
          {onSwitchToResume && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#080B12] border border-[#1558C9]/35 shadow-lg">
              <div className="flex items-center gap-3 text-slate-200">
                <div className="w-8 h-8 rounded-xl bg-[#1558C9]/20 border border-[#1558C9]/40 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/>
                    <line x1="16" y1="17" x2="8" y2="17"/>
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-200">Looking to audit your Resume / CV instead?</p>
                  <p className="text-[11px] text-slate-400">Score ATS readability, impact metrics, action verbs, and check for Aadhaar/PAN privacy leaks.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSwitchToResume}
                className="px-3.5 py-2 rounded-xl bg-[#1558C9]/20 hover:bg-[#D4FF24] text-[#D4FF24] hover:text-[#030407] border border-[#1558C9]/45 hover:border-[#D4FF24] text-xs font-bold transition flex items-center justify-center gap-1.5 shrink-0"
              >
                <span>Score Resume</span>
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m9 18 6-6-6-6"/>
                </svg>
              </button>
            </div>
          )}
        </>
      )}

      {!result ? (
        /* Upload / Input Card (TrustScan-inspired clean layout) */
        <div className="bg-[#080B12]/95 backdrop-blur-xl border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          {/* Active Scanner Header Row + Upload/Paste Switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1558C9]/20">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#D4FF24]/15 border border-[#D4FF24]/40 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                  Fake Offer Letter Check
                </h3>
                <p className="text-xs text-slate-400">
                  Detect fake HR emails, lookalike MNC domains, CTC anomalies, and upfront fee scams
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-[#030407] p-1 rounded-xl border border-[#1558C9]/35 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => { setActiveMode('upload'); setError(null); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeMode === 'upload'
                    ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.2)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Upload PDF / Photo
              </button>
              <button
                type="button"
                onClick={() => { setActiveMode('paste'); setError(null); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  activeMode === 'paste'
                    ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.2)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Paste Text
              </button>
            </div>
          </div>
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

          {activeMode === 'upload' ? (
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
                className="hidden"
              />
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 sm:p-10 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center gap-4 ${
                  isDragging
                    ? 'border-[#D4FF24] bg-[#D4FF24]/5 scale-[0.99]'
                    : selectedFile
                    ? 'border-[#D4FF24]/60 bg-[#D4FF24]/5'
                    : 'border-[#1558C9]/45 bg-[#030407]/70 hover:border-[#D4FF24]/70 hover:bg-[#1558C9]/10'
                }`}
              >
                {selectedFile && imagePreviewUrl ? (
                  /* Photo / Image Preview Thumbnail */
                  <div className="space-y-4 max-w-sm mx-auto">
                    <div className="relative rounded-xl overflow-hidden border border-[#1558C9]/40 shadow-2xl bg-[#030407] max-h-56 flex items-center justify-center">
                      <img
                        src={imagePreviewUrl}
                        alt="Offer Letter Document Preview"
                        className="max-h-52 w-auto object-contain rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-100 truncate">
                        {selectedFile.name}
                      </p>
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40">
                          Photo / Image Document
                        </span>
                        {imageDimensions && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#030407] text-slate-300 border border-[#1558C9]/30">
                            {imageDimensions.width}x{imageDimensions.height} px
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#030407] text-slate-300 border border-[#1558C9]/30">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 pt-1">
                        AI OCR will automatically read text, clauses, and company signatures from this photo.
                      </p>
                    </div>
                  </div>
                ) : selectedFile ? (
                  /* Document File (PDF / TXT) */
                  <>
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/40">
                      <svg className="w-8 h-8 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                        <polyline points="14 2 14 8 20 8"/>
                        <path d="m9 15 2 2 4-4"/>
                      </svg>
                    </div>
                    <div className="space-y-1">
                      <p className="text-base font-bold text-white">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {(selectedFile.size / 1024).toFixed(1)} KB — Ready for AI Forensic Analysis
                      </p>
                    </div>
                  </>
                ) : (
                  /* Empty Dropzone: Supports PDF and Photos */
                  <>
                    <div className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg bg-[#1558C9]/15 text-[#D4FF24] border border-[#1558C9]/45">
                      <svg className="w-8 h-8 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                        <circle cx="8.5" cy="8.5" r="1.5"/>
                        <polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-base font-bold text-white">
                        Drag &amp; drop your file here
                      </p>
                      <p className="text-xs text-slate-400">
                        or click to browse • Supported formats: .pdf, .txt, .jpg, .jpeg, .png, .webp • Max size: 15MB
                      </p>
                    </div>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center justify-center gap-2 pt-2"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mr-1">
                        Quick Demo:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRunQuickSample('legit')}
                        className="px-3 py-1.5 rounded-lg bg-[#080B12] hover:bg-[#1558C9]/20 border border-[#1558C9]/35 hover:border-[#D4FF24]/50 text-[11px] font-semibold text-slate-200 hover:text-[#D4FF24] transition"
                      >
                        Sample Legit Offer
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRunQuickSample('scam')}
                        className="px-3 py-1.5 rounded-lg bg-[#080B12] hover:bg-rose-500/15 border border-[#1558C9]/35 hover:border-rose-500/40 text-[11px] font-semibold text-slate-200 hover:text-rose-300 transition"
                      >
                        Sample Fee Scam Offer
                      </button>
                      {onQuickSwitchMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => onQuickSwitchMode('image', 'tamper')}
                            className="px-3 py-1.5 rounded-lg bg-[#080B12] hover:bg-[#1558C9]/20 border border-[#1558C9]/35 hover:border-[#2D72E8] text-[11px] font-semibold text-slate-200 hover:text-blue-300 transition"
                          >
                            Sample Forensic Image
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickSwitchMode('upi', 'receipt')}
                            className="px-3 py-1.5 rounded-lg bg-[#080B12] hover:bg-[#1558C9]/20 border border-[#1558C9]/35 hover:border-[#2D72E8] text-[11px] font-semibold text-slate-200 hover:text-blue-300 transition"
                          >
                            Sample UPI Receipt
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}

                {selectedFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (imagePreviewUrl) {
                        URL.revokeObjectURL(imagePreviewUrl);
                        setImagePreviewUrl(null);
                      }
                      setImageDimensions(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs text-rose-400 hover:text-rose-300 underline font-medium"
                  >
                    Remove File
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Offer Letter Text / Email Body
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPastedText(SAMPLE_LEGIT_OFFER_TEXT)}
                    className="px-2.5 py-1 rounded-lg bg-[#030407] border border-[#1558C9]/35 hover:border-[#D4FF24]/50 text-[11px] font-semibold text-slate-300 hover:text-[#D4FF24] transition"
                  >
                    Load Legit Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setPastedText(SAMPLE_SCAM_OFFER_TEXT)}
                    className="px-2.5 py-1 rounded-lg bg-[#030407] border border-[#1558C9]/35 hover:border-rose-500/40 text-[11px] font-semibold text-slate-300 hover:text-rose-300 transition"
                  >
                    Load Scam Sample
                  </button>
                </div>
              </div>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste the full offer letter content, salary details, joining instructions, and recruiter email address here..."
                rows={10}
                className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl p-4 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4FF24]/30 focus:border-[#D4FF24] transition-all font-mono leading-relaxed"
              />
              <div className="flex justify-between items-center text-xs text-slate-500 px-1">
                <span>Supports full offer letters, email transcripts &amp; joining letters</span>
                <span>{pastedText.length} characters</span>
              </div>
            </div>
          )}

          {/* Analysis Depth Selector (Unlimited Free Access) */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Analysis Depth</span>
              <span className="px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/40">
                100% Free • Unlimited Scans
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'basic' as const, title: 'Basic', desc: 'Fast Heuristic & Fee Check' },
                { id: 'standard' as const, title: 'Standard', desc: 'Full NLP, Domain & CTC Audit' },
                { id: 'deep' as const, title: 'Deep Forensics', desc: 'ELA & Pixel Inconsistency + Audit' },
              ].map((depth) => {
                const isActive = analysisDepth === depth.id;
                return (
                  <button
                    key={depth.id}
                    type="button"
                    onClick={() => setAnalysisDepth(depth.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      isActive
                        ? 'bg-[#D4FF24]/10 border-[#D4FF24]/70 shadow-[0_0_18px_rgba(212,255,36,0.12)]'
                        : 'bg-[#030407]/80 border-[#1558C9]/30 hover:border-[#1558C9]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-extrabold ${isActive ? 'text-[#D4FF24]' : 'text-slate-200'}`}>
                        {depth.title}
                      </span>
                      {isActive && (
                        <span className="w-2 h-2 rounded-full bg-[#D4FF24]" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{depth.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-1 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleScan}
              disabled={loading}
              className="flex-1 py-3.5 px-6 rounded-xl font-extrabold text-sm tracking-wide text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] focus:ring-4 focus:ring-[#D4FF24]/25 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_24px_rgba(212,255,36,0.25)] transition-all duration-300 flex flex-col items-center justify-center gap-1.5"
            >
              {loading ? (
                <>
                  <div className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-[#030407]" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>{ocrStatusText || 'Forensic AI Engine Scanning Offer Letter...'}</span>
                  </div>
                  {ocrProgress > 0 && (
                    <div className="w-full max-w-xs bg-[#030407]/40 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-[#030407] h-full transition-all duration-300"
                        style={{ width: `${ocrProgress}%` }}
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    <path d="m9 12 2 2 4-4"/>
                  </svg>
                  <span>Scan Offer Letter for Fraud</span>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="sm:w-40 py-3.5 px-6 rounded-xl font-bold text-sm text-slate-200 hover:text-white bg-[#030407] hover:bg-[#1558C9]/15 border border-[#1558C9]/35 transition-all"
            >
              Clear
            </button>
          </div>
        </div>
      ) : (() => {
        const decisionBasis = getOfferDecisionBasis(result);
        const isReal = decisionBasis.isReal;
        return (
          /* Results View */
          <div className="space-y-6 animate-fadeIn">
            {/* 100% Decisive Binary Verdict Banner (TRUE vs FALSE) */}
                <div
                  className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xl transition-all ${
                    isReal
                      ? 'bg-[#080B12] border-[#D4FF24]/60 text-white shadow-[#D4FF24]/10'
                      : 'bg-gradient-to-r from-rose-950/95 via-[#080B12] to-rose-950/70 border-rose-500/60 text-rose-200 shadow-rose-950/50'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${
                        isReal ? 'bg-[#D4FF24] text-[#030407]' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {isReal ? (
                        <svg className="w-7 h-7 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                          <path d="m9 12 2 2 4-4"/>
                        </svg>
                      ) : (
                        <svg className="w-7 h-7 stroke-[2.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                          <line x1="15" y1="9" x2="9" y2="15"/>
                          <line x1="9" y1="9" x2="15" y2="15"/>
                        </svg>
                      )}
                    </div>
                    <div>
                      <div className={`text-[11px] font-extrabold uppercase tracking-widest ${isReal ? 'text-[#D4FF24]' : 'opacity-80'}`}>
                        Definitive Verification Verdict
                      </div>
                      <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                        {isReal ? 'VERDICT: REAL (GENUINE OFFER)' : 'VERDICT: FAKE (FRAUD / SCAM RISK)'}
                      </h3>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto justify-end">
                    <button
                      type="button"
                      onClick={() => generateOfferLetterAuditPDF(result)}
                      className="px-3.5 py-2 rounded-xl text-xs font-extrabold tracking-wide text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] shadow-[0_0_16px_rgba(212,255,36,0.25)] transition flex items-center gap-1.5"
                      title="Download Official PDF Forensic Report"
                    >
                      <svg className="w-3.5 h-3.5 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                      </svg>
                      <span>Download Report (PDF)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTextReport}
                      className="px-3 py-2 rounded-xl text-xs font-bold tracking-wide text-slate-200 bg-[#030407] hover:bg-[#1558C9]/20 border border-[#1558C9]/45 transition flex items-center gap-1.5"
                      title="Download Forensic Audit Log (.txt)"
                    >
                      <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
                        <polyline points="14 2 14 8 20 8"/>
                      </svg>
                      <span>.TXT Log</span>
                    </button>
                    <span
                      className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider shadow-md ${
                        isReal
                          ? 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/45'
                          : 'bg-rose-500 text-white animate-pulse'
                      }`}
                    >
                      {isReal ? 'TRUE / VERIFIED REAL' : 'FALSE / REJECT (FAKE)'}
                    </span>
                  </div>
                </div>

                {/* Explicit Decision Basis Summary: Why FAKE / REAL & On What Basis */}
                <div
                  className={`rounded-2xl p-5 border shadow-xl space-y-4 ${
                    isReal
                      ? 'bg-[#080B12]/95 border-[#D4FF24]/35'
                      : 'bg-[#080B12]/95 border-rose-500/45'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1558C9]/20 pb-3">
                    <div className="space-y-0.5">
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest ${
                          isReal ? 'text-[#D4FF24]' : 'text-rose-400'
                        }`}
                      >
                        {isReal
                          ? 'Decision Basis: Why Verified As Real'
                          : 'Decision Basis: Why Flagged As Fake & Proof'}
                      </span>
                      <p className="text-xs sm:text-sm font-bold text-white">
                        {decisionBasis.summaryHeadline}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {decisionBasis.primaryReasons.slice(0, 4).map((reason, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                          isReal
                            ? 'bg-[#030407] border-[#D4FF24]/25 text-slate-200'
                            : 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                        }`}
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase shrink-0 mt-0.5 ${
                            isReal
                              ? 'bg-[#D4FF24]/15 text-[#D4FF24]'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {isReal ? 'PASS' : `REASON ${idx + 1}`}
                        </span>
                        <span className="leading-relaxed">{reason}</span>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                    {decisionBasis.checks.map((chk, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border text-left ${
                          chk.passed
                            ? 'bg-[#030407] border-[#1558C9]/30'
                            : 'bg-rose-950/30 border-rose-500/40'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-400 truncate">
                          {chk.label.replace(/^[0-9]+\.\s*/, '')}
                        </div>
                        <div
                          className={`text-[10px] font-extrabold mt-1 truncate ${
                            chk.passed ? 'text-[#D4FF24]' : 'text-rose-400'
                          }`}
                        >
                          {chk.statusText}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 6figr-Style Offer & Compensation Intelligence Architecture */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Offer Details, Compensation Breakdown & Market Benchmarking (5 cols) */}
                  <div className="lg:col-span-5 space-y-6">
                    {/* Compensation Structure Card */}
                    <div className="bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl p-6 shadow-2xl relative overflow-hidden space-y-5">
                      <div className="flex items-start justify-between gap-3 border-b border-[#1558C9]/25 pb-4">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D4FF24]">
                            Offer Summary
                          </span>
                          <h3 className="text-xl font-black text-white mt-0.5">
                            {result.extracted_details.job_title || 'Offered Position'}
                          </h3>
                          <div className="text-sm font-semibold text-slate-300 mt-1 flex items-center gap-1.5">
                            <svg className="w-4 h-4 text-[#2D72E8] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
                              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                            </svg>
                            <span className="truncate">{result.extracted_details.company_name || 'Employer Entity'}</span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#030407] border border-[#1558C9]/35 text-[11px] font-medium text-slate-300 flex items-center gap-1">
                            <svg className="w-3 h-3 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                              <circle cx="12" cy="10" r="3"/>
                            </svg>
                            <span>{result.extracted_details.location || 'Chennai / India'}</span>
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                            <svg className="w-3 h-3 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                              <line x1="16" y1="2" x2="16" y2="6"/>
                              <line x1="8" y1="2" x2="8" y2="6"/>
                              <line x1="3" y1="10" x2="21" y2="10"/>
                            </svg>
                            <span>{result.extracted_details.offer_date || (result.scanned_at ? new Date(result.scanned_at).toLocaleDateString() : 'Recent')}</span>
                          </span>
                        </div>
                      </div>

                      {/* Structured Compensation Breakdown */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                          <span>Compensation Breakdown</span>
                          <span className="text-[10px] text-[#D4FF24] font-mono">INR Currency</span>
                        </div>

                        <div className="space-y-2 bg-[#030407] border border-[#1558C9]/30 rounded-xl p-3.5">
                          <div className="flex items-center justify-between py-1 border-b border-[#1558C9]/20 text-xs">
                            <span className="text-slate-400">Base Salary</span>
                            <span className="font-bold text-slate-200">
                              {result.compensation?.base_salary || result.extracted_details.salary || 'Not Specified'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-[#1558C9]/20 text-xs">
                            <span className="text-slate-400">Performance Bonus</span>
                            <span className="font-bold text-slate-200">
                              {result.compensation?.bonus || 'Rs. 0'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-[#1558C9]/20 text-xs">
                            <span className="text-slate-400">Signing / Joining Bonus</span>
                            <span className="font-bold text-slate-200">
                              {result.compensation?.signing_bonus || 'Rs. 0'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-[#1558C9]/20 text-xs">
                            <span className="text-slate-400">Total Stocks / Equity</span>
                            <span className="font-bold text-slate-200">
                              {result.compensation?.total_stocks || 'Rs. 0'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between py-1 border-b border-[#1558C9]/20 text-xs">
                            <span className="text-slate-400">Stocks Vesting</span>
                            <span className="font-mono text-slate-300">
                              {result.compensation?.stocks_vesting || 'N/A'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2 text-sm font-black">
                            <span className="text-slate-200">Total CTC (Cost to Company)</span>
                            <span className="text-base text-[#D4FF24]">
                              {result.compensation?.ctc || result.extracted_details.salary || 'Not Specified'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Market Benchmark & Salary Anomaly Card */}
                    {result.market_benchmark && (
                      <div className="bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-[#1558C9]/20 border border-[#1558C9]/40 flex items-center justify-center text-[#D4FF24]">
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="20" x2="18" y2="10"/>
                                <line x1="12" y1="20" x2="12" y2="4"/>
                                <line x1="6" y1="20" x2="6" y2="14"/>
                              </svg>
                            </div>
                            <div>
                              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Market Salary Benchmark</h4>
                              <p className="text-[11px] text-slate-400">{result.market_benchmark.benchmark_role}</p>
                            </div>
                          </div>

                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${
                            result.market_benchmark.is_below_market
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                          }`}>
                            {result.market_benchmark.salary_gap_percent !== 0
                              ? `${result.market_benchmark.salary_gap_percent}% vs Market`
                              : 'Market Baseline'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="bg-[#030407] border border-[#1558C9]/30 rounded-xl p-3">
                            <div className="text-[11px] text-slate-400">Market Median Base</div>
                            <div className="text-sm font-bold text-slate-100 mt-0.5">
                              {result.market_benchmark.median_base_display}
                            </div>
                          </div>
                          <div className="bg-[#030407] border border-[#1558C9]/30 rounded-xl p-3">
                            <div className="text-[11px] text-slate-400">Market Median CTC</div>
                            <div className="text-sm font-bold text-slate-100 mt-0.5">
                              {result.market_benchmark.median_ctc_display}
                            </div>
                          </div>
                        </div>

                        {/* Severe Anomaly Callout */}
                        {result.market_benchmark.salary_anomaly_detected && (
                          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-1">
                            <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                              <svg className="w-4 h-4 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                                <line x1="12" y1="9" x2="12" y2="13"/>
                                <line x1="12" y1="17" x2="12.01" y2="17"/>
                              </svg>
                              <span>{result.market_benchmark.anomaly_severity === 'CRITICAL' ? 'Severe Lowball / Anomaly Alert' : 'Market Gap Advisory'}</span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {result.market_benchmark.anomaly_reason}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right Column: Numbered AI Offer Analysis & Negotiation Intelligence (7 cols) */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl p-6 shadow-2xl space-y-5">
                      <div className="flex items-center justify-between border-b border-[#1558C9]/25 pb-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#1558C9]/20 text-[#D4FF24] border border-[#1558C9]/40">
                              OfferRAise Engine
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">Offer Analysis AI</span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-black text-white">
                            AI Offer Analysis &amp; Intelligence
                          </h3>
                        </div>

                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1558C9] to-[#D4FF24] flex items-center justify-center text-[#030407] shadow-lg shrink-0">
                          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
                          </svg>
                        </div>
                      </div>

                      {/* Numbered Insights List */}
                      <div className="space-y-3.5">
                        {(result.ai_offer_insights && result.ai_offer_insights.length > 0 ? result.ai_offer_insights : [
                          `1. Salary Gap: Base salary of ${result.compensation?.base_salary || result.extracted_details.salary || 'Not Specified'} evaluated against industry market compensation standards.`,
                          `2. Performance Bonus: ${result.compensation?.bonus || 'Rs. 0'} variable pay specified for performance milestone achievement.`,
                          `3. Signing Bonus: ${result.compensation?.signing_bonus || 'Rs. 0'} sign-on relocation incentive.`,
                          `4. Total Stocks & Equity: ${result.compensation?.total_stocks || 'Rs. 0'} equity allocation with standard vesting.`,
                          `5. SafeHire Tactical Verdict: Document analyzed for predatory financial demands, corporate domain validation, and MCA registration.`
                        ]).map((insight, idx) => {
                          const match = insight.match(/^([0-9]+\.\s*[^:]+:)\s*(.*)$/);
                          const title = match ? match[1] : `${idx + 1}. Insight:`;
                          const body = match ? match[2] : insight;

                          return (
                            <div
                              key={idx}
                              className="p-4 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5 transition-all hover:border-[#D4FF24]/45"
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="w-6 h-6 rounded-lg bg-[#1558C9]/20 border border-[#1558C9]/45 flex items-center justify-center text-[#D4FF24] text-xs font-black shrink-0">
                                  {idx + 1}
                                </div>
                                <h5 className="text-xs font-bold text-slate-200">
                                  {title.replace(/^[0-9]+\.\s*/, '')}
                                </h5>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed pl-8">
                                {body}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top Forensic Analysis Banner */}
                <div
                  className={`rounded-2xl p-6 sm:p-8 border shadow-2xl relative overflow-hidden ${
                    isReal
                      ? 'bg-[#080B12] border-[#D4FF24]/50 shadow-[#D4FF24]/10'
                      : 'bg-gradient-to-br from-rose-950/80 via-[#080B12] to-[#030407] border-rose-500/40 shadow-rose-950/40'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block w-3 h-3 rounded-full animate-pulse ${
                            isReal ? 'bg-[#D4FF24]' : 'bg-rose-400'
                          }`}
                        />
                        <span className="text-xs font-bold tracking-wider uppercase text-slate-400">
                          {result.is_photo
                            ? 'Photo / Image Forensic Analysis'
                            : result.is_scanned_image
                            ? 'Scanned Document Forensics'
                            : 'Forensic Verdict'}
                        </span>
                      </div>
                      <h3
                        className={`text-2xl sm:text-3xl font-black tracking-tight ${
                          isReal ? 'text-[#D4FF24]' : 'text-rose-300'
                        }`}
                      >
                        {isReal
                          ? result.status_label
                          : (result.is_scanned_image && !result.ocr_extracted) || result.verdict === 'SCANNED_DOCUMENT_REVIEW'
                          ? 'FAKE / FRAUD RISK (SCANNED PHOTO EVASION)'
                          : result.status_label}
                      </h3>
                      <p className="text-sm text-slate-300 max-w-lg">
                        {isReal
                          ? 'No predatory clauses or suspicious fee demands detected. Always verify salary terms and physical workplace.'
                          : (result.is_scanned_image && !result.ocr_extracted) || result.verdict === 'SCANNED_DOCUMENT_REVIEW'
                          ? 'DECISION: FAKE / UNVERIFIED. Legitimate employers (TCS, Zoho, Infosys, etc.) issue official digital vector PDFs directly from corporate HR portals. They NEVER send scanned paper photos or WhatsApp screenshots. Because this document has no verifiable digital vector text layer, it is classified as FAKE / SCAM RISK. Do not pay any fees.'
                          : result.verdict === 'SUSPICIOUS'
                          ? 'DECISION: FAKE / HIGH RISK. Several deceptive signals or unverified contacts were flagged. Do not proceed or transfer money.'
                          : 'CRITICAL WARNING: This document exhibits high-probability recruitment fraud signatures. Never pay any fees.'}
                      </p>

                      {(result.is_scanned_image && !result.ocr_extracted) && (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setResult(null);
                              setSelectedFile(null);
                              setActiveMode('paste');
                              setError(null);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 text-xs font-bold transition shadow-sm"
                          >
                            <svg className="w-3.5 h-3.5 text-rose-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                              <polyline points="14 2 14 8 20 8"/>
                              <line x1="16" y1="13" x2="8" y2="13"/>
                              <line x1="16" y1="17" x2="8" y2="17"/>
                            </svg>
                            <span>Have Offer Email / Text? Switch to Paste Mode</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Legitimacy Score Circle */}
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
                            className={isReal ? 'text-[#D4FF24]' : 'text-rose-400'}
                            strokeDasharray={`${result.legitimacy_score}, 100`}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="none"
                            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-xl font-black text-slate-100">
                            {result.legitimacy_score}%
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-400 uppercase">Legitimacy Score</div>
                        <div className={`text-sm font-bold ${isReal ? 'text-[#D4FF24]' : 'text-rose-300'}`}>
                          {isReal
                            ? 'Verified Legitimate'
                            : 'Severe Fraud Risk (Fake)'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

          {/* Extracted Details Grid */}
          <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
              </svg>
              <span>Extracted Document Entities</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Issuer / Company</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.extracted_details.company_name || 'Not Detected'}
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Role / Designation</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.extracted_details.job_title || 'Not Specified'}
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Offered CTC / Salary</div>
                <div className="text-sm font-semibold text-[#D4FF24] mt-1 truncate">
                  {result.extracted_details.salary || 'Not Mentioned'}
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Detected Recruiter Email</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.extracted_details.emails.length > 0
                    ? result.extracted_details.emails.join(', ')
                    : 'No Email Found'}
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Government MCA CIN</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.extracted_details.cin || 'No CIN In Letter'}
                </div>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                <div className="text-xs text-slate-400">Document Size &amp; Format</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 truncate">
                  {result.extracted_details.file_size_kb
                    ? `${result.extracted_details.file_size_kb} KB ${
                        result.extracted_details.image_dimensions
                          ? `(${result.extracted_details.image_dimensions})`
                          : result.is_photo
                          ? '(Photo Graphic)'
                          : result.is_scanned_image
                          ? '(Scanned PDF)'
                          : ''
                      }`
                    : `${result.extracted_details.char_count} characters`}
                </div>
              </div>
            </div>
          </div>

          {/* Extracted OCR Text Preview Toggle */}
          {(extractedOcrText || (result.raw_text_preview && !result.raw_text_preview.startsWith('['))) && (
            <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                  <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <line x1="9" y1="9" x2="15" y2="9"/>
                    <line x1="9" y1="13" x2="15" y2="13"/>
                    <line x1="9" y1="17" x2="13" y2="17"/>
                  </svg>
                  <span>Extracted OCR / Document Text</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowOcrText(!showOcrText)}
                  className="px-3 py-1 rounded-lg bg-[#030407] hover:bg-[#1558C9]/20 border border-[#1558C9]/35 text-slate-300 text-xs font-semibold transition"
                >
                  {showOcrText ? 'Hide Text' : 'View Extracted Text'}
                </button>
              </div>

              {showOcrText && (
                <div className="p-4 bg-[#030407] rounded-xl border border-[#1558C9]/30 text-xs font-mono text-slate-300 max-h-60 overflow-y-auto whitespace-pre-wrap leading-relaxed animate-fadeIn">
                  {extractedOcrText || result.raw_text_preview}
                </div>
              )}
            </div>
          )}

          {/* Red & Green Flags Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Red Flags */}
            <div className="bg-[#080B12]/90 border border-rose-500/25 rounded-2xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-bold text-rose-400 flex items-center gap-2">
                <svg className="w-4 h-4 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <span>Red Flags &amp; Suspicious Signals ({result.red_flags.length})</span>
              </h4>
              {result.red_flags.length > 0 ? (
                <ul className="space-y-2.5">
                  {result.red_flags.map((flag, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-rose-200 bg-rose-950/30 border border-rose-900/40 p-3 rounded-xl flex items-start gap-2.5"
                    >
                      <svg className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 6 6 18"/>
                        <path d="m6 6 12 12"/>
                      </svg>
                      <span className="leading-relaxed">{flag}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-400 bg-[#030407] p-4 rounded-xl text-center border border-[#1558C9]/20">
                  No explicit red flags detected in scanned text.
                </div>
              )}
            </div>

            {/* Green Flags */}
            <div className="bg-[#080B12]/90 border border-[#D4FF24]/30 rounded-2xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-bold text-[#D4FF24] flex items-center gap-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <span>Legitimate Verification Indicators ({result.green_flags.length})</span>
              </h4>
              {result.green_flags.length > 0 ? (
                <ul className="space-y-2.5">
                  {result.green_flags.map((flag, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-200 bg-[#030407] border border-[#D4FF24]/25 p-3 rounded-xl flex items-start gap-2.5"
                    >
                      <svg className="w-4 h-4 text-[#D4FF24] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                      <span className="leading-relaxed">{flag}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-400 bg-[#030407] p-4 rounded-xl text-center border border-[#1558C9]/20">
                  Limited positive signals found. Proceed with standard verification.
                </div>
              )}
            </div>
          </div>

          {/* Critical Corporate Impersonation Alert */}
          {(!isReal || (result.is_scanned_image && !result.ocr_extracted)) && (
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 shadow-xl space-y-2.5 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                </div>
                <h4 className="text-sm font-bold text-amber-300">
                  Corporate Impersonation Warning: Why Real Companies Appear on Fake Letters
                </h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed pl-11">
                If this document mentions a well-known company like <strong>L&amp;T, Tata, Infosys, Reliance, Wipro, or Microsoft</strong>, please note that while the company itself is 100% genuine and listed on Google, fraudsters routinely copy legitimate corporate names, logos, and registered addresses to trick job seekers. Authentic enterprises <strong>never issue scanned paper photos</strong>, <strong>never communicate via personal WhatsApp / Telegram</strong>, and <strong>never demand security deposits, laptop fees, or registration charges</strong>.
              </p>
            </div>
          )}

          {/* Actionable Recommendations */}
          <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-3">
            <h4 className="text-sm font-bold text-[#D4FF24] flex items-center gap-2">
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              <span>Recommended Candidate Actions</span>
            </h4>
            <div className="space-y-2">
              {result.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl text-xs font-medium text-slate-300 leading-relaxed"
                >
                  {rec}
                </div>
              ))}
            </div>
          </div>

          {/* 6 Core AI Forensic Inspection Security Parameters */}
          <div className="bg-[#080B12]/90 border border-[#1558C9]/35 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <polyline points="9 12 11 14 15 10"/>
                </svg>
                <span>How SafeHire Detects Real vs Fake Offers: 6 Core Security Parameters</span>
              </h4>
              <p className="text-xs text-slate-400">
                SafeHire inspects every document against 6 universal forensic checks to protect candidates from recruitment scams:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-1">
              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">1. Financial Demands</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.red_flags.some(r => r.toLowerCase().includes('demand') || r.toLowerCase().includes('fee') || r.toLowerCase().includes('payment'))
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                  }`}>
                    {result.red_flags.some(r => r.toLowerCase().includes('demand') || r.toLowerCase().includes('fee') || r.toLowerCase().includes('payment')) ? 'Fee Flagged' : 'Zero Fee Checked'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Real employers charge Rs. 0. Demands for registration fees, laptop insurance, or UPI/QR payments are 100% scam signatures.
                </p>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">2. Email &amp; Domain Check</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.red_flags.some(r => r.toLowerCase().includes('webmail') || r.toLowerCase().includes('gmail'))
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                  }`}>
                    {result.red_flags.some(r => r.toLowerCase().includes('webmail') || r.toLowerCase().includes('gmail')) ? 'Public Webmail' : 'Domain Verified'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Verifies if HR contacts use official corporate domain (@company.com) vs free accounts (@gmail.com, @yahoo.com).
                </p>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">3. Document Layer Forensics</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.is_scanned_image && !result.ocr_extracted
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : result.ocr_extracted
                      ? 'bg-[#1558C9]/20 text-blue-300 border border-[#1558C9]/45'
                      : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                  }`}>
                    {result.is_scanned_image && !result.ocr_extracted ? 'Scanned Evasion' : result.ocr_extracted ? 'OCR Document Verified' : 'Digital Vector ATS'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Authentic companies export digitally signed vector PDFs. Scanned camera photos are evasion tactics used by fraudsters.
                </p>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">4. MCA CIN Registry</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.extracted_details.cin && result.extracted_details.cin !== 'Not Found' && !result.extracted_details.cin.includes('No CIN')
                      ? 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                      : 'bg-[#080B12] text-slate-400 border border-[#1558C9]/30'
                  }`}>
                    {result.extracted_details.cin && result.extracted_details.cin !== 'Not Found' && !result.extracted_details.cin.includes('No CIN') ? 'CIN Verified' : 'No CIN In Letter'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Cross-checks the 21-digit Corporate Identification Number against the Government Ministry of Corporate Affairs database.
                </p>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">5. Pressure &amp; Threats</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.red_flags.some(r => r.toLowerCase().includes('threat') || r.toLowerCase().includes('pressure') || r.toLowerCase().includes('hours'))
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                  }`}>
                    {result.red_flags.some(r => r.toLowerCase().includes('threat') || r.toLowerCase().includes('pressure') || r.toLowerCase().includes('hours')) ? 'Threat Clauses' : 'Clean Terms'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Scans for high-pressure extortion language (&quot;pay within 24 hours or face police complaint/legal notice&quot;).
                </p>
              </div>

              <div className="p-3.5 bg-[#030407] border border-[#1558C9]/30 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">6. Brand Impersonation</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    result.red_flags.some(r => r.toLowerCase().includes('impersonation') || r.toLowerCase().includes('scanned'))
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-[#D4FF24]/15 text-[#D4FF24] border border-[#D4FF24]/35'
                  }`}>
                    {result.red_flags.some(r => r.toLowerCase().includes('impersonation') || r.toLowerCase().includes('scanned')) ? 'Impersonation Risk' : 'Authentic Alignment'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Detects if known Fortune 500 / Indian conglomerate brand names are being spoofed without official portal delivery.
                </p>
              </div>
            </div>
          </div>

          {/* Inline ELA Pixel Forensics Heatmap when Deep Image Scan was used */}
          {result.image_forensics?.ela_heatmap_data_url && (
            <div className="bg-[#080B12]/95 border border-[#1558C9]/35 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D4FF24]">
                    Deep Pixel Forensics
                  </span>
                  <h4 className="text-sm font-black text-white">
                    Error Level Analysis (ELA) Tamper Map — {result.image_forensics.status_label}
                  </h4>
                </div>
                <span className="text-xs font-mono font-bold text-slate-300 bg-[#030407] px-3 py-1 rounded-lg border border-[#1558C9]/30">
                  Spike: {result.image_forensics.ela_metrics.block_spike_ratio}x | Hotspots: {result.image_forensics.ela_metrics.hotspots_detected}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                {imagePreviewUrl && (
                  <div className="p-2 bg-[#030407] rounded-xl border border-[#1558C9]/25 text-center">
                    <p className="text-[10px] text-slate-400 uppercase font-bold mb-1.5">Original Document Image</p>
                    <img src={imagePreviewUrl} alt="Original" className="max-h-48 mx-auto rounded-lg object-contain" />
                  </div>
                )}
                <div className="p-2 bg-[#030407] rounded-xl border border-[#1558C9]/25 text-center">
                  <p className="text-[10px] text-[#D4FF24] uppercase font-bold mb-1.5">ELA Compression Difference Heatmap</p>
                  <img src={result.image_forensics.ela_heatmap_data_url} alt="ELA Heatmap" className="max-h-48 mx-auto rounded-lg object-contain" />
                </div>
              </div>
            </div>
          )}

          {/* Report Download & Reset Action Bar */}
          <div className="pt-4 border-t border-[#1558C9]/25 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => generateOfferLetterAuditPDF(result)}
              className="flex-1 bg-[#D4FF24] hover:bg-[#E0FF5C] text-[#030407] font-extrabold py-3.5 px-6 rounded-xl transition shadow-[0_0_20px_rgba(212,255,36,0.22)] flex items-center justify-center gap-2 text-sm"
            >
              <svg className="w-4 h-4 text-[#030407]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              <span>Download Official Forensic Report (PDF)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTextReport}
              className="px-5 py-3.5 bg-[#080B12] hover:bg-[#1558C9]/20 text-slate-200 hover:text-white font-semibold rounded-xl transition border border-[#1558C9]/45 flex items-center justify-center gap-2 text-xs"
            >
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"/>
                <line x1="8" y1="12" x2="21" y2="12"/>
                <line x1="8" y1="18" x2="21" y2="18"/>
                <line x1="3" y1="6" x2="3.01" y2="6"/>
                <line x1="3" y1="12" x2="3.01" y2="12"/>
                <line x1="3" y1="18" x2="3.01" y2="18"/>
              </svg>
              <span>Download Audit Log (.txt)</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#080B12] hover:bg-[#1558C9]/20 text-slate-200 hover:text-white text-xs font-bold tracking-wide transition-all border border-[#1558C9]/45 shadow-md"
            >
              <svg className="w-4 h-4 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
                <path d="M21 3v5h-5"/>
                <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/>
                <path d="M8 16H3v5"/>
              </svg>
              <span>Scan Another Offer Letter</span>
            </button>
          </div>
        </div>
      );
    })()}
    </div>
  );
};
