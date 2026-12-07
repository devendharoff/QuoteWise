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
const DEMO_SIGNING_SECRET =
  process.env.SUPABASE_SERVICE_ROLE_KEY || "quotewise-demo-signing-secret-v1";

function ensureDemoDirs() {
  if (!fs.existsSync(DEMO_DIR)) {
    fs.mkdirSync(DEMO_DIR, { recursive: true });
  }
  if (!fs.existsSync(DEMO_FILES_DIR)) {
    fs.mkdirSync(DEMO_FILES_DIR, { recursive: true });
  }
}

function createInitialSeed(): DemoStoreState {
  const now = new Date().toISOString();
  const ownerId = DEMO_USER.id;

  const suppliers: Supplier[] = [
    {
      id: "sup-apex-001",
      owner_id: ownerId,
      name: "Apex Industrial Supply",
      contact_name: "Sarah Jenkins",
      contact_email: "quotes@apexindustrial.example",
      contact_phone: "+1-555-0142",
      country: "USA",
      payment_terms_default: "Net 30",
      rating: 4.7,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sup-nexus-002",
      owner_id: ownerId,
      name: "Nexus Tech Components",
      contact_name: "Marcus Chen",
      contact_email: "sales@nexustech.example",
      contact_phone: "+1-555-0188",
      country: "USA",
      payment_terms_default: "Net 45",
      rating: 4.5,
      created_at: now,
      updated_at: now,
    },
    {
      id: "sup-vanguard-003",
      owner_id: ownerId,
      name: "Vanguard Global Logistics",
      contact_name: "Elena Rostova",
      contact_email: "rfq@vanguardglobal.example",
      contact_phone: "+44-20-7946-0921",
      country: "UK",
      payment_terms_default: "50% Upfront, 50% Net 15",
      rating: 4.2,
      created_at: now,
      updated_at: now,
    },
  ];

  const purchase_requests: PurchaseRequest[] = [
    {
      id: "pr-workstations-001",
      owner_id: ownerId,
      title: "Engineering Workstations Q4 Refresh",
      reference_code: "PR-2026-001",
      department: "Engineering",
      budget_amount: 45000,
      currency: "USD",
      required_quantity: 15,
      target_delivery_date: "2026-12-30",
      specifications:
        "15x Developer Workstations: 64GB ECC RAM, 2TB NVMe SSD, 16-core CPU, 3-year onsite warranty.",
      status: "collecting_quotes",
      created_at: now,
      updated_at: now,
    },
  ];

  return {
    purchase_requests,
    suppliers,
    quotation_documents: [],
    extracted_quotes: [],
    comparison_results: [],
    risk_findings: [],
    recommendations: [],
    final_decisions: [],
  };
}

export function readDemoStore(): DemoStoreState {
  ensureDemoDirs();
  if (!fs.existsSync(DEMO_STORE_PATH)) {
    const seed = createInitialSeed();
    fs.writeFileSync(DEMO_STORE_PATH, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
  const raw = fs.readFileSync(DEMO_STORE_PATH, "utf-8");
  return JSON.parse(raw) as DemoStoreState;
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
    .createHmac("sha256", DEMO_SIGNING_SECRET)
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
      .createHmac("sha256", DEMO_SIGNING_SECRET)
      .update(`${docId}:${uid}:${expStr}`)
      .digest("hex");
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}
