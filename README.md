<div align="center">
  <img src="public/images/quotewise-banner.svg" alt="QuoteWise — Choose the right supplier, not just the cheapest one" width="100%" />
</div>

# QuoteWise

> **Choose the right supplier, not just the cheapest one.**

QuoteWise is an AI-powered B2B supplier quotation comparison platform built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, **Lenis Smooth Scroll**, **Supabase**, and **Google Gemini**. It helps businesses compare multiple vendor quotations side by side, expose hidden freight/customs/GST surcharges, audit contract risks, and generate executive award reports in **Indian Rupees (`INR` / `₹`)**.

---

## Live Preview

<div align="center">
  <img src="public/images/landing-preview.png" alt="QuoteWise Landing Page & Side-by-Side Landed Cost Matrix" width="100%" />
</div>

---

## Core Features

| Module | Route | What It Does |
| :--- | :--- | :--- |
| **Editorial Landing** | `/` | Architectural preloader curtain, Lenis inertia smooth scroll, scroll-expanding landed-cost showcase, and kinetic marquee. |
| **Overview Dashboard** | `/dashboard` | KPIs in INR (`₹`), Recent Comparisons table, Pending Actions, Supplier Overview, and Recent Activity feed. |
| **New Comparison Wizard** | `/comparisons/new` | Guided 3-step workflow: **1. Purchase Requirements** → **2. Multi-File Supplier Upload & Extraction** → **3. Inline Review & Verification**. |
| **Comparison Centerpiece** | `/comparisons/[id]` | Side-by-side supplier columns across Base Price, 18% GST, Shipping/Other Charges, Total Landed Cost, Delivery Time, Warranty, Payment Terms, and Specs. Switch between **Summary View**, **Detailed Comparison**, and **Cost Breakdown**. Never auto-selects the cheapest bid. |
| **AI Risk Analysis** | `/risk-analysis` | Structured audit across **5 risk categories**: *Hidden Charges*, *Missing Information*, *Specification Mismatch*, *Delivery Risk*, and *Payment-Term Risk*, with source document links and verification steps. |
| **AI Recommendation** | `/recommendations` | Executive decision summary with interactive **Decision Priority Sliders** (Cost, Delivery Speed, Quality, Warranty, Payment Flexibility) that dynamically recalculate supplier suitability scores. |
| **File Manager** | `/files` | Drag-and-drop vault supporting `PDF`, `XLSX`, `CSV`, `JPG`, and `PNG` with search, multi-filter, preview, download, replace, and delete actions. |
| **Purchase Requests** | `/purchase-requests` | Searchable, sortable request tracker with budgets, target dates, specifications, and `/purchase-requests/[id]` detail pages. |
| **Suppliers Directory** | `/suppliers` | Vendor directory displaying contact details, quotation counts, average quoted price in `₹`, and historical comparison links. |
| **Reports & Exports** | `/reports` | Risk severity distribution, monthly trends, and 1-click downloadable **PDF** (`%PDF-1.4` binary), **CSV**, **Markdown**, and **JSON** decision reports. |
| **Settings** | `/settings` | Profile, workspace name, default INR currency, notification preferences, and live Supabase/Gemini integration status. |

---

## How QuoteWise Works

```text
  [1. Upload Quotes]        PDF / XLSX / CSV / JPG / PNG (Magic-byte & SHA-256 validated)
          │
          ▼
  [2. AI + CSV Extraction]  Line items, GST/tax, freight, delivery days, warranty, payment terms
          │
          ▼
  [3. Deterministic Math]   Server-side landed-cost calculation (never trusts LLM arithmetic)
          │
          ▼
  [4. 5-Pillar Risk Audit]  Flags hidden charges, missing warranties, 50% advance traps, spec gaps
          │
          ▼
  [5. Executive Award]      Priority-weighted scoring + PDF / CSV / Markdown / JSON export
```

### Security & Engineering Highlights
- **Server-Verified Totals:** `POST /api/comparisons/[id]/decision` validates `selected_quotation_id` against the comparison's deterministic summary and persists server-computed totals rather than trusting client-supplied amounts.
- **Strict File Validation:** `lib/security/file-validation.ts` enforces size caps (20 MB), filename sanitization, magic-byte signatures (`%PDF`, ZIP/OLE2 for `XLSX`/`XLS`, `PNG`, `JPEG`), null-byte rejection for `CSV`, and SHA-256 deduplication.
- **Signed Downloads & Rate Limiting:** Private downloads verify HMAC tokens (`verifyDemoSignedToken`) or Supabase signed URLs with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox`. Upload endpoints are rate-limited per user.
- **Demo & Live Modes:** Works immediately in **Demo Workspace (`INR ₹`)** with realistic Indian B2B procurement seed data (`tmp-demo-storage/store.json`), or connects to **Supabase PostgreSQL + Private Storage + RLS** and **Google Gemini** when configured.

---

## Tech Stack

- **Framework:** Next.js 16.5 (App Router, Turbopack) & React 19
- **Styling & Motion:** Tailwind CSS v4, Lenis Smooth Scroll, custom SVG icons & Lucide React
- **Validation & Data:** TypeScript, Zod, Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **AI & Reports:** Google GenAI (`@google/genai`), zero-dependency binary PDF 1.4 generator (`lib/reports/pdf-generator.ts`)

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment (optional for Demo Mode)**
   Copy `.env.example` to `.env.local` if connecting Supabase or Gemini:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   GEMINI_API_KEY=...
   GEMINI_MODEL=gemini-2.5-flash
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open **http://localhost:3000** (or the port printed in your terminal).
