import Decimal from 'decimal.js';
import type { CalculatedMetricRecord, DealPackage, IcNoteSection } from '../types/verinote';
import { computeMasterFormulaRegistry, computePeriodMetrics } from './decimalCore';

export interface ParityMismatch {
  section_name: string;
  paragraph_id: string;
  token: string;
  context_snippet: string;
}

export interface ParityGateResult {
  passed: boolean;
  total_tokens_checked: number;
  verified_tokens: string[];
  ungrounded_tokens: ParityMismatch[];
  whitelist_size: number;
}

/**
 * Deterministic Pre-Export Numeric Parity Gatekeeper (Section 7.4):
 * Parses numeric tokens inside every [AI-DRAFTED] narrative paragraph
 * and verifies each exists in the approved VerifiedFacts + CalculatedMetrics store.
 */
export function runNumericParityGatekeeper(
  deal: DealPackage,
  calculatedMetrics: CalculatedMetricRecord[],
  sections: IcNoteSection[],
  selectedBidPrice: string,
  proposedBidCr: string,
  maxCompliantBidCr: string
): ParityGateResult {
  // Build deterministic numeric whitelist from approved facts + calculated metrics + deal parameters
  const allowedNumericValues = new Set<string>();
  const addNumeric = (raw: string | number | null | undefined) => {
    if (raw === null || raw === undefined) return;
    const str = String(raw).replace(/,/g, '').trim();
    const matches = str.match(/-?\d+(?:\.\d+)?/g);
    if (!matches) return;
    for (const m of matches) {
      allowedNumericValues.add(m);
      try {
        const dec = new Decimal(m);
        allowedNumericValues.add(dec.toFixed(0));
        allowedNumericValues.add(dec.toFixed(1));
        allowedNumericValues.add(dec.toFixed(2));
        const abs = dec.abs();
        allowedNumericValues.add(abs.toFixed(0));
        allowedNumericValues.add(abs.toFixed(1));
        allowedNumericValues.add(abs.toFixed(2));
      } catch {
        // ignore non-decimal fragments
      }
    }
  };

  // Whitelist deal metadata, financials, extracted fields, calculated metrics, CME & policy numbers
  addNumeric(deal.offer_price_floor);
  addNumeric(deal.offer_price_cap);
  addNumeric(deal.face_value);
  addNumeric(deal.lot_size);
  addNumeric(deal.lot_size * Number(deal.offer_price_cap));
  addNumeric(deal.diluted_eps_fy26);
  addNumeric(deal.peer_median_pe);
  addNumeric(deal.top10_customer_pct);
  addNumeric(deal.contingent_liabilities_cr);
  addNumeric(deal.negative_ocf_periods);
  addNumeric(selectedBidPrice);
  addNumeric(proposedBidCr);
  addNumeric(maxCompliantBidCr);
  addNumeric('2000');
  addNumeric('10');
  addNumeric('5');
  addNumeric('50');
  addNumeric('30');
  addNumeric('90');
  addNumeric('100');
  addNumeric('3');

  for (const f of deal.extracted_fields) {
    addNumeric(f.raw_value);
    addNumeric(f.normalized_value);
    addNumeric(f.page_number);
  }
  for (const row of deal.financials) {
    addNumeric(row.revenue_ops_cr);
    addNumeric(row.ebitda_cr);
    addNumeric(row.non_rec_writeback_cr);
    addNumeric(row.pat_cr);
    addNumeric(row.net_worth_cr);
    addNumeric(row.total_debt_cr);
    addNumeric(row.cash_cr);
  }
  // Include all deterministic period metrics (margins, WC days, D:E, RoNW)
  for (const pm of computePeriodMetrics(deal.financials)) {
    addNumeric(pm.wc_days);
    addNumeric(pm.debt_equity);
    addNumeric(pm.ebitda_margin_pct);
    addNumeric(pm.adj_ebitda_margin_pct);
    addNumeric(pm.pat_margin_pct);
    addNumeric(pm.ronw_pct);
    addNumeric(pm.revenue_yoy_pct);
  }
  // Include active price metrics plus floor & cap metrics
  for (const m of [
    ...calculatedMetrics,
    ...computeMasterFormulaRegistry(deal, deal.offer_price_floor),
    ...computeMasterFormulaRegistry(deal, deal.offer_price_cap),
  ]) {
    addNumeric(m.result);
    addNumeric(m.display_value);
  }
  for (const c of deal.cme_limits) {
    addNumeric(c.approved_limit_cr);
    addNumeric(c.utilized_cr);
  }

  // Regex captures currency/decimal/integer/multiple/percentage numeric tokens inside AI prose
  const tokenRegex = /(?:₹|INR\s*)?-?\d[\d,]*(?:\.\d+)?(?:x|%|d| Cr| Mn)?/g;
  const verifiedTokens: string[] = [];
  const ungroundedTokens: ParityMismatch[] = [];

  for (const sec of sections) {
    for (const para of sec.paragraphs) {
      if (para.origin !== 'AI-DRAFTED') continue;
      // Mask period identifiers (FY24, FY26, Q1, 3M, RHP p.118) before numeric audit
      const scrubbedText = para.text
        .replace(/\bFY\d{2}\b/g, 'FYXX')
        .replace(/\bQ[1-4]\b/g, 'QX')
        .replace(/\b3M\b/g, 'XM')
        .replace(/\bp\.\d+\b/g, 'p.XX');

      const matches = scrubbedText.matchAll(tokenRegex);
      for (const match of matches) {
        const fullToken = match[0].trim();
        const numMatch = fullToken.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
        if (!numMatch) continue;
        const numStr = numMatch[0];

        if (allowedNumericValues.has(numStr)) {
          verifiedTokens.push(fullToken);
        } else {
          const idx = match.index ?? 0;
          const start = Math.max(0, idx - 28);
          const end = Math.min(scrubbedText.length, idx + fullToken.length + 28);
          ungroundedTokens.push({
            section_name: sec.section_name,
            paragraph_id: para.id,
            token: fullToken,
            context_snippet: scrubbedText.slice(start, end),
          });
        }
      }
    }
  }

  return {
    passed: ungroundedTokens.length === 0,
    total_tokens_checked: verifiedTokens.length + ungroundedTokens.length,
    verified_tokens: verifiedTokens,
    ungrounded_tokens: ungroundedTokens,
    whitelist_size: allowedNumericValues.size,
  };
}
