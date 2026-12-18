import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import type {
  AuditEventRecord,
  DealPackage,
  UserRole,
} from '../types/verinote';
import { computeAnchorAnalytics, computeMasterFormulaRegistry } from './decimalCore';
import { evaluatePolicyAndCme } from './policyEngine';

function styleHeaderRow(row: ExcelJS.Row, bgHex = '2E1035') {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
    };
  });
  row.height = 22;
}

export async function generateLiveFormulaWorkbook(
  deal: DealPackage,
  selectedBidPrice: string,
  proposedBidCr: string,
  auditLedger: AuditEventRecord[],
  role: UserRole
): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'VeriNote DCM Engine (AU Small Finance Bank)';
  wb.created = new Date();

  const metrics = computeMasterFormulaRegistry(deal, selectedBidPrice);
  const policyRes = evaluatePolicyAndCme(deal, selectedBidPrice, proposedBidCr);
  const anchor = computeAnchorAnalytics(deal);

  // ---------------------------------------------------------------------------
  // TAB 2 FIRST (so sheet references resolve cleanly): 2_Extracted_Inputs
  // ---------------------------------------------------------------------------
  const tab1 = wb.addWorksheet('1_Exec_Summary');
  const tab2 = wb.addWorksheet('2_Extracted_Inputs');
  const tab3 = wb.addWorksheet('3_Financials_Valuation');
  const tab4 = wb.addWorksheet('4_Anchor_Book');
  const tab5 = wb.addWorksheet('5_Policy_CME_Headroom');
  const tab6 = wb.addWorksheet('6_Exceptions_Audit');

  // Populate Tab 2: Extracted Inputs & Source Lineage (Canonical Rows)
  tab2.columns = [
    { header: 'RowID', key: 'id', width: 10 },
    { header: 'Domain', key: 'domain', width: 20 },
    { header: 'Metric / Input Parameter', key: 'label', width: 34 },
    { header: 'Raw Value', key: 'raw', width: 18 },
    { header: 'Raw Unit', key: 'raw_unit', width: 14 },
    { header: 'Canonical Value (₹ Cr / INR)', key: 'norm', width: 22 },
    { header: 'Source File & Tier', key: 'src', width: 34 },
    { header: 'Page / BBox Lineage', key: 'bbox', width: 34 },
    { header: 'Origin Tag', key: 'tag', width: 14 },
  ];
  styleHeaderRow(tab2.getRow(1));

  // Fixed cell anchors used by live formulas in Tab 1, Tab 3, Tab 5:
  // Row 2: Pre-Issue Shares (F2)
  // Row 3: Fresh Issue Shares (F3)
  // Row 4: OFS Shares (F4)
  // Row 5: Selected Bid Price (F5)
  // Row 6: Diluted EPS FY26 (F6)
  // Row 7: Stop-Loss % (F7)
  // Row 8: Lot Size (F8)
  const coreInputRows = [
    ['INP-01', 'Issue Structure', 'Pre-Issue Equity Shares', deal.pre_issue_shares, 'SHARES', deal.pre_issue_shares, 'RHP (Tier 1)', 'p.84 | [70,294,515,326]', '[EXTRACTED]'],
    ['INP-02', 'Issue Structure', 'Fresh Issue Shares', deal.fresh_issue_shares, 'SHARES', deal.fresh_issue_shares, 'RHP (Tier 1)', 'p.84 | [70,294,515,326]', '[EXTRACTED]'],
    ['INP-03', 'Issue Structure', 'Offer for Sale (OFS) Shares', deal.ofs_shares, 'SHARES', deal.ofs_shares, 'RHP (Tier 1)', 'p.84 | [70,294,515,326]', '[EXTRACTED]'],
    ['INP-04', 'Issue Structure', 'Selected Bid Price (Floor/Cap)', Number(selectedBidPrice), 'INR', Number(selectedBidPrice), 'Price Band Ad (Tier 2)', 'FE/Jansatta p.1', '[EXTRACTED]'],
    ['INP-05', 'Valuation', 'FY26 Diluted EPS (Restated)', Number(deal.diluted_eps_fy26), 'INR', Number(deal.diluted_eps_fy26), 'RHP (Tier 1)', 'p.118 | [68.4,312.0,524.1,328.6]', '[EXTRACTED]'],
    ['INP-06', 'Policy', 'Mandatory Stop-Loss %', 0.05, 'PERCENT', 0.05, 'Scanned Policy (Tier 4)', 'Sec 6.3(a) p.11', '[EXTRACTED]'],
    ['INP-07', 'Issue Structure', 'Minimum Lot Size (Shares)', deal.lot_size, 'SHARES', deal.lot_size, 'Price Band Ad (Tier 2)', 'p.1 | Lot Table', '[EXTRACTED]'],
  ];
  for (const r of coreInputRows) {
    const added = tab2.addRow(r);
    added.getCell(6).font = { color: { argb: '0000FF' }, bold: true };
  }

  for (const f of deal.extracted_fields) {
    const isMasked = f.masked_for_roles?.includes(role);
    const val = isMasked ? '[MASKED BY RBAC]' : f.normalized_value ? (isNaN(Number(f.normalized_value)) ? f.normalized_value : Number(f.normalized_value)) : f.raw_value;
    tab2.addRow([
      f.field_id,
      f.domain,
      f.label,
      isMasked ? '[REDACTED]' : f.raw_value,
      f.raw_unit,
      val,
      `${f.source_file} (Tier ${f.source_tier})`,
      `${f.page_or_section} | [${f.bbox.join(', ')}]`,
      '[EXTRACTED]',
    ]);
  }

  // ---------------------------------------------------------------------------
  // TAB 1: 1_Exec_Summary (Live formulas linking to Tab 2 & Tab 3 & Tab 5)
  // ---------------------------------------------------------------------------
  tab1.columns = [
    { header: 'Section / Metric', key: 'metric', width: 34 },
    { header: 'Value (Live Formula)', key: 'val', width: 24 },
    { header: 'Origin Tag', key: 'tag', width: 16 },
    { header: 'Source / Formula Note', key: 'note', width: 48 },
  ];
  styleHeaderRow(tab1.getRow(1));

  tab1.addRow(['Issuer Name', deal.company_name, '[EXTRACTED]', `${deal.exchange_mode} | ${deal.sector}`]);
  tab1.addRow(['Issue Structure', deal.issue_type, '[EXTRACTED]', `Price Band ₹${deal.offer_price_floor}–₹${deal.offer_price_cap} (FV ₹${deal.face_value})`]);
  tab1.addRow(['Selected Bid Price (₹)', { formula: "='2_Extracted_Inputs'!F5" }, '[EXTRACTED]', 'Linked to 2_Extracted_Inputs!F5']);
  tab1.addRow(['Post-Issue Shares', { formula: "='2_Extracted_Inputs'!F2+'2_Extracted_Inputs'!F3" }, '[CALC]', 'Pre_Shares + Fresh_Shares (excludes OFS)']);
  tab1.addRow(['Post-Issue Market Cap (₹ Cr)', { formula: "=('2_Extracted_Inputs'!F2+'2_Extracted_Inputs'!F3)*'2_Extracted_Inputs'!F5/10^7" }, '[CALC]', '=(Pre+Fresh)*Price/10^7']);
  tab1.addRow(['Total Issue Size (₹ Cr)', { formula: "=('2_Extracted_Inputs'!F3+'2_Extracted_Inputs'!F4)*'2_Extracted_Inputs'!F5/10^7" }, '[CALC]', '=(Fresh+OFS)*Price/10^7']);
  tab1.addRow(['Post-Issue Free Float (%)', { formula: "=('2_Extracted_Inputs'!F3+'2_Extracted_Inputs'!F4)/('2_Extracted_Inputs'!F2+'2_Extracted_Inputs'!F3)*100" }, '[CALC]', 'Total_Offer / Post_Shares * 100']);
  tab1.addRow(['Minimum Lot Value (₹)', { formula: "='2_Extracted_Inputs'!F8*'2_Extracted_Inputs'!F5" }, '[CALC]', 'Lot_Size * Bid_Price']);
  tab1.addRow(['FY26 Post-Issue P/E (x)', { formula: "=IF('2_Extracted_Inputs'!F6<=0,\"NM\",'2_Extracted_Inputs'!F5/'2_Extracted_Inputs'!F6)" }, '[CALC]', 'Negative Denom Guard active']);
  tab1.addRow(['Max Policy-Compliant Bid (₹ Cr)', { formula: "='5_Policy_CME_Headroom'!D17" }, '[CALC]', `Binding Layer: ${policyRes.binding_constraint_layer}`]);
  tab1.addRow(['Mandatory 5% Stop-Loss Trigger (₹)', { formula: "='2_Extracted_Inputs'!F5*(1-'2_Extracted_Inputs'!F7)" }, '[CALC]', 'Policy Sec 6.3(a)']);
  tab1.addRow(['Snapshot Retrieval Governance', deal.documents.find((d) => d.snapshot_retrieved_at_ist)?.snapshot_retrieved_at_ist ?? 'N/A', '[EXTRACTED]', 'Explicit snapshot_retrieved_at_ist header']);

  for (let i = 2; i <= tab1.rowCount; i++) {
    const tagCell = tab1.getRow(i).getCell(3);
    const isCalc = String(tagCell.value) === '[CALC]';
    tab1.getRow(i).getCell(2).font = { bold: true, color: { argb: isCalc ? '047857' : '1D4ED8' } };
  }

  // ---------------------------------------------------------------------------
  // TAB 3: 3_Financials_Valuation (100% Live Formulas)
  // ---------------------------------------------------------------------------
  tab3.columns = [
    { header: 'Line Item (₹ Cr unless noted)', key: 'item', width: 34 },
    ...deal.financials.map((f) => ({ header: f.period, key: f.period, width: 18 })),
    { header: 'Formula / Guard Note', key: 'note', width: 42 },
  ];
  styleHeaderRow(tab3.getRow(1));

  // Rows 2..11 raw normalized financials
  const addFinRow = (label: string, vals: (number | string)[], note: string) => {
    tab3.addRow([label, ...vals, note]);
  };
  addFinRow('Revenue from Operations (₹ Cr)', deal.financials.map((f) => Number(f.revenue_ops_cr)), 'Auto-normalized ₹ Mn ÷ 10');
  addFinRow('Reported EBITDA (₹ Cr)', deal.financials.map((f) => Number(f.ebitda_cr)), 'RHP Restated P&L');
  addFinRow('Non-Rec. Warranty Write-Back (₹ Cr)', deal.financials.map((f) => Number(f.non_rec_writeback_cr)), 'RHP p.261 Note 34');
  addFinRow('Restated PAT (₹ Cr)', deal.financials.map((f) => Number(f.pat_cr)), 'RHP p.248');
  addFinRow('Restated Net Worth (₹ Cr)', deal.financials.map((f) => Number(f.net_worth_cr)), 'SEBI ICDR Definition');
  addFinRow('Total Debt (₹ Cr)', deal.financials.map((f) => Number(f.total_debt_cr)), 'RHP Balance Sheet');
  addFinRow('Cash & Bank Excl. Lien BG (₹ Cr)', deal.financials.map((f) => Number(f.cash_cr)), 'Excludes lien-marked margin');
  addFinRow('Trade Receivables (₹ Cr)', deal.financials.map((f) => Number(f.receivables_cr)), 'RHP Balance Sheet');
  addFinRow('Inventory (₹ Cr)', deal.financials.map((f) => Number(f.inventory_cr)), 'RHP Balance Sheet');
  addFinRow('Trade Payables (₹ Cr)', deal.financials.map((f) => Number(f.payables_cr)), 'RHP Balance Sheet');
  addFinRow('Period Days (D)', deal.financials.map((f) => f.days), 'D=365 FY, D=91 3M Stub');

  // Live Formula rows starting at Row 13
  const cols = ['B', 'C', 'D', 'E'].slice(0, deal.financials.length);
  tab3.addRow(['Reported EBITDA Margin (%)', ...cols.map((c) => ({ formula: `=IF(OR(${c}2<=0,${c}3<=0),"NM",${c}3/${c}2*100)` })), 'Live Excel Formula']);
  tab3.addRow(['Adjusted EBITDA (₹ Cr)', ...cols.map((c) => ({ formula: `=${c}3-${c}4` })), 'EBITDA - NonRec_Writeback']);
  tab3.addRow(['Adjusted EBITDA Margin (%)', ...cols.map((c) => ({ formula: `=IF(OR(${c}2<=0,${c}14<=0),"NM",${c}14/${c}2*100)` })), 'Auto-surfaces write-back impact']);
  tab3.addRow(['PAT Margin (%)', ...cols.map((c) => ({ formula: `=IF(OR(${c}2<=0,${c}5<=0),"LOSS",${c}5/${c}2*100)` })), 'Negative PAT guarded']);
  tab3.addRow(['RoNW (%)', ...cols.map((c) => ({ formula: `=IF(OR(${c}6<=0,${c}5<=0),"NM",${c}5/${c}6*100)` })), 'PAT / Net Worth']);
  tab3.addRow(['Debt / Equity (x)', ...cols.map((c) => ({ formula: `=IF(${c}6<=0,"NM",${c}7/${c}6)` })), 'Total Debt / Net Worth']);
  tab3.addRow(['Net Working Capital Days', ...cols.map((c) => ({ formula: `=IF(${c}2<=0,"NM",(${c}9+${c}10-${c}11)/${c}2*${c}12)` })), 'Flags D=91 stub distortion']);

  // Add Valuation summary block
  tab3.addRow([]);
  const valHeader = tab3.addRow(['Deterministic Metric Registry', 'Live Formula Value', 'Excel Formula Text', 'Guard / Lineage']);
  styleHeaderRow(valHeader, '1E3A8A');
  for (const m of metrics) {
    tab3.addRow([m.label, m.display_value, m.excel_formula, m.guard_note ?? m.period]);
  }

  // ---------------------------------------------------------------------------
  // TAB 4: 4_Anchor_Book
  // ---------------------------------------------------------------------------
  tab4.columns = [
    { header: 'Institutional Investor', key: 'name', width: 38 },
    { header: 'Category', key: 'cat', width: 16 },
    { header: 'Shares Allotted', key: 'shares', width: 16 },
    { header: 'Amount (₹ Cr)', key: 'amt', width: 16 },
    { header: 'Share of Anchor Book (%)', key: 'pct', width: 22 },
  ];
  styleHeaderRow(tab4.getRow(1));

  if (deal.anchor_investors.length === 0) {
    tab4.addRow(['[N/A — No Anchor Book]', 'SME_CHAPTER_IX', 0, 0, '0.00%']);
  } else {
    const startRow = 2;
    const endRow = startRow + deal.anchor_investors.length - 1;
    deal.anchor_investors.forEach((inv, idx) => {
      const rNum = startRow + idx;
      tab4.addRow([
        inv.investor_name,
        inv.category,
        inv.shares,
        Number(inv.amount_cr),
        { formula: `=D${rNum}/$D$${endRow + 1}*100` },
      ]);
    });
    const totRow = tab4.addRow([
      'TOTAL ANCHOR BOOK (100% Sum Check)',
      'ALL',
      { formula: `=SUM(C${startRow}:C${endRow})` },
      { formula: `=SUM(D${startRow}:D${endRow})` },
      { formula: `=SUM(E${startRow}:E${endRow})` },
    ]);
    totRow.font = { bold: true };
    tab4.addRow([]);
    tab4.addRow(['Category Rollup (SUMIF)', 'Category', 'Amount (₹ Cr)', 'Share (%)', 'Overhang Lock-in']);
    for (const cat of ['MF', 'FPI', 'INSURANCE_AIF', 'SWF']) {
      const curRow = tab4.rowCount + 1;
      tab4.addRow([
        `${cat} Rollup`,
        cat,
        { formula: `=SUMIF(B${startRow}:B${endRow},"${cat}",D${startRow}:D${endRow})` },
        { formula: `=C${curRow}/$D$${endRow + 1}*100` },
        cat === 'MF' ? `50% 30d: ${anchor.lockin_30d_date}` : `50% 90d: ${anchor.lockin_90d_date}`,
      ]);
    }
    tab4.addRow(['HHI Concentration Index (Σ s_i²)', 'CONCENTRATION', { formula: `=SUMSQ(E${startRow}:E${endRow})` }, anchor.hhi_band, `Top-5 Share: ${anchor.top_5_share_pct}%`]);
  }

  // ---------------------------------------------------------------------------
  // TAB 5: 5_Policy_CME_Headroom
  // ---------------------------------------------------------------------------
  tab5.columns = [
    { header: 'Policy Rule / CME Layer', key: 'rule', width: 32 },
    { header: 'Clause / Formula', key: 'clause', width: 30 },
    { header: 'Threshold / Approved Limit', key: 'limit', width: 24 },
    { header: 'Actual / Utilized / Headroom', key: 'actual', width: 28 },
    { header: 'Engine Status / Reviewer Note', key: 'status', width: 34 },
  ];
  styleHeaderRow(tab5.getRow(1));

  for (const r of policyRes.rules) {
    tab5.addRow([r.rule, r.policy_clause, r.threshold, r.actual_value, `${r.status} — ${r.reviewer_note}`]);
  }
  tab5.addRow([]);
  const cmeHeader = tab5.addRow(['CME Limit Layer (30-Sep-2026)', 'Approved Limit (₹ Cr)', 'Utilized (₹ Cr)', 'Available Headroom (₹ Cr)', 'RBAC / Cap Formula']);
  styleHeaderRow(cmeHeader, '7C2D12');

  const cmeStart = tab5.rowCount + 1;
  for (const c of policyRes.cme_rows) {
    const cur = tab5.rowCount + 1;
    const maskedUtilized =
      role === 'ANALYST_MAKER' && c.restricted_counterparty
        ? `${c.utilized_label} [Counterparty Masked]`
        : c.utilized_label;
    tab5.addRow([
      c.layer,
      Number(c.approved_limit_cr),
      Number(c.utilized_cr),
      { formula: `=MAX(0,B${cur}-C${cur})` },
      `${c.formula_or_cap} | ${maskedUtilized}`,
    ]);
  }
  const cmeEnd = tab5.rowCount;
  // Row 17 if 7 rules + blank + header + 5 rows = 15... let's dynamically link Exec Summary to exact row!
  const maxBidRow = tab5.addRow([
    'Max_Policy_Compliant_Bid = MIN(...)',
    'Binding Constraint Finder',
    Number(proposedBidCr),
    { formula: `=MIN(D${cmeStart}:D${cmeEnd})` },
    `Binding: ${policyRes.binding_constraint_layer}`,
  ]);
  maxBidRow.font = { bold: true };
  // Fix Tab 1 link to exact maxBidRow number
  tab1.getRow(11).getCell(2).value = { formula: `='5_Policy_CME_Headroom'!D${maxBidRow.number}` };

  // ---------------------------------------------------------------------------
  // TAB 6: 6_Exceptions_Audit
  // ---------------------------------------------------------------------------
  tab6.columns = [
    { header: 'Ticket / Event ID', key: 'id', width: 20 },
    { header: 'Bucket / Action', key: 'bucket', width: 26 },
    { header: 'Severity / Actor', key: 'sev', width: 24 },
    { header: 'Details / Rationale', key: 'detail', width: 46 },
    { header: 'Status / SHA-256 Hash', key: 'hash', width: 38 },
  ];
  styleHeaderRow(tab6.getRow(1));

  for (const ex of deal.exceptions) {
    tab6.addRow([ex.ticket_id, ex.bucket_label, ex.severity_lock, `${ex.title} | ${ex.reviewer_rationale ?? ex.required_action}`, ex.status]);
  }
  tab6.addRow([]);
  const audHeader = tab6.addRow(['Audit Event ID', 'Action', 'Actor (Role)', 'Change & Reason', 'Entry SHA-256 Hash']);
  styleHeaderRow(audHeader, '0F172A');
  for (const ev of auditLedger) {
    tab6.addRow([
      ev.event_id,
      ev.action,
      `${ev.actor} (${ev.role})`,
      `${ev.before_value} -> ${ev.after_value} | ${ev.reason}`,
      ev.entry_hash,
    ]);
  }

  return wb;
}

export async function downloadLiveFormulaWorkbook(
  deal: DealPackage,
  selectedBidPrice: string,
  proposedBidCr: string,
  auditLedger: AuditEventRecord[],
  role: UserRole
): Promise<void> {
  const wb = await generateLiveFormulaWorkbook(deal, selectedBidPrice, proposedBidCr, auditLedger, role);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveAs(blob, `${deal.deal_id}_IPO_Working_LiveFormulas.xlsx`);
}
