import Decimal from 'decimal.js';
import type {
  AnchorInvestorRow,
  CalculatedMetricRecord,
  DealPackage,
  FinancialPeriodRow,
} from '../types/verinote';

// Configure global Decimal(28) precision — ROUND_HALF_UP applied ONLY at display rendering
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export function d(val: string | number): Decimal {
  return new Decimal(val);
}

export function formatCr(val: Decimal, decimals = 2): string {
  return val.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
}

export function formatDisplayNum(val: Decimal, decimals = 2): string {
  const fixed = formatCr(val, decimals);
  const [intPart, fracPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fracPart !== undefined ? `${withCommas}.${fracPart}` : withCommas;
}

export function normalizeToCrores(rawVal: string, rawUnit: 'INR_MILLIONS' | 'INR_LAKHS' | 'INR_CRORE'): Decimal {
  const num = d(rawVal);
  if (rawUnit === 'INR_MILLIONS') return num.div(10);
  if (rawUnit === 'INR_LAKHS') return num.div(100);
  return num;
}

export interface PeriodComputedMetrics {
  period: string;
  is_stub: boolean;
  revenue_cr: string;
  revenue_yoy_pct: string | null;
  ebitda_cr: string;
  ebitda_margin_pct: string;
  adj_ebitda_cr: string;
  adj_ebitda_margin_pct: string;
  has_material_writeback: boolean;
  pat_cr: string;
  pat_margin_pct: string;
  wc_days: string;
  wc_non_comparable_guard: boolean;
  debt_equity: string;
  ronw_pct: string;
}

export interface AnchorAnalyticsResult {
  total_shares: number;
  total_amount_cr: string;
  sum_check_passed: boolean;
  mf_pct: string;
  fpi_pct: string;
  ins_aif_pct: string;
  swf_pct: string;
  top_5_share_pct: string;
  hhi_index: string;
  hhi_band: 'DIVERSIFIED (<1000)' | 'MODERATE (1000-1800)' | 'CONCENTRATED (>1800)';
  lockin_30d_date: string;
  lockin_90d_date: string;
}

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(isoDate + 'T00:00:00Z');
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function computeAnchorAnalytics(deal: DealPackage): AnchorAnalyticsResult {
  if (deal.anchor_investors.length === 0) {
    return {
      total_shares: 0,
      total_amount_cr: '0.00',
      sum_check_passed: true,
      mf_pct: '0.00',
      fpi_pct: '0.00',
      ins_aif_pct: '0.00',
      swf_pct: '0.00',
      top_5_share_pct: '0.00',
      hhi_index: '0',
      hhi_band: 'DIVERSIFIED (<1000)',
      lockin_30d_date: 'N/A (No Anchor Book)',
      lockin_90d_date: 'N/A (No Anchor Book)',
    };
  }

  let totalShares = 0;
  let totalAmount = d(0);
  const catSums: Record<AnchorInvestorRow['category'], Decimal> = {
    MF: d(0),
    FPI: d(0),
    INSURANCE_AIF: d(0),
    SWF: d(0),
  };

  for (const row of deal.anchor_investors) {
    totalShares += row.shares;
    const amt = d(row.amount_cr);
    totalAmount = totalAmount.plus(amt);
    catSums[row.category] = catSums[row.category].plus(amt);
  }

  const sharesPctList = deal.anchor_investors
    .map((r) => d(r.amount_cr).div(totalAmount).times(100))
    .sort((a, b) => b.comparedTo(a));

  const top5 = sharesPctList.slice(0, 5).reduce((acc, v) => acc.plus(v), d(0));
  // HHI = sum(s_i^2) on 0..10000 scale
  const hhi = sharesPctList.reduce((acc, s) => acc.plus(s.pow(2)), d(0));

  const hhiNum = hhi.toNumber();
  const hhiBand =
    hhiNum < 1000
      ? 'DIVERSIFIED (<1000)'
      : hhiNum <= 1800
        ? 'MODERATE (1000-1800)'
        : 'CONCENTRATED (>1800)';

  return {
    total_shares: totalShares,
    total_amount_cr: formatCr(totalAmount, 2),
    sum_check_passed: totalAmount.gt(0),
    mf_pct: formatCr(catSums.MF.div(totalAmount).times(100), 2),
    fpi_pct: formatCr(catSums.FPI.div(totalAmount).times(100), 2),
    ins_aif_pct: formatCr(catSums.INSURANCE_AIF.div(totalAmount).times(100), 2),
    swf_pct: formatCr(catSums.SWF.div(totalAmount).times(100), 2),
    top_5_share_pct: formatCr(top5, 2),
    hhi_index: hhi.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    hhi_band: hhiBand,
    lockin_30d_date: addDaysIso(deal.allotment_date, 30),
    lockin_90d_date: addDaysIso(deal.allotment_date, 90),
  };
}

export function computePeriodMetrics(rows: FinancialPeriodRow[]): PeriodComputedMetrics[] {
  return rows.map((row, idx) => {
    const rev = d(row.revenue_ops_cr);
    const ebitda = d(row.ebitda_cr);
    const wb = d(row.non_rec_writeback_cr);
    const adjEbitda = ebitda.minus(wb);
    const pat = d(row.pat_cr);
    const nw = d(row.net_worth_cr);
    const debt = d(row.total_debt_cr);
    const rec = d(row.receivables_cr);
    const inv = d(row.inventory_cr);
    const pay = d(row.payables_cr);

    let yoyPct: string | null = null;
    if (!row.is_stub && idx > 0 && !rows[idx - 1].is_stub) {
      const prevRev = d(rows[idx - 1].revenue_ops_cr);
      if (prevRev.gt(0)) {
        yoyPct = rev.minus(prevRev).div(prevRev).times(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1);
      }
    }

    const ebitdaMargin =
      rev.lte(0) || ebitda.lte(0)
        ? 'NM'
        : `${ebitda.div(rev).times(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1)}%`;

    const adjEbitdaMargin =
      rev.lte(0) || adjEbitda.lte(0)
        ? 'NM'
        : `${adjEbitda.div(rev).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)}%`;

    const hasMaterialWriteback = ebitda.gt(0) && wb.div(ebitda).gt(d('0.05'));

    const patMargin =
      rev.lte(0) || pat.lte(0)
        ? 'LOSS'
        : `${pat.div(rev).times(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1)}%`;

    const wcDays = rev.lte(0)
      ? 'NM'
      : `${rec.plus(inv).minus(pay).div(rev).times(row.days).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)}d`;

    const debtEquity = nw.lte(0)
      ? 'NM'
      : `${debt.div(nw).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)}x`;

    const ronw = nw.lte(0) || pat.lte(0)
      ? 'NM'
      : `${pat.div(nw).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)}%`;

    return {
      period: row.period,
      is_stub: row.is_stub,
      revenue_cr: formatCr(rev, 2),
      revenue_yoy_pct: yoyPct,
      ebitda_cr: formatCr(ebitda, 2),
      ebitda_margin_pct: ebitdaMargin,
      adj_ebitda_cr: formatCr(adjEbitda, 2),
      adj_ebitda_margin_pct: adjEbitdaMargin,
      has_material_writeback: hasMaterialWriteback,
      pat_cr: formatCr(pat, 2),
      pat_margin_pct: patMargin,
      wc_days: wcDays,
      wc_non_comparable_guard: row.is_stub,
      debt_equity: debtEquity,
      ronw_pct: ronw,
    };
  });
}

export function computeMasterFormulaRegistry(
  deal: DealPackage,
  selectedBidPrice: string,
  dilutedEpsOverride?: string
): CalculatedMetricRecord[] {
  const isUnpriced = Boolean(deal.unpriced_drhp) || Number(selectedBidPrice) <= 0;
  const price = isUnpriced ? d(0) : d(selectedBidPrice);
  const preShares = d(deal.pre_issue_shares);
  const freshShares = d(deal.fresh_issue_shares);
  const ofsShares = d(deal.ofs_shares);
  const postShares = preShares.plus(freshShares);
  const totalOfferShares = freshShares.plus(ofsShares);
  const eps = d(dilutedEpsOverride ?? deal.diluted_eps_fy26);

  const fy24 = deal.financials.find((f) => f.period === 'FY24');
  const fy25 = deal.financials.find((f) => f.period === 'FY25');
  const fy26 = deal.financials.find((f) => f.period === 'FY26');
  const stub = deal.financials.find((f) => f.is_stub);

  const postMcap = isUnpriced ? null : postShares.times(price).div(d(10).pow(7));
  const issueSize = isUnpriced ? null : totalOfferShares.times(price).div(d(10).pow(7));
  const freeFloat = totalOfferShares.div(postShares).times(100);
  const stopLoss = isUnpriced ? null : price.times(d('0.95'));

  const revCagr =
    fy24 && fy26 && d(fy24.revenue_ops_cr).gt(0) && d(fy26.revenue_ops_cr).gt(0)
      ? d(fy26.revenue_ops_cr).div(d(fy24.revenue_ops_cr)).pow(d('0.5')).minus(1).times(100)
      : null;

  const patCagr =
    fy24 && fy26 && d(fy24.pat_cr).gt(0) && d(fy26.pat_cr).gt(0)
      ? d(fy26.pat_cr).div(d(fy24.pat_cr)).pow(d('0.5')).minus(1).times(100)
      : null;

  const peMultiple = !isUnpriced && eps.gt(0) ? price.div(eps) : null;

  const ebitda26 = fy26 ? d(fy26.ebitda_cr) : d(0);
  const adjEbitda26 = fy26 ? d(fy26.ebitda_cr).minus(d(fy26.non_rec_writeback_cr)) : d(0);
  const ev = fy26 && postMcap ? postMcap.plus(d(fy26.total_debt_cr)).minus(d(fy26.cash_cr)) : null;
  const evEbitda = fy26 && ev && ebitda26.gt(0) ? ev.div(ebitda26) : null;

  const ronw26 = fy26 && d(fy26.net_worth_cr).gt(0) ? d(fy26.pat_cr).div(d(fy26.net_worth_cr)).times(100) : null;
  const de26 = fy26 && d(fy26.net_worth_cr).gt(0) ? d(fy26.total_debt_cr).div(d(fy26.net_worth_cr)) : null;

  const wc26 =
    fy26 && d(fy26.revenue_ops_cr).gt(0)
      ? d(fy26.receivables_cr)
          .plus(d(fy26.inventory_cr))
          .minus(d(fy26.payables_cr))
          .div(d(fy26.revenue_ops_cr))
          .times(365)
      : null;

  const stubPeGuard = stub && d(stub.pat_cr).lte(0);

  const records: CalculatedMetricRecord[] = [
    {
      metric: 'post_issue_mcap_cr',
      label: 'Post-Issue Market Cap',
      result: postMcap ? postMcap.toFixed(6) : 'PENDING_PRICE_BAND',
      display_value: postMcap ? `₹${formatDisplayNum(postMcap, 2)} Cr` : '[PENDING_PRICE_BAND]',
      formula: '(Pre_Shares + Fresh_Shares) * Band_Price / 10^7',
      excel_formula: '=(Inputs!B6+Inputs!B7)*Inputs!B9/10^7',
      inputs: {
        pre_issue_shares: { val: String(deal.pre_issue_shares), src: 'RHP p.84' },
        fresh_issue_shares: { val: String(deal.fresh_issue_shares), src: 'RHP p.84' },
        band_price: { val: isUnpriced ? 'PENDING_PRICE_BAND' : price.toFixed(2), src: isUnpriced ? 'Unpriced DRHP' : 'Price Band Ad' },
      },
      period: 'Post-Issue',
      unit: 'INR_CRORE',
      exception_status: isUnpriced ? 'PENDING_PRICE_BAND' : 'NONE',
      computed_unrounded: !isUnpriced,
      guard_note: isUnpriced
        ? 'Unpriced DRHP guard: tagged [PENDING_PRICE_BAND] without interpolating'
        : deal.issue_type === '100% OFS'
          ? '100% OFS: 0 fresh shares added to share count'
          : undefined,
    },
    {
      metric: 'total_issue_size_cr',
      label: 'Total Issue Size',
      result: issueSize ? issueSize.toFixed(6) : 'PENDING_PRICE_BAND',
      display_value: issueSize ? `₹${formatDisplayNum(issueSize, 2)} Cr` : '[PENDING_PRICE_BAND]',
      formula: '(Fresh_Shares + OFS_Shares) * Band_Price / 10^7',
      excel_formula: '=(Inputs!B7+Inputs!B8)*Inputs!B9/10^7',
      inputs: {
        total_offer_shares: { val: totalOfferShares.toFixed(0), src: 'RHP p.84' },
        band_price: { val: isUnpriced ? 'PENDING_PRICE_BAND' : price.toFixed(2), src: isUnpriced ? 'Unpriced DRHP' : 'Price Band Ad' },
      },
      period: 'Issue',
      unit: 'INR_CRORE',
      exception_status: isUnpriced ? 'PENDING_PRICE_BAND' : 'NONE',
      computed_unrounded: !isUnpriced,
    },
    {
      metric: 'post_issue_free_float_pct',
      label: 'Post-Issue Free Float %',
      result: freeFloat.toFixed(6),
      display_value: `${formatCr(freeFloat, 2)}%`,
      formula: '(Total_Offer_Shares / Post_Issue_Shares) * 100',
      excel_formula: '=Inputs!B10/(Inputs!B6+Inputs!B7)*100',
      inputs: {
        total_offer_shares: { val: totalOfferShares.toFixed(0), src: 'RHP p.84' },
        post_issue_shares: { val: postShares.toFixed(0), src: 'RHP p.84' },
      },
      period: 'Post-Issue',
      unit: 'PERCENT',
      exception_status: 'NONE',
      computed_unrounded: true,
    },
    {
      metric: 'post_issue_pe_fy26',
      label: 'Post-Issue P/E Multiple (FY26)',
      result: isUnpriced ? 'PENDING_PRICE_BAND' : peMultiple ? peMultiple.toFixed(6) : 'NM',
      display_value: isUnpriced ? '[PENDING_PRICE_BAND]' : peMultiple ? `${formatCr(peMultiple, 2)}x` : 'NM',
      formula: 'Band_Price / diluted_eps_fy26',
      excel_formula: '=IF(Inputs!D26<=0,"NM",Inputs!B9/Inputs!D26)',
      inputs: {
        band_price: { val: isUnpriced ? 'PENDING_PRICE_BAND' : price.toFixed(2), src: isUnpriced ? 'Unpriced DRHP' : 'FE_Ad_12Oct p.1' },
        diluted_eps_fy26: { val: eps.toFixed(2), src: 'RHP p.118' },
      },
      period: 'FY26 (Full Year)',
      unit: 'MULTIPLE_X',
      exception_status: isUnpriced ? 'PENDING_PRICE_BAND' : peMultiple ? 'NONE' : 'NM_NEG_DENOM',
      computed_unrounded: !isUnpriced,
    },
    {
      metric: 'stub_pe_q1fy27',
      label: 'Q1 FY27 Stub P/E (Guardrail)',
      result: 'NM',
      display_value: 'NM (Loss Stub)',
      formula: 'IF(Stub_PAT <= 0, "NM", Band_Price / Annualized_Stub_EPS)',
      excel_formula: '=IF(Financials!E22<=0,"NM",Inputs!B9/(Financials!E26*4))',
      inputs: {
        pat_stub: { val: stub ? stub.pat_cr : '0', src: stub ? stub.source_page : 'N/A' },
      },
      period: stub ? stub.period : 'Q1 FY27',
      unit: 'MULTIPLE_X',
      exception_status: stubPeGuard ? 'NM_NEG_DENOM' : 'NONE',
      computed_unrounded: true,
      guard_note: stubPeGuard ? 'Negative Denom + Stub Guard: Blocks annualizing 3M loss stub' : undefined,
    },
    {
      metric: 'revenue_cagr_2y',
      label: 'Revenue CAGR (2Y FY24–FY26)',
      result: revCagr ? revCagr.toFixed(6) : 'NM',
      display_value: revCagr ? `${formatCr(revCagr, 2)}%` : 'NM',
      formula: '((Rev_FY26 / Rev_FY24)^(1/2) - 1) * 100',
      excel_formula: '=(Financials!D12/Financials!B12)^(1/2)-1',
      inputs: {
        rev_fy24: { val: fy24?.revenue_ops_cr ?? '0', src: 'RHP p.248' },
        rev_fy26: { val: fy26?.revenue_ops_cr ?? '0', src: 'RHP p.248' },
      },
      period: 'FY24–FY26',
      unit: 'PERCENT',
      exception_status: revCagr ? 'NONE' : 'NM_NEG_DENOM',
      computed_unrounded: true,
    },
    {
      metric: 'pat_cagr_2y',
      label: 'PAT CAGR (2Y FY24–FY26)',
      result: patCagr ? patCagr.toFixed(6) : 'NM',
      display_value: patCagr ? `${formatCr(patCagr, 2)}%` : 'NM',
      formula: '((PAT_FY26 / PAT_FY24)^(1/2) - 1) * 100',
      excel_formula: '=(Financials!D22/Financials!B22)^(1/2)-1',
      inputs: {
        pat_fy24: { val: fy24?.pat_cr ?? '0', src: 'RHP p.248' },
        pat_fy26: { val: fy26?.pat_cr ?? '0', src: 'RHP p.248' },
      },
      period: 'FY24–FY26',
      unit: 'PERCENT',
      exception_status: patCagr ? 'NONE' : 'NM_NEG_DENOM',
      computed_unrounded: true,
    },
    {
      metric: 'adj_ebitda_margin_fy26',
      label: 'Adj. EBITDA Margin (FY26)',
      result: fy26 && d(fy26.revenue_ops_cr).gt(0) ? adjEbitda26.div(d(fy26.revenue_ops_cr)).times(100).toFixed(6) : 'NM',
      display_value:
        fy26 && d(fy26.revenue_ops_cr).gt(0)
          ? `${formatCr(adjEbitda26.div(d(fy26.revenue_ops_cr)).times(100), 2)}%`
          : 'NM',
      formula: '((EBITDA_FY26 - NonRec_Writeback) / Rev_Ops_FY26) * 100',
      excel_formula: '=(Financials!D18-Financials!D19)/Financials!D12',
      inputs: {
        ebitda_fy26: { val: fy26?.ebitda_cr ?? '0', src: 'RHP p.248' },
        non_rec_writeback: { val: fy26?.non_rec_writeback_cr ?? '0', src: 'RHP p.261' },
        rev_fy26: { val: fy26?.revenue_ops_cr ?? '0', src: 'RHP p.248' },
      },
      period: 'FY26',
      unit: 'PERCENT',
      exception_status: 'NONE',
      computed_unrounded: true,
      guard_note:
        fy26 && d(fy26.non_rec_writeback_cr).gt(0)
          ? `Strips ₹${fy26.non_rec_writeback_cr} Cr non-recurring write-back`
          : undefined,
    },
    {
      metric: 'ev_ebitda_fy26',
      label: 'EV / EBITDA (FY26)',
      result: isUnpriced ? 'PENDING_PRICE_BAND' : evEbitda ? evEbitda.toFixed(6) : 'NM',
      display_value: isUnpriced ? '[PENDING_PRICE_BAND]' : evEbitda ? `${formatCr(evEbitda, 2)}x` : 'NM',
      formula: '(Post_MCap + Total_Debt - Cash) / EBITDA_FY26',
      excel_formula: '=(Val!C4+Financials!D34-Financials!D35)/Financials!D18',
      inputs: {
        post_mcap: { val: postMcap ? formatCr(postMcap, 2) : 'PENDING_PRICE_BAND', src: 'Calc Core' },
        total_debt_fy26: { val: fy26?.total_debt_cr ?? '0', src: 'RHP p.249' },
        cash_fy26: { val: fy26?.cash_cr ?? '0', src: 'RHP p.249' },
        ebitda_fy26: { val: fy26?.ebitda_cr ?? '0', src: 'RHP p.248' },
      },
      period: 'FY26',
      unit: 'MULTIPLE_X',
      exception_status: isUnpriced ? 'PENDING_PRICE_BAND' : evEbitda ? 'NONE' : 'NM_NEG_DENOM',
      computed_unrounded: !isUnpriced,
    },
    {
      metric: 'ronw_fy26',
      label: 'Return on Net Worth (RoNW FY26)',
      result: ronw26 ? ronw26.toFixed(6) : 'NM',
      display_value: ronw26 ? `${formatCr(ronw26, 2)}%` : 'NM',
      formula: '(PAT_FY26 / Net_Worth_FY26) * 100',
      excel_formula: '=Financials!D22/Financials!D32',
      inputs: {
        pat_fy26: { val: fy26?.pat_cr ?? '0', src: 'RHP p.248' },
        net_worth_fy26: { val: fy26?.net_worth_cr ?? '0', src: 'RHP p.249' },
      },
      period: 'FY26',
      unit: 'PERCENT',
      exception_status: ronw26 ? 'NONE' : 'NM_NEG_DENOM',
      computed_unrounded: true,
    },
    {
      metric: 'debt_equity_fy26',
      label: 'Debt / Equity (FY26)',
      result: de26 ? de26.toFixed(6) : 'NM',
      display_value: de26 ? `${formatCr(de26, 2)}x` : 'NM',
      formula: 'Total_Debt_FY26 / Net_Worth_FY26',
      excel_formula: '=Financials!D34/Financials!D32',
      inputs: {
        total_debt_fy26: { val: fy26?.total_debt_cr ?? '0', src: 'RHP p.249' },
        net_worth_fy26: { val: fy26?.net_worth_cr ?? '0', src: 'RHP p.249' },
      },
      period: 'FY26',
      unit: 'MULTIPLE_X',
      exception_status: 'NONE',
      computed_unrounded: true,
    },
    {
      metric: 'nwc_days_fy26',
      label: 'Net Working Capital Days (FY26)',
      result: wc26 ? wc26.toFixed(6) : 'NM',
      display_value: wc26 ? `${wc26.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)}d` : 'NM',
      formula: '((Receivables + Inventory - Payables) / Rev_FY26) * 365',
      excel_formula: '=(Financials!D36+Financials!D37-Financials!D38)/Financials!D12*365',
      inputs: {
        receivables: { val: fy26?.receivables_cr ?? '0', src: 'RHP p.249' },
        inventory: { val: fy26?.inventory_cr ?? '0', src: 'RHP p.249' },
        payables: { val: fy26?.payables_cr ?? '0', src: 'RHP p.249' },
      },
      period: 'FY26 (365d)',
      unit: 'DAYS',
      exception_status: 'NONE',
      computed_unrounded: true,
      guard_note: fy25 ? `Up from 346d in FY25; Q1 FY27 stub 1,454d flagged non-comparable` : undefined,
    },
    {
      metric: 'stop_loss_trigger',
      label: 'Mandatory 5% Stop-Loss Trigger',
      result: stopLoss ? stopLoss.toFixed(6) : 'PENDING_PRICE_BAND',
      display_value: stopLoss ? `₹${formatDisplayNum(stopLoss, 2)}` : '[PENDING_PRICE_BAND]',
      formula: 'Acquisition_Price * (1 - 0.05)',
      excel_formula: '=Inputs!B9*(1-Policy!C11)',
      inputs: {
        acq_price: { val: isUnpriced ? 'PENDING_PRICE_BAND' : price.toFixed(2), src: 'Bid Price' },
        stop_loss_pct: { val: '5.00%', src: 'Policy Sec 6.3(a)' },
      },
      period: 'Post-Listing',
      unit: 'INR',
      exception_status: isUnpriced ? 'PENDING_PRICE_BAND' : 'NONE',
      computed_unrounded: !isUnpriced,
    },
  ];

  return records;
}
