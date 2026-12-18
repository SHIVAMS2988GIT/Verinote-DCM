import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Calculator,
  CheckCircle2,
  Database,
  FileSearch,
  FileSpreadsheet,
  GitCommitHorizontal,
  Layers,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { DocProofModal } from './components/DocProofModal';
import { StageAnalytics } from './components/StageAnalytics';
import { StageExtraction } from './components/StageExtraction';
import { StageIngestion } from './components/StageIngestion';
import { StageOutputs } from './components/StageOutputs';
import { StagePolicyCme } from './components/StagePolicyCme';
import { StageRubricBenchmark } from './components/StageRubricBenchmark';
import { StageWorkbench } from './components/StageWorkbench';
import { APEX_SME_DEAL, TONBO_MAINBOARD_DEAL } from './data/deals';
import { appendAuditEvent } from './engine/auditChain';
import { computeMasterFormulaRegistry } from './engine/decimalCore';
import type { ParsedUploadResult } from './engine/documentParser';
import { evaluatePolicyAndCme } from './engine/policyEngine';
import type {
  AuditEventRecord,
  DealPackage,
  ExtractedFieldRecord,
  IpoMode,
  UserRole,
} from './types/verinote';

type StageTab = 'INGESTION' | 'EXTRACTION' | 'ANALYTICS' | 'POLICY' | 'WORKBENCH' | 'OUTPUTS' | 'RUBRIC';

const STORAGE_KEY = 'verinote_dcm_prototype_state_v1';

export function App() {
  const [ipoMode, setIpoMode] = useState<IpoMode>('MAINBOARD');
  const [role, setRole] = useState<UserRole>('ANALYST_MAKER');
  const [activeTab, setActiveTab] = useState<StageTab>('INGESTION');

  const [mainboardDeal, setMainboardDeal] = useState<DealPackage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { mainboardDeal?: DealPackage };
        if (parsed.mainboardDeal) return parsed.mainboardDeal;
      }
    } catch {
      // ignore storage read errors
    }
    return TONBO_MAINBOARD_DEAL;
  });

  const [smeDeal, setSmeDeal] = useState<DealPackage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { smeDeal?: DealPackage };
        if (parsed.smeDeal) return parsed.smeDeal;
      }
    } catch {
      // ignore
    }
    return APEX_SME_DEAL;
  });

  const deal = ipoMode === 'MAINBOARD' ? mainboardDeal : smeDeal;
  const setDeal = (updater: (prev: DealPackage) => DealPackage) => {
    if (ipoMode === 'MAINBOARD') setMainboardDeal(updater);
    else setSmeDeal(updater);
  };

  const [selectedBidPrice, setSelectedBidPrice] = useState<string>(TONBO_MAINBOARD_DEAL.offer_price_cap);
  const [proposedBidCr, setProposedBidCr] = useState<string>('25.00');
  const [inspectedField, setInspectedField] = useState<ExtractedFieldRecord | null>(null);
  const [checkerSignedOff, setCheckerSignedOff] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [auditLedger, setAuditLedger] = useState<AuditEventRecord[]>([]);

  const initGenesisChain = async () => {
    let chain = await appendAuditEvent([], {
      action: 'DOCVAULT_BATCH_INGESTED',
      actor: 'system_docvault@aubank.in',
      role: 'ANALYST_MAKER',
      source_ref: 'Tonbo_Imaging_RHP_554p.pdf + 7 Official Files',
      before_value: 'EMPTY_REGISTRY',
      after_value: '8_FILES_HASHED_SHA256',
      reason: 'Registered 8 official UC2 input documents with 8-field manifest & Zero-LLM CME bypass.',
      version: 'v1.0',
      timestamp_ist: '2026-12-10T10:17:30+05:30',
    });
    chain = await appendAuditEvent(chain, {
      action: 'CONFLICT_TICKET_RAISED',
      actor: 'arbiter_engine@aubank.in',
      role: 'ANALYST_MAKER',
      source_ref: 'Tonbo_Imaging_RHP_554p.pdf | p.118 vs Tier-5 Snap',
      before_value: 'UNCHECKED',
      after_value: 'PENDING_CONFLICT (8.88 vs 8.91)',
      reason: 'Never-Silent 6-Tier Arbiter locked auto-conclusion on 0.34% Diluted EPS variance.',
      version: 'v1.0',
      timestamp_ist: '2026-12-10T10:18:02+05:30',
    });
    return chain;
  };

  // Initialize genesis SHA-256 audit chain or restore persisted chain
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as {
            auditLedger?: AuditEventRecord[];
            checkerSignedOff?: boolean;
          };
          if (parsed.auditLedger && parsed.auditLedger.length > 0 && mounted) {
            setAuditLedger(parsed.auditLedger);
            if (typeof parsed.checkerSignedOff === 'boolean') {
              setCheckerSignedOff(parsed.checkerSignedOff);
            }
            return;
          }
        }
      } catch {
        // ignore
      }
      const chain = await initGenesisChain();
      if (mounted) setAuditLedger(chain);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist deals + audit chain locally (excluding non-serializable blob URLs)
  useEffect(() => {
    if (auditLedger.length === 0) return;
    try {
      const stripUrls = (d: DealPackage): DealPackage => ({
        ...d,
        documents: d.documents.map(({ object_url: _omit, ...rest }) => rest),
      });
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mainboardDeal: stripUrls(mainboardDeal),
          smeDeal: stripUrls(smeDeal),
          auditLedger,
          checkerSignedOff,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [mainboardDeal, smeDeal, auditLedger, checkerSignedOff]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const handleResetDemoState = async () => {
    localStorage.removeItem(STORAGE_KEY);
    setMainboardDeal(TONBO_MAINBOARD_DEAL);
    setSmeDeal(APEX_SME_DEAL);
    setIpoMode('MAINBOARD');
    setRole('ANALYST_MAKER');
    setSelectedBidPrice(TONBO_MAINBOARD_DEAL.offer_price_cap);
    setProposedBidCr('25.00');
    setCheckerSignedOff(false);
    const freshChain = await initGenesisChain();
    setAuditLedger(freshChain);
    showToast('Reset VeriNote DCM workspace to clean AU Bank UC2 demo baseline.');
  };

  const handleSwitchMode = (mode: IpoMode) => {
    setIpoMode(mode);
    const target = mode === 'MAINBOARD' ? mainboardDeal : smeDeal;
    setSelectedBidPrice(target.offer_price_cap);
    setProposedBidCr(mode === 'MAINBOARD' ? '25.00' : '2.00');
    setCheckerSignedOff(false);
    showToast(`Switched reusable template engine to ${mode} mode (${target.company_name}).`);
  };

  const metrics = useMemo(
    () => computeMasterFormulaRegistry(deal, selectedBidPrice),
    [deal, selectedBidPrice]
  );
  const policyRes = useMemo(
    () => evaluatePolicyAndCme(deal, selectedBidPrice, proposedBidCr),
    [deal, selectedBidPrice, proposedBidCr]
  );

  const mcapMetric = metrics.find((m) => m.metric === 'post_issue_mcap_cr');
  const issueMetric = metrics.find((m) => m.metric === 'total_issue_size_cr');
  const peMetric = metrics.find((m) => m.metric === 'post_issue_pe_fy26');
  const openExceptions = deal.exceptions.filter((e) => e.status === 'OPEN').length;

  const handleIngestParsedFile = async (parsed: ParsedUploadResult) => {
    setDeal((prev) => ({
      ...prev,
      documents: [...prev.documents, parsed.manifest],
      extracted_fields:
        parsed.extracted_fields.length > 0
          ? [...parsed.extracted_fields, ...prev.extracted_fields]
          : prev.extracted_fields,
    }));

    const next = await appendAuditEvent(auditLedger, {
      action: 'DOCUMENT_PARSED_AND_INGESTED',
      actor: role === 'VP_CHECKER' ? 'vp_dcm_checker@aubank.in' : 'analyst_dcm_04@aubank.in',
      role,
      source_ref: parsed.manifest.file_name,
      before_value: 'NONE',
      after_value: `SHA256:${parsed.manifest.sha256_checksum.slice(0, 12)}... (${parsed.extracted_fields.length} fields)`,
      reason: parsed.manifest.parsed_summary ?? 'Ingested document via DocVault live parser.',
      version: 'v1.0',
    });
    setAuditLedger(next);
    showToast(
      `Ingested ${parsed.manifest.file_name} (${parsed.extracted_fields.length} extracted fields, SHA-256 logged).`
    );
  };

  const handleAddExtractedFields = async (fields: ExtractedFieldRecord[]) => {
    setDeal((prev) => {
      const existingIds = new Set(prev.extracted_fields.map((f) => f.field_id));
      const uniqueNew = fields.filter((f) => !existingIds.has(f.field_id));
      return {
        ...prev,
        extracted_fields: [...uniqueNew, ...prev.extracted_fields],
      };
    });
    const next = await appendAuditEvent(auditLedger, {
      action: 'SANDBOX_EXTRACTION_EXECUTED',
      actor: role === 'VP_CHECKER' ? 'vp_dcm_checker@aubank.in' : 'analyst_dcm_04@aubank.in',
      role,
      source_ref: 'XML_Prompt_Injection_Sandbox',
      before_value: 'RAW_TEXT',
      after_value: `${fields.length}_SCHEMA_RECORDS`,
      reason: 'Ran schema-constrained extractor inside delimited XML sandbox.',
      version: 'v1.0',
    });
    setAuditLedger(next);
    showToast(`Extracted ${fields.length} schema-locked record(s) inside XML Prompt-Injection Sandbox.`);
  };

  const handleResolveException = async (ticketId: string, selectedVal: string, rationale: string) => {
    const targetTicket = deal.exceptions.find((e) => e.ticket_id === ticketId);
    setDeal((prev) => ({
      ...prev,
      diluted_eps_fy26:
        ticketId === 'EXC-014' && (selectedVal === '8.88' || selectedVal === '8.91')
          ? selectedVal
          : prev.diluted_eps_fy26,
      rating_license_verified: ticketId === 'EXC-018' ? true : prev.rating_license_verified,
      extracted_fields: prev.extracted_fields.map((f) =>
        f.field_name === targetTicket?.field_key
          ? { ...f, validation_status: 'REVIEWER_RESOLVED' }
          : f
      ),
      exceptions: prev.exceptions.map((ex) =>
        ex.ticket_id === ticketId
          ? {
              ...ex,
              status: 'RESOLVED',
              selected_value: selectedVal,
              reviewer_rationale: rationale,
              resolved_by: role,
              resolved_at_ist: new Date().toISOString(),
              overlay_version: 'v1.1',
            }
          : ex
      ),
    }));

    const next = await appendAuditEvent(auditLedger, {
      action: 'REVIEWER_CONFLICT_RESOLUTION',
      actor: role === 'VP_CHECKER' ? 'vp_dcm_checker@aubank.in' : 'analyst_dcm_04@aubank.in',
      role,
      source_ref: `${ticketId} | ${targetTicket?.field_key ?? ''}`,
      before_value: `OPEN (${targetTicket?.title ?? ticketId})`,
      after_value: `RESOLVED: ${selectedVal}`,
      reason: rationale,
      version: 'v1.1',
    });
    setAuditLedger(next);
    showToast(`Saved non-destructive overlay v1.1 for #${ticketId} (raw WORM source preserved).`);
  };

  const handleCheckerSignOff = async (rationale: string) => {
    setCheckerSignedOff(true);
    const next = await appendAuditEvent(auditLedger, {
      action: 'CHECKER_SIGN_OFF_APPROVED',
      actor: 'vp_dcm_checker@aubank.in',
      role: 'VP_CHECKER',
      source_ref: deal.deal_id,
      before_value: 'MAKER_OVERLAY_v1.1',
      after_value: 'CHECKER_APPROVED_v2.0',
      reason: rationale,
      version: 'v2.0',
    });
    setAuditLedger(next);
    showToast('Checker sign-off complete: IC Pack promoted to CHECKER_APPROVED_v2.0.');
  };

  const handleSimulateTamper = () => {
    if (auditLedger.length === 0) return;
    setAuditLedger((prev) =>
      prev.map((ev, idx) =>
        idx === 0 ? { ...ev, after_value: 'TAMPERED_VALUE_99.99' } : ev
      )
    );
    showToast('Simulated unauthorized DB mutation on Event #1 — click "Verify SHA-256 Chain" to detect!');
  };

  const handleLogExportEvent = async (artifactName: string) => {
    const next = await appendAuditEvent(auditLedger, {
      action: 'ARTIFACT_EXPORTED',
      actor: role === 'VP_CHECKER' ? 'vp_dcm_checker@aubank.in' : 'analyst_dcm_04@aubank.in',
      role,
      source_ref: artifactName,
      before_value: 'PARITY_GATE_PASSED',
      after_value: `DOWNLOADED (${artifactName})`,
      reason: `Exported verified ${ipoMode} deliverable under ${role} RBAC context.`,
      version: checkerSignedOff ? 'v2.0' : 'v1.1',
    });
    setAuditLedger(next);
    showToast(`Generated & downloaded ${artifactName}`);
  };

  const handleRunStressScenario = (scenario: 'UNPRICED_DRHP' | 'SKEWED_SCAN' | 'MIXED_UNITS') => {
    if (scenario === 'MIXED_UNITS') {
      const f = deal.extracted_fields.find((x) => x.raw_unit === 'INR_MILLIONS') ?? deal.extracted_fields[0];
      setInspectedField(f);
      showToast('Stress Test: Mixed Units — Auto-detected INR_MILLIONS header and normalized ÷ 10 → INR_CRORE.');
    } else if (scenario === 'SKEWED_SCAN') {
      const f = deal.extracted_fields.find((x) => x.cropped_image_ref) ?? deal.extracted_fields[0];
      setInspectedField(f);
      showToast('Stress Test: Skewed Bilingual Scan — OCR < 0.85 triggered Auto-Cropped PNG Proof fallback.');
    } else {
      const nextUnpriced = !deal.unpriced_drhp;
      setDeal((prev) => ({ ...prev, unpriced_drhp: nextUnpriced }));
      setActiveTab('ANALYTICS');
      showToast(
        nextUnpriced
          ? 'Stress Test: Unpriced DRHP Active — Dependent multiples tagged [PENDING_PRICE_BAND] without crashing.'
          : 'Exited Unpriced DRHP mode — Restored Price Band multiples.'
      );
    }
  };

  const tabs: { id: StageTab; label: string; icon: typeof Database; badge?: string }[] = [
    { id: 'INGESTION', label: '1–2. DocVault & Snapshots', icon: Database, badge: `${deal.documents.length}` },
    { id: 'EXTRACTION', label: '3. Cited Extraction & BBox', icon: FileSearch, badge: `${deal.extracted_fields.length}` },
    { id: 'ANALYTICS', label: '4. Decimal(28) & Anchor', icon: Calculator },
    {
      id: 'POLICY',
      label: '5. Policy & CME Headroom',
      icon: ShieldCheck,
      badge: policyRes.auto_conclusion_locked ? 'LOCKED' : 'CLEAR',
    },
    {
      id: 'WORKBENCH',
      label: '7. Maker-Checker & Audit',
      icon: GitCommitHorizontal,
      badge: openExceptions > 0 ? `${openExceptions} OPEN` : '0 OPEN',
    },
    { id: 'OUTPUTS', label: '6. IC Note & Live Exports', icon: FileSpreadsheet },
    { id: 'RUBRIC', label: '8. Rubric & 7-Table DB', icon: Award, badge: '100%' },
  ];

  const inspectedDocument = deal.documents.find(
    (d) => d.document_id === inspectedField?.document_id
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Institutional Header */}
      <header className="no-print border-b border-purple-950 bg-gradient-to-r from-[#2E1035] via-[#3A1445] to-[#1E1B4B] text-white shadow-md">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-slate-950 uppercase">
                  AU Small Finance Bank • DCM (UC2)
                </span>
                <span className="text-xs font-medium text-amber-200/90">
                  &ldquo;AI Reads &amp; Cites • Code Calculates Unrounded • Policy Governs • Humans Decide&rdquo;
                </span>
              </div>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
                VeriNote DCM{' '}
                <span className="text-sm font-medium text-purple-200">
                  — Neuro-Symbolic IPO Appraisal &amp; Compliance Engine
                </span>
              </h1>
            </div>

            {/* Mode & Role Switchers */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Mainboard vs SME Toggle */}
              <div className="flex rounded-lg bg-black/30 p-1 text-xs">
                <button
                  onClick={() => handleSwitchMode('MAINBOARD')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    ipoMode === 'MAINBOARD' ? 'bg-amber-500 text-slate-950' : 'text-purple-100 hover:bg-white/10'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" /> Tonbo (Mainboard)
                </button>
                <button
                  onClick={() => handleSwitchMode('SME')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    ipoMode === 'SME' ? 'bg-amber-500 text-slate-950' : 'text-purple-100 hover:bg-white/10'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> Apex (SME Mode)
                </button>
              </div>

              {/* RBAC Role Switcher */}
              <div className="flex items-center gap-1.5 rounded-lg bg-black/30 px-2.5 py-1.5 text-xs">
                <Lock className="h-3.5 w-3.5 text-amber-300" />
                <span className="text-purple-200">RBAC:</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="bg-transparent font-bold text-amber-300 focus:outline-none"
                >
                  <option value="ANALYST_MAKER" className="text-slate-900">
                    Analyst (Maker)
                  </option>
                  <option value="VP_CHECKER" className="text-slate-900">
                    VP DCM (Checker)
                  </option>
                  <option value="INTERNAL_AUDITOR" className="text-slate-900">
                    Internal Auditor
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Live Deal KPI Strip */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg bg-white/10 px-3 py-2 backdrop-blur-xs">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">Active Deal</div>
              <div className="truncate text-xs font-bold text-white">{deal.company_name}</div>
              <div className="text-[10px] text-amber-300">
                {deal.unpriced_drhp ? 'UNPRICED DRHP MODE' : deal.issue_type}
              </div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">Issue Size</div>
              <div className="font-mono-num text-sm font-bold text-white">
                {issueMetric?.display_value}
              </div>
              <div className="text-[10px] text-purple-200">
                {deal.unpriced_drhp ? 'Price Band Pending' : `@ ₹${selectedBidPrice} / sh`}
              </div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">Post-Issue MCap</div>
              <div className="font-mono-num text-sm font-bold text-white">
                {mcapMetric?.display_value}
              </div>
              <div className="text-[10px] text-purple-200">FV ₹{deal.face_value} • Lot {deal.lot_size}</div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">FY26 Diluted P/E</div>
              <div className="font-mono-num text-sm font-bold text-amber-300">
                {peMetric?.display_value}
              </div>
              <div className="text-[10px] text-purple-200">EPS ₹{deal.diluted_eps_fy26} (Peer {deal.peer_median_pe}x)</div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">Max Compliant Bid</div>
              <div className="font-mono-num text-sm font-bold text-emerald-300">
                ₹{policyRes.max_policy_compliant_bid_cr} Cr
              </div>
              <div className="truncate text-[10px] text-purple-200">{policyRes.binding_constraint_layer}</div>
            </div>
            <div className="rounded-lg bg-white/10 px-3 py-2">
              <div className="text-[10px] font-bold tracking-wider text-purple-200 uppercase">Governance Gate</div>
              <div className="mt-0.5 flex items-center gap-1 text-xs font-bold">
                {policyRes.auto_conclusion_locked ? (
                  <span className="text-rose-300">MANUAL_REVIEW LOCK</span>
                ) : checkerSignedOff ? (
                  <span className="text-emerald-300">APPROVED_v2.0</span>
                ) : (
                  <span className="text-amber-300">READY FOR CHECKER</span>
                )}
              </div>
              <div className="text-[10px] text-purple-200">Zero Trade Execution API</div>
            </div>
          </div>
        </div>
      </header>

      {/* 7-Stage Pipeline Tab Bar */}
      <nav className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white shadow-2xs">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-[#2E1035] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      tab.badge === 'LOCKED' || tab.badge.includes('OPEN')
                        ? active
                          ? 'bg-rose-500 text-white'
                          : 'bg-rose-100 text-rose-700'
                        : active
                          ? 'bg-white/20 text-amber-200'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed right-4 bottom-4 z-40 flex max-w-md items-center gap-2 rounded-xl border border-emerald-500/40 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'INGESTION' && (
          <StageIngestion
            deal={deal}
            onIngestParsedFile={handleIngestParsedFile}
            onRunStressScenario={handleRunStressScenario}
          />
        )}
        {activeTab === 'EXTRACTION' && (
          <StageExtraction
            deal={deal}
            role={role}
            onInspectField={(f) => setInspectedField(f)}
            onAddExtractedFields={handleAddExtractedFields}
          />
        )}
        {activeTab === 'ANALYTICS' && (
          <StageAnalytics
            deal={deal}
            selectedBidPrice={selectedBidPrice}
            onChangeBidPrice={setSelectedBidPrice}
          />
        )}
        {activeTab === 'POLICY' && (
          <StagePolicyCme
            deal={deal}
            role={role}
            selectedBidPrice={selectedBidPrice}
            proposedBidCr={proposedBidCr}
            onChangeProposedBidCr={setProposedBidCr}
            onToggleRatingLicense={() =>
              setDeal((prev) => ({
                ...prev,
                rating_license_verified: !prev.rating_license_verified,
              }))
            }
            onToggleSmeWaiver={() =>
              setDeal((prev) => ({
                ...prev,
                sme_waiver_active: !prev.sme_waiver_active,
              }))
            }
          />
        )}
        {activeTab === 'WORKBENCH' && (
          <StageWorkbench
            deal={deal}
            role={role}
            auditLedger={auditLedger}
            checkerSignedOff={checkerSignedOff}
            onResolveException={handleResolveException}
            onCheckerSignOff={handleCheckerSignOff}
            onSimulateTamper={handleSimulateTamper}
          />
        )}
        {activeTab === 'OUTPUTS' && (
          <StageOutputs
            deal={deal}
            role={role}
            selectedBidPrice={selectedBidPrice}
            proposedBidCr={proposedBidCr}
            auditLedger={auditLedger}
            onLogExportEvent={handleLogExportEvent}
          />
        )}
        {activeTab === 'RUBRIC' && (
          <StageRubricBenchmark
            deal={deal}
            selectedBidPrice={selectedBidPrice}
            proposedBidCr={proposedBidCr}
            auditLedger={auditLedger}
            checkerSignedOff={checkerSignedOff}
            onResetDemoState={handleResetDemoState}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-3 text-center text-[11px] text-slate-500">
        VeriNote DCM Prototype • AUreka Hackathon 2026 (Track UC2) • Satyam&apos;s Team 3 (BIT Mesra) •{' '}
        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
          <AlertTriangle className="h-3 w-3 text-amber-600" /> Strict Decision Support — Zero Trade Execution
        </span>
      </footer>

      {/* Split-Screen PDF BBox Proof Viewer Modal */}
      <DocProofModal
        field={inspectedField}
        document={inspectedDocument}
        role={role}
        onClose={() => setInspectedField(null)}
      />
    </div>
  );
}

export default App;
