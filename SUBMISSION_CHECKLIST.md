# VeriNote DCM — Submission & Live Pitch Demo Checklist

## Pre-Submission Verification
- [x] `npm test` — All 10 Vitest unit & integration tests passing (`decimalCore`, `policyEngine`, `conflictArbiter`, `parityGate`, `auditChain`, `documentParser`, `aiExtractor`, `excelExport`, `docxExport`).
- [x] `npm run build` — Strict TypeScript (`tsc -b`) + Vite production bundle clean (`dist/`).
- [x] Dual Deal Support — **Tonbo Imaging India Limited** (Mainboard 100% OFS) & **Apex Precision Systems Ltd.** (NSE Emerge SME).
- [x] Real File Uploads — Supports `.pdf` (via `pdfjs-dist` canvas + BBox overlay), `.xlsx` (via `exceljs`), `.csv`, and scanned images.

---

## 5-Minute Judge Demo Script (Dec 22 Pitch / Jaipur Finale)

1. **Header & Problem Framing (30s):**
   - Point to the tagline: *"AI Reads & Cites • Code Calculates Unrounded • Policy Governs • Humans Decide."*
   - Show the live KPI strip for **Tonbo Imaging India Limited** (`₹852.18 Cr`, `₹4,009.75 Cr` MCap, `78.83x` P/E, `₹31.50 Cr` Max Bid).
2. **Stage 1–2 DocVault & Adversarial Stress Tests (45s):**
   - Highlight **Zero-LLM Bank Boundary Bypass** on `AU_Bank_CME_Summary_30Sep2026.xlsx` and `STALE_MARKET_DATA (>24h TTL)`.
   - Optionally upload a sample `.pdf` or click **Test Unpriced DRHP** to show `[PENDING_PRICE_BAND]` graceful degradation.
3. **Stage 3 Cited Extraction & XML Sandbox (45s):**
   - Click **Inspect BBox** / **Verify Crop PNG** on `F-012` (*Jansatta* Hindi scan, 82% OCR confidence) or `F-041` (`RHP p.118`).
   - Run **Extract in XML Sandbox** with the built-in prompt injection payload to show `[STRIPPED_PROMPT_INJECTION]` defense.
4. **Stage 4–5 Deterministic Math, Policy & CME Headroom (60s):**
   - Toggle **Floor ₹665** ↔ **Cap ₹700** and watch Post-MCap (`₹3,809.26 Cr` ↔ `₹4,009.75 Cr`), P/E (`74.89x` ↔ `78.83x`), and Stop-Loss update unrounded.
   - Show `Q1 FY27` `-₹17.74 Cr` `NM` guard and `23.65%` Adj. EBITDA margin (`₹18.84 Cr` warranty write-back).
   - In **5. Policy & CME Headroom**, adjust **Proposed Bid (₹ Cr)** above `₹31.50 Cr` to trigger a live Industry Limit breach, and show **Auto-Conclusion Safety Lock**.
5. **Stage 7 Maker-Checker & SHA-256 Tamper Detection (60s):**
   - Resolve `#EXC-014` (`₹8.88` Tier-1 RHP vs `₹8.91` Tier-5 Portal) with rationale → creates overlay `v1.1`.
   - Switch RBAC role to **VP DCM (Checker)** → **Approve & Regenerate v2.0**.
   - Click **Simulate Tamper Test** → **Verify SHA-256 Chain** to demonstrate instant cryptographic tamper detection.
6. **Stage 6 Live Deliverables & Parity Gatekeeper (60s):**
   - Click **Test Hallucination Injection** to watch the Pre-Export Numeric Parity Gatekeeper block `84.95x` and disable `.docx` download.
   - Restore Grounded AI Draft, then download the real **6-tab live-formula `.xlsx`** and **10-section `.docx` IC Note**.
   - Switch top-right toggle to **Apex (SME Mode)** to prove Mainboard ↔ SME reusability (`[N/A — No Anchor Book]`, 5% Market Maker quota).
