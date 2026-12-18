import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitCommitHorizontal,
  Link2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { verifyAuditChain } from '../engine/auditChain';
import type { AuditEventRecord, DealPackage, ExceptionTicket, UserRole } from '../types/verinote';

interface Props {
  deal: DealPackage;
  role: UserRole;
  auditLedger: AuditEventRecord[];
  checkerSignedOff: boolean;
  onResolveException: (ticketId: string, selectedVal: string, rationale: string) => void;
  onCheckerSignOff: (rationale: string) => void;
  onSimulateTamper: () => void;
}

export function StageWorkbench({
  deal,
  role,
  auditLedger,
  checkerSignedOff,
  onResolveException,
  onCheckerSignOff,
  onSimulateTamper,
}: Props) {
  const [selectedValues, setSelectedValues] = useState<Record<string, string>>({});
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [checkerNote, setCheckerNote] = useState(
    'Verified Tier-1 RHP p.118 diluted EPS (₹8.88), bilingual price band scan, and 30-Sep-2026 CME headroom.'
  );
  const [chainCheck, setChainCheck] = useState<{ valid: boolean; brokenAtIndex: number | null } | null>(null);

  const openCritical = deal.exceptions.filter((e) => e.status === 'OPEN' && e.blocks_auto_conclusion);

  const handleVerifyChain = async () => {
    const res = await verifyAuditChain(auditLedger);
    setChainCheck(res);
  };

  const renderExceptionCard = (ex: ExceptionTicket) => {
    const chosen = selectedValues[ex.ticket_id] ?? ex.candidates?.[0]?.numeric_value ?? 'CONFIRMED';
    const rationale = rationales[ex.ticket_id] ?? '';

    return (
      <div
        key={ex.ticket_id}
        className={`rounded-xl border p-4 shadow-xs ${
          ex.status === 'RESOLVED' || ex.status === 'ACKNOWLEDGED'
            ? 'border-emerald-200 bg-emerald-50/40'
            : ex.blocks_auto_conclusion
              ? 'border-rose-300 bg-white'
              : 'border-amber-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                #{ex.ticket_id}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                {ex.bucket_label}
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  ex.severity_lock.includes('CRITICAL') || ex.severity_lock.includes('BREACH')
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {ex.severity_lock}
              </span>
            </div>
            <h4 className="mt-1.5 text-sm font-bold text-slate-900">{ex.title}</h4>
            <p className="mt-0.5 text-xs text-slate-600">{ex.trigger_condition}</p>
          </div>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              ex.status === 'RESOLVED' || ex.status === 'ACKNOWLEDGED'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-rose-100 text-rose-800'
            }`}
          >
            {ex.status} {ex.overlay_version ? `(${ex.overlay_version})` : ''}
          </span>
        </div>

        {/* Conflict Candidates (6-Tier Hierarchy) */}
        {ex.candidates && ex.candidates.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ex.candidates.map((c) => {
              const valKey = c.numeric_value ?? c.value;
              const isSelected = chosen === valKey;
              return (
                <button
                  key={c.source_label}
                  disabled={ex.status === 'RESOLVED'}
                  onClick={() => setSelectedValues({ ...selectedValues, [ex.ticket_id]: valKey })}
                  className={`rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{c.source_label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        c.badge === 'RECOMMENDED'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {c.badge}
                    </span>
                  </div>
                  <div className="mt-1 font-mono-num text-base font-bold text-slate-900">{c.value}</div>
                  <div className="text-[11px] text-slate-500">
                    {c.file_name} • {c.page_or_section}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Cropped PNG Proof Preview for Low Confidence / Redacted Policy */}
        {ex.cropped_preview_lines && (
          <div className="mt-3 rounded-lg border border-slate-300 bg-slate-900 p-3 text-xs text-slate-100">
            <div className="mb-2 text-[11px] font-bold text-amber-300">{ex.cropped_preview_title}</div>
            <div className="space-y-1.5">
              {ex.cropped_preview_lines.map((line) => (
                <div
                  key={line.label}
                  className={`flex items-center justify-between rounded px-2.5 py-1.5 ${
                    line.redacted
                      ? 'bg-slate-800 text-slate-400'
                      : line.highlight
                        ? 'border border-amber-500/60 bg-amber-950/60 text-amber-100'
                        : 'bg-slate-800/80 text-slate-200'
                  }`}
                >
                  <span>{line.label}</span>
                  <span className="font-mono-num font-bold">{line.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mandatory Rationale + Non-Destructive Overlay Action */}
        {ex.status === 'OPEN' ? (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
            <input
              type="text"
              placeholder="Mandatory Reviewer Rationale (e.g., Retained Tier-1 RHP p.118; portal missed ESOP dilution)..."
              value={rationale}
              onChange={(e) => setRationales({ ...rationales, [ex.ticket_id]: e.target.value })}
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#2E1035] focus:outline-none"
            />
            <button
              disabled={rationale.trim().length < 5}
              onClick={() => onResolveException(ex.ticket_id, chosen, rationale.trim())}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2E1035] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#43194d] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <GitCommitHorizontal className="h-4 w-4 text-amber-300" />
              Save Non-Destructive Overlay (v1.1)
            </button>
          </div>
        ) : (
          <div className="mt-3 rounded-lg bg-emerald-100/70 px-3 py-2 text-xs text-emerald-900">
            <strong>Resolution ({ex.overlay_version ?? 'Logged'}):</strong>{' '}
            {ex.selected_value ? `Selected ${ex.selected_value} — ` : ''}
            {ex.reviewer_rationale ?? ex.required_action}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Maker-Checker Governance Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#2E1035] uppercase">
            <UserCheck className="h-4 w-4" /> Maker-Checker Workbench &amp; Non-Destructive Overlay State
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
              Raw Source WORM: UNMODIFIED (v1.0)
            </span>
            <span>→</span>
            <span
              className={`rounded px-2 py-0.5 font-semibold ${
                openCritical.length === 0
                  ? 'bg-indigo-100 text-indigo-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              Maker Overlay (v1.1)
            </span>
            <span>→</span>
            <span
              className={`rounded px-2 py-0.5 font-semibold ${
                checkerSignedOff ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {checkerSignedOff ? 'CHECKER_APPROVED_v2.0' : 'CHECKER_PENDING'}
            </span>
          </div>
        </div>

        {/* Checker Sign-Off Gate */}
        <div className="flex flex-wrap items-center gap-2">
          {role !== 'VP_CHECKER' ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Switch top-right Role to <strong>VP DCM (Checker)</strong> to sign off v2.0
            </span>
          ) : checkerSignedOff ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Checker Approved &amp; Regenerated (v2.0)
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={checkerNote}
                onChange={(e) => setCheckerNote(e.target.value)}
                className="w-64 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                disabled={openCritical.length > 0}
                onClick={() => onCheckerSignOff(checkerNote)}
                className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Approve &amp; Regenerate v2.0
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 6-Bucket Exception Queue */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800">
          Never-Silent 6-Tier Conflict Adjudicator &amp; 6-Bucket Exception Report ({deal.exceptions.length} Tickets)
        </h3>
        <div className="grid grid-cols-1 gap-4">{deal.exceptions.map(renderExceptionCard)}</div>
      </div>

      {/* Chained SHA-256 Immutable Audit Ledger */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold">
              Append-Only SHA-256 Hash-Chained Audit Ledger ({auditLedger.length} Events)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {chainCheck && (
              <span
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-bold ${
                  chainCheck.valid ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                {chainCheck.valid ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> Chain Valid (0 Tampering)
                  </>
                ) : (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" /> TAMPER DETECTED @ Event #{(chainCheck.brokenAtIndex ?? 0) + 1}
                  </>
                )}
              </span>
            )}
            <button
              onClick={handleVerifyChain}
              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Verify SHA-256 Chain
            </button>
            <button
              onClick={onSimulateTamper}
              className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-900"
            >
              Simulate Tamper Test
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Event ID / Version</th>
                <th className="px-3 py-2.5">Action &amp; Actor</th>
                <th className="px-3 py-2.5">Before → After &amp; Rationale</th>
                <th className="px-4 py-2.5">Prev Hash → Entry Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLedger.map((ev) => (
                <tr key={ev.event_id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono-num">
                    <div className="font-bold text-slate-900">{ev.event_id}</div>
                    <div className="text-[10px] text-indigo-700">{ev.version}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-800">{ev.action}</div>
                    <div className="text-[11px] text-slate-500">
                      {ev.actor} • {ev.role}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[11px]">
                    <div className="font-mono-num text-slate-700">
                      {ev.before_value} → <strong>{ev.after_value}</strong>
                    </div>
                    <div className="text-slate-600">{ev.reason}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono-num text-[10px] text-slate-600">
                    <div>prev: {ev.prev_hash.slice(0, 16)}...</div>
                    <div className="font-bold text-emerald-700">curr: {ev.entry_hash.slice(0, 16)}...</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
