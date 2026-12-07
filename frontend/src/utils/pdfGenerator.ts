import { PredictionResponse, PredictionRequest, OfferScanResponse } from '../services/api';

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const generateSecurityAuditPDF = (
  jobData: PredictionRequest,
  result: PredictionResponse
) => {
  const auditId = `SH-AUDIT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const timestamp = new Date().toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const isReal = result.prediction === 'REAL';
  const scorePercent = Math.round(result.probability * 100);
  const statusColor = isReal ? '#10b981' : '#ef4444';
  const statusBg = isReal ? '#064e3b' : '#7f1d1d';
  const riskColor =
    result.risk_level === 'Low'
      ? '#10b981'
      : result.risk_level === 'Medium'
      ? '#f59e0b'
      : '#ef4444';

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SAFE HIRE Security Audit Certificate - ${jobData.company_name}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap');
    
    @page {
      size: A4;
      margin: 15mm;
    }
    
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background-color: #ffffff;
      color: #0f172a;
      margin: 0;
      padding: 24px;
      line-height: 1.5;
    }

    .certificate-container {
      border: 3px solid #0284c7;
      border-radius: 16px;
      padding: 32px;
      background: #ffffff;
      position: relative;
      box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      max-width: 800px;
      margin: 0 auto;
    }

    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      font-size: 72px;
      font-weight: 900;
      color: rgba(2, 132, 199, 0.04);
      letter-spacing: 12px;
      pointer-events: none;
      white-space: nowrap;
      text-transform: uppercase;
      z-index: 0;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 20px;
      margin-bottom: 24px;
      position: relative;
      z-index: 1;
    }

    .logo-section {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .shield-icon {
      width: 48px;
      height: 48px;
      background: linear-gradient(135deg, #0284c7, #06b6d4);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 900;
      font-size: 24px;
    }

    .title-group h1 {
      font-size: 24px;
      font-weight: 900;
      color: #0284c7;
      margin: 0;
      letter-spacing: -0.5px;
    }

    .title-group p {
      font-size: 11px;
      color: #64748b;
      margin: 2px 0 0 0;
      font-weight: 600;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }

    .cert-meta {
      text-align: right;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      color: #475569;
    }

    .cert-id {
      font-weight: 700;
      color: #0f172a;
      font-size: 13px;
    }

    .banner {
      background: linear-gradient(135deg, #0f172a, #1e293b);
      color: #f8fafc;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: relative;
      z-index: 1;
    }

    .verdict-badge {
      display: inline-block;
      padding: 8px 18px;
      border-radius: 9999px;
      background: ${statusBg};
      color: ${statusColor};
      border: 1px solid ${statusColor};
      font-weight: 800;
      font-size: 15px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }

    .score-box {
      text-align: right;
    }

    .score-value {
      font-size: 32px;
      font-weight: 900;
      color: ${statusColor};
      line-height: 1;
    }

    .score-label {
      font-size: 11px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .details-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      margin-bottom: 24px;
      position: relative;
      z-index: 1;
    }

    .detail-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
    }

    .detail-label {
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }

    .detail-val {
      font-size: 14px;
      font-weight: 600;
      color: #0f172a;
      word-break: break-all;
    }

    .mca-verified-badge {
      display: inline-block;
      padding: 2px 8px;
      background: #ecfdf5;
      color: #059669;
      border: 1px solid #a7f3d0;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 700;
      margin-top: 4px;
    }

    .reasons-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px;
      margin-bottom: 24px;
      position: relative;
      z-index: 1;
    }

    .reasons-title {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .reasons-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .reasons-list li {
      padding: 6px 0;
      font-size: 12px;
      color: #334155;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      border-bottom: 1px dashed #e2e8f0;
    }

    .reasons-list li:last-child {
      border-bottom: none;
    }

    .stamp-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 2px solid #e2e8f0;
      padding-top: 20px;
      position: relative;
      z-index: 1;
    }

    .stamp-seal {
      width: 110px;
      height: 110px;
      border: 3px dashed #0284c7;
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #0284c7;
      font-size: 9px;
      font-weight: 800;
      line-height: 1.2;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      transform: rotate(-5deg);
    }

    .stamp-seal span {
      font-size: 14px;
      font-weight: 900;
      color: #0369a1;
    }

    .disclaimer {
      max-width: 480px;
      font-size: 10px;
      color: #64748b;
      line-height: 1.4;
    }

    @media print {
      body {
        padding: 0;
      }
      .certificate-container {
        border-width: 2px;
        box-shadow: none;
        padding: 24px;
      }
      .no-print {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    <div class="watermark">SAFE HIRE AUDIT</div>

    <div class="header">
      <div class="logo-section">
        <div class="shield-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            <path d="m9 12 2 2 4-4"/>
          </svg>
        </div>
        <div class="title-group">
          <h1>SAFE HIRE</h1>
          <p>AI Cyber Fraud Defense & Legitimacy Audit System</p>
        </div>
      </div>
      <div class="cert-meta">
        <div>CERTIFICATE ID:</div>
        <div class="cert-id">${auditId}</div>
        <div style="margin-top: 4px; font-size: 10px; color: #64748b;">${timestamp}</div>
      </div>
    </div>

    <div class="banner">
      <div>
        <div style="font-size: 12px; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">Official Audit Status</div>
        <div class="verdict-badge">${result.prediction === 'REAL' ? 'VERIFIED LEGITIMATE' : 'FRAUDULENT / HIGH RISK'}</div>
        <div style="margin-top: 8px; font-size: 12px; color: #cbd5e1;">Risk Rating: <strong style="color: ${riskColor};">${result.risk_level} Risk</strong></div>
      </div>
      <div class="score-box">
        <div class="score-value">${scorePercent}%</div>
        <div class="score-label">Legitimacy Confidence</div>
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-card">
        <div class="detail-label">Subject Company</div>
        <div class="detail-val">${jobData.company_name}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Evaluated Role</div>
        <div class="detail-val">${jobData.title}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Contact Email</div>
        <div class="detail-val">${jobData.email || 'Not Provided (Skipped)'}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Official Website</div>
        <div class="detail-val">${jobData.website || 'Not Provided'}</div>
      </div>
      <div class="detail-card" style="grid-column: span 2;">
        <div class="detail-label">MCA Corporate Identification (CIN)</div>
        <div class="detail-val" style="display: flex; align-items: center; justify-content: space-between;">
          <span>${jobData.cin || 'Not Provided'}</span>
          ${
            result.cin_verified === true
              ? `<span class="mca-verified-badge">MCA Government Registry Match: ${result.registered_company_name || 'Active'}</span>`
              : result.cin_verified
              ? `<span style="font-size: 11px; color: #f59e0b; font-weight: 600;">Status: ${result.cin_verified}</span>`
              : ''
          }
        </div>
      </div>
    </div>

    <div class="reasons-box">
      <div class="reasons-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <path d="m21 21-4.35-4.35"/>
        </svg>
        Diagnostic Findings & Verification Signals
      </div>
      <ul class="reasons-list">
        ${(result.reasons || ['All standard heuristic checks evaluated.'])
          .map((r) => `<li><span>•</span><span>${r}</span></li>`)
          .join('')}
      </ul>
    </div>

    <div class="stamp-footer">
      <div class="disclaimer">
        <strong>SECURITY AUDIT DISCLAIMER:</strong> This report is generated by Safe Hire AI Ensemble Machine Learning models combined with Ministry of Corporate Affairs (MCA) registries. This certificate serves as an empirical risk assessment benchmark.
        <br/><br/>
        Report Authenticity Key: <code>${auditId.replace('SH-AUDIT-', '')}</code>
      </div>
      <div class="stamp-seal">
        <div>OFFICIAL</div>
        <span>SAFE HIRE</span>
        <div>AI VERIFIED</div>
      </div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>
`;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } else {
    alert('Please allow popups for this site to download your PDF Security Audit Certificate.');
  }
};

export interface ForensicBasisCheck {
  label: string;
  passed: boolean;
  statusText: string;
  detail: string;
}

export const getOfferDecisionBasis = (result: OfferScanResponse): {
  isReal: boolean;
  summaryHeadline: string;
  primaryReasons: string[];
  checks: ForensicBasisCheck[];
} => {
  const isReal =
    result.binary_verdict === 'REAL' ||
    (result.verdict === 'GENUINE' && result.legitimacy_score >= 70);

  const flagsLower = (result.red_flags || []).map((r) => r.toLowerCase());
  const feeTriggered = flagsLower.some(
    (r) => r.includes('demand') || r.includes('fee') || r.includes('payment') || r.includes('deposit')
  );
  const webmailTriggered = flagsLower.some(
    (r) => r.includes('webmail') || r.includes('gmail') || r.includes('impersonation')
  );
  const scannedTriggered = Boolean(
    (result.is_scanned_image && !result.ocr_extracted) ||
      result.verdict === 'SCANNED_DOCUMENT_REVIEW' ||
      flagsLower.some((r) => r.includes('no selectable digital') || r.includes('evasion'))
  );
  const cinPresent = Boolean(
    result.extracted_details?.cin &&
      result.extracted_details.cin !== 'Not Found' &&
      !result.extracted_details.cin.includes('No CIN') &&
      !result.extracted_details.cin.includes('Not Detectable')
  );
  const cinFailed = flagsLower.some((r) => r.includes('failed official mca'));
  const threatTriggered = flagsLower.some(
    (r) => r.includes('threat') || r.includes('pressure') || r.includes('hours') || r.includes('coercive')
  );
  const blacklistTriggered = flagsLower.some(
    (r) => r.includes('known fraud') || r.includes('blacklist') || r.includes('impersonation')
  );

  const checks: ForensicBasisCheck[] = [
    {
      label: '1. Financial / Upfront Fee Check',
      passed: !feeTriggered,
      statusText: feeTriggered ? 'FAILED (Fee Demand Detected)' : 'PASSED (Zero Fee)',
      detail: feeTriggered
        ? 'Offer references registration fee, deposit, laptop fee, or upfront payment.'
        : 'No upfront monetary demand or deposit clause found.',
    },
    {
      label: '2. HR Email & Corporate Domain',
      passed: !webmailTriggered,
      statusText: webmailTriggered ? 'FAILED (Free Webmail / Spoof)' : 'PASSED (Corporate Domain)',
      detail: webmailTriggered
        ? 'Uses public webmail (@gmail.com / @yahoo.com) instead of verified enterprise domain.'
        : 'Corporate domain aligned or no suspicious webmail detected.',
    },
    {
      label: '3. Document Integrity & Text Layer',
      passed: !scannedTriggered,
      statusText: scannedTriggered
        ? 'FAILED (Scanned Image Evasion)'
        : result.ocr_extracted
        ? 'PASSED (OCR Verified)'
        : 'PASSED (Digital Vector ATS)',
      detail: scannedTriggered
        ? 'Image/scan without selectable digital vector text layer; cannot verify authenticity.'
        : 'Readable document text layer successfully parsed and audited.',
    },
    {
      label: '4. MCA CIN & Enterprise Registry',
      passed: !cinFailed,
      statusText: cinFailed
        ? 'FAILED (Invalid CIN)'
        : cinPresent
        ? 'PASSED (CIN Verified)'
        : 'CHECKED (No CIN In Letter)',
      detail: cinFailed
        ? 'Cited Corporate Identification Number failed official MCA verification.'
        : cinPresent
        ? `MCA CIN ${result.extracted_details.cin} verified against registry standards.`
        : 'Evaluated company name against 7.99L+ South India MCA registry & MNC list.',
    },
    {
      label: '5. Coercive Urgency & Threats',
      passed: !threatTriggered,
      statusText: threatTriggered ? 'FAILED (Coercive Pressure)' : 'PASSED (Standard Terms)',
      detail: threatTriggered
        ? 'Contains countdown pressure or legal/police threats to force quick action.'
        : 'Standard professional joining terms without extortion threats.',
    },
    {
      label: '6. Fraud Blacklist & Brand Spoofing',
      passed: !blacklistTriggered,
      statusText: blacklistTriggered ? 'FAILED (Fraud / Impersonation)' : 'PASSED (No Spoof Match)',
      detail: blacklistTriggered
        ? 'Matches reported fraud syndicate patterns or impersonates an established MNC.'
        : 'No match in known recruitment scam blacklist.',
    },
  ];

  const primaryReasons = isReal
    ? (result.green_flags && result.green_flags.length > 0
        ? result.green_flags
        : ['Passed all core forensic checks: Zero upfront fees, clean terms, and verified domain/entity alignment.'])
    : (result.red_flags && result.red_flags.length > 0
        ? result.red_flags
        : ['Flagged due to high-risk fraud indicators or unverifiable scanned document format.']);

  const summaryHeadline = isReal
    ? `Classified as REAL (${result.legitimacy_score}% Legitimacy) because all critical fraud checks passed with zero fee demands or spoofing signals.`
    : `Classified as FAKE (${result.legitimacy_score}% Legitimacy / ${result.risk_score}% Risk) based on ${primaryReasons.length} critical fraud trigger(s) detected during forensic analysis.`;

  return { isReal, summaryHeadline, primaryReasons, checks };
};

export const generateOfferLetterAuditPDF = (result: OfferScanResponse) => {
  const auditId = `SH-OFFER-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
  const timestamp = new Date().toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const { isReal, summaryHeadline, primaryReasons, checks } = getOfferDecisionBasis(result);

  const companyName = result.extracted_details?.company_name || 'Unknown Entity';
  const jobTitle = result.extracted_details?.job_title || 'Position Not Specified';
  const location = result.extracted_details?.location || 'India';
  const offerDate = result.extracted_details?.offer_date || 'Recent';
  const emails =
    result.extracted_details?.emails && result.extracted_details.emails.length > 0
      ? result.extracted_details.emails.join(', ')
      : 'None Detected';
  const cin = result.extracted_details?.cin || 'Not Found';
  const ctcDisplay =
    result.compensation?.ctc || result.extracted_details?.salary || 'Not Specified';
  const baseSalary =
    result.compensation?.base_salary || result.extracted_details?.salary || 'Not Specified';
  const bonusDisplay = result.compensation?.bonus || 'Rs. 0';
  const signingBonus = result.compensation?.signing_bonus || 'Rs. 0';
  const totalStocks = result.compensation?.total_stocks || 'Rs. 0';

  const statusColor = isReal ? '#10b981' : '#ef4444';
  const statusBg = isReal ? '#064e3b' : '#7f1d1d';
  const accentColor = '#1558C9';

  const redFlagsHtml =
    result.red_flags && result.red_flags.length > 0
      ? result.red_flags
          .map((flag) => `<li><span style="color:#ef4444;font-weight:700;">[ALERT]</span><span>${escapeHtml(flag)}</span></li>`)
          .join('')
      : '<li><span style="color:#10b981;font-weight:700;">[CLEAR]</span><span>No explicit fraud red flags detected in analyzed document text.</span></li>';

  const greenFlagsHtml =
    result.green_flags && result.green_flags.length > 0
      ? result.green_flags
          .map((flag) => `<li><span style="color:#10b981;font-weight:700;">[PASS]</span><span>${escapeHtml(flag)}</span></li>`)
          .join('')
      : '<li><span>Limited positive verification indicators found.</span></li>';

  const insightsHtml =
    result.ai_offer_insights && result.ai_offer_insights.length > 0
      ? result.ai_offer_insights
          .map((item) => `<li><span>•</span><span>${escapeHtml(item)}</span></li>`)
          .join('')
      : '';

  const recommendationsHtml =
    result.recommendations && result.recommendations.length > 0
      ? result.recommendations
          .map((rec) => `<li><span>•</span><span>${escapeHtml(rec)}</span></li>`)
          .join('')
      : '';

  const decisionBasisReasonsHtml = primaryReasons
    .map(
      (reason) =>
        `<li><span style="color:${isReal ? '#047857' : '#b91c1c'};font-weight:800;">${
          isReal ? '[VERIFIED]' : '[REASON]'
        }</span><span>${escapeHtml(reason)}</span></li>`
    )
    .join('');

  const checksBasisHtml = checks
    .map(
      (c) => `
      <div style="background:#ffffff;border:1px solid ${c.passed ? '#cbd5e1' : '#fca5a5'};border-radius:8px;padding:9px 11px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
          <span style="font-size:10px;font-weight:800;color:#0f172a;">${escapeHtml(c.label)}</span>
          <span style="font-size:9px;font-weight:800;padding:2px 7px;border-radius:9999px;background:${
            c.passed ? '#ecfdf5' : '#fef2f2'
          };color:${c.passed ? '#047857' : '#b91c1c'};border:1px solid ${
        c.passed ? '#a7f3d0' : '#fecaca'
      };">${escapeHtml(c.statusText)}</span>
        </div>
        <div style="font-size:10px;color:#475569;line-height:1.35;">${escapeHtml(c.detail)}</div>
      </div>`
    )
    .join('');

  const docFormatNote = result.ocr_extracted
    ? 'Image / Scanned Document (OCR Verified)'
    : result.is_scanned_image
    ? 'Scanned Image / No Digital Text Layer'
    : 'Digital Vector Document / Text';

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>SAFE HIRE Offer Letter Forensic Report - ${escapeHtml(companyName)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;700&display=swap');

    @page {
      size: A4;
      margin: 12mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background-color: #ffffff;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      line-height: 1.45;
    }

    .certificate-container {
      border: 3px solid ${accentColor};
      border-radius: 16px;
      padding: 28px;
      background: #ffffff;
      position: relative;
      max-width: 820px;
      margin: 0 auto;
    }

    .watermark {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      font-size: 64px;
      font-weight: 900;
      color: rgba(21, 88, 201, 0.04);
      letter-spacing: 10px;
      pointer-events: none;
      white-space: nowrap;
      text-transform: uppercase;
      z-index: 0;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 16px;
      margin-bottom: 20px;
      position: relative;
      z-index: 1;
    }

    .logo-section {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .shield-icon {
      width: 44px;
      height: 44px;
      background: #030407;
      border: 2px solid #D4FF24;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .title-group h1 {
      font-size: 22px;
      font-weight: 900;
      color: #030407;
      margin: 0;
      letter-spacing: -0.5px;
    }

    .title-group p {
      font-size: 10px;
      color: #64748b;
      margin: 2px 0 0 0;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-transform: uppercase;
    }

    .cert-meta {
      text-align: right;
      font-family: 'JetBrains Mono', monospace;
      font-size: 10px;
      color: #475569;
    }

    .cert-id {
      font-weight: 700;
      color: #0f172a;
      font-size: 12px;
    }

    .banner {
      background: #030407;
      border: 1px solid ${accentColor};
      color: #f8fafc;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: relative;
      z-index: 1;
    }

    .verdict-badge {
      display: inline-block;
      padding: 6px 16px;
      border-radius: 9999px;
      background: ${statusBg};
      color: ${statusColor};
      border: 1px solid ${statusColor};
      font-weight: 800;
      font-size: 13px;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }

    .score-box {
      text-align: right;
    }

    .score-value {
      font-size: 32px;
      font-weight: 900;
      color: ${isReal ? '#D4FF24' : '#ef4444'};
      line-height: 1;
    }

    .score-label {
      font-size: 10px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-top: 4px;
    }

    .details-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 18px;
      position: relative;
      z-index: 1;
    }

    .detail-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 11px 12px;
    }

    .detail-label {
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 3px;
    }

    .detail-val {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      word-break: break-word;
    }

    .section-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 16px;
      position: relative;
      z-index: 1;
    }

    .section-title {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }

    .comp-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
    }

    .comp-cell {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
    }

    .flag-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .flag-list li {
      padding: 5px 0;
      font-size: 11px;
      color: #334155;
      display: flex;
      align-items: flex-start;
      gap: 8px;
      border-bottom: 1px dashed #e2e8f0;
    }

    .flag-list li:last-child {
      border-bottom: none;
    }

    .two-col {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
      position: relative;
      z-index: 1;
    }

    .stamp-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 2px solid #e2e8f0;
      padding-top: 16px;
      margin-top: 10px;
      position: relative;
      z-index: 1;
    }

    .stamp-seal {
      width: 96px;
      height: 96px;
      border: 3px dashed ${accentColor};
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: ${accentColor};
      font-size: 8px;
      font-weight: 800;
      line-height: 1.2;
      text-transform: uppercase;
      transform: rotate(-5deg);
      flex-shrink: 0;
    }

    .stamp-seal span {
      font-size: 13px;
      font-weight: 900;
      color: #030407;
    }

    .disclaimer {
      max-width: 520px;
      font-size: 10px;
      color: #64748b;
      line-height: 1.4;
    }

    @media print {
      body { padding: 0; }
      .certificate-container { border-width: 2px; padding: 20px; }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    <div class="watermark">SAFE HIRE FORENSICS</div>

    <div class="header">
      <div class="logo-section">
        <div class="shield-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D4FF24" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            <path d="m9 12 2 2 4-4"/>
          </svg>
        </div>
        <div class="title-group">
          <h1>SAFE HIRE</h1>
          <p>Offer Letter Forensic Inspection &amp; Legitimacy Report</p>
        </div>
      </div>
      <div class="cert-meta">
        <div>FORENSIC REPORT ID:</div>
        <div class="cert-id">${auditId}</div>
        <div style="margin-top: 4px; font-size: 10px; color: #64748b;">${escapeHtml(timestamp)}</div>
      </div>
    </div>

    <div class="banner">
      <div>
        <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; margin-bottom: 5px;">Definitive Offer Verdict</div>
        <div class="verdict-badge">${isReal ? 'VERDICT: REAL (GENUINE OFFER)' : 'VERDICT: FAKE (FRAUD / SCAM RISK)'}</div>
        <div style="margin-top: 8px; font-size: 11px; color: #cbd5e1;">
          File Scanned: <strong>${escapeHtml(result.filename || 'Offer Letter Document')}</strong> | Format: <strong>${escapeHtml(docFormatNote)}</strong>
        </div>
      </div>
      <div class="score-box">
        <div class="score-value">${result.legitimacy_score}%</div>
        <div class="score-label">Legitimacy Score (Risk: ${result.risk_score}/100)</div>
      </div>
    </div>

    <div class="section-box" style="border-color:${isReal ? '#10b981' : '#ef4444'};background:${isReal ? '#f0fdf4' : '#fef2f2'};">
      <div class="section-title" style="color:${isReal ? '#047857' : '#b91c1c'};">
        ${isReal ? 'Why This Offer Is Verified REAL (Decision Basis)' : 'Why This Offer Is Classified As FAKE (Trigger Reasons & Proof)'}
      </div>
      <div style="font-size:11px;font-weight:700;color:#0f172a;margin-bottom:8px;">
        ${escapeHtml(summaryHeadline)}
      </div>
      <ul class="flag-list">${decisionBasisReasonsHtml}</ul>
    </div>

    <div class="section-box">
      <div class="section-title">Detection Basis: 6 Core Forensic Parameters Checked</div>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
        ${checksBasisHtml}
      </div>
    </div>

    <div class="details-grid">
      <div class="detail-card">
        <div class="detail-label">Issuer / Company</div>
        <div class="detail-val">${escapeHtml(companyName)}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Role / Designation</div>
        <div class="detail-val">${escapeHtml(jobTitle)}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Location &amp; Offer Date</div>
        <div class="detail-val">${escapeHtml(location)} | ${escapeHtml(offerDate)}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Recruiter Email(s)</div>
        <div class="detail-val">${escapeHtml(emails)}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">MCA Corporate CIN</div>
        <div class="detail-val">${escapeHtml(cin)}</div>
      </div>
      <div class="detail-card">
        <div class="detail-label">Extracted Characters</div>
        <div class="detail-val">${result.extracted_details?.char_count ?? 0} chars</div>
      </div>
    </div>

    <div class="section-box">
      <div class="section-title">Compensation &amp; Market Benchmark Breakdown</div>
      <div class="comp-row">
        <div class="comp-cell">
          <div class="detail-label">Base Salary</div>
          <div class="detail-val">${escapeHtml(baseSalary)}</div>
        </div>
        <div class="comp-cell">
          <div class="detail-label">Perf. Bonus</div>
          <div class="detail-val">${escapeHtml(bonusDisplay)}</div>
        </div>
        <div class="comp-cell">
          <div class="detail-label">Signing Bonus</div>
          <div class="detail-val">${escapeHtml(signingBonus)}</div>
        </div>
        <div class="comp-cell">
          <div class="detail-label">Total Equity</div>
          <div class="detail-val">${escapeHtml(totalStocks)}</div>
        </div>
        <div class="comp-cell">
          <div class="detail-label">Total CTC</div>
          <div class="detail-val" style="color:${accentColor};">${escapeHtml(ctcDisplay)}</div>
        </div>
      </div>
      ${
        result.market_benchmark
          ? `<div style="margin-top:10px;font-size:11px;color:#334155;">Market Benchmark (${escapeHtml(result.market_benchmark.benchmark_role)}): Median Base <strong>${escapeHtml(result.market_benchmark.median_base_display)}</strong> | Median CTC <strong>${escapeHtml(result.market_benchmark.median_ctc_display)}</strong> (${result.market_benchmark.salary_gap_percent}% vs Market)</div>`
          : ''
      }
    </div>

    <div class="two-col">
      <div class="section-box">
        <div class="section-title" style="color:#047857;">Legitimate Signals (${result.green_flags?.length ?? 0})</div>
        <ul class="flag-list">${greenFlagsHtml}</ul>
      </div>
      <div class="section-box">
        <div class="section-title" style="color:#b91c1c;">Red Flags &amp; Alerts (${result.red_flags?.length ?? 0})</div>
        <ul class="flag-list">${redFlagsHtml}</ul>
      </div>
    </div>

    ${
      insightsHtml
        ? `<div class="section-box"><div class="section-title">AI Offer Analysis &amp; Intelligence</div><ul class="flag-list">${insightsHtml}</ul></div>`
        : ''
    }

    ${
      recommendationsHtml
        ? `<div class="section-box"><div class="section-title">Recommended Candidate Actions</div><ul class="flag-list">${recommendationsHtml}</ul></div>`
        : ''
    }

    <div class="stamp-footer">
      <div class="disclaimer">
        <strong>SECURITY AUDIT DISCLAIMER:</strong> Generated by Safe Hire Forensic Document Inspection Engine (Zero-Fee Check, Corporate Domain Analysis, MCA South India Registry Cross-Check, Coercive Clause Detection, and Market Compensation Benchmarking). Always cross-verify joining formalities via the company&apos;s official career portal.
        <br/><br/>
        Report Key: <code>${auditId.replace('SH-OFFER-', '')}</code>
      </div>
      <div class="stamp-seal">
        <div>OFFICIAL</div>
        <span>SAFE HIRE</span>
        <div>FORENSIC PDF</div>
      </div>
    </div>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>
`;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  } else {
    alert('Please allow popups for this site to download your PDF Offer Letter Forensic Report.');
  }
};
