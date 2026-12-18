import { useState } from 'react';
import { Calculator, Code2, PieChart, ShieldAlert } from 'lucide-react';
import {
  computeAnchorAnalytics,
  computeMasterFormulaRegistry,
  computePeriodMetrics,
} from '../engine/decimalCore';
import type { DealPackage } from '../types/verinote';

interface Props {
  deal: DealPackage;
  selectedBidPrice: string;
  onChangeBidPrice: (price: string) => void;
}

export function StageAnalytics({ deal, selectedBidPrice, onChangeBidPrice }: Props) {
  const periodMetrics = computePeriodMetrics(deal.financials);
  const formulaRegistry = computeMasterFormulaRegistry(deal, selectedBidPrice);
  const anchor = computeAnchorAnalytics(deal);
  const [selectedMetricKey, setSelectedMetricKey] = useState<string>(
    formulaRegistry[3]?.metric ?? formulaRegistry[0]?.metric ?? 'post_issue_pe_fy26'
  );
  const selectedMetric =
    formulaRegistry.find((m) => m.metric === selectedMetricKey) ?? formulaRegistry[0];

  return (
    <div className="space-y-6">
      {/* Unrounded Decimal(28) Banner + Price Band Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-700 uppercase">
            <Calculator className="h-4 w-4" /> Zero-LLM Math Core • Python / JS Decimal(28) Parity
          </div>
          <p className="mt-1 text-xs text-slate-600">
            All values normalized to canonical <strong>INR Crores</strong> (₹ Mn ÷ 10, ₹ Lakhs ÷ 100).{' '}
            <code className="rounded bg-slate-100 px-1">ROUND_HALF_UP</code> applied only at display rendering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-700">Evaluate Bid Price:</span>
          <button
            onClick={() => onChangeBidPrice(deal.offer_price_floor)}
            className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold transition ${
              selectedBidPrice === deal.offer_price_floor
                ? 'bg-[#2E1035] text-white'
                : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Floor ₹{deal.offer_price_floor}
          </button>
          <button
            onClick={() => onChangeBidPrice(deal.offer_price_cap)}
            className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-bold transition ${
              selectedBidPrice === deal.offer_price_cap
                ? 'bg-[#2E1035] text-white'
                : 'border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            Cap ₹{deal.offer_price_cap}
          </button>
          <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1">
            <span className="text-xs text-slate-500">₹</span>
            <input
              type="number"
              value={selectedBidPrice}
              onChange={(e) => {
                const v = e.target.value;
                if (v && Number(v) > 0) onChangeBidPrice(v);
              }}
              className="w-16 font-mono-num text-xs font-bold text-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Normalized Restated Financials (Auto-converted ₹Mn -> ₹Cr) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-800">
            Normalized Restated Financials (₹ Crores) &amp; Quality-of-Earnings / Stub Guards
          </h3>
          <span className="rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
            RHP p.248–249 &amp; p.261
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Financial Metric (₹ Cr unless noted)</th>
                {periodMetrics.map((p) => (
                  <th key={p.period} className="px-3 py-2.5 text-right font-mono-num">
                    {p.period}
                  </th>
                ))}
                <th className="px-4 py-2.5">Deterministic Guard / Lineage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Revenue from Operations</td>
                {periodMetrics.map((p) => (
                  <td key={p.period} className="px-3 py-2.5 text-right font-mono-num">
                    <span className="font-bold text-slate-900">{p.revenue_cr}</span>
                    {p.revenue_yoy_pct && (
                      <span
                        className={`ml-1 text-[10px] ${
                          Number(p.revenue_yoy_pct) < 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        ({Number(p.revenue_yoy_pct) > 0 ? '+' : ''}
                        {p.revenue_yoy_pct}%)
                      </span>
                    )}
                  </td>
                ))}
                <td className="px-4 py-2.5 text-[11px] text-slate-600">[EXTRACTED] Auto-scaled to ₹ Cr</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Reported EBITDA &amp; Margin %</td>
                {periodMetrics.map((p) => (
                  <td key={p.period} className="px-3 py-2.5 text-right font-mono-num">
                    <span className="font-bold">{p.ebitda_cr}</span>{' '}
                    <span className="text-[11px] text-slate-500">
                      ({p.ebitda_margin_pct})
                      {p.has_material_writeback ? '*' : ''}
                    </span>
                  </td>
                ))}
                <td className="px-4 py-2.5 text-[11px] text-amber-800">
                  {periodMetrics.some((p) => p.has_material_writeback)
                    ? '*FY26 includes ₹18.84 Cr warranty write-back → Adj. Margin 23.65%'
                    : 'Calc Core • EBITDA / Rev_Ops'}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Restated PAT &amp; Margin %</td>
                {periodMetrics.map((p) => (
                  <td
                    key={p.period}
                    className={`px-3 py-2.5 text-right font-mono-num font-bold ${
                      Number(p.pat_cr) < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {p.pat_cr}{' '}
                    <span className="text-[11px] font-normal">({p.pat_margin_pct})</span>
                  </td>
                ))}
                <td className="px-4 py-2.5 text-[11px] text-slate-600">
                  Negative Denom Guard blocks annualizing loss stub
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Net Working Capital Days / D:E</td>
                {periodMetrics.map((p) => (
                  <td key={p.period} className="px-3 py-2.5 text-right font-mono-num">
                    <span className={p.wc_non_comparable_guard ? 'font-bold text-rose-700' : 'font-semibold'}>
                      {p.wc_days}
                      {p.wc_non_comparable_guard ? '*' : ''}
                    </span>{' '}
                    <span className="text-slate-500">/ {p.debt_equity}</span>
                  </td>
                ))}
                <td className="px-4 py-2.5 text-[11px] text-rose-700">
                  {periodMetrics.some((p) => p.wc_non_comparable_guard)
                    ? '*D=91 stub WC days flagged Non-Comparable vs D=365'
                    : 'D=365 full FY'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Master Deterministic Formula Registry + JSON Output Object #2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-800">
              Master Deterministic Formula Registry (Python Decimal ↔ Live Excel Parity)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Metric</th>
                  <th className="px-3 py-2.5 text-right">Unrounded Display</th>
                  <th className="px-3 py-2.5">Live Excel Formula</th>
                  <th className="px-4 py-2.5">Guard / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formulaRegistry.map((m) => {
                  const active = selectedMetric?.metric === m.metric;
                  return (
                    <tr
                      key={m.metric}
                      onClick={() => setSelectedMetricKey(m.metric)}
                      className={`cursor-pointer transition ${
                        active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{m.label}</td>
                      <td className="px-3 py-2.5 text-right font-mono-num font-bold text-emerald-800">
                        {m.display_value}
                      </td>
                      <td className="px-3 py-2.5 font-mono-num text-[11px] text-indigo-700">
                        {m.excel_formula}
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-600">
                        {m.exception_status !== 'NONE' && (
                          <span className="mr-1.5 inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            <ShieldAlert className="h-3 w-3" /> {m.exception_status}
                          </span>
                        )}
                        {m.guard_note ?? m.period}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
            <Code2 className="h-4 w-4 text-emerald-600" /> Output Object #2: CalculatedMetricRecord
          </div>
          <pre className="flex-1 overflow-x-auto rounded-lg bg-slate-900 p-3.5 font-mono-num text-[11px] leading-relaxed text-emerald-300">
            {JSON.stringify(selectedMetric, null, 2)}
          </pre>
        </div>
      </div>

      {/* Anchor Book & Concentration Analytics */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PieChart className="h-5 w-5 text-[#2E1035]" />
            <h3 className="text-sm font-bold text-slate-900">
              Anchor Book &amp; Concentration Analytics (100% Sum Check, HHI &amp; Lock-In Calendar)
            </h3>
          </div>
          {deal.anchor_investors.length === 0 ? (
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
              [N/A — No Anchor Book (SME Chapter IX)]
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              100% Allocation Reconciled: ₹{anchor.total_amount_cr} Cr ({anchor.total_shares.toLocaleString()} Shares)
            </span>
          )}
        </div>

        {deal.anchor_investors.length > 0 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-x-auto lg:col-span-8">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Institutional Investor</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-right">Shares</th>
                    <th className="px-3 py-2 text-right">Amount (₹ Cr)</th>
                    <th className="px-3 py-2 text-right">Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deal.anchor_investors.map((inv) => (
                    <tr key={inv.investor_name}>
                      <td className="px-3 py-2 font-medium text-slate-900">{inv.investor_name}</td>
                      <td className="px-3 py-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {inv.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono-num">{inv.shares.toLocaleString()}</td>
                      <td className="px-3 py-2 text-right font-mono-num font-bold">₹{inv.amount_cr}</td>
                      <td className="px-3 py-2 text-right font-mono-num">{inv.allocation_pct}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs lg:col-span-4">
              <div className="font-bold text-slate-800 uppercase">Syndication &amp; Overhang Summary</div>
              <div className="grid grid-cols-2 gap-2 font-mono-num">
                <div className="rounded bg-white p-2.5 shadow-2xs">
                  <div className="text-[10px] text-slate-500">Domestic MF</div>
                  <div className="text-sm font-bold text-indigo-800">{anchor.mf_pct}%</div>
                </div>
                <div className="rounded bg-white p-2.5 shadow-2xs">
                  <div className="text-[10px] text-slate-500">FPIs</div>
                  <div className="text-sm font-bold text-indigo-800">{anchor.fpi_pct}%</div>
                </div>
                <div className="rounded bg-white p-2.5 shadow-2xs">
                  <div className="text-[10px] text-slate-500">Top-5 Share</div>
                  <div className="text-sm font-bold text-amber-700">{anchor.top_5_share_pct}%</div>
                </div>
                <div className="rounded bg-white p-2.5 shadow-2xs">
                  <div className="text-[10px] text-slate-500">HHI (Σ sᵢ²)</div>
                  <div className="text-sm font-bold text-emerald-700">{anchor.hhi_index}</div>
                </div>
              </div>
              <div className="rounded bg-white p-2.5 text-[11px] text-slate-700">
                <div>
                  <strong>HHI Concentration:</strong> {anchor.hhi_band}
                </div>
                <div className="mt-1">
                  <strong>50% 30-Day Lock-In Expiry:</strong>{' '}
                  <span className="font-mono-num">{anchor.lockin_30d_date}</span>
                </div>
                <div className="mt-0.5">
                  <strong>50% 90-Day Lock-In Expiry:</strong>{' '}
                  <span className="font-mono-num">{anchor.lockin_90d_date}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}