# Security Architecture, Secret Scoping & Pending Owner Console Tasks

## 1. Completed Code-Level Security Fixes
- **Password & Onboarding Architecture:** Public self-sign-up and email self-service password resets are disabled. Portal accounts are provisioned exclusively at admission (`Convert to Enrolled` or Admin student/teacher save) using a 12-character CSPRNG one-time temporary password shown once to the Admin to share via WhatsApp.
- **One-Time Temporary Passwords & Mandatory Change:** Temporary passwords expire on first use or after 24 hours (`tempPasswordExpiresAt`). Parents/students/teachers must set a new 12+ character password immediately upon first login. Every admission and password reset is written to `activityLogs`.
- **Plaintext Removal & Teacher Split:** Removed all `portalPassword` fields and display logic. Public `teachers` documents contain only public teaching profiles (with `photoConsent` gating public photos); private contact details (`email`, `phone`), `authUid`, `portalUsername`, and `perClassRate` live in protected `teacherPrivate` documents.
- **Fail-Closed Sessions:** Removed all fallback session secret keys from `src/lib/auth-server.ts` and `src/lib/portal-auth.ts`. Missing or short `ADMIN_SESSION_SECRET` (`< 16` chars) now fails closed.
- **Scoped Firestore Rules (`firestore.rules`):**
  - `courses`, `teachers`, `pricingPlans`, `blogs`, `faqs` restrict public reads strictly to `status == 'published'` (unified vocabulary).
  - `notifications` creation is restricted to `isActiveAdmin()` only (no public notification injection).
  - `trial_requests` & `contactMessages` public `create` requires strict field whitelists, length bounds, `status == 'New'`, and `createdAt == request.time`.
  - `dailyReports`, `leaveRequests`, `exams`, `makeups`, `parentReports`, `portalMessages`, `feeRecords`, and `reminders` are scoped by ownership (`authUid`), with admin-only writes on `feeRecords` and strict demo-claim isolation (`isDemoToken()`).
- **Git History Secret Scan Result:**
  - Verified full git history (`git log --all` across `*.json`, `.env*`, `*adminsdk*`, `"BEGIN PRIVATE KEY"`, `"firebase-adminsdk-fbsvc"`, `"AIzaSy"`, `"vcp_"`, `"private_key"`).
  - No `.env` file or `*-adminsdk-*.json` credential file was ever committed to Git history. Plain `.env` and `.env.*` (except `!.env.example`) are now gitignored.
- **CLI Setup Hygiene:** `scripts/setup-admin.mjs` reads `ADMIN_SETUP_PASSWORD` or prompts interactively with masked input and rejects plaintext CLI password arguments.

## 2. Environment & Secret Scope Standard
| Variable | Vercel Scope | Vercel Type | Notes |
| --- | --- | --- | --- |
| `FIREBASE_PRIVATE_KEY` | **Production Only** | Secret | Service account private key (use a separate Firebase project for Preview deployments) |
| `FIREBASE_CLIENT_EMAIL` | **Production Only** | Encrypted | Matching production service account email |
| `FIREBASE_PROJECT_ID` | Production & Preview (separate IDs) | Plain/Encrypted | Point Previews to a separate non-prod staging Firebase project |
| `ADMIN_SESSION_SECRET` | **Production Only** | Secret | Separate 32+ byte CSPRNG value for Preview vs Production |
| `NEXT_PUBLIC_SITE_URL` | Production (`https://humnaacademy.vercel.app`) | Plain | Students set their own deployed domain here |

---

## 3. PENDING OWNER CONSOLE TASKS (Manual Console Steps — NOT Automated)
Because GitHub, Vercel Account Settings, and Firebase Console IAM/Security settings require owner sign-in in their dashboards, the Academy Owner / Student deploying this template **must complete these items manually in the consoles**:

1. **Rotate Credentials & Secrets:**
   - Rotate the Firebase Service Account key (`FIREBASE_PRIVATE_KEY`), update Vercel `FIREBASE_PRIVATE_KEY` and `ADMIN_SESSION_SECRET` using **Secret** type scoped strictly to **Production Only**, and configure a separate staging Firebase project for Vercel Preview environments.
   - Rotate every legacy portal password that previously existed in the database via the new Admin WhatsApp 1-time temporary password reset button.
2. **Firebase Authentication Console (`Authentication > Settings`):**
   - Set **User Actions > Enable create (sign-up)** to **OFF** to prevent any public self-registration.
   - Disable unused Sign-in providers (such as **Google** if only Email/Password & Portal logins are used).
   - Under **Authorized Domains**, ensure `humnaacademy.vercel.app` is listed (do **not** add `humnaacademy.com` unless you actually own and connect it; template students should add their own custom domains).
   - Enable **Password Policy** enforcing minimum **12 characters** and complexity requirements.
   - Add a second backup **Super Admin** account via `node scripts/setup-admin.mjs`.
3. **Firebase App Check & API Key Restrictions:**
   - Enable **Firebase App Check** with **reCAPTCHA Enterprise** for both **Cloud Firestore** and **Firebase Authentication**.
   - In **Google Cloud Console > Credentials**, restrict the browser `NEXT_PUBLIC_FIREBASE_API_KEY` using **HTTP Referrer** restrictions (`https://humnaacademy.vercel.app/*`).
4. **Firebase Billing & Backups:**
   - Upgrade project to **Blaze** (pay-as-you-go; demo/low traffic stays near \$0/month), enable **Scheduled Firestore Backups / Point-in-Time Recovery (PITR)**, and set a monthly **Budget Alert** (e.g., \$5 / \$10).
5. **GitHub Repository Security (`Settings > Code security / Branches`):**
   - Enable **Branch Protection** on `main` (require PR / status checks before force-push).
   - Enable **Dependabot Alerts & Security Updates** and confirm **GitHub Secret Scanning / Push Protection**.
   - Confirm final repository visibility preference (Public template vs Private academy repo).
6. **Vercel Dashboard (`Project Settings` & Billing):**
   - Resolve the Vercel billing-address / invoice warning and choose **Hobby vs Pro** plan tier.
   - Enable **Vercel Web Analytics & Speed Insights**.
   - Review Serverless Function region (consider moving closer to primary Firebase/student regions such as `fra1` or `lhr1` instead of default `iad1` for lower latency).
