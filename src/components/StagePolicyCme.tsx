import { AlertOctagon, CheckCircle2, FileCode2, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { evaluatePolicyAndCme, POLICY_YAML_CATALOG } from '../engine/policyEngine';
import type { DealPackage, UserRole } from '../types/verinote';

interface Props {
  deal: DealPackage;
  role: UserRole;
  selectedBidPrice: string;
  proposedBidCr: string;
  onChangeProposedBidCr: (val: string) => void;
  onToggleRatingLicense: () => void;
  onToggleSmeWaiver: () => void;
}

export function StagePolicyCme({
  deal,
  role,
  selectedBidPrice,
  proposedBidCr,
  onChangeProposedBidCr,
  onToggleRatingLicense,
  onToggleSmeWaiver,
}: Props) {
  const result = evaluatePolicyAndCme(deal, selectedBidPrice, proposedBidCr);

  return (
    <div className="space-y-6">
      {/* Auto-Conclusion Safety Lock Banner */}
      <div
        className={`rounded-xl border p-4 shadow-xs ${
          result.auto_conclusion_locked
            ? 'border-rose-300 bg-rose-50'
            : 'border-emerald-300 bg-emerald-50'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {result.auto_conclusion_locked ? (
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
            ) : (
              <Unlock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className={`text-sm font-bold ${
                    result.auto_conclusion_locked ? 'text-rose-900' : 'text-emerald-900'
                  }`}
                >
                  Auto-Conclusion Safety Lock:{' '}
                  {result.auto_conclusion_locked
                    ? 'ACTIVE (Status Forced → MANUAL_REVIEW)'
                    : 'UNLOCKED (Deterministic Rules Evaluated)'}
                </h3>
                <span className="rounded bg-slate-900 px-2 py-0.5 font-mono-num text-[10px] font-bold text-amber-300">
                  {result.overall_engine_verdict}
                </span>
              </div>
              {result.lock_reasons.length > 0 ? (
                <ul className="mt-1.5 list-disc pl-4 text-xs text-rose-800">
                  {result.lock_reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs text-emerald-800">
                  Policy PDF OCR hash confirmed, all critical conflicts resolved, and Rating Rationale license verified.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onToggleRatingLicense}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                deal.rating_license_verified
                  ? 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100'
                  : 'bg-rose-700 text-white hover:bg-rose-800'
              }`}
            >
              {deal.rating_license_verified
                ? '✓ Rating Rationale Licensed'
                : 'Verify Rating Rationale License (POL-01)'}
            </button>
            {deal.ipo_type === 'SME' && (
              <button
                onClick={onToggleSmeWaiver}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  deal.sme_waiver_active
                    ? 'bg-indigo-700 text-white'
                    : 'border border-amber-400 bg-amber-100 text-amber-900 hover:bg-amber-200'
                }`}
              >
                {deal.sme_waiver_active
                  ? '✓ SME Policy Waiver Active'
                  : 'Activate SME Policy Waiver (Chapter IX)'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 7 Mandatory Policy Rules Table + Policy-as-Code YAML */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-800">
              Automated Policy Engine Output — All 7 AU Bank Mandatory Checks
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Mandatory Policy Rule</th>
                  <th className="px-3 py-2.5">Threshold</th>
                  <th className="px-3 py-2.5">Actual (Unrounded)</th>
                  <th className="px-3 py-2.5">Engine Status</th>
                  <th className="px-4 py-2.5">Lineage / Action Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{r.rule}</div>
                      <div className="text-[10px] text-slate-500">{r.policy_clause}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono-num text-slate-700">{r.threshold}</td>
                    <td className="px-3 py-2.5 font-mono-num font-semibold text-slate-900">
                      {r.actual_value}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                          r.status === 'PASS' || r.status === 'PASS_CAPPED' || r.status === 'PASS_ARMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'FAIL'
                              ? 'bg-rose-100 text-rose-800'
                              : r.status === 'CME_LINKED'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-600">{r.reviewer_note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* YAML Policy-as-Code Catalog */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
            <FileCode2 className="h-4 w-4 text-indigo-600" /> Scanned Policy-to-YAML Catalog
          </div>
          <pre className="flex-1 overflow-x-auto rounded-lg bg-slate-900 p-3.5 font-mono-num text-[11px] leading-relaxed text-sky-300">
            {POLICY_YAML_CATALOG}
          </pre>
        </div>
      </div>

      {/* Live 30-Sep-2026 CME Headroom & Max Permissible Bid Engine */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-[#2E1035] px-5 py-3.5 text-white">
          <div>
            <div className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
              Zero-LLM Direct CME Join • As on 30-Sep-2026
            </div>
            <h3 className="text-sm font-bold">
              Live Capital Market Exposure (CME) Headroom &amp; Max Permissible Bid Calculator
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5">
              <label className="text-xs font-medium text-amber-200">Proposed AU Bank Bid (₹ Cr):</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={proposedBidCr}
                onChange={(e) => onChangeProposedBidCr(e.target.value)}
                className="w-20 rounded bg-white px-2 py-0.5 font-mono-num text-xs font-bold text-slate-900 focus:outline-none"
              />
            </div>
            <div className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950">
              Max_Policy_Compliant_Bid: ₹{result.max_policy_compliant_bid_cr} Cr
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Limit Layer (Policy + CME)</th>
                <th className="px-3 py-2.5">Approved Limit</th>
                <th className="px-3 py-2.5">Utilized (30-Sep-26)</th>
                <th className="px-3 py-2.5 text-right">Available Headroom</th>
                <th className="px-3 py-2.5">Post-Bid Util %</th>
                <th className="px-4 py-2.5">Formula / Binding Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.cme_rows.map((row) => (
                <tr
                  key={row.key}
                  className={row.breached ? 'bg-rose-50/70' : row.is_binding ? 'bg-amber-50/70' : ''}
                >
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {row.layer}
                    {row.restricted_counterparty && (
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        Counterparty:{' '}
                        {role === 'ANALYST_MAKER' ? (
                          <span className="rounded bg-slate-200 px-1 py-0.2 font-mono-num text-rose-700">
                            [RBAC MASKED FOR MAKER]
                          </span>
                        ) : (
                          <span className="font-medium text-slate-700">{row.restricted_counterparty}</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono-num text-slate-800">{row.approved_limit_label}</td>
                  <td className="px-3 py-3 font-mono-num text-slate-700">{row.utilized_label}</td>
                  <td className="px-3 py-3 text-right font-mono-num font-bold text-emerald-800">
                    ₹{row.available_headroom_cr} Cr
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full ${
                            row.breached
                              ? 'bg-rose-600'
                              : Number(row.utilization_pct_after_bid) > 85
                                ? 'bg-amber-500'
                                : 'bg-emerald-600'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(2, Number(row.utilization_pct_after_bid)))}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] font-bold">
                        {row.utilization_pct_after_bid}%
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[11px]">
                    <div className="text-slate-600">{row.formula_or_cap}</div>
                    {row.breached ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <AlertOctagon className="h-3 w-3" /> BREACHED BY PROPOSED BID
                      </span>
                    ) : row.is_binding ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <ShieldCheck className="h-3 w-3" /> AUTO-IDENTIFIED BINDING LIMIT
                      </span>
                    ) : (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Within Headroom
                      </span>
                    )}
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
