export type IpoMode = 'MAINBOARD' | 'SME';
export type UserRole = 'ANALYST_MAKER' | 'VP_CHECKER' | 'INTERNAL_AUDITOR';
export type Criticality = 'CRITICAL' | 'HIGH' | 'NON_CRITICAL';
export type ValidationStatus =
  | 'VERIFIED_CROSS_CHECKED'
  | 'AUTO_VERIFIED'
  | 'PENDING_REVIEWER_ADJUDICATION'
  | 'LOW_CONFIDENCE_CROP'
  | 'ABSTAIN_MISSING'
  | 'REVIEWER_RESOLVED';

export type ExceptionBucket =
  | 'MISSING_FIELDS'
  | 'CONFLICTING_VALUES'
  | 'STALE_MARKET_DATA'
  | 'UNSUPPORTED_CALCS'
  | 'LOW_CONFIDENCE'
  | 'POLICY_BREACHES';

export type ComplianceStatus =
  | 'PASS'
  | 'FAIL'
  | 'CONDITIONAL'
  | 'MANUAL_REVIEW'
  | 'PASS_CAPPED'
  | 'CME_LINKED'
  | 'PASS_ARMED';

export interface DocumentManifestEntry {
  document_id: string;
  file_name: string;
  doc_type: string;
  version_or_date: string;
  source_owner: string;
  confidentiality: 'PUBLIC_FILING' | 'INTERNAL_REDACTED' | 'RESTRICTED_BANK' | 'PUBLIC_LICENSED' | 'INTERNAL_TEMPLATE';
  hierarchy_tier: 1 | 2 | 3 | 4 | 5 | 6;
  tier_label: string;
  sha256_checksum: string;
  ingested_at_ist: string;
  snapshot_retrieved_at_ist: string | null;
  ocr_engine: string;
  page_count: number;
  zero_llm_bypass?: boolean;
  is_stale?: boolean;
  license_verified?: boolean;
  ingestion_control: string;
  object_url?: string;
  mime_type?: string;
  scanned_pages_detected?: number;
  native_pages_detected?: number;
  parsed_summary?: string;
}

export interface ExtractionDomainSummary {
  id: number;
  name: string;
  description: string;
  criticality: Criticality;
  fields_extracted: number;
  fields_total: number;
  status: 'COMPLETE' | 'CONFLICT' | 'PARTIAL' | 'NA_SME';
}

export interface ExtractedFieldRecord {
  field_id: string;
  domain: string;
  field_name: string;
  label: string;
  raw_value: string;
  raw_unit: 'INR_MILLIONS' | 'INR_LAKHS' | 'INR_CRORE' | 'INR' | 'SHARES' | 'PERCENT' | 'TEXT' | 'COUNT' | 'DATE';
  normalized_value: string | null;
  unit: string;
  period: string;
  source_file: string;
  document_id: string;
  source_tier: 1 | 2 | 3 | 4 | 5 | 6;
  page_or_section: string;
  page_number: number;
  bbox: [number, number, number, number];
  verbatim_excerpt: string;
  confidence: number;
  cropped_image_ref: string | null;
  validation_status: ValidationStatus;
  criticality: Criticality;
  bilingual_note?: string;
  masked_for_roles?: UserRole[];
}

export interface ConflictCandidate {
  source_tier: 1 | 2 | 3 | 4 | 5;
  source_label: string;
  file_name: string;
  page_or_section: string;
  value: string;
  numeric_value?: string;
  badge: 'RECOMMENDED' | 'STALE / ROUNDED' | 'DISCREPANCY' | 'OCR_UNCERTAIN';
  bbox?: [number, number, number, number];
}

export interface ExceptionTicket {
  ticket_id: string;
  bucket: ExceptionBucket;
  bucket_label: string;
  field_key: string;
  title: string;
  trigger_condition: string;
  severity_lock: 'CRITICAL / LOCK' | 'MEDIUM / WARN' | 'HIGH / NM TAG' | 'HIGH / CROP PNG' | 'BREACH / WAIVER';
  required_action: string;
  status: 'OPEN' | 'RESOLVED' | 'ACKNOWLEDGED' | 'WAIVER_REQUESTED';
  blocks_auto_conclusion: boolean;
  candidates?: ConflictCandidate[];
  selected_value?: string;
  reviewer_rationale?: string;
  resolved_by?: string;
  resolved_at_ist?: string;
  overlay_version?: string;
  cropped_preview_title?: string;
  cropped_preview_lines?: { label: string; value: string; highlight?: boolean; redacted?: boolean }[];
}

export interface FinancialPeriodRow {
  period: string;
  is_stub: boolean;
  days: number;
  revenue_ops_cr: string;
  ebitda_cr: string;
  non_rec_writeback_cr: string;
  pat_cr: string;
  net_worth_cr: string;
  total_debt_cr: string;
  cash_cr: string;
  receivables_cr: string;
  inventory_cr: string;
  payables_cr: string;
  source_page: string;
}

export interface AnchorInvestorRow {
  investor_name: string;
  category: 'MF' | 'FPI' | 'INSURANCE_AIF' | 'SWF';
  shares: number;
  amount_cr: string;
  allocation_pct: string;
}

export interface CalculatedMetricRecord {
  metric: string;
  label: string;
  result: string;
  display_value: string;
  formula: string;
  excel_formula: string;
  inputs: Record<string, { val: string; src: string }>;
  period: string;
  unit: string;
  exception_status: 'NONE' | 'NM_NEG_DENOM' | 'NM_STUB_GUARD' | 'PENDING_PRICE_BAND';
  computed_unrounded: boolean;
  guard_note?: string;
}

export interface ComplianceTestRecord {
  id: string;
  rule: string;
  policy_clause: string;
  yaml_expr: string;
  threshold: string;
  actual_value: string;
  status: ComplianceStatus;
  policy_version: string;
  reviewer_note: string;
}

export interface CmeLimitRow {
  layer: string;
  key: 'equity_1pct' | 'industry' | 'issuer' | 'annual_ipo' | 'overall_cme';
  approved_limit_label: string;
  approved_limit_cr: string;
  utilized_cr: string;
  utilized_label: string;
  formula_or_cap: string;
  restricted_counterparty?: string;
}

export interface IcNoteSection {
  section_number: number;
  section_name: string;
  title: string;
  verified_facts: string[];
  calculated_facts: string[];
  paragraphs: {
    id: string;
    origin: 'EXTRACTED' | 'CALCULATED' | 'AI-DRAFTED';
    badge: string;
    text: string;
  }[];
  sources: string[];
}

export interface AuditEventRecord {
  event_id: string;
  action: string;
  actor: string;
  role: UserRole;
  source_ref: string;
  before_value: string;
  after_value: string;
  reason: string;
  timestamp_ist: string;
  version: string;
  prev_hash: string;
  entry_hash: string;
}

export interface DealPackage {
  deal_id: string;
  company_name: string;
  ipo_type: IpoMode;
  exchange_mode: string;
  sector: string;
  issue_type: '100% OFS' | 'FRESH_ISSUE' | 'MIXED';
  unpriced_drhp?: boolean;
  offer_price_floor: string;
  offer_price_cap: string;
  face_value: string;
  lot_size: number;
  pre_issue_shares: number;
  fresh_issue_shares: number;
  ofs_shares: number;
  qib_pct: string;
  nii_pct: string;
  retail_pct: string;
  market_maker_pct: string;
  diluted_eps_fy26: string;
  peer_median_pe: string;
  allotment_date: string;
  policy_version: string;
  policy_sha256: string;
  policy_ocr_confirmed: boolean;
  rating_license_verified: boolean;
  sme_waiver_active: boolean;
  top10_customer_pct: string;
  contingent_liabilities_cr: string;
  negative_ocf_periods: number;
  documents: DocumentManifestEntry[];
  domains: ExtractionDomainSummary[];
  extracted_fields: ExtractedFieldRecord[];
  financials: FinancialPeriodRow[];
  anchor_investors: AnchorInvestorRow[];
  cme_limits: CmeLimitRow[];
  exceptions: ExceptionTicket[];
  ic_sections: IcNoteSection[];
}
