import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  ComparisonResult,
  ExtractedQuote,
  FinalDecision,
  PurchaseRequest,
  QuotationDocument,
  Recommendation,
  RiskFinding,
  Supplier,
} from "@/lib/types/domain";
import { DEMO_USER } from "@/lib/auth/session";
import { buildDeterministicComparison } from "@/lib/comparison/calculator";

export interface DemoStoreState {
  purchase_requests: PurchaseRequest[];
  suppliers: Supplier[];
  quotation_documents: QuotationDocument[];
  extracted_quotes: ExtractedQuote[];
  comparison_results: ComparisonResult[];
  risk_findings: RiskFinding[];
  recommendations: Recommendation[];
  final_decisions: FinalDecision[];
}

const DEMO_DIR = path.join(process.cwd(), "tmp-demo-storage");
const DEMO_FILES_DIR = path.join(DEMO_DIR, "files");
const DEMO_STORE_PATH = path.join(DEMO_DIR, "store.json");

const globalForSecret = globalThis as unknown as { __qwDemoSecret?: string };
function getDemoSigningSecret(): string {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
  if (!globalForSecret.__qwDemoSecret) {
    globalForSecret.__qwDemoSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSecret.__qwDemoSecret;
}

function ensureDemoDirs() {
  if (!fs.existsSync(DEMO_DIR)) {
    fs.mkdirSync(DEMO_DIR, { recursive: true });
  }
  if (!fs.existsSync(DEMO_FILES_DIR)) {
    fs.mkdirSync(DEMO_FILES_DIR, { recursive: true });
  }
}

function createInitialSeed(): DemoStoreState {
  const daysAgo = (d: number) =>
    new Date(Date.now() - d * 86400 * 1000).toISOString();
  const ownerId = DEMO_USER.id;

  const suppliers: Supplier[] = [
    {
      id: "sup-apex-001",
      owner_id: ownerId,
      name: "Apex Industrial Supply",
      contact_name: "Priya Deshmukh",
      contact_email: "quotes@apexindustrial.in",
      contact_phone: "+91-22-4890-1420",
      country: "India (Mumbai)",
      payment_terms_default: "Net 30",
      rating: null,
      created_at: daysAgo(45),
      updated_at: daysAgo(2),
    },
    {
      id: "sup-nexus-002",
      owner_id: ownerId,
      name: "Nexus Tech Components",
      contact_name: "Arjun Nair",
      contact_email: "sales@nexustech.in",
      contact_phone: "+91-80-4120-8810",
      country: "India (Bengaluru)",
      payment_terms_default: "Net 45",
      rating: null,
      created_at: daysAgo(60),
      updated_at: daysAgo(1),
    },
    {
      id: "sup-vanguard-003",
      owner_id: ownerId,
      name: "Vanguard Global Logistics",
      contact_name: "Rohan Mehta",
      contact_email: "rfq@vanguardglobal.co",
      contact_phone: "+91-11-4092-7712",
      country: "Import / Delhi NCR",
      payment_terms_default: "50% Advance, 50% Net 15",
      rating: null,
      created_at: daysAgo(30),
      updated_at: daysAgo(3),
    },
    {
      id: "sup-meridian-004",
      owner_id: ownerId,
      name: "Meridian Office Systems",
      contact_name: "Ananya Kulkarni",
      contact_email: "orders@meridianoffice.in",
      contact_phone: "+91-20-6720-9100",
      country: "India (Pune)",
      payment_terms_default: "Net 30",
      rating: null,
      created_at: daysAgo(90),
      updated_at: daysAgo(8),
    },
    {
      id: "sup-bharat-005",
      owner_id: ownerId,
      name: "Bharat Cloud & Hardware Pvt Ltd",
      contact_name: "Vikramaditya Rao",
      contact_email: "enterprise@bharathardware.in",
      contact_phone: "+91-40-4812-3300",
      country: "India (Hyderabad)",
      payment_terms_default: "Net 30",
      rating: null,
      created_at: daysAgo(35),
      updated_at: daysAgo(2),
    },
    {
      id: "sup-shakti-006",
      owner_id: ownerId,
      name: "Shakti Logistics & Equipments",
      contact_name: "Neha Sharma",
      contact_email: "bids@shaktiequipments.in",
      contact_phone: "+91-79-2640-5519",
      country: "India (Ahmedabad)",
      payment_terms_default: "30% Advance, 70% Net 15",
      rating: null,
      created_at: daysAgo(25),
      updated_at: daysAgo(1),
    },
  ];

  const purchase_requests: PurchaseRequest[] = [
    {
      id: "pr-workstations-001",
      owner_id: ownerId,
      title: "Engineering Workstations Q4 Refresh",
      reference_code: "PR-2026-001",
      department: "Engineering",
      budget_amount: 4000000,
      currency: "INR",
      required_quantity: 15,
      target_delivery_date: "2026-12-30",
      specifications:
        "15x Developer Workstations: 64GB ECC RAM, 2TB NVMe SSD, 16-core CPU, 3-year onsite warranty.",
      status: "comparing",
      created_at: daysAgo(6),
      updated_at: daysAgo(1),
    },
    {
      id: "pr-scanners-002",
      owner_id: ownerId,
      title: "Warehouse Barcode & RFID Scanners",
      reference_code: "PR-2026-002",
      department: "Logistics",
      budget_amount: 1500000,
      currency: "INR",
      required_quantity: 40,
      target_delivery_date: "2027-01-15",
      specifications:
        "40x Industrial rugged handheld RFID + 2D barcode scanners with charging cradles and IP65 rating.",
      status: "collecting_quotes",
      created_at: daysAgo(4),
      updated_at: daysAgo(1),
    },
    {
      id: "pr-seating-003",
      owner_id: ownerId,
      title: "Office Ergonomic Seating & Standing Desks",
      reference_code: "PR-2026-003",
      department: "Operations",
      budget_amount: 2350000,
      currency: "INR",
      required_quantity: 25,
      target_delivery_date: "2026-12-18",
      specifications:
        "25x Dual-motor standing desks with cable trays + ergonomic mesh task chairs, 5-year frame warranty.",
      status: "decided",
      created_at: daysAgo(21),
      updated_at: daysAgo(8),
    },
  ];

  const quotation_documents: QuotationDocument[] = [
    {
      id: "doc-nexus-ws-001",
      owner_id: ownerId,
      purchase_request_id: "pr-workstations-001",
      supplier_id: "sup-nexus-002",
      file_name: "Nexus_Workstation_Quote_Q8821.pdf",
      file_type: "PDF",
      mime_type: "application/pdf",
      file_size: 248320,
      storage_path: "demo/nexus-ws-001.pdf",
      sha256_hash: "demo-sha256-nexus-001",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(4),
      updated_at: daysAgo(4),
      supplier_name: "Nexus Tech Components",
      purchase_request_title: "Engineering Workstations Q4 Refresh",
      purchase_request_code: "PR-2026-001",
    },
    {
      id: "doc-apex-ws-002",
      owner_id: ownerId,
      purchase_request_id: "pr-workstations-001",
      supplier_id: "sup-apex-001",
      file_name: "Apex_Industrial_Workstations_2026.xlsx",
      file_type: "XLSX",
      mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      file_size: 94210,
      storage_path: "demo/apex-ws-002.xlsx",
      sha256_hash: "demo-sha256-apex-002",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(4),
      updated_at: daysAgo(3),
      supplier_name: "Apex Industrial Supply",
      purchase_request_title: "Engineering Workstations Q4 Refresh",
      purchase_request_code: "PR-2026-001",
    },
    {
      id: "doc-vanguard-ws-003",
      owner_id: ownerId,
      purchase_request_id: "pr-workstations-001",
      supplier_id: "sup-vanguard-003",
      file_name: "Vanguard_Import_Quote_4410.csv",
      file_type: "CSV",
      mime_type: "text/csv",
      file_size: 18432,
      storage_path: "demo/vanguard-ws-003.csv",
      sha256_hash: "demo-sha256-vanguard-003",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(3),
      updated_at: daysAgo(3),
      supplier_name: "Vanguard Global Logistics",
      purchase_request_title: "Engineering Workstations Q4 Refresh",
      purchase_request_code: "PR-2026-001",
    },
    {
      id: "doc-meridian-seat-004",
      owner_id: ownerId,
      purchase_request_id: "pr-seating-003",
      supplier_id: "sup-meridian-004",
      file_name: "Meridian_Ergonomic_Bundle_Quote.pdf",
      file_type: "PDF",
      mime_type: "application/pdf",
      file_size: 312500,
      storage_path: "demo/meridian-seat-004.pdf",
      sha256_hash: "demo-sha256-meridian-004",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(15),
      updated_at: daysAgo(14),
      supplier_name: "Meridian Office Systems",
      purchase_request_title: "Office Ergonomic Seating & Standing Desks",
      purchase_request_code: "PR-2026-003",
    },
    {
      id: "doc-apex-seat-005",
      owner_id: ownerId,
      purchase_request_id: "pr-seating-003",
      supplier_id: "sup-apex-001",
      file_name: "Apex_Office_Furniture_Bid.png",
      file_type: "PNG",
      mime_type: "image/png",
      file_size: 540120,
      storage_path: "demo/apex-seat-005.png",
      sha256_hash: "demo-sha256-apex-005",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(14),
      updated_at: daysAgo(14),
      supplier_name: "Apex Industrial Supply",
      purchase_request_title: "Office Ergonomic Seating & Standing Desks",
      purchase_request_code: "PR-2026-003",
    },
    {
      id: "doc-bharat-scan-006",
      owner_id: ownerId,
      purchase_request_id: "pr-scanners-002",
      supplier_id: "sup-bharat-005",
      file_name: "Bharat_RFID_Scanners_Quote.pdf",
      file_type: "PDF",
      mime_type: "application/pdf",
      file_size: 184200,
      storage_path: "demo/bharat-scan-006.pdf",
      sha256_hash: "demo-sha256-bharat-006",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(3),
      updated_at: daysAgo(3),
      supplier_name: "Bharat Cloud & Hardware Pvt Ltd",
      purchase_request_title: "Warehouse Barcode & RFID Scanners",
      purchase_request_code: "PR-2026-002",
    },
    {
      id: "doc-shakti-scan-007",
      owner_id: ownerId,
      purchase_request_id: "pr-scanners-002",
      supplier_id: "sup-shakti-006",
      file_name: "Shakti_Scanner_Bulk_Offer.csv",
      file_type: "CSV",
      mime_type: "text/csv",
      file_size: 14200,
      storage_path: "demo/shakti-scan-007.csv",
      sha256_hash: "demo-sha256-shakti-007",
      processing_status: "Completed",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(2),
      updated_at: daysAgo(2),
      supplier_name: "Shakti Logistics & Equipments",
      purchase_request_title: "Warehouse Barcode & RFID Scanners",
      purchase_request_code: "PR-2026-002",
    },
    {
      id: "doc-apex-scan-008",
      owner_id: ownerId,
      purchase_request_id: "pr-scanners-002",
      supplier_id: "sup-apex-001",
      file_name: "Apex_Scanner_Proforma.jpg",
      file_type: "JPG",
      mime_type: "image/jpeg",
      file_size: 412000,
      storage_path: "demo/apex-scan-008.jpg",
      sha256_hash: "demo-sha256-apex-008",
      processing_status: "Uploaded",
      extraction_error: null,
      version: 1,
      uploaded_at: daysAgo(1),
      updated_at: daysAgo(1),
      supplier_name: "Apex Industrial Supply",
      purchase_request_title: "Warehouse Barcode & RFID Scanners",
      purchase_request_code: "PR-2026-002",
    },
  ];

  for (const doc of quotation_documents) {
    const content = `QuoteWise Demo Quotation File\nDocument: ${doc.file_name}\nSupplier: ${doc.supplier_name}\nRequest: ${doc.purchase_request_code} - ${doc.purchase_request_title}\nCurrency: INR\n`;
    saveDemoFile(doc.storage_path, Buffer.from(content, "utf-8"));
  }

  const extracted_quotes: ExtractedQuote[] = [
    {
      id: "eq-nexus-ws-001",
      owner_id: ownerId,
      quotation_document_id: "doc-nexus-ws-001",
      quote_number: "NX-8821",
      quote_date: "2026-12-03",
      validity_date: "2026-12-31",
      currency: "INR",
      line_items: [
        {
          sku: "NX-WS-64ECC",
          description: "ProStation 16-Core Workstation (64GB ECC, 2TB NVMe)",
          quantity: 15,
          unit: "unit",
          unit_price: 215000,
          line_total: 3225000,
        },
      ],
      subtotal: 3225000,
      tax_amount: 580500,
      shipping_cost: 28000,
      other_charges: 0,
      total_amount: 3833500,
      delivery_days: 10,
      payment_terms: "Net 45",
      warranty_terms: "3-Year Next-Business-Day Onsite",
      notes: "Includes pre-imaged Linux/Windows dual boot and asset tagging.",
      confidence_score: 0.96,
      verified_by_user: true,
      extracted_at: daysAgo(4),
      updated_at: daysAgo(4),
    },
    {
      id: "eq-apex-ws-002",
      owner_id: ownerId,
      quotation_document_id: "doc-apex-ws-002",
      quote_number: "AX-2026-119",
      quote_date: "2026-12-03",
      validity_date: "2026-12-20",
      currency: "INR",
      line_items: [
        {
          sku: "AX-DEV-16C",
          description: "Apex DevTower 16-Core (64GB Non-ECC, 2TB NVMe)",
          quantity: 15,
          unit: "unit",
          unit_price: 212000,
          line_total: 3180000,
        },
      ],
      subtotal: 3180000,
      tax_amount: 572400,
      shipping_cost: 54000,
      other_charges: 38000,
      total_amount: 3844400,
      delivery_days: 18,
      payment_terms: "Net 30",
      warranty_terms: "1-Year Depot Return",
      notes: "Non-ECC memory quoted; ₹38,000 palletized liftgate fee added.",
      confidence_score: 0.91,
      verified_by_user: true,
      extracted_at: daysAgo(3),
      updated_at: daysAgo(3),
    },
    {
      id: "eq-vanguard-ws-003",
      owner_id: ownerId,
      quotation_document_id: "doc-vanguard-ws-003",
      quote_number: "VG-4410",
      quote_date: "2026-12-04",
      validity_date: "2026-12-15",
      currency: "INR",
      line_items: [
        {
          sku: "VG-WS-PRO",
          description: "Vanguard Compute Node 16-Core (64GB ECC, 2TB NVMe)",
          quantity: 15,
          unit: "unit",
          unit_price: 195000,
          line_total: 2925000,
        },
      ],
      subtotal: 2925000,
      tax_amount: 526500,
      shipping_cost: 138000,
      other_charges: 98000,
      total_amount: 3687500,
      delivery_days: 28,
      payment_terms: "50% Advance, 50% Net 15",
      warranty_terms: null,
      notes: "Air freight + ₹98,000 customs clearance & handling surcharge.",
      confidence_score: 0.84,
      verified_by_user: false,
      extracted_at: daysAgo(3),
      updated_at: daysAgo(3),
    },
    {
      id: "eq-meridian-seat-004",
      owner_id: ownerId,
      quotation_document_id: "doc-meridian-seat-004",
      quote_number: "MR-904",
      quote_date: "2026-11-22",
      validity_date: "2026-12-22",
      currency: "INR",
      line_items: [
        {
          sku: "MR-DESK-CH",
          description: "Dual-Motor Standing Desk + Mesh Task Chair Bundle",
          quantity: 25,
          unit: "set",
          unit_price: 76000,
          line_total: 1900000,
        },
      ],
      subtotal: 1900000,
      tax_amount: 342000,
      shipping_cost: 35000,
      other_charges: 0,
      total_amount: 2277000,
      delivery_days: 12,
      payment_terms: "Net 30",
      warranty_terms: "5-Year Frame & Motor Warranty",
      notes: "White-glove inside delivery & installation included.",
      confidence_score: 0.97,
      verified_by_user: true,
      extracted_at: daysAgo(14),
      updated_at: daysAgo(14),
    },
    {
      id: "eq-apex-seat-005",
      owner_id: ownerId,
      quotation_document_id: "doc-apex-seat-005",
      quote_number: "AX-SEAT-77",
      quote_date: "2026-11-23",
      validity_date: "2026-12-15",
      currency: "INR",
      line_items: [
        {
          sku: "AX-ERGO-25",
          description: "Standing Desk + Ergonomic Chair Set",
          quantity: 25,
          unit: "set",
          unit_price: 79000,
          line_total: 1975000,
        },
      ],
      subtotal: 1975000,
      tax_amount: 355500,
      shipping_cost: 62000,
      other_charges: 22000,
      total_amount: 2414500,
      delivery_days: 16,
      payment_terms: "Net 30",
      warranty_terms: "3-Year Parts Warranty",
      notes: "Assembly not included (₹22,000 dock unloading fee).",
      confidence_score: 0.89,
      verified_by_user: true,
      extracted_at: daysAgo(14),
      updated_at: daysAgo(14),
    },
    {
      id: "eq-bharat-scan-006",
      owner_id: ownerId,
      quotation_document_id: "doc-bharat-scan-006",
      quote_number: "BH-SCAN-401",
      quote_date: "2026-12-04",
      validity_date: "2027-01-05",
      currency: "INR",
      line_items: [
        {
          sku: "BH-RFID-IP65",
          description: "Rugged IP65 Handheld RFID + 2D Scanner with Cradle",
          quantity: 40,
          unit: "unit",
          unit_price: 29200,
          line_total: 1168000,
        },
      ],
      subtotal: 1168000,
      tax_amount: 210240,
      shipping_cost: 20060,
      other_charges: 0,
      total_amount: 1398300,
      delivery_days: 7,
      payment_terms: "Net 30",
      warranty_terms: "2-Year Comprehensive Onsite Warranty",
      notes: "Includes 40 charging cradles and warehouse WMS SDK support.",
      confidence_score: 0.95,
      verified_by_user: true,
      extracted_at: daysAgo(3),
      updated_at: daysAgo(3),
    },
    {
      id: "eq-shakti-scan-007",
      owner_id: ownerId,
      quotation_document_id: "doc-shakti-scan-007",
      quote_number: "SH-882",
      quote_date: "2026-12-05",
      validity_date: "2026-12-28",
      currency: "INR",
      line_items: [
        {
          sku: "SH-2D-IND",
          description: "Industrial Handheld Barcode Scanner (IP65)",
          quantity: 40,
          unit: "unit",
          unit_price: 28500,
          line_total: 1140000,
        },
      ],
      subtotal: 1140000,
      tax_amount: 205200,
      shipping_cost: 42000,
      other_charges: 78000,
      total_amount: 1465200,
      delivery_days: 15,
      payment_terms: "30% Advance, 70% Net 15",
      warranty_terms: "1-Year Carry-In Warranty",
      notes: "₹78,000 charged separately for 40 charging cradles & calibration.",
      confidence_score: 0.88,
      verified_by_user: false,
      extracted_at: daysAgo(2),
      updated_at: daysAgo(2),
    },
  ];

  const wsSummary = buildDeterministicComparison(purchase_requests[0], [
    { document: quotation_documents[0], quote: extracted_quotes[0] },
    { document: quotation_documents[1], quote: extracted_quotes[1] },
    { document: quotation_documents[2], quote: extracted_quotes[2] },
  ]);

  const seatSummary = buildDeterministicComparison(purchase_requests[2], [
    { document: quotation_documents[3], quote: extracted_quotes[3] },
    { document: quotation_documents[4], quote: extracted_quotes[4] },
  ]);

  const scannerSummary = buildDeterministicComparison(purchase_requests[1], [
    { document: quotation_documents[5], quote: extracted_quotes[5] },
    { document: quotation_documents[6], quote: extracted_quotes[6] },
  ]);

  const comparison_results: ComparisonResult[] = [
    {
      id: "cmp-workstations-001",
      owner_id: ownerId,
      purchase_request_id: "pr-workstations-001",
      title: "Engineering Workstations Q4 Refresh — 3-Vendor Comparison",
      quotation_ids: [
        "doc-nexus-ws-001",
        "doc-apex-ws-002",
        "doc-vanguard-ws-003",
      ],
      deterministic_summary: wsSummary,
      spec_comparison_notes:
        "Nexus and Vanguard meet 64GB ECC RAM requirement. Apex quoted Non-ECC RAM and 1-year depot warranty instead of required 3-year onsite.",
      status: "recommended",
      created_at: daysAgo(2),
      updated_at: daysAgo(1),
    },
    {
      id: "cmp-scanners-003",
      owner_id: ownerId,
      purchase_request_id: "pr-scanners-002",
      title: "Warehouse Barcode & RFID Scanners — 2-Vendor Analysis",
      quotation_ids: ["doc-bharat-scan-006", "doc-shakti-scan-007"],
      deterministic_summary: scannerSummary,
      spec_comparison_notes:
        "Bharat includes charging cradles in unit price; Shakti charges ₹78,000 extra for cradles and calibration.",
      status: "analyzed",
      created_at: daysAgo(2),
      updated_at: daysAgo(1),
    },
    {
      id: "cmp-seating-002",
      owner_id: ownerId,
      purchase_request_id: "pr-seating-003",
      title: "Office Ergonomic Seating & Standing Desks Comparison",
      quotation_ids: ["doc-meridian-seat-004", "doc-apex-seat-005"],
      deterministic_summary: seatSummary,
      spec_comparison_notes:
        "Meridian meets 5-year warranty and includes white-glove delivery.",
      status: "decided",
      created_at: daysAgo(12),
      updated_at: daysAgo(8),
    },
  ];

  const risk_findings: RiskFinding[] = [
    {
      id: "risk-ws-001",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      quotation_document_id: "doc-vanguard-ws-003",
      supplier_name: "Vanguard Global Logistics",
      severity: "high",
      category: "Hidden Charges",
      title: "Unbundled Air Freight & Customs Brokerage Surcharges",
      description:
        "While Vanguard's unit price (₹1,95,000) is lowest, ₹1,38,000 shipping and ₹98,000 customs brokerage fees add ₹2,36,000 (8.1% of subtotal) to landed cost.",
      mitigation:
        "Request a binding DDP (Delivered Duty Paid) quote before considering Vanguard.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-ws-002",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      quotation_document_id: "doc-vanguard-ws-003",
      supplier_name: "Vanguard Global Logistics",
      severity: "critical",
      category: "Missing Information",
      title: "Warranty Terms Completely Omitted from Quotation",
      description:
        "No warranty duration or onsite SLA is stated in Vanguard_Import_Quote_4410.csv. Purchase request requires a 3-year onsite warranty.",
      mitigation:
        "Obtain written 3-year onsite warranty confirmation and SLA response times prior to award.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-ws-003",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      quotation_document_id: "doc-vanguard-ws-003",
      supplier_name: "Vanguard Global Logistics",
      severity: "high",
      category: "Payment-Term Risk",
      title: "50% Advance Payment Exposure (₹18,43,750)",
      description:
        "Vanguard requires 50% advance payment prior to dispatch with a 28-day lead time, creating working-capital and non-delivery exposure.",
      mitigation:
        "Negotiate Net 30 post-delivery terms or bank guarantee if proceeding.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-ws-004",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      quotation_document_id: "doc-apex-ws-002",
      supplier_name: "Apex Industrial Supply",
      severity: "medium",
      category: "Specification Mismatch",
      title: "Non-ECC Memory & 1-Year Depot Warranty",
      description:
        "Apex quoted 64GB Non-ECC RAM and a 1-Year Depot Return warranty instead of the requested 64GB ECC RAM and 3-Year Onsite support.",
      mitigation:
        "Ask Apex to re-quote with ECC memory modules and 3-year onsite warranty upgrade.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-ws-005",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      quotation_document_id: "doc-vanguard-ws-003",
      supplier_name: "Vanguard Global Logistics",
      severity: "medium",
      category: "Delivery Risk",
      title: "28-Day Lead Time Risks Q4 Target (Dec 30)",
      description:
        "28-day international transit plus customs clearance leaves zero buffer before the December 30 target delivery date.",
      mitigation:
        "Confirm air-freight slot availability or select a domestic supplier with 10-day delivery.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-scan-006",
      owner_id: ownerId,
      comparison_id: "cmp-scanners-003",
      quotation_document_id: "doc-shakti-scan-007",
      supplier_name: "Shakti Logistics & Equipments",
      severity: "high",
      category: "Hidden Charges",
      title: "Unbundled Charging Cradles & Calibration Fee (₹78,000)",
      description:
        "Shakti's base unit price appears ₹700 lower per scanner, but ₹78,000 in extra cradle/calibration charges pushes its landed total ₹66,900 above Bharat.",
      mitigation:
        "Require all-inclusive cradle pricing before comparing unit rates.",
      created_at: daysAgo(2),
    },
    {
      id: "risk-scan-007",
      owner_id: ownerId,
      comparison_id: "cmp-scanners-003",
      quotation_document_id: "doc-shakti-scan-007",
      supplier_name: "Shakti Logistics & Equipments",
      severity: "medium",
      category: "Payment-Term Risk",
      title: "30% Advance Payment Required",
      description:
        "Shakti requires 30% advance (₹4,39,560) with a 15-day lead time, whereas Bharat offers Net 30 with 7-day delivery.",
      mitigation:
        "Request Net 30 post-delivery terms to match Bharat Cloud & Hardware.",
      created_at: daysAgo(2),
    },
  ];

  const recommendations: Recommendation[] = [
    {
      id: "rec-ws-001",
      owner_id: ownerId,
      comparison_id: "cmp-workstations-001",
      recommended_supplier_id: "sup-nexus-002",
      recommended_quotation_id: "doc-nexus-ws-001",
      recommended_supplier_name: "Nexus Tech Components",
      overall_score: 92,
      rationale:
        "Although Vanguard Global Logistics has a ₹1,46,000 lower raw landed total (₹36,87,500 vs ₹38,33,500), Vanguard omits the required 3-year onsite warranty, imposes 50% advance payment, and carries a 28-day customs delivery risk. Nexus Tech Components meets 100% of technical specs (64GB ECC, 3-year onsite), delivers in 10 days from Bengaluru, offers Net 45 terms, and remains ₹1,66,500 under the ₹40,00,000 budget.",
      cost_savings_estimate: 166500,
      key_trade_offs: [
        "₹1,46,000 higher landed cost than Vanguard, but includes 3-year onsite warranty (valued at ~₹2,10,000).",
        "10-day domestic delivery vs 28-day international customs clearance.",
        "Net 45 payment terms vs 50% advance cash outlay.",
      ],
      next_steps: [
        "Confirm Nexus quote validity through Dec 31, 2026 (Quote #NX-8821).",
        "Verify pre-imaged dual-boot image checksum before dispatch.",
        "Issue Purchase Order under Net 45 terms.",
      ],
      created_at: daysAgo(1),
    },
    {
      id: "rec-seat-002",
      owner_id: ownerId,
      comparison_id: "cmp-seating-002",
      recommended_supplier_id: "sup-meridian-004",
      recommended_quotation_id: "doc-meridian-seat-004",
      recommended_supplier_name: "Meridian Office Systems",
      overall_score: 95,
      rationale:
        "Meridian offers both the lowest total landed cost (₹22,77,000, saving ₹1,37,500 vs Apex) and full 5-year frame & motor warranty with white-glove installation included.",
      cost_savings_estimate: 137500,
      key_trade_offs: ["No material trade-offs; Meridian leads on cost, warranty, and delivery."],
      next_steps: ["Schedule white-glove delivery window with Operations."],
      created_at: daysAgo(10),
    },
  ];

  const final_decisions: FinalDecision[] = [
    {
      id: "dec-seat-001",
      owner_id: ownerId,
      comparison_id: "cmp-seating-002",
      purchase_request_id: "pr-seating-003",
      selected_supplier_id: "sup-meridian-004",
      selected_quotation_id: "doc-meridian-seat-004",
      selected_supplier_name: "Meridian Office Systems",
      final_agreed_amount: 2277000,
      currency: "INR",
      decision_notes:
        "Approved Meridian Office Systems. Lowest landed cost and meets 5-year warranty requirement.",
      approved_by: "Alex Morgan",
      approved_at: daysAgo(8),
    },
  ];

  return {
    purchase_requests,
    suppliers,
    quotation_documents,
    extracted_quotes,
    comparison_results,
    risk_findings,
    recommendations,
    final_decisions,
  };
}

export function readDemoStore(): DemoStoreState {
  ensureDemoDirs();
  if (!fs.existsSync(DEMO_STORE_PATH)) {
    const seed = createInitialSeed();
    fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
  try {
    const raw = fs.readFileSync(DEMO_STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as DemoStoreState;
    if (!parsed || !Array.isArray(parsed.purchase_requests)) {
      throw new Error("Invalid demo store shape");
    }
    return parsed;
  } catch {
    const seed = createInitialSeed();
    fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
}

export function writeDemoStore(state: DemoStoreState): void {
  ensureDemoDirs();
  fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(state, null, 2), "utf-8");
}

export function saveDemoFile(storagePath: string, buffer: Buffer): void {
  ensureDemoDirs();
  const safePath = path.normalize(storagePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(DEMO_FILES_DIR, safePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, buffer);
}

export function readDemoFile(storagePath: string): Buffer | null {
  const safePath = path.normalize(storagePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(DEMO_FILES_DIR, safePath);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export function deleteDemoFile(storagePath: string): void {
  const safePath = path.normalize(storagePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(DEMO_FILES_DIR, safePath);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export function createDemoSignedToken(documentId: string, ownerId: string, ttlSeconds = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${documentId}:${ownerId}:${exp}`;
  const sig = crypto
    .createHmac("sha256", getDemoSigningSecret())
    .update(payload)
    .digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function verifyDemoSignedToken(
  token: string,
  documentId: string,
  ownerId: string
): boolean {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf-8");
    const [docId, uid, expStr, sig] = decoded.split(":");
    if (docId !== documentId || uid !== ownerId) return false;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
    const expectedSig = crypto
      .createHmac("sha256", getDemoSigningSecret())
      .update(`${docId}:${uid}:${expStr}`)
      .digest("hex");
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}
