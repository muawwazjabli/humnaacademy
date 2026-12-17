# Online Quran Academy — Model Website Template (`v1.3.2-template`)

A production-ready, free-tier compatible **Next.js 14 + Firebase + Vercel** template for online Quran & Islamic education academies. Built to teach and deploy a complete academy website on **Firebase Spark (Free)** + **Vercel Hobby (Free)** without paid infrastructure dependencies.

---

## 1. Key Platform Features

### Public Website (SEO, Multilingual & Conversion)
- **Languages & RTL:** English (LTR), Urdu (RTL), Arabic (RTL) with pre-paint direction setup and phone numbers forced LTR inside RTL.
- **Course Catalog:** 13 pre-structured Quran & Islamic Studies tracks (`Noorani Qaida`, `Rahmani Qaida`, `Madani Qaida`, `Baghdadi Qaida`, `Nazra`, `Tajweed`, `Hifz`, `Ijazah`, `Ten Qira'at`, `Tafseer`, `Arabic`, `Islamic Studies`, `Daily Duas`) with dynamic module editors, duration, target learner details, and Course Finder quiz.
- **Transparent Pricing:** Auto-detected + manually switchable currencies (`USD`, `GBP`, `CAD`, `AUD`, `PKR`), explicit per-class math, interactive Sibling Discount Calculator, optional Small Group (2–4 students) toggle, and clickable policy links (`/terms#refund`, `/terms#cancellation`, `/terms#makeup`, `/safeguarding`).
- **Lead-First Trial Form:** Auto-detected timezone, teacher availability slot generation in the visitor's local timezone, explicit consent checkbox, honeypot & IP rate-limit protection, Google Calendar add link, and prefilled WhatsApp confirmation deep link.
- **Server-Side SEO & PWA:** Dynamic metadata, canonical tags, dynamic `app/manifest.ts`, `sitemap.ts`, and `robots.ts` driven by your own domain in Admin settings.
- **Read-Only Interactive Demo:** One-click Demo Student, Demo Teacher, and Demo Admin (`/portal/demo-admin`) isolated to `isDemo == true` data and never mixed with real academy records.

### Academy Operations & Portals
- **Account Security Model:** Trial submissions create leads only. Accounts are created by Admin upon admission with a 24-hour one-time temporary password delivered via WhatsApp and forced password change on first login (no unverified email-reset flow).
- **Student / Parent Portal:** Multi-child switcher (`familyId`), next-class countdown + live class join link, structured timetable, daily Sabaq Diary with micro-homework done-toggle, 30-Juz progress & badges, exam results, printable Fee Receipts/Invoices, monthly Progress Report PDFs, absence/reschedule/teacher-change requests, persistent Course Certificates, and safe Admin-moderated messaging.
- **Teacher Portal:** Today's schedule, assigned students, structured daily Sabaq Diary form (`Sabaq`, `Sabqi`, `Manzil`, `Tajweed Focus`, `Next Lesson`, `Micro-Homework`), exam grading, weekly availability editor, and class cancellation requests.
- **Admin Console:** Today's Operations Desk (classes, trials, due fees, missed-class alerts, at-risk learners), Lead Pipeline with aging indicators & WhatsApp templates, Sibling-Discounted Fee Ledger + Invoices/Receipts, Substitute Teacher Flow, Monthly Parent Reports, Referrals Tracker, Setup Checklist with live diagnostics + Trial-Save Self-Test, and one-click Demo Reset / Clear Demo Data.

---

## 2. Getting Started & Deployment (100% Free Tier)

### Prerequisites
- Node.js 18+ / 20+
- A free [Firebase](https://firebase.google.com/) project (**Spark Plan**)
- A free [Vercel](https://vercel.com/) account (**Hobby Plan**)

### Local Setup
```bash
npm install
cp .env.example .env.local
# Fill .env.local values (see .env.example for required vs optional variables)
npm run dev
```

Create your initial Super Admin account securely (prompts for password cleanly without CLI argument leakage):
```bash
node scripts/setup-admin.mjs
```

### Deploy Firestore Rules
Ensure `firestore.rules` is deployed to your Firebase project:
```bash
firebase deploy --only firestore:rules
```

---

## 3. Free-Tier Operational Notes (Firebase Spark + Vercel Hobby)

1. **Image Uploads (Spark Free Plan Fallback):**
   - Direct raw file uploads to Firebase Storage require the Firebase **Blaze** billing plan.
   - To keep this template 100% free on Spark, every Admin **Image Uploader** opens in **Direct Image URL Mode** by default. Host images on a free image CDN or in `public/` and paste the `https://...` URL cleanly.
   - If you later upgrade to Blaze, file upload inside the same uploader works automatically.

2. **Firebase App Check (reCAPTCHA Enterprise):**
   - Register your deployed Vercel domain in **Firebase Console → App Check** using **reCAPTCHA Enterprise**.
   - Add `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` in Vercel Environment Variables (Production) and redeploy.
   - Confirm monitoring metrics show valid tokens before enforcing App Check on Firestore & Auth.

3. **Weekly Backups Reminder (Spark Plan):**
   - Automated Firestore managed PITR backups require Blaze. On the free Spark plan, export Students, Teachers, Fees, and Trial Requests weekly via **Admin → CSV Export** buttons or your Firebase REST script.

4. **Reminders & Notifications:**
   - Web Push notifications require external VAPID / cloud trigger orchestration, so they are intentionally omitted to keep setup zero-cost. Instead, use the built-in **In-App Portal Notification Center** and one-click **WhatsApp Reminder Deep Links** in Admin → Reminders, Today's Desk, Fees, and Parent Reports.

5. **Post-Install Customization Checklist:**
   - Sign into `/admin/login` and open **Admin → Template Checklist** (`/admin/setup-checklist`).
   - Run the **Test Trial Lead Saving** diagnostic button to confirm live lead persistence works.
   - Update your academy name, WhatsApp number, social URLs, policies (`Policies Reviewed`), teachers, and testimonials before launching.
