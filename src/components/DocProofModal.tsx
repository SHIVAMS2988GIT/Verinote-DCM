import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { CheckCircle2, FileSearch, ShieldAlert, X } from 'lucide-react';
import type { DocumentManifestEntry, ExtractedFieldRecord, UserRole } from '../types/verinote';

interface Props {
  field: ExtractedFieldRecord | null;
  document?: DocumentManifestEntry;
  role: UserRole;
  onClose: () => void;
}

export function DocProofModal({ field, document, role, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfRendered, setPdfRendered] = useState(false);

  useEffect(() => {
    setPdfRendered(false);
    if (!field || !document?.object_url || !document.file_name.toLowerCase().endsWith('.pdf')) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch(document.object_url!);
        const buf = await resp.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
        const pageNum = Math.min(Math.max(1, field.page_number), pdf.numPages);
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.15 });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;

        // Draw highlighted BBox overlay onto rendered PDF canvas
        const [x1, y1, x2, y2] = field.bbox;
        const [vx1, vy1] = viewport.convertToViewportPoint(x1, y2);
        const [vx2, vy2] = viewport.convertToViewportPoint(x2, y1);
        ctx.save();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.5;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        const rx = Math.min(vx1, vx2);
        const ry = Math.min(vy1, vy2);
        const rw = Math.max(80, Math.abs(vx2 - vx1));
        const rh = Math.max(18, Math.abs(vy2 - vy1));
        ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
        ctx.strokeRect(rx - 4, ry - 4, rw + 8, rh + 8);
        ctx.restore();

        if (!cancelled) setPdfRendered(true);
      } catch {
        if (!cancelled) setPdfRendered(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [field, document]);

  if (!field) return null;

  const isMasked = field.masked_for_roles?.includes(role);
  const lowConf = field.confidence < 0.85;
  const isImageDoc =
    document?.object_url && /\.(png|jpg|jpeg|webp)$/i.test(document.file_name);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-white shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between bg-[#2E1035] px-5 py-3 text-white">
          <div className="flex items-center gap-3">
            <FileSearch className="h-5 w-5 text-amber-400" />
            <div>
              <div className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
                Click-to-Verify BBox Lineage • Tier {field.source_tier}
              </div>
              <div className="text-sm font-bold">
                {field.source_file} — {field.page_or_section}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            aria-label="Close proof viewer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Split-Screen Content */}
        <div className="grid flex-1 grid-cols-1 gap-0 overflow-y-auto md:grid-cols-12">
          {/* Left: Live PDF Canvas / Uploaded Image / Reference BBox Render */}
          <div className="border-b border-slate-200 bg-slate-900 p-5 text-slate-100 md:col-span-7 md:border-r md:border-b-0">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
              <span>
                PDF VIEWER: <strong className="text-white">{field.source_file}</strong>
              </span>
              <span className="font-mono-num">
                PAGE {field.page_number} • BBox [{field.bbox.join(', ')}]
              </span>
            </div>

            {document?.object_url && document.file_name.toLowerCase().endsWith('.pdf') && (
              <div className="mb-4 overflow-auto rounded-lg border border-slate-700 bg-white p-2">
                <canvas ref={canvasRef} className="mx-auto max-w-full" />
                {!pdfRendered && (
                  <div className="p-4 text-center text-xs text-slate-500">
                    Rendering PDF page {field.page_number} via pdfjs-dist...
                  </div>
                )}
              </div>
            )}

            {isImageDoc && (
              <div className="mb-4 overflow-hidden rounded-lg border border-amber-500 bg-white p-2">
                <img
                  src={document.object_url}
                  alt={field.source_file}
                  className="mx-auto max-h-80 object-contain"
                />
              </div>
            )}

            {(!document?.object_url || !pdfRendered) && !isImageDoc && (
              <div className="relative rounded-lg border border-slate-700 bg-white p-6 text-slate-800 shadow-inner">
                <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2 text-[11px] font-semibold text-slate-500">
                  <span>{field.domain.toUpperCase()}</span>
                  <span>TIER {field.source_tier} DOCUMENT EXTRACT</span>
                </div>

                <div className="space-y-2 text-xs text-slate-400">
                  <div className="h-2.5 w-3/4 rounded bg-slate-100" />
                  <div className="h-2.5 w-5/6 rounded bg-slate-100" />
                </div>

                {/* Highlighted Bounding Box */}
                <div className="my-4 rounded-md border-2 border-amber-500 bg-amber-50/90 p-4 shadow-sm">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-amber-800">
                    <span>{field.label}</span>
                    <span className="font-mono-num">BBox: [{field.bbox.join(', ')}]</span>
                  </div>
                  <div className="my-2 rounded bg-white p-3 font-mono-num text-sm font-semibold text-slate-900 shadow-2xs">
                    {isMasked ? '[REDACTED BY RBAC POLICY MASK]' : field.verbatim_excerpt}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        lowConf ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {lowConf ? (
                        <ShieldAlert className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      OCR Confidence: {(field.confidence * 100).toFixed(1)}%
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono-num text-[10px] text-amber-300">
                      {field.raw_unit} → {field.unit}
                    </span>
                  </div>
                </div>

                {field.bilingual_note && (
                  <div className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                    <strong>Bilingual OCR Alert:</strong> {field.bilingual_note}
                  </div>
                )}

                <div className="space-y-2 text-xs text-slate-400">
                  <div className="h-2.5 w-2/3 rounded bg-slate-100" />
                  <div className="h-2.5 w-4/5 rounded bg-slate-100" />
                </div>
              </div>
            )}

            {field.cropped_image_ref && (
              <div className="mt-4 rounded-lg border border-amber-500/40 bg-slate-800 p-3">
                <div className="mb-1 text-xs font-semibold text-amber-300">
                  Auto-Cropped Table Cell PNG Proof ({field.cropped_image_ref})
                </div>
                <p className="text-[11px] text-slate-300">
                  Triggered automatically because OCR confidence {(field.confidence * 100).toFixed(1)}% &lt; 85.0% threshold.
                  Attached to Workbench Exception Card for side-by-side Maker verification.
                </p>
              </div>
            )}
          </div>

          {/* Right: Canonical ExtractedFieldRecord JSON */}
          <div className="flex flex-col bg-slate-50 p-5 md:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                Output Object #1: ExtractedFieldRecord
              </span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                {field.validation_status}
              </span>
            </div>
            <pre className="flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono-num text-xs leading-relaxed text-emerald-300">
              {JSON.stringify(
                {
                  ...field,
                  raw_value: isMasked ? '[MASKED]' : field.raw_value,
                  normalized_value: isMasked ? '[MASKED]' : field.normalized_value,
                  verbatim_excerpt: isMasked ? '[MASKED BY RBAC]' : field.verbatim_excerpt,
                },
                null,
                2
              )}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
