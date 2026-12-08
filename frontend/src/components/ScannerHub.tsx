import React, { useState, useRef } from 'react';
import Tesseract from 'tesseract.js';
import {
  scanUpiReceipt,
  scanImageForensics,
  verifyCompanyCredential,
  UpiReceiptScanResponse,
  ImageForensicsData,
  CompanyCredentialResponse,
  describeApiError,
} from '../services/api';
import { OfferLetterScanner } from './OfferLetterScanner';
import { ResumeScorer } from './ResumeScorer';
import VerificationForm from './VerificationForm';

interface ScannerHubProps {
  initialCompanyData?: { company_name?: string; cin?: string } | null;
  onOpenSafeCompanies?: () => void;
  onOpenScamBoard?: () => void;
}

type HubMode = 'job-verify' | 'offer' | 'company' | 'upi' | 'image' | 'resume';

const SAMPLE_LEGIT_UPI_TEXT = `UPI Transaction Successful
Paid to: Zoho Technologies Pvt Ltd
UPI ID: zoho.careers@okaxis
Amount: Rs. 1,450.00
UTR / UPI Ref No: 429815730264
IFSC: UTIB0000421
Bank: Axis Bank Corporate Settlement`;

const SAMPLE_SPOOF_UPI_TEXT = `Paytm Prank Fake Payment Generator Screenshot
Paid to: Hr Desk Security Deposit
UPI ID: hrdesk@fakewallet
Amount: Rs. 4,500.00
UTR / Ref No: 123456789012
IFSC: ABCD1234567`;

export const ScannerHub: React.FC<ScannerHubProps> = ({
  initialCompanyData = null,
  onOpenSafeCompanies,
  onOpenScamBoard,
}) => {
  const [activeMode, setActiveMode] = useState<HubMode>('job-verify');

  React.useEffect(() => {
    if (initialCompanyData?.company_name) {
      setActiveMode('job-verify');
    }
  }, [initialCompanyData]);

  // --- UPI & Payment Forensics State ---
  const [upiInputTab, setUpiInputTab] = useState<'upload' | 'paste'>('upload');
  const [upiFile, setUpiFile] = useState<File | null>(null);
  const [upiPreview, setUpiPreview] = useState<string | null>(null);
  const [upiText, setUpiText] = useState('');
  const [manualUtr, setManualUtr] = useState('');
  const [manualIfsc, setManualIfsc] = useState('');
  const [manualUpiId, setManualUpiId] = useState('');
  const [upiLoading, setUpiLoading] = useState(false);
  const [upiProgressText, setUpiProgressText] = useState('');
  const [upiError, setUpiError] = useState<string | null>(null);
  const [upiResult, setUpiResult] = useState<UpiReceiptScanResponse | null>(null);
  const upiFileRef = useRef<HTMLInputElement>(null);

  // --- Image ELA Forensics State ---
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgResult, setImgResult] = useState<ImageForensicsData | null>(null);
  const imgFileRef = useRef<HTMLInputElement>(null);

  // --- Company, CIN & GSTIN Audit State ---
  const [compName, setCompName] = useState('');
  const [compCin, setCompCin] = useState('');
  const [compGstin, setCompGstin] = useState('');
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);
  const [compResult, setCompResult] = useState<CompanyCredentialResponse | null>(null);

  // --- Handlers: UPI ---
  const handleSelectUpiFile = (file: File) => {
    setUpiFile(file);
    setUpiError(null);
    if (upiPreview) URL.revokeObjectURL(upiPreview);
    if (file.type.startsWith('image/')) {
      setUpiPreview(URL.createObjectURL(file));
    } else {
      setUpiPreview(null);
    }
  };

  const handleScanUpi = async () => {
    setUpiError(null);
    if (upiInputTab === 'upload' && !upiFile && !manualUtr && !manualIfsc && !manualUpiId) {
      setUpiError('Please upload a UPI receipt screenshot or enter UTR / IFSC / UPI ID details.');
      return;
    }
    if (upiInputTab === 'paste' && !upiText.trim() && !manualUtr && !manualIfsc && !manualUpiId) {
      setUpiError('Please paste receipt text or enter UTR / IFSC / UPI ID details.');
      return;
    }

    setUpiLoading(true);
    try {
      let ocrText = '';
      if (upiInputTab === 'upload' && upiFile && upiFile.type.startsWith('image/')) {
        setUpiProgressText('Extracting receipt text via OCR...');
        try {
          const { data } = await Tesseract.recognize(upiFile, 'eng');
          ocrText = data.text || '';
        } catch {
          ocrText = '';
        }
      }
      setUpiProgressText('Running NPCI UTR, IFSC & Pixel Integrity Checks...');
      const res = await scanUpiReceipt({
        file: upiInputTab === 'upload' ? upiFile : null,
        ocrText,
        text: upiInputTab === 'paste' ? upiText : '',
        utr: manualUtr,
        ifsc: manualIfsc,
        upi_id: manualUpiId,
      });
      setUpiResult(res);
    } catch (err: any) {
      setUpiError(describeApiError(err));
    } finally {
      setUpiLoading(false);
      setUpiProgressText('');
    }
  };

  const handleUpiQuickDemo = async (kind: 'legit' | 'spoof') => {
    const sample = kind === 'legit' ? SAMPLE_LEGIT_UPI_TEXT : SAMPLE_SPOOF_UPI_TEXT;
    setUpiInputTab('paste');
    setUpiText(sample);
    setUpiFile(null);
    setUpiError(null);
    setUpiLoading(true);
    try {
      const res = await scanUpiReceipt({ text: sample });
      setUpiResult(res);
    } catch (err: any) {
      setUpiError(describeApiError(err));
    } finally {
      setUpiLoading(false);
    }
  };

  const resetUpi = () => {
    setUpiFile(null);
    if (upiPreview) URL.revokeObjectURL(upiPreview);
    setUpiPreview(null);
    setUpiText('');
    setManualUtr('');
    setManualIfsc('');
    setManualUpiId('');
    setUpiError(null);
    setUpiResult(null);
    if (upiFileRef.current) upiFileRef.current.value = '';
  };

  // --- Handlers: AI Image & ELA Forensics ---
  const handleSelectForensicImage = (file: File) => {
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|bmp)$/i.test(file.name)) {
      setImgError('Please select a valid image file (.jpg, .jpeg, .png, .webp).');
      return;
    }
    setImgFile(file);
    setImgError(null);
    if (imgPreview) URL.revokeObjectURL(imgPreview);
    setImgPreview(URL.createObjectURL(file));
  };

  const handleScanForensicImage = async (fileOverride?: File) => {
    const targetFile = fileOverride || imgFile;
    if (!targetFile) {
      setImgError('Please upload an image file or try the Sample Forensic Image demo.');
      return;
    }
    setImgLoading(true);
    setImgError(null);
    try {
      const res = await scanImageForensics(targetFile);
      setImgResult(res);
    } catch (err: any) {
      setImgError(describeApiError(err));
    } finally {
      setImgLoading(false);
    }
  };

  const handleGenerateSampleForensicImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Soft gradient background
    const grad = ctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#0c1222');
    grad.addColorStop(1, '#152544');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);

    // Subtle noise block + high-contrast pasted salary patch to trigger real ELA difference
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(40, 40, 560, 320);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('SAMPLE OFFER SALARY BREAKDOWN', 70, 95);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Employer: Horizon Systems Pvt. Ltd.', 70, 140);
    ctx.fillText('Role: Cloud Operations Analyst', 70, 175);
    // Crisp high-frequency forged overlay patch
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(65, 200, 310, 46);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('ALTERED CTC: Rs. 24,50,000', 75, 232);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const sampleFile = new File([blob], 'sample_altered_offer_ctc.png', { type: 'image/png' });
      handleSelectForensicImage(sampleFile);
      await handleScanForensicImage(sampleFile);
    }, 'image/png');
  };

  const resetImageForensics = () => {
    setImgFile(null);
    if (imgPreview) URL.revokeObjectURL(imgPreview);
    setImgPreview(null);
    setImgError(null);
    setImgResult(null);
    if (imgFileRef.current) imgFileRef.current.value = '';
  };

  // --- Handlers: Company, CIN & GSTIN ---
  const handleVerifyCompany = async (override?: { name: string; cin: string; gstin: string }) => {
    if (override) {
      setCompName(override.name);
      setCompCin(override.cin);
      setCompGstin(override.gstin);
    }
    const nameVal = override ? override.name : compName;
    const cinVal = override ? override.cin : compCin;
    const gstinVal = override ? override.gstin : compGstin;

    if (!nameVal.trim() && !cinVal.trim() && !gstinVal.trim()) {
      setCompError('Enter at least a Company Name, 21-digit CIN, or 15-digit GSTIN.');
      return;
    }
    setCompLoading(true);
    setCompError(null);
    try {
      const res = await verifyCompanyCredential({
        company_name: nameVal,
        cin: cinVal,
        gstin: gstinVal,
      });
      setCompResult(res);
    } catch (err: any) {
      setCompError(describeApiError(err));
    } finally {
      setCompLoading(false);
    }
  };

  const resetCompany = () => {
    setCompName('');
    setCompCin('');
    setCompGstin('');
    setCompError(null);
    setCompResult(null);
  };

  const scannerModes: Array<{
    id: 'job-verify' | 'offer' | 'company' | 'upi';
    title: string;
    desc: string;
    icon: React.ReactNode;
    isSelectedMatch: (m: HubMode) => boolean;
  }> = [
    {
      id: 'job-verify',
      title: 'Verify Job Post & Fake Company',
      desc: 'For freshers & students: paste LinkedIn/Naukri URL or job details to detect fake companies before applying',
      isSelectedMatch: (m) => m === 'job-verify',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
      ),
    },
    {
      id: 'offer',
      title: 'Fake Offer Letter & Salary Check',
      desc: 'Detect registration/laptop deposit scams, fake HR Gmail, lookalike MNC domains & forged seals',
      isSelectedMatch: (m) => m === 'offer',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/>
          <polyline points="14 2 14 8 20 8"/>
          <path d="m9 15 2 2 4-4"/>
        </svg>
      ),
    },
    {
      id: 'company',
      title: 'MCA Company, CIN & GSTIN Check',
      desc: 'Cross-verify startups & campus recruiters across 799,439 MCA records, 21-digit CIN & GSTIN',
      isSelectedMatch: (m) => m === 'company',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18"/>
          <path d="M5 21V7l8-4v18"/>
          <path d="M19 21V11l-6-4"/>
          <path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/>
        </svg>
      ),
    },
    {
      id: 'upi',
      title: 'Recruiter Fee / Screenshot Forensics',
      desc: 'Did HR ask for a UPI fee or send a suspicious offer image? Audit UTR/IFSC & ELA pixel tampering',
      isSelectedMatch: (m) => m === 'upi' || m === 'image',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
      ),
    },
  ];

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8 animate-fadeIn">
      {/* Centered Hero Header focused strictly on Protecting Freshers, Students & Jobseekers */}
      <div className="text-center space-y-4 pt-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#080B12] border border-[#1558C9]/45 text-[11px] font-bold tracking-wider uppercase text-[#D4FF24] shadow-lg">
          <span className="w-2 h-2 rounded-full bg-[#D4FF24] animate-pulse" />
          <span>Built to Protect Freshers, Students &amp; Jobseekers • 100% Free</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
          <span className="font-serif italic font-semibold bg-gradient-to-r from-[#2D72E8] via-[#60A5FA] to-[#D4FF24] bg-clip-text text-transparent pr-2">
            Stop Fake Company
          </span>
          &amp; Job Scams
        </h1>

        <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Protect college students and freshers from <span className="text-slate-200 font-semibold">fake companies</span>,{' '}
          <span className="text-slate-200 font-semibold">registration-fee traps</span>, and{' '}
          <span className="text-slate-200 font-semibold">forged offer letters</span> — verified with 8L+ MCA records &amp; AI forensics.
        </p>

        {/* Secondary Student & Fresher Quick Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setActiveMode(activeMode === 'resume' ? 'job-verify' : 'resume')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
              activeMode === 'resume'
                ? 'bg-[#D4FF24] text-[#030407] border-[#D4FF24]'
                : 'bg-[#080B12] text-slate-300 border-[#1558C9]/40 hover:border-[#D4FF24]/60 hover:text-[#D4FF24]'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            <span>{activeMode === 'resume' ? 'Back to Job & Offer Defense' : 'Student Resume & ATS Scorer'}</span>
          </button>

          {onOpenSafeCompanies && (
            <button
              type="button"
              onClick={onOpenSafeCompanies}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#080B12] text-slate-300 border border-[#1558C9]/40 hover:border-[#2D72E8] hover:text-white transition flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>
              </svg>
              <span>8L+ Verified Companies</span>
            </button>
          )}

          {onOpenScamBoard && (
            <button
              type="button"
              onClick={onOpenScamBoard}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#080B12] text-slate-300 border border-rose-500/35 hover:border-rose-400 hover:text-rose-300 transition flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Student Scam Alert Board</span>
            </button>
          )}
        </div>
      </div>

      {/* 2x2 Interactive Defense Grid */}
      {activeMode !== 'resume' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl mx-auto">
          {scannerModes.map((mode) => {
            const isSelected = mode.isSelectedMatch(activeMode);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setActiveMode(mode.id)}
                className={`relative p-5 rounded-2xl border text-left transition-all duration-200 flex items-start gap-4 group ${
                  isSelected
                    ? 'bg-[#080B12] border-[#D4FF24]/80 shadow-[0_0_28px_rgba(212,255,36,0.12)]'
                    : 'bg-[#080B12]/70 border-[#1558C9]/30 hover:border-[#1558C9]/70 hover:bg-[#080B12]'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'bg-[#D4FF24] text-[#030407]'
                      : 'bg-[#1558C9]/15 text-[#2D72E8] border border-[#1558C9]/30 group-hover:text-[#D4FF24]'
                  }`}
                >
                  {mode.icon}
                </div>
                <div className="flex-1 pr-6">
                  <h2 className={`text-sm sm:text-base font-extrabold tracking-tight ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                    {mode.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{mode.desc}</p>
                </div>
                {isSelected && (
                  <div className="absolute top-4 right-4 w-5 h-5 rounded-full bg-[#D4FF24] text-[#030407] flex items-center justify-center shadow">
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Sub-switcher when Mode 4 (Recruiter Fee / Forged Screenshot Forensics) is selected */}
      {(activeMode === 'upi' || activeMode === 'image') && (
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 bg-[#080B12] p-1.5 rounded-2xl border border-[#1558C9]/35">
          <button
            type="button"
            onClick={() => setActiveMode('upi')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition ${
              activeMode === 'upi'
                ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.2)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Recruiter Fee / UPI Receipt Audit
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('image')}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition ${
              activeMode === 'image'
                ? 'bg-[#D4FF24] text-[#030407] shadow-[0_0_16px_rgba(212,255,36,0.2)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Forged Offer Photo / Seal ELA Check
          </button>
        </div>
      )}

      {/* Active Mode Workspace */}
      {activeMode === 'resume' ? (
        <ResumeScorer onSwitchToOfferScan={() => setActiveMode('offer')} />
      ) : activeMode === 'job-verify' ? (
        <VerificationForm hideHero initialData={initialCompanyData} />
      ) : activeMode === 'offer' ? (
        <OfferLetterScanner
          hideTopBanner
          onSwitchToResume={() => setActiveMode('resume')}
          onQuickSwitchMode={(targetMode, sampleKey) => {
            if (targetMode === 'upi') {
              setActiveMode('upi');
              if (sampleKey === 'receipt') {
                handleUpiQuickDemo('legit');
              }
            } else if (targetMode === 'image') {
              setActiveMode('image');
              if (sampleKey === 'tamper') {
                handleGenerateSampleForensicImage();
              }
            } else if (targetMode === 'company') {
              setActiveMode('company');
            }
          }}
        />
      ) : activeMode === 'upi' ? (
        /* MODE 2: UPI & PAYMENT FRAUD FORENSICS */
        <div className="max-w-4xl mx-auto bg-[#080B12]/95 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1558C9]/20">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#D4FF24]/15 border border-[#D4FF24]/40 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2"/>
                  <line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white">UPI &amp; Payment Fraud Forensics</h3>
                <p className="text-xs text-slate-400">Audit screenshots or UTR/IFSC codes for fake payment APKs and pixel tampering</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-[#030407] p-1 rounded-xl border border-[#1558C9]/35 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => { setUpiInputTab('upload'); setUpiError(null); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  upiInputTab === 'upload' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Upload Screenshot
              </button>
              <button
                type="button"
                onClick={() => { setUpiInputTab('paste'); setUpiError(null); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  upiInputTab === 'paste' ? 'bg-[#D4FF24] text-[#030407]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Paste Receipt Text
              </button>
            </div>
          </div>

          {!upiResult ? (
            <div className="space-y-5">
              {upiError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
                  {upiError}
                </div>
              )}

              {upiInputTab === 'upload' ? (
                <div>
                  <input
                    type="file"
                    ref={upiFileRef}
                    onChange={(e) => e.target.files?.[0] && handleSelectUpiFile(e.target.files[0])}
                    accept=".png,.jpg,.jpeg,.webp,.pdf"
                    className="hidden"
                  />
                  <div
                    onClick={() => upiFileRef.current?.click()}
                    className="border-2 border-dashed border-[#1558C9]/45 hover:border-[#D4FF24]/70 bg-[#030407]/70 rounded-2xl p-8 text-center cursor-pointer transition space-y-3"
                  >
                    {upiPreview ? (
                      <div className="space-y-2">
                        <img src={upiPreview} alt="UPI Receipt" className="max-h-48 mx-auto rounded-xl border border-[#1558C9]/40" />
                        <p className="text-xs font-bold text-slate-200">{upiFile?.name}</p>
                      </div>
                    ) : (
                      <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1558C9]/15 border border-[#1558C9]/40 flex items-center justify-center text-[#D4FF24]">
                          <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="17 8 12 3 7 8"/>
                            <line x1="12" y1="3" x2="12" y2="15"/>
                          </svg>
                        </div>
                        <p className="text-sm font-bold text-white">Drop UPI payment receipt screenshot here or click to browse</p>
                        <p className="text-xs text-slate-400">Supports .png, .jpg, .jpeg, .webp, .pdf • Runs OCR + ELA Pixel Audit</p>
                      </>
                    )}
                    <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap justify-center gap-2 pt-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 self-center">Quick Demo:</span>
                      <button
                        type="button"
                        onClick={() => handleUpiQuickDemo('legit')}
                        className="px-3 py-1 rounded-lg bg-[#080B12] border border-[#1558C9]/35 hover:border-[#D4FF24]/60 text-[11px] font-semibold text-slate-200 hover:text-[#D4FF24] transition"
                      >
                        Sample Legit UPI Receipt
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUpiQuickDemo('spoof')}
                        className="px-3 py-1 rounded-lg bg-[#080B12] border border-[#1558C9]/35 hover:border-rose-500/50 text-[11px] font-semibold text-slate-200 hover:text-rose-300 transition"
                      >
                        Sample Spoof Fake APK Receipt
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <textarea
                  value={upiText}
                  onChange={(e) => setUpiText(e.target.value)}
                  rows={6}
                  placeholder="Paste SMS / UPI transaction text containing 12-digit UTR, IFSC, UPI ID, and Amount..."
                  className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl p-4 text-sm text-slate-100 placeholder-slate-500 font-mono focus:outline-none focus:border-[#D4FF24]"
                />
              )}

              {/* Optional Direct Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={manualUtr}
                  onChange={(e) => setManualUtr(e.target.value)}
                  placeholder="12-Digit UTR (Optional)"
                  className="bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#D4FF24]"
                />
                <input
                  type="text"
                  value={manualIfsc}
                  onChange={(e) => setManualIfsc(e.target.value.toUpperCase())}
                  placeholder="IFSC Code (e.g. SBIN0001234)"
                  className="bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 uppercase focus:outline-none focus:border-[#D4FF24]"
                />
                <input
                  type="text"
                  value={manualUpiId}
                  onChange={(e) => setManualUpiId(e.target.value)}
                  placeholder="UPI VPA (e.g. name@oksbi)"
                  className="bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#D4FF24]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleScanUpi}
                  disabled={upiLoading}
                  className="flex-1 py-3.5 px-6 rounded-xl font-extrabold text-sm text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] disabled:opacity-50 shadow-[0_0_24px_rgba(212,255,36,0.22)] transition"
                >
                  {upiLoading ? (upiProgressText || 'Auditing UPI Receipt...') : 'Scan UPI Receipt for Fraud'}
                </button>
                <button
                  type="button"
                  onClick={resetUpi}
                  className="sm:w-36 py-3.5 px-5 rounded-xl font-bold text-sm text-slate-300 bg-[#030407] border border-[#1558C9]/35 hover:border-[#1558C9]"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-fadeIn">
              <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                upiResult.binary_verdict === 'REAL'
                  ? 'bg-[#030407] border-[#D4FF24]/60'
                  : 'bg-rose-950/40 border-rose-500/60'
              }`}>
                <div>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${upiResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    UPI Forensic Verdict
                  </span>
                  <h4 className="text-xl font-black text-white mt-0.5">{upiResult.status_label}</h4>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Integrity Score</span>
                  <span className={`text-2xl font-black font-mono ${upiResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    {upiResult.legitimacy_score}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">12-Digit UTR</span>
                  <p className="text-xs font-mono font-bold text-white mt-1 truncate">{upiResult.extracted_details.utr}</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">IFSC / Bank</span>
                  <p className="text-xs font-bold text-white mt-1 truncate">{upiResult.extracted_details.bank_name}</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">UPI Handle</span>
                  <p className="text-xs font-mono font-bold text-white mt-1 truncate">{upiResult.extracted_details.upi_id}</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Amount</span>
                  <p className="text-xs font-bold text-[#D4FF24] mt-1 truncate">{upiResult.extracted_details.amount}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#030407] border border-rose-500/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-rose-400">Red Flags ({upiResult.red_flags.length})</h5>
                  {upiResult.red_flags.length > 0 ? (
                    upiResult.red_flags.map((rf, i) => <p key={i} className="text-xs text-slate-300">- {rf}</p>)
                  ) : (
                    <p className="text-xs text-slate-500">No suspicious spoof or UTR anomalies found.</p>
                  )}
                </div>
                <div className="p-4 bg-[#030407] border border-[#D4FF24]/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-[#D4FF24]">Verified Checks ({upiResult.green_flags.length})</h5>
                  {upiResult.green_flags.map((gf, i) => <p key={i} className="text-xs text-slate-300">- {gf}</p>)}
                </div>
              </div>

              <button
                type="button"
                onClick={resetUpi}
                className="px-5 py-2.5 rounded-xl bg-[#030407] hover:bg-[#1558C9]/20 border border-[#1558C9]/45 text-xs font-bold text-slate-200 transition"
              >
                Scan Another UPI Receipt
              </button>
            </div>
          )}
        </div>
      ) : activeMode === 'image' ? (
        /* MODE 3: AI IMAGE DETECTION & ELA FORENSICS */
        <div className="max-w-4xl mx-auto bg-[#080B12]/95 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3.5 pb-4 border-b border-[#1558C9]/20">
            <div className="w-11 h-11 rounded-xl bg-[#D4FF24]/15 border border-[#D4FF24]/40 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">AI Image Detection &amp; ELA Pixel Forensics</h3>
              <p className="text-xs text-slate-400">Error Level Analysis heatmap &amp; EXIF/AI metadata check for tampered offer letters, forged seals, and AI fakes</p>
            </div>
          </div>

          {!imgResult ? (
            <div className="space-y-5">
              {imgError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
                  {imgError}
                </div>
              )}

              <input
                type="file"
                ref={imgFileRef}
                onChange={(e) => e.target.files?.[0] && handleSelectForensicImage(e.target.files[0])}
                accept=".png,.jpg,.jpeg,.webp,.bmp"
                className="hidden"
              />
              <div
                onClick={() => imgFileRef.current?.click()}
                className="border-2 border-dashed border-[#1558C9]/45 hover:border-[#D4FF24]/70 bg-[#030407]/70 rounded-2xl p-8 text-center cursor-pointer transition space-y-3"
              >
                {imgPreview ? (
                  <div className="space-y-2">
                    <img src={imgPreview} alt="Target Forensic Upload" className="max-h-56 mx-auto rounded-xl border border-[#1558C9]/40" />
                    <p className="text-xs font-bold text-slate-200">{imgFile?.name}</p>
                  </div>
                ) : (
                  <>
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1558C9]/15 border border-[#1558C9]/40 flex items-center justify-center text-[#D4FF24]">
                      <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                        <circle cx="8.5" cy="8.5" r="1.5"/>
                        <polyline points="21 15 16 10 5 21"/>
                      </svg>
                    </div>
                    <p className="text-sm font-bold text-white">Drop an image here or click to browse</p>
                    <p className="text-xs text-slate-400">Generates a live JPEG-90 Error Level Analysis Heatmap + Software/AI header trace</p>
                  </>
                )}

                <div onClick={(e) => e.stopPropagation()} className="flex justify-center gap-2 pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 self-center">Quick Demo:</span>
                  <button
                    type="button"
                    onClick={handleGenerateSampleForensicImage}
                    className="px-3 py-1.5 rounded-lg bg-[#080B12] border border-[#1558C9]/35 hover:border-[#D4FF24]/60 text-[11px] font-semibold text-slate-200 hover:text-[#D4FF24] transition"
                  >
                    Sample Tampered Offer Patch (Live ELA)
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => handleScanForensicImage()}
                  disabled={imgLoading}
                  className="flex-1 py-3.5 px-6 rounded-xl font-extrabold text-sm text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] disabled:opacity-50 shadow-[0_0_24px_rgba(212,255,36,0.22)] transition"
                >
                  {imgLoading ? 'Computing ELA Pixel Heatmap...' : 'Run ELA & Tamper Forensics'}
                </button>
                <button
                  type="button"
                  onClick={resetImageForensics}
                  className="sm:w-36 py-3.5 px-5 rounded-xl font-bold text-sm text-slate-300 bg-[#030407] border border-[#1558C9]/35"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-fadeIn">
              <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                imgResult.binary_verdict === 'REAL'
                  ? 'bg-[#030407] border-[#D4FF24]/60'
                  : 'bg-rose-950/40 border-rose-500/60'
              }`}>
                <div>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${imgResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    Pixel Forensic Verdict
                  </span>
                  <h4 className="text-xl font-black text-white mt-0.5">{imgResult.status_label}</h4>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Authenticity Score</span>
                  <span className={`text-2xl font-black font-mono ${imgResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    {imgResult.authenticity_score}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {imgPreview && (
                  <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl text-center">
                    <p className="text-[10px] font-bold uppercase text-slate-400 mb-2">Uploaded Original</p>
                    <img src={imgPreview} alt="Original Upload" className="max-h-56 mx-auto rounded-lg object-contain" />
                  </div>
                )}
                {imgResult.ela_heatmap_data_url && (
                  <div className="p-3 bg-[#030407] border border-[#D4FF24]/40 rounded-xl text-center">
                    <p className="text-[10px] font-bold uppercase text-[#D4FF24] mb-2">Error Level Analysis (ELA) Heatmap</p>
                    <img src={imgResult.ela_heatmap_data_url} alt="ELA Heatmap" className="max-h-56 mx-auto rounded-lg object-contain" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Mean ELA Error</span>
                  <p className="text-sm font-mono font-bold text-white mt-1">{imgResult.ela_metrics.mean_error}</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Peak Delta</span>
                  <p className="text-sm font-mono font-bold text-white mt-1">{imgResult.ela_metrics.max_error} / 255</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Grid Spike Ratio</span>
                  <p className="text-sm font-mono font-bold text-[#D4FF24] mt-1">{imgResult.ela_metrics.block_spike_ratio}x</p>
                </div>
                <div className="p-3 bg-[#030407] border border-[#1558C9]/30 rounded-xl">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Tamper Hotspots</span>
                  <p className="text-sm font-mono font-bold text-white mt-1">{imgResult.ela_metrics.hotspots_detected} zones</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#030407] border border-rose-500/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-rose-400">Tamper / Software Signals ({imgResult.red_flags.length})</h5>
                  {imgResult.red_flags.length > 0 ? (
                    imgResult.red_flags.map((rf, i) => <p key={i} className="text-xs text-slate-300">- {rf}</p>)
                  ) : (
                    <p className="text-xs text-slate-500">No software edit or AI generator trace detected.</p>
                  )}
                </div>
                <div className="p-4 bg-[#030407] border border-[#D4FF24]/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-[#D4FF24]">Integrity Checks ({imgResult.green_flags.length})</h5>
                  {imgResult.green_flags.map((gf, i) => <p key={i} className="text-xs text-slate-300">- {gf}</p>)}
                </div>
              </div>

              <button
                type="button"
                onClick={resetImageForensics}
                className="px-5 py-2.5 rounded-xl bg-[#030407] hover:bg-[#1558C9]/20 border border-[#1558C9]/45 text-xs font-bold text-slate-200 transition"
              >
                Inspect Another Image
              </button>
            </div>
          )}
        </div>
      ) : (
        /* MODE 4: COMPANY, CIN & GSTIN AUDIT */
        <div className="max-w-4xl mx-auto bg-[#080B12]/95 border border-[#1558C9]/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1558C9]/20">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#D4FF24]/15 border border-[#D4FF24]/40 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-[#D4FF24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>
                </svg>
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-white">Company, 21-Digit CIN &amp; GSTIN Verification</h3>
                <p className="text-xs text-slate-400">Cross-check 799,439 MCA records, decode CIN origin, and verify Mod-36 GSTIN checksums</p>
              </div>
            </div>
            {onOpenSafeCompanies && (
              <button
                type="button"
                onClick={onOpenSafeCompanies}
                className="px-3.5 py-2 rounded-xl bg-[#1558C9]/15 hover:bg-[#1558C9]/30 border border-[#1558C9]/40 text-xs font-bold text-[#D4FF24] transition self-start sm:self-auto"
              >
                Browse 8L MCA Directory
              </button>
            )}
          </div>

          {!compResult ? (
            <div className="space-y-5">
              {compError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium">
                  {compError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Company Legal Name</label>
                  <input
                    type="text"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="e.g. Zoho Corporation Pvt Ltd"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D4FF24]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">21-Digit MCA CIN</label>
                  <input
                    type="text"
                    value={compCin}
                    onChange={(e) => setCompCin(e.target.value.toUpperCase())}
                    placeholder="e.g. U72900TN2010PTC075938"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-3 text-xs font-mono text-white placeholder-slate-500 uppercase focus:outline-none focus:border-[#D4FF24]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">15-Digit GSTIN</label>
                  <input
                    type="text"
                    value={compGstin}
                    onChange={(e) => setCompGstin(e.target.value.toUpperCase())}
                    placeholder="e.g. 33AAACZ1234A1Z5"
                    className="w-full bg-[#030407] border border-[#1558C9]/35 rounded-xl px-3.5 py-3 text-xs font-mono text-white placeholder-slate-500 uppercase focus:outline-none focus:border-[#D4FF24]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Quick Demo:</span>
                <button
                  type="button"
                  onClick={() => handleVerifyCompany({ name: 'Microsoft India Private Limited', cin: 'U74140DL1995PTC067938', gstin: '' })}
                  className="px-3 py-1.5 rounded-lg bg-[#030407] border border-[#1558C9]/35 hover:border-[#D4FF24]/60 text-[11px] font-semibold text-slate-200 hover:text-[#D4FF24] transition"
                >
                  Microsoft India + MCA CIN
                </button>
                <button
                  type="button"
                  onClick={() => handleVerifyCompany({ name: 'Zoho Corporation Private Limited', cin: '', gstin: '33AAACZ2719B1ZS' })}
                  className="px-3 py-1.5 rounded-lg bg-[#030407] border border-[#1558C9]/35 hover:border-[#D4FF24]/60 text-[11px] font-semibold text-slate-200 hover:text-[#D4FF24] transition"
                >
                  Zoho Corp (MCA + GSTIN Format)
                </button>
                <button
                  type="button"
                  onClick={() => handleVerifyCompany({ name: 'Quick Money Solutions', cin: '', gstin: '99BADGSTIN1234X' })}
                  className="px-3 py-1.5 rounded-lg bg-[#030407] border border-[#1558C9]/35 hover:border-rose-500/50 text-[11px] font-semibold text-slate-200 hover:text-rose-300 transition"
                >
                  Blacklisted Entity + Bad GSTIN
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => handleVerifyCompany()}
                  disabled={compLoading}
                  className="flex-1 py-3.5 px-6 rounded-xl font-extrabold text-sm text-[#030407] bg-[#D4FF24] hover:bg-[#E0FF5C] disabled:opacity-50 shadow-[0_0_24px_rgba(212,255,36,0.22)] transition"
                >
                  {compLoading ? 'Querying MCA & Validating Checksums...' : 'Verify Company, CIN & GSTIN'}
                </button>
                <button
                  type="button"
                  onClick={resetCompany}
                  className="sm:w-36 py-3.5 px-5 rounded-xl font-bold text-sm text-slate-300 bg-[#030407] border border-[#1558C9]/35"
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-fadeIn">
              <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
                compResult.binary_verdict === 'REAL'
                  ? 'bg-[#030407] border-[#D4FF24]/60'
                  : 'bg-rose-950/40 border-rose-500/60'
              }`}>
                <div>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${compResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    Corporate Verification Result
                  </span>
                  <h4 className="text-xl font-black text-white mt-0.5">{compResult.company_name}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">{compResult.status_label}</p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Trust Score</span>
                  <span className={`text-2xl font-black font-mono ${compResult.binary_verdict === 'REAL' ? 'text-[#D4FF24]' : 'text-rose-400'}`}>
                    {compResult.legitimacy_score}%
                  </span>
                </div>
              </div>

              {(compResult.cin_decoded || compResult.gstin_decoded) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {compResult.cin_decoded && (
                    <div className="p-4 bg-[#030407] border border-[#1558C9]/35 rounded-xl space-y-1.5 text-xs">
                      <span className="text-[10px] font-extrabold uppercase text-[#D4FF24]">21-Digit MCA CIN Decoded</span>
                      <p className="text-slate-300">State: <strong className="text-white">{compResult.cin_decoded.state_name}</strong></p>
                      <p className="text-slate-300">Incorporated: <strong className="text-white">{compResult.cin_decoded.incorporation_year}</strong> ({compResult.cin_decoded.listing_status})</p>
                      <p className="text-slate-300">NIC Code: <strong className="font-mono text-white">{compResult.cin_decoded.nic_code}</strong> • Type: <strong className="text-white">{compResult.cin_decoded.entity_type}</strong></p>
                    </div>
                  )}
                  {compResult.gstin_decoded && (
                    <div className="p-4 bg-[#030407] border border-[#1558C9]/35 rounded-xl space-y-1.5 text-xs">
                      <span className="text-[10px] font-extrabold uppercase text-[#D4FF24]">15-Digit GSTIN Mod-36 Verified</span>
                      <p className="text-slate-300">State: <strong className="text-white">{compResult.gstin_decoded.state_name} ({compResult.gstin_decoded.state_code})</strong></p>
                      <p className="text-slate-300">Embedded PAN: <strong className="font-mono text-white">{compResult.gstin_decoded.pan}</strong></p>
                      <p className="text-slate-300">Entity Category: <strong className="text-white">{compResult.gstin_decoded.entity_category}</strong></p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-[#030407] border border-rose-500/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-rose-400">Compliance Alerts ({compResult.red_flags.length})</h5>
                  {compResult.red_flags.length > 0 ? (
                    compResult.red_flags.map((rf, i) => <p key={i} className="text-xs text-slate-300">- {rf}</p>)
                  ) : (
                    <p className="text-xs text-slate-500">Zero blacklist matches or checksum errors.</p>
                  )}
                </div>
                <div className="p-4 bg-[#030407] border border-[#D4FF24]/30 rounded-xl space-y-2">
                  <h5 className="text-xs font-extrabold uppercase text-[#D4FF24]">Verified Signals ({compResult.green_flags.length})</h5>
                  {compResult.green_flags.length > 0 ? (
                    compResult.green_flags.map((gf, i) => <p key={i} className="text-xs text-slate-300">- {gf}</p>)
                  ) : (
                    <p className="text-xs text-slate-500">No positive registry verification recorded.</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={resetCompany}
                className="px-5 py-2.5 rounded-xl bg-[#030407] hover:bg-[#1558C9]/20 border border-[#1558C9]/45 text-xs font-bold text-slate-200 transition"
              >
                Verify Another Company
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3 Trust & Student-Protection Highlights Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto pt-2">
        <div className="p-5 rounded-2xl bg-[#080B12]/90 border border-[#1558C9]/30 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4FF24]/15 border border-[#D4FF24]/35 flex items-center justify-center text-[#D4FF24]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
              </svg>
            </div>
            <h3 className="text-sm font-extrabold text-white">Built for Freshers &amp; Students</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Catch off-campus job scams, WFH data-entry traps, and registration-fee fraud before losing money or personal data.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#080B12]/90 border border-[#1558C9]/30 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1558C9]/20 border border-[#1558C9]/45 flex items-center justify-center text-[#60A5FA]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="m9 12 2 2 4-4"/>
              </svg>
            </div>
            <h3 className="text-sm font-extrabold text-white">8L+ MCA &amp; 4-Model AI Engine</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Cross-checks 799,439 MCA company records, TF-IDF NLP models, lookalike HR domains, Mod-36 GSTINs, and ELA forensics.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#080B12]/90 border border-[#1558C9]/30 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D4FF24]/15 border border-[#D4FF24]/35 flex items-center justify-center text-[#D4FF24]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </div>
            <h3 className="text-sm font-extrabold text-white">Free Forever for Jobseekers</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Zero credit caps or paywalls for students. Export official PDF &amp; TXT forensic reports in volatile memory with zero retention.
          </p>
        </div>
      </div>
    </div>
  );
};
