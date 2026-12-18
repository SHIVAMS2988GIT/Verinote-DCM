# VeriNote DCM — Neuro-Symbolic IPO Appraisal, Policy Compliance & IC Note Engine

> **"AI Reads & Cites • Code Calculates Unrounded • Policy Governs • Humans Decide"**
>
> **AUreka Hackathon 2026 • Track UC2 (AI-Powered IPO Note & Investment Working Automation)**
> **Submitted by:** Satyam's Team 3 (Satyam Kumar & Shivam Mishra) • Birla Institute of Technology, Mesra

---

## 1. Overview & Neuro-Symbolic AI-to-Code Firewall

**VeriNote DCM** solves IPO appraisal inside AU Small Finance Bank's Debt Capital Markets (DCM) desk without exposing the bank to LLM math hallucination, silent source overrides, or MNPI leakage.

Instead of an end-to-end "chat-with-PDF" wrapper, VeriNote enforces a strict **AI-to-Code Firewall**:
- **Probabilistic Reading & Visual Extraction Zone:** Dual native PDF (`pdfjs-dist`) + scanned bilingual OCR pipeline classifies page density (`< 25 chars` → Scanned OCR), records `[x1, y1, x2, y2]` bounding boxes, auto-detects unit headers (`₹ Millions` / `₹ Lakhs` / `₹ Crores`), and wraps untrusted text inside `<untrusted_rhp_text policy_mutation="FORBIDDEN">` XML sandboxes.
- **Zero-LLM Bank Boundary Bypass:** Restricted **30-Sep-2026 CME** exposure sheets and internal templates bypass LLM endpoints completely.
- **100% Deterministic Code, Policy & Governance Zone:** `Decimal(28)` unrounded math core, Never-Silent 6-Tier Conflict Adjudicator (`rel_tol = 0.0001`), Policy-as-Code YAML evaluator (7 mandatory rules + Auto-Conclusion Safety Lock), Pre-Export Numeric Parity Gatekeeper, and SHA-256 hash-chained Maker-Checker ledger.

---

## 2. Quick Start

### Prerequisites
- **Node.js** `v20+` (verified on `v24.20.0`) & **npm** `v10+`

### Clone, Install, Test, Build & Run
```bash
git clone [https://github.com/SHIVAMS2988GIT/Verinote-DCM.git](https://github.com/SHIVAMS2988GIT/Verinote-DCM.git)
cd Verinote-DCM
npm install
npm test        # Runs full Vitest verification suite (10 test cases)
npm run build   # TypeScript strict check + Vite production bundle
npm run dev     # Launches live prototype at [http://127.0.0.1:5173/](http://127.0.0.1:5173/)
```

---

## 3. Prototype vs. Bank VPC Production Mapping

For zero-latency, offline-resilient live hackathon evaluation, this Phase 4 prototype executes the complete Neuro-Symbolic engine natively in the browser/TypeScript runtime while preserving 1:1 data-contract parity with the Phase 3 AU Bank VPC production blueprint:

| Layer | Phase 4 Live Prototype (Current Repo) | AU Bank VPC Production Target (Phase 3 Blueprint) |
| :--- | :--- | :--- |
| **Parsing & OCR** | `pdfjs-dist` (native text + canvas BBox) + page-density OCR router | Docling + PyMuPDF + PaddleOCR v4 (EN + Devanagari HI) on VPC GPU |
| **Deterministic Math** | `decimal.js` (28-digit unrounded precision, `ROUND_HALF_UP`) | Python `decimal.Decimal(28)` inside FastAPI |
| **Policy & CME Engine** | `js-yaml` Policy-as-Code + direct Zero-LLM CME join | PyYAML + pandas Zero-LLM bank boundary service |
| **Live Deliverables** | `exceljs` (6-tab live-formula `.xlsx`) & `docx` (10-sec `.docx`) | `openpyxl` + `python-docx` with identical formula & tag parity |
| **Immutable Audit** | WebCrypto SHA-256 hash-chained ledger + `localStorage` state | 7-table WORM PostgreSQL + `pgvector` + AD SSO RBAC |

---

## 4. Core Architecture & 8 Interactive Modules

| Module | File(s) | Key Capabilities |
| :--- | :--- | :--- |
| **1–2. DocVault & Snapshots** | `src/components/StageIngestion.tsx`, `src/engine/documentParser.ts` | Live PDF/XLSX/CSV/Image ingestion, real full-file SHA-256 checksums, page density classifier (`<25 chars`), Zero-LLM CME bypass badge, `>24h` `STALE_MARKET_DATA` TTL alerts, & Section 10.3 adversarial stress tests. |
| **3. Cited Extraction & BBox** | `src/components/StageExtraction.tsx`, `src/components/DocProofModal.tsx`, `src/engine/aiExtractor.ts` | 8 mandatory domains matrix, XML prompt-injection sandbox (optional BYOK Gemini or deterministic offline mode), & Click-to-Verify split-screen PDF canvas / BBox proof viewer. |
| **4. Decimal(28) & Anchor** | `src/components/StageAnalytics.tsx`, `src/engine/decimalCore.ts` | 28-digit `Decimal` unrounded calculations (Floor ₹665 / Cap ₹700 / Custom price), `₹18.84 Cr` warranty write-back Adjusted EBITDA (`23.65%`), Q1 FY27 loss stub `NM` & `1,454d` WC guards, `UNPRICED_DRHP` `[PENDING_PRICE_BAND]` guard, Anchor 100% sum check (`₹255.36 Cr`), HHI & 30d/90d lock-in dates. |
| **5. Policy & CME Headroom** | `src/components/StagePolicyCme.tsx`, `src/engine/policyEngine.ts` | 7 mandatory Policy-as-Code YAML rules (`POL-01`–`POL-07`), Auto-Conclusion Safety Lock (`MANUAL_REVIEW`), live 30-Sep-2026 CME headroom & binding constraint finder (`Max_Policy_Compliant_Bid = MIN(...) = ₹31.50 Cr`). |
| **6. IC Note & Live Exports** | `src/components/StageOutputs.tsx`, `src/engine/excelExport.ts`, `src/engine/docxExport.ts`, `src/engine/parityGate.ts` | Real **6-tab live-formula `.xlsx`** (`exceljs`), real **10-section grounded `.docx`** (`docx`) with `[EXTRACTED]`/`[CALCULATED]`/`[AI-DRAFTED]` tags & blank Section 10 decision checkboxes, Pre-Export Numeric Parity Gatekeeper (with live Hallucination Injection test), `.json` Exceptions, & `.csv` SHA-256 Audit Ledger. |
| **7. Maker-Checker & Audit** | `src/components/StageWorkbench.tsx`, `src/engine/conflictArbiter.ts`, `src/engine/auditChain.ts` | Never-Silent 6-Tier Conflict Adjudicator (`#EXC-014`: ₹8.88 vs ₹8.91), non-destructive overlays (`v1.0 → v1.1 → v2.0`), RBAC role masking (`Maker` / `Checker` / `Auditor`), & SHA-256 hash-chain verifier + tamper simulator. |
| **8. Rubric & 7-Table DB** | `src/components/StageRubricBenchmark.tsx` | Live AU Bank evaluation rubric scorecard (100% total weight), interactive `adjudicateField()` dry-run, & 7-table immutable PostgreSQL schema inspector + DDL. |
| **Mainboard ↔ SME Reusability** | `src/data/deals.ts` | 1-click toggle between **Tonbo Imaging India Ltd.** (Mainboard 100% OFS) and **Apex Precision Systems Ltd.** (NSE Emerge SME with 5% Market Maker quota, `[N/A — No Anchor Book]`, & SME Policy Waiver toggle). |

---

## 5. Reference Case Verification (Tonbo Imaging India Limited)

- **Issue Size (100% OFS):** `₹852.18 Cr` (`1.217 Cr` shares, `₹0` fresh proceeds entering company)
- **Price Band (FV ₹2):** `₹665 – ₹700` (Lot size: `21` shares = `₹14,700`)
- **Post-Issue MCap:** `₹4,009.75 Cr` at `₹700` (`₹3,809.26 Cr` at `₹665`)
- **FY26 Diluted P/E:** `78.83x` (`700 / 8.88 = 78.828829`, resolved via Tier-1 RHP p.118 over Tier-5 `₹8.91`)
- **Q1 FY27 (3M Stub) Guard:** `-₹17.74 Cr` PAT → `P/E = NM`; `1,454d` stub WC flagged non-comparable vs `517d` FY26
- **Quality of Earnings:** FY26 Reported EBITDA `₹104.60 Cr` (`28.9%`) includes `₹18.84 Cr` warranty write-back → Adj. EBITDA Margin `23.65%`
- **Anchor Book:** `₹255.36 Cr` (`100.00%` reconciled), 50% 30-day (`2026-11-18`) & 50% 90-day (`2027-01-17`) lock-in
- **Binding CME Limit:** `2. Industry / Group Limit` (`₹50.00 Cr − ₹18.50 Cr = ₹31.50 Cr` Max Policy-Compliant Bid)