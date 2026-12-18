import Decimal from 'decimal.js';
import type {
  ConflictCandidate,
  Criticality,
  ExceptionTicket,
  ExtractedFieldRecord,
} from '../types/verinote';

export interface AdjudicationResult {
  field_key: string;
  status: 'AUTO_VERIFIED' | 'PENDING_REVIEWER_ADJUDICATION' | 'ABSTAIN_MISSING';
  winning_record: ExtractedFieldRecord | null;
  recommended_tier: number | null;
  unique_cluster_count: number;
  exception_raised: ExceptionTicket | null;
}

/**
 * Never-Silent 6-Tier Conflict Adjudicator (Section 4.3):
 * - Tier 1: RHP | Tier 2: NSE/Issuer/BRLM/Ads | Tier 3: Anchor
 * - Tier 4: Policy/CME | Tier 5: Public Snaps | Tier 6: Prev Notes (BLOCKED)
 * - Tolerance: rel_tol = Decimal("0.0001") (0.01%)
 * - Never silently picks when authoritative sources disagree.
 */
export function adjudicateField(
  fieldKey: string,
  label: string,
  candidates: ExtractedFieldRecord[],
  criticality: Criticality = 'CRITICAL'
): AdjudicationResult {
  // Tier 6 (Previous Notes / Templates) is explicitly BLOCKED from factual adjudication
  const valid = candidates.filter(
    (c) =>
      c.source_tier >= 1 &&
      c.source_tier <= 5 &&
      c.validation_status !== 'ABSTAIN_MISSING' &&
      c.raw_value.trim() !== ''
  );

  if (valid.length === 0) {
    return {
      field_key: fieldKey,
      status: 'ABSTAIN_MISSING',
      winning_record: null,
      recommended_tier: null,
      unique_cluster_count: 0,
      exception_raised: {
        ticket_id: `EXC-AUTO-${fieldKey.toUpperCase().slice(0, 8)}`,
        bucket: 'MISSING_FIELDS',
        bucket_label: '1. Missing Fields',
        field_key: fieldKey,
        title: `Missing Mandatory Field: ${label}`,
        trigger_condition: 'Mandatory schema key returned ABSTAIN/NULL across Tiers 1–5 (zero fabrication allowed).',
        severity_lock: 'CRITICAL / LOCK',
        required_action: 'Upload missing addendum or manually enter with cited proof & rationale.',
        status: 'OPEN',
        blocks_auto_conclusion: criticality === 'CRITICAL',
      },
    };
  }

  // Sort ascending by source_tier (Tier 1 highest priority)
  const sorted = [...valid].sort((a, b) => a.source_tier - b.source_tier);
  const highest = sorted[0];

  // Cluster candidates within 0.01% relative tolerance (Decimal("0.0001"))
  const relTol = new Decimal('0.0001');
  const clusters: { rep: string; isNumeric: boolean }[] = [];

  for (const cand of sorted) {
    const rawStr = (cand.normalized_value ?? cand.raw_value).replace(/,/g, '').trim();
    const numMatch = rawStr.match(/^-?\d+(?:\.\d+)?$/);

    if (numMatch) {
      const val = new Decimal(rawStr);
      let matched = false;
      for (const cl of clusters) {
        if (!cl.isNumeric) continue;
        const rep = new Decimal(cl.rep);
        const denom = Decimal.max(rep.abs(), val.abs(), new Decimal('1e-12'));
        const relDiff = val.minus(rep).abs().div(denom);
        if (relDiff.lte(relTol)) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        clusters.push({ rep: val.toString(), isNumeric: true });
      }
    } else {
      const normText = rawStr.toLowerCase().replace(/\s+/g, ' ');
      if (!clusters.some((cl) => !cl.isNumeric && cl.rep === normText)) {
        clusters.push({ rep: normText, isNumeric: false });
      }
    }
  }

  if (clusters.length === 1) {
    return {
      field_key: fieldKey,
      status: 'AUTO_VERIFIED',
      winning_record: highest,
      recommended_tier: highest.source_tier,
      unique_cluster_count: 1,
      exception_raised: null,
    };
  }

  // Never silently pick when sources disagree (>0.01% variance or text mismatch)
  const conflictCandidates: ConflictCandidate[] = sorted.map((c, idx) => ({
    source_tier: c.source_tier as 1 | 2 | 3 | 4 | 5,
    source_label: `[Tier ${c.source_tier}] ${c.page_or_section.split('|')[0].trim()}`,
    file_name: c.source_file,
    page_or_section: c.page_or_section,
    value: c.normalized_value ?? c.raw_value,
    numeric_value: c.normalized_value ?? c.raw_value,
    badge: idx === 0 ? 'RECOMMENDED' : c.source_tier === 5 ? 'STALE / ROUNDED' : 'DISCREPANCY',
    bbox: c.bbox,
  }));

  return {
    field_key: fieldKey,
    status: 'PENDING_REVIEWER_ADJUDICATION',
    winning_record: null,
    recommended_tier: highest.source_tier,
    unique_cluster_count: clusters.length,
    exception_raised: {
      ticket_id: `EXC-ARB-${fieldKey.toUpperCase().slice(0, 8)}`,
      bucket: 'CONFLICTING_VALUES',
      bucket_label: '2. Conflicting Values',
      field_key: fieldKey,
      title: `Source Variance on ${label}`,
      trigger_condition: `${clusters.length} distinct clusters across Tiers 1–5 exceed 0.01% tolerance.`,
      severity_lock: 'CRITICAL / LOCK',
      required_action: 'Select winning value from 6-tier hierarchy panel; record rationale & timestamp.',
      status: 'OPEN',
      blocks_auto_conclusion: criticality === 'CRITICAL',
      candidates: conflictCandidates,
    },
  };
}
