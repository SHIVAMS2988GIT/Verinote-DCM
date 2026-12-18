import { useState } from 'react';
import { saveAs } from 'file-saver';
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { computeMasterFormulaRegistry } from '../engine/decimalCore';
import { downloadGroundedIcNoteDocx } from '../engine/docxExport';
import { downloadLiveFormulaWorkbook } from '../engine/excelExport';
import { runNumericParityGatekeeper } from '../engine/parityGate';
import { evaluatePolicyAndCme } from '../engine/policyEngine';
import type { AuditEventRecord, DealPackage, UserRole } from '../types/verinote';

interface Props {
  deal: DealPackage;
  role: UserRole;
  selectedBidPrice: string;
  proposedBidCr: string;
  auditLedger: AuditEventRecord[];
  onLogExportEvent: (artifactName: string) => void;
}

export function StageOutputs({
  deal,
  role,
  selectedBidPrice,
  proposedBidCr,
  auditLedger,
  onLogExportEvent,
}: Props) {
  const [injectHallucination, setInjectHallucination] = useState(false);
  const [busyExport, setBusyExport] = useState<string | null>(null);

  const metrics = computeMasterFormulaRegistry(deal, selectedBidPrice);
  const policyRes = evaluatePolicyAndCme(deal, selectedBidPrice, proposedBidCr);

  // Clone sections and optionally inject a hallucinated number (works in both Mainboard & SME modes)
  const activeSections = deal.ic_sections.map((sec) => {
    if (!injectHallucination || sec.section_number !== 1) return sec;
    return {
      ...sec,
      paragraphs: sec.paragraphs.map((p) => {
        if (p.origin !== 'AI-DRAFTED') return p;
        const replaced = p.text
          .replace('78.83x', '84.95x')
          .replace('₹4,009.75 Cr', '₹4,312.50 Cr');
        return {
          ...p,
          text:
            replaced === p.text
              ? `${p.text} [Simulated LLM Hallucination: 84.95x P/E & ₹4,312.50 Cr MCap]`
              : replaced,
        };
      }),
    };
  });

  const parityResult = runNumericParityGatekeeper(
    deal,
    metrics,
    activeSections,
    selectedBidPrice,
    proposedBidCr,
    policyRes.max_policy_compliant_bid_cr
  );

  const handleExportXlsx = async () => {
    setBusyExport('xlsx');
    try {
      await downloadLiveFormulaWorkbook(deal, selectedBidPrice, proposedBidCr, auditLedger, role);
      onLogExportEvent(`${deal.deal_id}_IPO_Working_LiveFormulas.xlsx`);
    } finally {
      setBusyExport(null);
    }
  };

  const handleExportDocx = async () => {
    if (!parityResult.passed) return;
    setBusyExport('docx');
    try {
      await downloadGroundedIcNoteDocx(deal, activeSections, selectedBidPrice, proposedBidCr);
      onLogExportEvent(`${deal.deal_id}_Grounded_IC_Note.docx`);
    } finally {
      setBusyExport(null);
    }
  };

  const handleExportExceptions = () => {
    const blob = new Blob([JSON.stringify(deal.exceptions, null, 2)], { type: 'application/json' });
    saveAs(blob, `${deal.deal_id}_6Bucket_Exceptions.json`);
    onLogExportEvent(`${deal.deal_id}_6Bucket_Exceptions.json`);
  };

  const handleExportAuditCsv = () => {
    const header = 'event_id,action,actor,role,source_ref,before_value,after_value,reason,timestamp_ist,version,prev_hash,entry_hash';
    const rows = auditLedger.map((e) =>
      [
        e.event_id,
        e.action,
        e.actor,
        e.role,
        `"${e.source_ref.replace(/"/g, '""')}"`,
        `"${e.before_value.replace(/"/g, '""')}"`,
        `"${e.after_value.replace(/"/g, '""')}"`,
        `"${e.reason.replace(/"/g, '""')}"`,
        e.timestamp_ist,
        e.version,
        e.prev_hash,
        e.entry_hash,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    saveAs(blob, `${deal.deal_id}_SHA256_Audit_Ledger.csv`);
    onLogExportEvent(`${deal.deal_id}_SHA256_Audit_Ledger.csv`);
  };

  return (
    <div className="space-y-6">
      {/* Automated Pre-Export Numeric Parity Gatekeeper */}
      <div
        className={`rounded-xl border p-4 shadow-xs ${
          parityResult.passed ? 'border-emerald-300 bg-emerald-50' : 'border-rose-400 bg-rose-50'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {parityResult.passed ? (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            )}
            <div>
              <h3
                className={`text-sm font-bold ${
                  parityResult.passed ? 'text-emerald-900' : 'text-rose-900'
                }`}
              >
                Pre-Export Numeric Parity Gatekeeper:{' '}
                {parityResult.passed
                  ? `PASSED (${parityResult.total_tokens_checked}/${parityResult.total_tokens_checked} AI Tokens Grounded)`
                  : `QUARANTINED (${parityResult.ungrounded_tokens.length} Ungrounded Hallucinated Numbers Blocked)`}
              </h3>
              <p className="mt-1 text-xs text-slate-700">
                Deterministically parses every numeric token inside <code className="rounded bg-white px-1">[AI-DRAFTED]</code>{' '}
                paragraphs and verifies 100% verbatim match against the VerifiedFacts + CalculatedMetrics store (
                {parityResult.whitelist_size} whitelisted tokens).
              </p>
              {!parityResult.passed && (
                <div className="mt-2 space-y-1">
                  {parityResult.ungrounded_tokens.map((m, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-rose-300 bg-white px-3 py-1.5 text-xs text-rose-900"
                    >
                      <strong>Blocked Token:</strong>{' '}
                      <span className="font-mono-num font-bold text-rose-700">{m.token}</span> in{' '}
                      <code>{m.section_name}</code> — &ldquo;...{m.context_snippet}...&rdquo;
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => setInjectHallucination((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              injectHallucination
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'border border-rose-300 bg-white text-rose-800 hover:bg-rose-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {injectHallucination ? 'Restore Grounded AI Draft' : 'Test Hallucination Injection'}
          </button>
        </div>
      </div>

      {/* 4 Live Export Buttons */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          onClick={handleExportXlsx}
          disabled={busyExport === 'xlsx'}
          className="flex items-center gap-3 rounded-xl border border-emerald-300 bg-white p-4 text-left shadow-xs transition hover:border-emerald-500 hover:bg-emerald-50/40"
        >
          <div className="rounded-lg bg-emerald-100 p-2.5 text-emerald-800">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">6-Tab Live IPO Working</div>
            <div className="text-[11px] text-slate-500">.xlsx • Zero hardcoded formulas</div>
          </div>
        </button>

        <button
          onClick={handleExportDocx}
          disabled={!parityResult.passed || busyExport === 'docx'}
          className="flex items-center gap-3 rounded-xl border border-indigo-300 bg-white p-4 text-left shadow-xs transition hover:border-indigo-500 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <div className="rounded-lg bg-indigo-100 p-2.5 text-indigo-800">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">10-Section Grounded IC Note</div>
            <div className="text-[11px] text-slate-500">
              {parityResult.passed ? '.docx • Parity Gate Passed' : 'BLOCKED by Parity Gate'}
            </div>
          </div>
        </button>

        <button
          onClick={handleExportExceptions}
          className="flex items-center gap-3 rounded-xl border border-amber-300 bg-white p-4 text-left shadow-xs transition hover:border-amber-500 hover:bg-amber-50/40"
        >
          <div className="rounded-lg bg-amber-100 p-2.5 text-amber-800">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">6-Bucket Exception Report</div>
            <div className="text-[11px] text-slate-500">.json • Conflicts &amp; rationales</div>
          </div>
        </button>

        <button
          onClick={handleExportAuditCsv}
          className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-4 text-left shadow-xs transition hover:border-slate-500 hover:bg-slate-50"
        >
          <div className="rounded-lg bg-slate-200 p-2.5 text-slate-800">
            <Download className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">SHA-256 Audit Trail</div>
            <div className="text-[11px] text-slate-500">.csv • Cryptographic hash chain</div>
          </div>
        </button>
      </div>

      {/* 10-Section Grounded IC Note Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-amber-700 uppercase">
              AU Small Finance Bank • Debt Capital Markets • Reusable {deal.ipo_type} Template
            </div>
            <h3 className="text-lg font-bold text-[#2E1035]">
              Investment Committee (IC) Note — {deal.company_name}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
              [EXTRACTED]
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              [CALCULATED]
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              [AI-DRAFTED]
            </span>
            <button
              onClick={() => window.print()}
              className="no-print ml-2 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {activeSections.map((sec) => (
            <div key={sec.section_name} className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#2E1035]">{sec.title}</h4>
                <span className="text-[10px] font-medium text-slate-500">
                  Sources: {sec.sources.join(' • ')}
                </span>
              </div>
              <div className="space-y-2">
                {sec.paragraphs.map((p) => (
                  <p key={p.id} className="text-xs leading-relaxed text-slate-800">
                    <span
                      className={`mr-1.5 inline-block rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                        p.origin === 'EXTRACTED'
                          ? 'bg-blue-100 text-blue-800'
                          : p.origin === 'CALCULATED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.badge}
                    </span>
                    {p.text}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Config-Driven Template Adaptation Matrix (Mainboard vs SME) */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800 uppercase">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Config-Driven Template Adaptation Active: {deal.ipo_type} Mode ({deal.exchange_mode})
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded bg-white p-2.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Quotas &amp; Lot</div>
              <div className="mt-1 font-semibold text-slate-800">
                QIB {deal.qib_pct} / NII {deal.nii_pct} / Retail {deal.retail_pct}
              </div>
            </div>
            <div className="rounded bg-white p-2.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Market Maker</div>
              <div className="mt-1 font-semibold text-slate-800">{deal.market_maker_pct}</div>
            </div>
            <div className="rounded bg-white p-2.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Anchor Book</div>
              <div className="mt-1 font-semibold text-slate-800">
                {deal.anchor_investors.length > 0 ? 'Full Anchor Intimation Parsed' : '[N/A — No Anchor Book]'}
              </div>
            </div>
            <div className="rounded bg-white p-2.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">MCap Gate (₹2,000 Cr)</div>
              <div className="mt-1 font-semibold text-slate-800">
                {deal.ipo_type === 'MAINBOARD'
                  ? 'Mainboard Active (PASS)'
                  : deal.sme_waiver_active
                    ? 'SME Policy Waiver Active'
                    : 'Auto-Flagged FAIL until Waiver'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}