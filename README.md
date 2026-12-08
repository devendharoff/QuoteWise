<div align="center">
  <img src="public/images/quotewise-banner.svg" alt="QuoteWise — Choose the right supplier, not just the cheapest one" width="100%" />
</div>

# QuoteWise

> **Choose the right supplier, not just the cheapest one.**

QuoteWise is an AI-powered B2B supplier quotation comparison platform built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, **Clerk**, **Lenis Smooth Scroll**, **Supabase**, and **Google Gemini**. It helps procurement teams compare multiple vendor quotations side by side, expose hidden freight/customs/GST surcharges, audit contract risks, and generate executive award reports in **Indian Rupees (`INR` / `₹`)**.

---

## Live Preview

<div align="center">
  <img src="public/images/landing-preview.png" alt="QuoteWise Landing Page & Side-by-Side Landed Cost Matrix" width="100%" />
</div>

---

## End-to-End User Flow

QuoteWise supports two entry modes so both **production users** and **judges / evaluators** can test the full workflow immediately:

### 1. Authentication & Guest Demo Entry
- **Clerk Auth (`/sign-in`, `/sign-up`):** Users can sign up or sign in with Clerk. Authenticated users persist their purchase requests, suppliers, uploaded quotation files, comparisons, and decisions to **Supabase PostgreSQL + Private Storage**.
- **Judge / Guest Demo Mode:** Judges can click **Continue as Guest** on `/` or **Continue as Judge (Guest Demo)** on `/sign-in` or `/sign-up` (`POST /api/demo-auth`). This starts an isolated, `httpOnly` cookie-backed guest session pre-seeded with realistic Indian B2B procurement data—no account creation required. Click **Exit Demo** in the header at any time to return to `/sign-in`.

### 2. Interactive Step-by-Step Platform Workflow
1. **Overview Dashboard (`/dashboard`):** Review total spend/savings KPIs in `₹`, recent comparisons, pending decisions, supplier overview, and recent activity.
2. **Create a Purchase Request & New Comparison (`/comparisons/new`):**
   - **Step 1 — Purchase Requirements:** Enter title, product/service, required quantity, expected budget, currency, specifications, and target delivery date (or click **Fill Sample Requirements** / choose an existing Purchase Request) → click **Continue to Quotations** (`POST /api/purchase-requests`).
   - **Step 2 — Supplier Quotations:** Drag-and-drop real `PDF`, `XLSX`, `CSV`, `JPG`, or `PNG` quotes—or click **Load 5 Sample Quotes (CSV)** to queue 5 distinct vendor quotations (`TechNova`, `Kaveri`, `Apex`, `Vanguard`, `Meridian`) scaled to your Step 1 quantity → click **Upload & Extract All Queued** (`POST /api/quotations/upload` + `POST /api/quotations/[id]/extract`).
   - **Step 3 — Review & Verify:** Select 2 or more (e.g., 3–5) extracted quotes, verify or edit any flagged fields inline, and click **Create Comparison** (`POST /api/comparisons`).
3. **Side-by-Side Comparison (`/comparisons/[id]`):**
   - Compare suppliers across **Summary View**, **Detailed Comparison**, and **Cost Breakdown** (Base Price, 18% GST, Shipping/Other Charges, Total Landed Cost, Delivery Days, Warranty, Payment Terms, and Spec Match).
   - Click **Run AI Risk Analysis** (`POST /api/comparisons/[id]/analyze`) and **Generate AI Recommendation** (`POST /api/comparisons/[id]/recommend`).
   - Record the award in **Final Decision** (with a 1-click **Fill Sample Decision** helper) → click **Approve & Save Final Decision** (`POST /api/comparisons/[id]/decision`).
4. **AI Risk Analysis (`/risk-analysis`):** Filter and inspect risk findings across 5 pillars (*Hidden Charges*, *Missing Information*, *Specification Mismatch*, *Delivery Risk*, *Payment-Term Risk*) with severity badges (`critical`, `high`, `medium`, `low`) and mitigation steps.
5. **AI Recommendation (`/recommendations`):** Adjust **Decision Priority Sliders** (Cost, Delivery Speed, Quality, Warranty, Payment Flexibility) to recalculate supplier suitability scores in real time.
6. **Export Executive Reports (`/reports`):** Download audit-ready decision reports in **PDF**, **CSV**, **Markdown**, or **JSON** (`GET /api/reports/[id]/generate`).

---

## Detailed Feature Breakdown

| Module | Route | What It Does |
| :--- | :--- | :--- |
| **Editorial Landing** | `/` | Architectural preloader curtain, Lenis inertia smooth scroll, scroll-expanding landed-cost showcase, kinetic marquee, and direct **Continue as Guest** / **Sign In** / **Sign Up** controls. |
| **Clerk Auth & Judge Guest** | `/sign-in`, `/sign-up` | Clerk `<SignIn />` / `<SignUp />` wrapped in `<Suspense>` for Next.js 16 `cacheComponents`, paired with `<JudgeGuestButton />` for 1-click guest evaluation. |
| **Overview Dashboard** | `/dashboard` | KPIs in INR (`₹`), Recent Comparisons table, Pending Actions, Supplier Overview, and Recent Activity feed. |
| **New Comparison Wizard** | `/comparisons/new` | Guided 3-step workflow: **1. Purchase Requirements** → **2. Multi-File Supplier Upload & Extraction** (includes **Load 5 Sample Quotes (CSV)**) → **3. Inline Review & Verification**. |
| **Comparison Centerpiece** | `/comparisons/[id]` | Side-by-side supplier columns across Base Price, 18% GST, Shipping/Other Charges, Total Landed Cost, Delivery Time, Warranty, Payment Terms, and Specs. Switch between **Summary View**, **Detailed Comparison**, and **Cost Breakdown**, run risk/recommendation AI, and use **Fill Sample Decision** to record the award. Never auto-selects the cheapest bid. |
| **AI Risk Analysis** | `/risk-analysis` | Structured audit across **5 risk categories**: *Hidden Charges*, *Missing Information*, *Specification Mismatch*, *Delivery Risk*, and *Payment-Term Risk*, with category/severity filters, source document links, and mitigation steps. |
| **AI Recommendation** | `/recommendations` | Executive decision summary with interactive **Decision Priority Sliders** (Cost, Delivery Speed, Quality, Warranty, Payment Flexibility) that dynamically recalculate supplier suitability scores. |
| **File Manager** | `/files` | Drag-and-drop vault supporting `PDF`, `XLSX`, `CSV`, `JPG`, and `PNG` with search, multi-filter, preview modal, signed download, replace, and delete actions. |
| **Purchase Requests** | `/purchase-requests` | Searchable, sortable request tracker with budgets, target dates, specifications, and `/purchase-requests/[id]` detail pages. |
| **Suppliers Directory** | `/suppliers` | Vendor directory displaying contact details, quotation counts, average quoted price in `₹`, and historical comparison links. |
| **Reports & Exports** | `/reports` | Risk severity distribution, monthly trends, and 1-click downloadable **PDF** (`%PDF-1.4` binary), **CSV**, **Markdown**, and **JSON** decision reports. |
| **Settings** | `/settings` | Profile, workspace name, default INR currency, notification preferences, and live Clerk / Supabase / Gemini integration status. |

---

## How QuoteWise Works Under the Hood

```text
  [1. Auth / Guest]         Clerk session (user_*) or Judge Guest cookie (DEMO_USER)
          │
          ▼
  [2. Upload Quotes]        PDF / XLSX / CSV / JPG / PNG (Magic-byte & SHA-256 validated)
          │
          ▼
  [3. AI + CSV Extraction]  Line items, GST/tax, freight, delivery days, warranty, payment terms
          │
          ▼
  [4. Deterministic Math]   Server-side landed-cost calculation (never trusts LLM arithmetic)
          │
          ▼
  [5. 5-Pillar Risk Audit]  Flags hidden charges, missing warranties, 50% advance traps, spec gaps
          │
          ▼
  [6. Executive Award]      Priority-weighted scoring + PDF / CSV / Markdown / JSON export
```

### Technical Specifications
- **Supported Quotation Formats:** `PDF`, `XLSX`, `CSV`, `JPG`, `PNG` (20 MB max per file, magic-byte & SHA-256 validated).
- **Database Schema (Supabase PostgreSQL):** 8 relational tables (`purchase_requests`, `suppliers`, `quotation_documents`, `extracted_quotes`, `comparison_results`, `risk_findings`, `recommendations`, `final_decisions`) with `owner_id TEXT` for Clerk user IDs, RLS enabled, and private `quotation-documents` storage bucket.
- **Core API Endpoints:** `/api/status`, `/api/demo-auth`, `/api/purchase-requests`, `/api/suppliers`, `/api/quotations/upload`, `/api/quotations/[id]/extract`, `/api/comparisons`, `/api/comparisons/[id]/analyze`, `/api/comparisons/[id]/recommend`, `/api/comparisons/[id]/decision`, `/api/reports/[id]/generate`.
- **Security & Engineering Highlights:**
  - **Server-Verified Totals:** `POST /api/comparisons/[id]/decision` validates `selected_quotation_id` against the comparison's deterministic summary and persists server-computed totals rather than trusting client-supplied amounts.
  - **Strict File Validation:** `lib/security/file-validation.ts` enforces size caps (20 MB), filename sanitization, magic-byte signatures (`%PDF`, ZIP/OLE2 for `XLSX`/`XLS`, `PNG`, `JPEG`), null-byte rejection for `CSV`, and SHA-256 deduplication.
  - **Signed Downloads & Rate Limiting:** Private downloads verify HMAC tokens (`verifyDemoSignedToken`) or Supabase signed URLs with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox`. Upload and AI endpoints are rate-limited per user.
  - **Isolated Demo & Live Persistence:** `lib/auth/session.ts` resolves Clerk users to Supabase (`owner_id TEXT`) and routes `DEMO_USER` to the isolated local demo store (`tmp-demo-storage/store.json`).

---

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, Turbopack, `cacheComponents: true`) & React 19
- **Authentication:** Clerk (`@clerk/nextjs`) + `httpOnly` Judge Guest Demo mode
- **Styling & Motion:** Tailwind CSS v4, Lenis Smooth Scroll, custom SVG icons & Lucide React
- **Validation & Data:** TypeScript, Zod, Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **AI & Reports:** Google GenAI (`@google/genai`), zero-dependency binary PDF 1.4 generator

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env.local` and set your Clerk, Supabase, and Gemini keys:
   ```env
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
   CLERK_SECRET_KEY=...

   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...

   GEMINI_API_KEY=...
   GEMINI_MODEL=gemini-2.5-flash
   ```
   > **Database Schema:** Apply `supabase/migrations/001_initial_schema.sql` and `supabase/migrations/002_clerk_owner_id.sql` (or the combined `quotewise_clerk_schema` migration) to your Supabase project so `owner_id` accepts Clerk `user_*` IDs.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000** (or the port printed in your terminal).
