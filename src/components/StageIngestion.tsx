import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileCheck2,
  Lock,
  ShieldCheck,
  Table2,
  Upload,
} from 'lucide-react';
import { parseUploadedDocument, type ParsedUploadResult } from '../engine/documentParser';
import type { DealPackage, DocumentManifestEntry } from '../types/verinote';

interface Props {
  deal: DealPackage;
  onIngestParsedFile: (parsed: ParsedUploadResult) => void;
  onRunStressScenario: (scenario: 'UNPRICED_DRHP' | 'SKEWED_SCAN' | 'MIXED_UNITS') => void;
}

export function StageIngestion({ deal, onIngestParsedFile, onRunStressScenario }: Props) {
  const [selectedDocId, setSelectedDocId] = useState<string>(deal.documents[0]?.document_id ?? '');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [tabularPreview, setTabularPreview] = useState<string[][] | null>(null);
  const [parsingBusy, setParsingBusy] = useState(false);

  const activeDoc: DocumentManifestEntry =
    deal.documents.find((d) => d.document_id === selectedDocId) ?? deal.documents[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingBusy(true);
    try {
      const parsed = await parseUploadedDocument(file, deal.documents.length + 1);
      onIngestParsedFile(parsed);
      setSelectedDocId(parsed.manifest.document_id);
      setTabularPreview(parsed.tabular_preview ?? null);
      setUploadStatus(
        `Parsed ${file.name} (${parsed.manifest.page_count} pp) • SHA-256: ${parsed.manifest.sha256_checksum.slice(
          0,
          14
        )}... • Extracted ${parsed.extracted_fields.length} fields`
      );
    } finally {
      setParsingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Architecture Banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-700 uppercase">
            <Database className="h-4 w-4" /> Stage 1: DocVault Dual-Track Parser
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Registers every file in <code className="rounded bg-slate-100 px-1">document_registry</code> with 8
            immutable fields, SHA-256 hash, &amp; live <code className="rounded bg-slate-100 px-1">pdfjs-dist</code>{' '}
            page density classification (&lt;25 chars → Scanned OCR).
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-emerald-800 uppercase">
            <Lock className="h-4 w-4" /> Zero-LLM Bank Boundary Bypass
          </div>
          <p className="mt-1.5 text-xs text-emerald-900">
            Restricted <strong>30-Sep-2026 CME</strong> &amp; internal templates are parsed deterministically inside
            the bank boundary — never sent to external LLM APIs.
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-800 uppercase">
            <AlertTriangle className="h-4 w-4" /> Snapshot TTL Governance (&gt;24h)
          </div>
          <p className="mt-1.5 text-xs text-amber-900">
            Mutable market inputs require explicit <code className="rounded bg-amber-100 px-1">snapshot_retrieved_at_ist</code>.
            Age &gt; 24h auto-raises <strong>STALE_MARKET_DATA</strong> without halting RHP math.
          </p>
        </div>
      </div>

      {/* Upload & Stress-Test Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2E1035] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#43194d]">
            <Upload className="h-4 w-4 text-amber-300" />
            {parsingBusy ? 'Parsing Document...' : 'Upload PDF / XLSX / CSV / Scan (Live Parser)'}
            <input
              type="file"
              accept=".pdf,.xlsx,.csv,.txt,.png,.jpg,.jpeg"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
          {uploadStatus && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {uploadStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Adversarial Stress-Test (Sec 10.3):
          </span>
          <button
            onClick={() => onRunStressScenario('MIXED_UNITS')}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Test Mixed Units (₹Mn/₹Cr)
          </button>
          <button
            onClick={() => onRunStressScenario('UNPRICED_DRHP')}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              deal.unpriced_drhp
                ? 'border-amber-500 bg-amber-100 font-bold text-amber-900'
                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {deal.unpriced_drhp ? 'Exit Unpriced DRHP Mode' : 'Test Unpriced DRHP'}
          </button>
          <button
            onClick={() => onRunStressScenario('SKEWED_SCAN')}
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            Test Skewed Hindi Scan
          </button>
        </div>
      </div>

      {/* Optional Tabular Preview for uploaded XLSX / CSV */}
      {tabularPreview && tabularPreview.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-xs">
          <div className="flex items-center gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
            <Table2 className="h-4 w-4" /> Zero-LLM Parsed Tabular Preview ({activeDoc.file_name})
          </div>
          <div className="overflow-x-auto p-3">
            <table className="w-full text-left font-mono-num text-[11px]">
              <tbody>
                {tabularPreview.map((row, idx) => (
                  <tr key={idx} className={idx === 0 ? 'bg-slate-100 font-bold' : 'border-t border-slate-100'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5 text-slate-800">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manifest Table + JSON Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-sm font-bold text-slate-800">
              Official Input Package &amp; 6-Tier Source Hierarchy ({deal.documents.length} Files)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">File &amp; OCR Engine</th>
                  <th className="px-3 py-2.5">Hierarchy Tier</th>
                  <th className="px-3 py-2.5">Confidentiality</th>
                  <th className="px-3 py-2.5">Snapshot / Governance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deal.documents.map((doc) => {
                  const active = activeDoc?.document_id === doc.document_id;
                  return (
                    <tr
                      key={doc.document_id}
                      onClick={() => setSelectedDocId(doc.document_id)}
                      className={`cursor-pointer transition ${
                        active ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{doc.file_name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {doc.ocr_engine} • {doc.page_count} pp
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold text-white ${
                            doc.hierarchy_tier === 1
                              ? 'bg-[#2E1035]'
                              : doc.hierarchy_tier === 2
                                ? 'bg-fuchsia-700'
                                : doc.hierarchy_tier === 3
                                  ? 'bg-blue-700'
                                  : doc.hierarchy_tier === 4
                                    ? 'bg-orange-700'
                                    : 'bg-amber-600'
                          }`}
                        >
                          {doc.tier_label}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`font-semibold ${
                            doc.confidentiality === 'RESTRICTED_BANK'
                              ? 'text-rose-700'
                              : doc.confidentiality === 'INTERNAL_REDACTED'
                                ? 'text-amber-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {doc.confidentiality}
                        </span>
                        {doc.zero_llm_bypass && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            <ShieldCheck className="h-3 w-3" /> ZERO-LLM BYPASS
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[11px] text-slate-600">
                        <div>{doc.ingestion_control}</div>
                        {doc.is_stale && (
                          <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            STALE_MARKET_DATA (&gt;24h TTL)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Immutable 8-Field Manifest JSON */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase">
              <FileCheck2 className="h-4 w-4 text-indigo-600" /> 8-Field Ingestion Manifest
            </div>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono-num text-[10px] text-slate-600">
              {activeDoc.document_id}
            </span>
          </div>
          <pre className="flex-1 overflow-x-auto rounded-lg bg-slate-900 p-3.5 font-mono-num text-[11px] leading-relaxed text-amber-200">
            {JSON.stringify(
              {
                document_id: activeDoc.document_id,
                file_name: activeDoc.file_name,
                doc_type: activeDoc.doc_type,
                version_or_date: activeDoc.version_or_date,
                source_owner: activeDoc.source_owner,
                confidentiality: activeDoc.confidentiality,
                sha256_checksum: activeDoc.sha256_checksum,
                ingested_at_ist: activeDoc.ingested_at_ist,
                snapshot_retrieved_at_ist: activeDoc.snapshot_retrieved_at_ist,
                ocr_engine: activeDoc.ocr_engine,
              },
              null,
              2
            )}
          </pre>
        </div>
      </div>
    </div>
  );
}