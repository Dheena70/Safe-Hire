import json
import os
import sys

# Ensure environment is configured for testing
os.environ['JWT_SECRET_KEY'] = 'test-security-secret-key-for-test-suite-32-chars!'
os.environ['ADMIN_EMAILS'] = 'admin@example.com,test_admin@example.com'

from app import (
    app, detector, users_collection, predictions_collection, limiter,
    otp_store, normalize_phone, scams_collection, scams_lock, SCAMS_FILE, atomic_save_json,
    users_lock, get_all_users, save_users_list
)

print("=" * 65)
print("SAFE HIRE: COMPREHENSIVE SECURITY & INTEGRATION TEST SUITE (v2.2)")
print("=" * 65)

# 1. Check ML Models Loading
print("\n[Test 1] Checking ML detector initialization...")
assert detector is not None, "Detector is None!"
assert detector.tfidf_vectorizer is not None, "TF-IDF vectorizer not loaded!"
assert detector.scaler is not None, "Scaler not loaded!"
assert detector.logistic_model is not None, "Logistic model not loaded!"
assert detector.rf_model is not None, "Random Forest model not loaded!"
print("  [PASS] All 4 ML models loaded securely.")

client = app.test_client()

# 2. Security Headers Verification
print("\n[Test 2] Testing Security HTTP Headers...")
res = client.get('/')
headers = res.headers
assert headers.get('X-Content-Type-Options') == 'nosniff', "Missing nosniff header!"
assert headers.get('X-Frame-Options') == 'DENY', "Missing X-Frame-Options header!"
assert 'default-src' in headers.get('Content-Security-Policy', ''), "Missing CSP header!"
print(f"  [PASS] Security headers verified: nosniff, DENY, CSP present.")

# 3. Visitors API
print("\n[Test 3] Testing POST /api/visitors...")
res = client.post('/api/visitors')
assert res.status_code == 200
assert 'visitor_count' in res.json
print(f"  [PASS] Visitor counter returned: {res.json['visitor_count']}")

# 3b. Unauthenticated 401 Gate Verification (Defense-in-Depth Auth Lock)
print("\n[Test 3b] Verifying unauthenticated requests are blocked (401 Unauthorized)...")
for method, endpoint, payload in [
    ('POST', '/predict', {"company_name": "Microsoft", "title": "SDE", "description": "Software dev"}),
    ('POST', '/api/scan-offer-letter', {"text": "Sample offer text"}),
    ('POST', '/api/score-resume', {"text": "Sample resume"}),
    ('POST', '/api/verify-company-credential', {"company_name": "TCS"}),
    ('POST', '/api/scan-upi-receipt', {"text": "UTR 123456789012"}),
    ('POST', '/api/scan-image-forensics', {}),
    ('POST', '/api/fetch-job-url', {"url": "https://example.com"}),
    ('POST', '/api/scams/report', {"company_name": "Test", "description": "Fee fraud description"}),
    ('POST', '/api/scams/scam-1/vote', {}),
    ('GET', '/api/companies/search?q=Zoho', None),
]:
    unauth_res = client.post(endpoint, json=payload) if method == 'POST' else client.get(endpoint)
    assert unauth_res.status_code == 401, f"Expected 401 on {method} {endpoint}, got {unauth_res.status_code}"
print("  [PASS] All 10 sensitive verification, scanner, search, and report endpoints strictly returned 401 without JWT.")

# Authenticate shared suite user token for protected feature tests
suite_user_email = f"suite_user_{os.getpid()}@example.com"
client.post('/auth/register', json={
    "name": "Suite Authenticated User",
    "email": suite_user_email,
    "password": "SuiteStrongPassword123!"
})
suite_login = client.post('/auth/login', json={"email": suite_user_email, "password": "SuiteStrongPassword123!"})
assert suite_login.status_code == 200, f"Suite login failed: {suite_login.data}"
auth_headers = {"Authorization": f"Bearer {suite_login.json['access_token']}"}
limiter.requests.clear()

# 4. Predict: Legitimate Company with MCA CIN
print("\n[Test 4] Testing POST /predict (Real Company with MCA CIN)...")
real_cin_payload = {
    "company_name": "Microsoft India Private Limited",
    "title": "Software Development Engineer Intern",
    "description": "Join our Azure cloud engineering team. Responsibilities include building scalable distributed backend services, designing APIs, and writing automated unit tests. Qualifications include proficiency in C#, Java, or Python, data structures, and algorithms.",
    "email": "careers@microsoft.com",
    "website": "https://www.microsoft.com",
    "cin": "U74140DL1995PTC067938"
}
res = client.post('/predict', json=real_cin_payload, headers=auth_headers)
assert res.status_code == 200, f"Status: {res.status_code}, Body: {res.data}"
pred_cin = res.json
print(f"  Result: {pred_cin['prediction']}, Confidence: {pred_cin['probability']*100:.1f}%, Risk: {pred_cin['risk_level']}, CIN: {pred_cin.get('cin_verified')}")
assert pred_cin['prediction'] == 'REAL', f"Expected REAL, got {pred_cin['prediction']}"
assert pred_cin['risk_level'] == 'Low', f"Expected Low risk, got {pred_cin['risk_level']}"
assert pred_cin.get('cin_verified') is True, f"Expected CIN verified True, got {pred_cin.get('cin_verified')}"
print("  [PASS] Verified MCA entity classified as REAL with Low risk.")

# 5. Predict: Optional Email & Website
print("\n[Test 5] Testing POST /predict (Company without Email/Website)...")
no_email_payload = {
    "company_name": "Tata Consultancy Services Limited",
    "title": "Cloud Infrastructure Associate",
    "description": "TCS is hiring Cloud Infrastructure Engineers. Responsibilities involve configuring secure enterprise networks, monitoring Kubernetes deployments, and collaborating on global client projects. Bachelor degree in Engineering required."
}
res = client.post('/predict', json=no_email_payload, headers=auth_headers)
assert res.status_code == 200
pred_no_email = res.json
assert pred_no_email['prediction'] == 'REAL'
print(f"  [PASS] Job verified without email/website: {pred_no_email['prediction']}")

# 6. Predict: Scam Detection
print("\n[Test 6] Testing POST /predict (Known Scam Company)...")
scam_payload = {
    "company_name": "Quick Money Solutions",
    "title": "Work From Home Data Entry Intern",
    "description": "Urgent requirement! Earn 5000 per day from home with zero experience. Simple copy-paste and form filling work. Immediate hiring with no interview required. Weekly guaranteed payment directly to bank account.",
    "email": "quickmoneysolutions@gmail.com"
}
res = client.post('/predict', json=scam_payload, headers=auth_headers)
assert res.status_code == 200
pred_scam = res.json
assert pred_scam['prediction'] == 'FAKE'
assert pred_scam['risk_level'] == 'High'
print(f"  [PASS] Scam classified as FAKE with High risk ({pred_scam['scam_status']}).")

# 7. Input Validation Security (Missing/Invalid payloads)
print("\n[Test 7] Testing Input Validation & Sanitization...")
res = client.post('/predict', json={"company_name": ""}, headers=auth_headers)
assert res.status_code == 400
assert "Company Name is required" in res.json.get('error', '')

res = client.post('/predict', json={
    "company_name": "Valid Corp",
    "title": "Engineer",
    "description": "Short",
    "email": "invalid-email-format"
}, headers=auth_headers)
assert res.status_code == 400
assert "email format is invalid" in res.json.get('error', '')
print("  [PASS] Server-side validation rejected malformed payloads.")

# 8. Password Policy & Complexity Verification
print("\n[Test 8] Testing Password Complexity Policy...")
res = client.post('/auth/register', json={
    "name": "User One",
    "email": "user_weak@example.com",
    "password": "123"  # Too short
})
assert res.status_code == 400
assert "at least 8 characters" in res.json.get('error', '')

res = client.post('/auth/register', json={
    "name": "User Two",
    "email": "user_weak2@example.com",
    "password": "password"  # Common weak
})
assert res.status_code == 400
assert "too common" in res.json.get('error', '')
print("  [PASS] Weak passwords properly rejected.")

# 9. User Registration, Authentication & RBAC
print("\n[Test 9] Testing User Registration, Authentication & RBAC...")
user_email = f"standard_user_{os.getpid()}@example.com"
res = client.post('/auth/register', json={
    "name": "Standard User",
    "email": user_email,
    "password": "StrongPassword123!"
})
assert res.status_code == 200

# Login standard user
login_res = client.post('/auth/login', json={"email": user_email, "password": "StrongPassword123!"})
assert login_res.status_code == 200
user_token = login_res.json['access_token']
assert login_res.json['user']['role'] == 'user'

# Non-admin attempting to access /admin/analytics (Should be 403 Forbidden)
res = client.get('/admin/analytics', headers={"Authorization": f"Bearer {user_token}"})
assert res.status_code == 403, f"Expected 403 Forbidden, got {res.status_code}"
print("  [PASS] Non-admin user access to /admin/analytics successfully blocked (403 Forbidden).")

# Admin user registration & access
admin_email = f"test_admin_{os.getpid()}@example.com"
os.environ['ADMIN_EMAILS'] = f"admin@example.com,{admin_email}"
# Re-evaluate ADMIN_EMAILS for test
import app as app_module
app_module.ADMIN_EMAILS.add(admin_email)

res = client.post('/auth/register', json={
    "name": "Security Admin",
    "email": admin_email,
    "password": "AdminSecurePassword2026!"
})
assert res.status_code == 200

admin_login = client.post('/auth/login', json={"email": admin_email, "password": "AdminSecurePassword2026!"})
assert admin_login.status_code == 200
admin_token = admin_login.json['access_token']
assert admin_login.json['user']['role'] == 'admin'

track_res = client.post('/api/track-activity', json={
    "action": "Viewed Page",
    "section": "Safe Companies (8L MCA)",
    "detail": "Opened Safe Companies tab"
}, headers={"Authorization": f"Bearer {user_token}"})
assert track_res.status_code == 200

analytics_res = client.get('/admin/analytics', headers={"Authorization": f"Bearer {admin_token}"})
assert analytics_res.status_code == 200
analytics_data = analytics_res.json
assert 'total_predictions' in analytics_data
assert 'risk_distribution' in analytics_data
assert 'visitor_count' in analytics_data
assert 'registered_users_count' in analytics_data
assert 'recent_activity' in analytics_data and len(analytics_data['recent_activity']) >= 1
assert any(a.get('section') == 'Safe Companies (8L MCA)' for a in analytics_data['recent_activity'])
print("  [PASS] Admin user successfully authorized to access /admin/analytics with visitor & activity tracking.")

# 10. Rate Limiting Protection Test
print("\n[Test 10] Testing Rate Limiting on Authentication...")
# Rapidly attempt 10 failed logins
exceeded = False
for _ in range(10):
    rate_test_res = client.post('/auth/login', json={"email": "nonexistent@example.com", "password": "WrongPassword123!"})
    if rate_test_res.status_code == 429:
        exceeded = True
        break
assert exceeded is True, "Rate limiter did not trigger 429 on rapid requests!"
print("  [PASS] Rate limiter triggered 429 Too Many Requests on abuse attempt.")

# 11. 2-Step OTP Password Reset Flow Test (Email & Phone)
print("\n[Test 11] Testing 2-Step OTP Password Reset Flow (/auth/send-otp & /auth/verify-otp-reset via Email & Phone)...")
limiter.requests.clear()
reset_test_email = f"reset_user_{os.getpid()}@example.com"
reset_test_phone = f"+9198765{os.getpid() % 100000:05d}"
client.post('/auth/register', json={
    "name": "Reset Test User",
    "email": reset_test_email,
    "phone": reset_test_phone,
    "password": "InitialPassword123!"
})

# Step 1: Send 6-Digit OTP via Email
send_otp_res = client.post('/auth/send-otp', json={"identifier": reset_test_email, "method": "email"})
assert send_otp_res.status_code == 200, f"Send OTP via email failed: {send_otp_res.data}"
otp_code = otp_store.get(reset_test_email.lower(), {}).get('otp')
assert otp_code and len(otp_code) == 6 and otp_code.isdigit(), "Invalid OTP generated in secure store!"

# Step 2a: Test wrong OTP rejection
wrong_otp_res = client.post('/auth/verify-otp-reset', json={
    "identifier": reset_test_email,
    "otp": "000000",
    "new_password": "BrandNewPassword2026!"
})
assert wrong_otp_res.status_code == 400, "Wrong OTP was not rejected!"
assert "invalid" in wrong_otp_res.json.get('error', '').lower()

# Step 2b: Test valid OTP verification & password reset via Email
valid_reset_res = client.post('/auth/verify-otp-reset', json={
    "identifier": reset_test_email,
    "otp": otp_code,
    "new_password": "BrandNewPassword2026!"
})
assert valid_reset_res.status_code == 200, f"Valid OTP reset failed: {valid_reset_res.data}"
assert "successful" in valid_reset_res.json.get('message', '').lower()

# Step 3: Test OTP Reset via Phone Number
limiter.requests.clear()
send_phone_otp_res = client.post('/auth/send-otp', json={"identifier": reset_test_phone, "method": "phone"})
assert send_phone_otp_res.status_code == 200, f"Send OTP via phone failed: {send_phone_otp_res.data}"
norm_phone = normalize_phone(reset_test_phone)
phone_otp_code = otp_store.get(norm_phone, {}).get('otp')
assert phone_otp_code and len(phone_otp_code) == 6, "Invalid Phone OTP generated in secure store!"

valid_phone_reset = client.post('/auth/verify-otp-reset', json={
    "identifier": reset_test_phone,
    "otp": phone_otp_code,
    "new_password": "PhoneResetPassword2026!"
})
assert valid_phone_reset.status_code == 200

# Verify login with updated password
new_login = client.post('/auth/login', json={"email": reset_test_email, "password": "PhoneResetPassword2026!"})
assert new_login.status_code == 200
assert 'access_token' in new_login.json
print("  [PASS] 2-Step OTP Password Reset verified for both Email and Phone Number options successfully.")

# 12. Offer Letter Fraud Detection Scanner Test
print("\n[Test 12] Testing POST /api/scan-offer-letter...")
limiter.requests.clear()
fake_offer_text = """
APEX GLOBAL TECHNOLOGIES PRIVATE LIMITED
OFFER OF EMPLOYMENT & APPOINTMENT LETTER

Dear Candidate,
We are pleased to offer you the position of Junior Data Analyst at Apex Global Technologies.
Your annual salary package (CTC) will be Rs. 6,50,000 per annum.

CONDITIONS & MANDATORY REQUIREMENTS:
1. You must deposit a refundable security deposit of Rs. 4,500 for laptop insurance and training kit.
2. Transfer the registration fee within 24 hours via UPI / GPay to the HR desk.
3. Failure to pay within 24 hours will lead to cancellation of this offer and legal action.

Contact: careers.apextech@gmail.com | Phone: +91 98451 00000
"""
res = client.post('/api/scan-offer-letter', json={"text": fake_offer_text}, headers=auth_headers)
assert res.status_code == 200, f"Status {res.status_code}: {res.data}"
scan_data = res.json
print(f"  Verdict: {scan_data['verdict']}, Legitimacy Score: {scan_data['legitimacy_score']}%, Red Flags: {len(scan_data['red_flags'])}")
assert scan_data['verdict'] == 'HIGH_RISK_FRAUD', f"Expected HIGH_RISK_FRAUD, got {scan_data['verdict']}"
assert scan_data['legitimacy_score'] < 50
assert any('fee' in rf.lower() or 'demand' in rf.lower() or 'payment' in rf.lower() for rf in scan_data['red_flags'])

# Test Photo/Image upload with OCR text
import io
from PIL import Image
dummy_img = Image.new('RGB', (800, 1000), color=(255, 255, 255))
img_byte_arr = io.BytesIO()
dummy_img.save(img_byte_arr, format='PNG')
img_byte_arr.seek(0)

img_res = client.post(
    '/api/scan-offer-letter',
    data={
        'file': (img_byte_arr, 'offer_letter_photo.png', 'image/png'),
        'ocr_text': fake_offer_text
    },
    content_type='multipart/form-data',
    headers=auth_headers
)
assert img_res.status_code == 200, f"Status {img_res.status_code}: {img_res.data}"
img_scan = img_res.json
assert img_scan['is_photo'] is True
assert img_scan['verdict'] == 'HIGH_RISK_FRAUD'
assert img_scan['image_meta']['format'] == 'PNG'
print(f"  [PASS] Photo/Image OCR upload verified: {img_scan['image_meta']['width']}x{img_scan['image_meta']['height']}px, verdict: {img_scan['verdict']}")

# Test Photo/Image upload without OCR text (fallback to forensic review)
img_byte_arr_2 = io.BytesIO()
dummy_img.save(img_byte_arr_2, format='PNG')
img_byte_arr_2.seek(0)
img_raw_res = client.post(
    '/api/scan-offer-letter',
    data={
        'file': (img_byte_arr_2, 'scanned_photo.png', 'image/png')
    },
    content_type='multipart/form-data',
    headers=auth_headers
)
assert img_raw_res.status_code == 200
img_raw_scan = img_raw_res.json
assert img_raw_scan['is_photo'] is True
assert img_raw_scan['verdict'] == 'SCANNED_DOCUMENT_REVIEW'
print(f"  [PASS] Photo fallback forensic review verified: {img_raw_scan['status_label']}")
print("  [PASS] Offer Letter Scanner accurately flagged upfront fee demand, webmail, and supported image uploads.")

# 13. SSRF Protection & URL Fetcher Test
print("\n[Test 13] Testing POST /api/fetch-job-url SSRF Hardening...")
limiter.requests.clear()
# Test SSRF attack attempt on localhost
ssrf_res = client.post('/api/fetch-job-url', json={"url": "http://127.0.0.1:5050/admin/analytics"}, headers=auth_headers)
assert ssrf_res.status_code == 400
assert "restricted" in ssrf_res.json.get('error', '').lower() or "security" in ssrf_res.json.get('error', '').lower()

# Test SSRF attack attempt on AWS/GCP cloud metadata
meta_res = client.post('/api/fetch-job-url', json={"url": "http://169.254.169.254/latest/meta-data/"}, headers=auth_headers)
assert meta_res.status_code == 400
print("  [PASS] SSRF protection blocked localhost and cloud metadata traversal attempts.")

# 14. Community Scam Alert Board (Feed & Filters)
print("\n[Test 14] Testing GET /api/scams...")
limiter.requests.clear()
scams_res = client.get('/api/scams')
assert scams_res.status_code == 200
scams_data = scams_res.json
assert scams_data['total'] >= 1
assert 'scams' in scams_data
print(f"  [PASS] Retrieved {scams_data['total']} scam alert records from database.")

# 15. Community Scam Reporting & Upvoting
print("\n[Test 15] Testing POST /api/scams/report & /api/scams/<id>/vote...")
limiter.requests.clear()
new_scam_payload = {
    "company_name": "Test Scam Ventures Pvt Ltd",
    "job_title": "Telegram Review Specialist",
    "scam_type": "Telegram Task",
    "description": "Demanded Rs. 5000 crypto deposit to release payout after completing tasks.",
    "contact_info": "@test_fraud_channel",
    "demanded_amount": "₹5,000",
    "reported_by": "Security Tester"
}
report_res = client.post('/api/scams/report', json=new_scam_payload, headers=auth_headers)
assert report_res.status_code == 200, f"Report failed: {report_res.data}"
created_scam = report_res.json['scam']
scam_id = created_scam['id']
initial_votes = created_scam['votes']

# Vote on the created scam
vote_res = client.post(f'/api/scams/{scam_id}/vote', headers=auth_headers)
assert vote_res.status_code == 200, f"Vote failed: {vote_res.data}"
assert vote_res.json['votes'] == initial_votes + 1
print(f"  [PASS] Created scam alert ({scam_id}) and upvoted to {vote_res.json['votes']} votes.")

# Clean up test scam so production scams.json remains unpolluted
with scams_lock:
    scams_collection[:] = [s for s in scams_collection if s.get('id') != scam_id]
    atomic_save_json(SCAMS_FILE, scams_collection)

# 16. Verified Safe Companies MCA Registry Search & Stats API
print("\n[Test 16] Testing GET /api/companies/search & /api/companies/stats...")
limiter.requests.clear()
stats_res = client.get('/api/companies/stats')
assert stats_res.status_code == 200
stats_data = stats_res.json
assert stats_data['total_verified_companies'] >= 700000
assert 'Tamil Nadu' in stats_data['state_breakdown']
assert 'Karnataka' in stats_data['state_breakdown']
print(f"  [PASS] Retrieved registry stats: {stats_data['total_verified_companies']:,} verified entities across South India.")

# Search for Zoho in Tamil Nadu
search_res = client.get('/api/companies/search?q=Zoho&state=Tamil%20Nadu', headers=auth_headers)
assert search_res.status_code == 200
search_data = search_res.json
assert search_data['total_matches'] >= 1
assert any('ZOHO' in c['company_name'].upper() for c in search_data['companies'])
print(f"  [PASS] Verified Safe Company search returned {search_data['total_matches']} MCA match(es) for 'Zoho'.")

# 17. Google OAuth Authentication Flow (/auth/google & /api/auth/google)
print("\n[Test 17] Testing POST /auth/google & /api/auth/google OAuth Authentication Flow...")
limiter.requests.clear()

# 17.1 Test missing payload validation
bad_res = client.post('/auth/google', json={})
assert bad_res.status_code == 400
assert "required" in bad_res.json.get('error', '').lower()

# 17.2 Test regular user auto-registration via Google
google_user_res = client.post('/auth/google', json={
    "email": "fresh_google_candidate@gmail.com",
    "name": "Google Candidate",
    "google_id": "google_sub_987654"
})
assert google_user_res.status_code == 200, f"Status {google_user_res.status_code}: {google_user_res.data}"
google_user_data = google_user_res.json
assert 'access_token' in google_user_data
assert google_user_data['user']['email'] == "fresh_google_candidate@gmail.com"
assert google_user_data['user']['role'] == "user"
print("  [PASS] Fresh Google user successfully auto-registered and authenticated with JWT access token.")

# 17.3 Test designated administrator Google login
google_admin_res = client.post('/api/auth/google', json={
    "email": "rdheena0509@gmail.com",
    "name": "Dheena",
    "google_id": "google_sub_admin"
})
assert google_admin_res.status_code == 200
google_admin_data = google_admin_res.json
assert google_admin_data['user']['role'] == "admin"

# Verify admin JWT access token can access /admin/analytics
admin_token = google_admin_data['access_token']
analytics_check = client.get('/admin/analytics', headers={'Authorization': f'Bearer {admin_token}'})
assert analytics_check.status_code == 200
print("  [PASS] Administrator Google Sign-In automatically grants 'admin' role and authorizes /admin/analytics.")

# Clean up test user
with users_lock:
    current_users = get_all_users()
    filtered = [u for u in current_users if (u.get('email') or '').lower() != "fresh_google_candidate@gmail.com"]
    save_users_list(filtered)

# 18. Deep Anti-False-Positive & Anti-Evasion Regression Tests
print("\n[Test 18] Testing Deep Regression Cases (Candidate Gmail, Lookalike Domains, Startups, Interns, Predatory Pay)...")
limiter.requests.clear()

# 18.1 Genuine Offer with Candidate Gmail + Birth Affidavit Stamp Paper + HR Asset Return Legal Clause + Non-Refundable Relocation Allowance
genuine_complex_offer = """
STANVORN IT SOLUTIONS LLC
PROVISIONAL OFFER LETTER - Offer of Employment: Python Developer
Candidate Name: Anuciya Srinivasan
Candidate Email: anuciya.personal@gmail.com
Dear Anuciya,
We are pleased to offer you the position of Python Developer at Stanvorn IT Solutions LLC.
Basic Salary: Rs. 32,825 (Monthly) / Rs. 3,93,900 (Annual)
Annual Cost to Company (CTC): INR 6,80,000 per annum.
You are eligible for a non-refundable relocation allowance of Rs. 25,000 upon joining.
Documents required: Birth Affidavit on Rs. 100 stamp paper only if birth certificate is not in English.
The Company does not charge any fee from candidates at any stage of recruitment.
ANNEXURE A - Return of Company Property: Upon resignation or termination, you must return all Company property. Failure to do so may result in salary deductions, legal action or law enforcement reporting.
For queries, contact Official HR Desk: alex.hr@stanvornitsolutions.com
"""
r_complex = client.post('/api/scan-offer-letter', json={"text": genuine_complex_offer}, headers=auth_headers)
assert r_complex.status_code == 200
d_complex = r_complex.json
assert d_complex['binary_verdict'] == 'REAL', f"False positive on genuine complex offer! Got {d_complex['verdict']}, flags: {d_complex['red_flags']}"
assert d_complex['extracted_details']['company_name'] == 'Stanvorn IT Solutions LLC', f"Got company: {d_complex['extracted_details']['company_name']}"
assert d_complex['extracted_details']['job_title'] == 'Python Developer', f"Got role: {d_complex['extracted_details']['job_title']}"
assert d_complex['extracted_details']['emails'][0] == 'alex.hr@stanvornitsolutions.com'

# 18.2 Legitimate Intern Stipend Offer (1.5 LPA should NOT be flagged as CRITICAL scam)
intern_offer = """
ACME CLOUD SYSTEMS PRIVATE LIMITED
INTERNSHIP OFFER LETTER
Dear Candidate, we offer you the position of Software Engineer Intern at Acme Cloud Systems Private Limited.
Monthly Stipend: Rs. 12,500 per month (Annual equivalent Rs. 1,50,000).
Contact HR: campus@acmecloud.io
"""
r_intern = client.post('/api/scan-offer-letter', json={"text": intern_offer}, headers=auth_headers)
assert r_intern.status_code == 200 and r_intern.json['binary_verdict'] == 'REAL', f"Intern false positive: {r_intern.json}"

# 18.3 MNC Lookalike Domain Offer (no upfront fee word, but fake hr@tcs-careers-india.com domain)
lookalike_offer = """
TATA CONSULTANCY SERVICES (TCS)
OFFER OF APPOINTMENT
We offer you the position of Systems Engineer at TCS with CTC Rs. 7,00,000 per annum.
Confirm acceptance to HR: hr@tcs-careers-india.com
"""
r_look = client.post('/api/scan-offer-letter', json={"text": lookalike_offer}, headers=auth_headers)
assert r_look.status_code == 200 and r_look.json['binary_verdict'] == 'FAKE', f"Lookalike domain missed! {r_look.json}"
assert r_look.json['verdict'] == 'HIGH_RISK_FRAUD'

# 18.4 Caution Money + Telegram Scam Phrase Evasion
evasion_offer = """
GLOBAL DIGITAL SOLUTIONS
APPOINTMENT CONFIRMATION
Role: Back Office Executive | CTC: Rs. 4,80,000 per annum.
Kindly remit Rs. 2,500 caution money for portal activation and join Telegram group @hr_verify_desk immediately.
Contact: verify@careers-fast.xyz
"""
r_evasion = client.post('/api/scan-offer-letter', json={"text": evasion_offer}, headers=auth_headers)
assert r_evasion.status_code == 200 and r_evasion.json['binary_verdict'] == 'FAKE', f"Caution money / Telegram scam missed! {r_evasion.json}"

# 18.5 Predatory Sub-Minimum Full-Time Salary (0.6 LPA without corporate email)
predatory_offer = """
UNKNOWN VENTURES
Position: Full Stack Developer
Annual Salary: Rs. 60,000 per annum.
"""
r_pred = client.post('/api/scan-offer-letter', json={"text": predatory_offer}, headers=auth_headers)
assert r_pred.status_code == 200 and r_pred.json['binary_verdict'] == 'FAKE', f"Predatory full-time salary missed! {r_pred.json}"

# 18.6 Genuine Remote Startup Posting on /predict ("urgent" + "work from home" with corporate email & technical stack)
limiter.requests.clear()
startup_pred = client.post('/predict', json={
    "company_name": "Kestrel Analytics Private Limited",
    "title": "Backend Python Engineer",
    "description": "Urgent immediate hiring for our work from home engineering team. Responsibilities include backend API development using Python, Flask, SQL databases, cloud infrastructure, automated testing, agile collaboration, and microservices architecture. Bachelor degree required.",
    "email": "talent@kestrelanalytics.io",
    "website": "https://kestrelanalytics.io"
}, headers=auth_headers)
assert startup_pred.status_code == 200
assert startup_pred.json['prediction'] == 'REAL', f"Startup WFH false positive: {startup_pred.json}"

# 18.7 Lookalike MNC Domain on /predict even when matching fake website is supplied
lookalike_pred = client.post('/predict', json={
    "company_name": "Infosys Limited",
    "title": "Software Engineer",
    "description": "Hiring software developers for cloud computing and backend microservices engineering.",
    "email": "hr@infosys-recruitment.xyz",
    "website": "https://infosys-recruitment.xyz"
}, headers=auth_headers)
assert lookalike_pred.status_code == 200
assert lookalike_pred.json['prediction'] == 'FAKE', f"Lookalike MNC missed in /predict: {lookalike_pred.json}"
print("  [PASS] All 7 deep anti-false-positive and anti-evasion regression checks passed!")

# 19. Multi-Modal Forensics Endpoints (UPI Receipt, ELA Image Tamper Heatmap, Company CIN + GSTIN Mod-36)
print("\n[Test 19] Testing /api/scan-upi-receipt, /api/scan-image-forensics, and /api/verify-company-credential...")
limiter.requests.clear()

# 19.1 UPI Legitimate vs Fake Spoof Receipt
legit_upi = client.post('/api/scan-upi-receipt', json={
    "text": "UPI Transaction Successful\nPaid to: Zoho Technologies\nUPI ID: zoho.careers@okaxis\nAmount: Rs. 1,450.00\nUTR: 429815730264\nIFSC: UTIB0000421"
}, headers=auth_headers)
assert legit_upi.status_code == 200 and legit_upi.json['binary_verdict'] == 'REAL', f"Legit UPI failed: {legit_upi.data}"
assert legit_upi.json['extracted_details']['bank_name'] == 'Axis Bank'

spoof_upi = client.post('/api/scan-upi-receipt', json={
    "text": "Paytm Prank Fake Payment Generator\nUTR: 123456789012\nUPI ID: hrdesk@fakewallet\nAmount: Rs. 4,500"
}, headers=auth_headers)
assert spoof_upi.status_code == 200 and spoof_upi.json['binary_verdict'] == 'FAKE', f"Spoof UPI missed: {spoof_upi.data}"
assert spoof_upi.json['verdict'] == 'HIGH_RISK_FRAUD'

# 19.2 PIL ELA Image Forensics Heatmap Endpoint
from PIL import ImageDraw
tamper_img = Image.new('RGB', (400, 300), color=(240, 240, 240))
draw = ImageDraw.Draw(tamper_img)
draw.rectangle([50, 50, 250, 120], fill=(20, 20, 220))
tamper_buf = io.BytesIO()
tamper_img.save(tamper_buf, format='PNG')
tamper_buf.seek(0)
ela_res = client.post(
    '/api/scan-image-forensics',
    data={'file': (tamper_buf, 'test_ela.png', 'image/png')},
    content_type='multipart/form-data',
    headers=auth_headers
)
assert ela_res.status_code == 200, f"ELA scan failed: {ela_res.data}"
assert ela_res.json['ela_heatmap_data_url'].startswith('data:image/png;base64,')
assert 'block_spike_ratio' in ela_res.json['ela_metrics']

# 19.3 Company + CIN + GSTIN Mod-36 Verification Endpoint
comp_res = client.post('/api/verify-company-credential', json={
    "company_name": "Microsoft India Private Limited",
    "cin": "U74140DL1995PTC067938",
    "gstin": "29AABCT1332L000"
}, headers=auth_headers)
assert comp_res.status_code == 200, f"Company credential verify failed: {comp_res.data}"
assert comp_res.json['mca_registered'] is True
assert comp_res.json['cin_decoded']['incorporation_year'] == '1995'

bad_gst_res = client.post('/api/verify-company-credential', json={
    "company_name": "Quick Money Solutions",
    "gstin": "33AAACZ2719B1Z0"
}, headers=auth_headers)
assert bad_gst_res.status_code == 200 and bad_gst_res.json['binary_verdict'] == 'FAKE'

# 19.4 DOCX Offer Letter Extraction + Image OCR Resume Scoring
import zipfile
docx_buf = io.BytesIO()
with zipfile.ZipFile(docx_buf, 'w') as zf:
    zf.writestr('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>STANVORN IT SOLUTIONS LLC</w:t></w:r></w:p><w:p><w:r><w:t>We are pleased to offer you the position of Python Developer with CTC Rs. 6,80,000 per annum. Contact: alex.hr@stanvornitsolutions.com</w:t></w:r></w:p></w:body></w:document>')
docx_buf.seek(0)
docx_offer_res = client.post(
    '/api/scan-offer-letter',
    data={'file': (docx_buf, 'offer_letter.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')},
    content_type='multipart/form-data',
    headers=auth_headers
)
assert docx_offer_res.status_code == 200 and docx_offer_res.json['binary_verdict'] == 'REAL', f"DOCX offer failed: {docx_offer_res.data}"

resume_img_buf = io.BytesIO()
tamper_img.save(resume_img_buf, format='PNG')
resume_img_buf.seek(0)
resume_ocr_res = client.post(
    '/api/score-resume',
    data={
        'file': (resume_img_buf, 'resume_photo.png', 'image/png'),
        'ocr_text': 'Arjun Kumar | arjun.dev@gmail.com | Skills: Python, Flask, React, SQL, Docker, AWS | Experience: Built scalable microservices and automated unit tests reducing latency by 35%.'
    },
    content_type='multipart/form-data',
    headers=auth_headers
)
assert resume_ocr_res.status_code == 200 and resume_ocr_res.json['overall_score'] > 0, f"Image OCR resume failed: {resume_ocr_res.data}"
print("  [PASS] Multi-Modal Forensics (UPI, ELA Heatmap, CIN & GSTIN, DOCX Offer, Image OCR Resume) passed all assertions!")

print("\n" + "=" * 65)
print("ALL 19 COMPREHENSIVE SECURITY & FEATURE TESTS PASSED! [100% OK]")
print("=" * 65)
