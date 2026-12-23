"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X } from "lucide-react";

export interface ReportColumn {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
}

export interface ReportSection {
  title: string;
  columns: ReportColumn[];
  rows: Array<Record<string, any>>;
  emptyText?: string;
}

export interface PrintableReportSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  ventureName?: string;
  generatedBy?: string;
  filtersSummary?: Array<{ label: string; value: string }>;
  kpis?: Array<{ label: string; value: string | number; tone?: "slate" | "emerald" | "indigo" | "amber" | "rose" }>;
  columns?: ReportColumn[];
  rows?: Array<Record<string, any>>;
  sections?: ReportSection[];
  onDownloadCsv?: () => void;
  csvLabel?: string;
}

const KPI_TONE_CLASSES: Record<string, string> = {
  slate: "bg-slate-50 border-slate-200 text-slate-900",
  emerald: "bg-emerald-50 border-emerald-200 text-emerald-900",
  indigo: "bg-indigo-50 border-indigo-200 text-indigo-900",
  amber: "bg-amber-50 border-amber-200 text-amber-900",
  rose: "bg-rose-50 border-rose-200 text-rose-900",
};

export default function PrintableReportSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  ventureName = "WorkSphere HR & Operations",
  generatedBy,
  filtersSummary = [],
  kpis = [],
  columns = [],
  rows = [],
  sections,
  onDownloadCsv,
  csvLabel = "Export CSV",
}: PrintableReportSheetProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const effectiveSections: ReportSection[] =
    sections && sections.length > 0
      ? sections
      : [{ title: title, columns, rows, emptyText: "No matching records found for selected filters." }];

  const generatedStamp = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const content = (
    <div className="fixed inset-0 z-[9990] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="print-sheet print-sheet--multipage bg-white rounded-t-3xl sm:rounded-3xl max-w-5xl w-full max-h-[92dvh] overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-8 space-y-5 text-xs shadow-2xl border border-slate-200">
        {/* Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Print & Save PDF Preview</p>
            <p className="text-sm font-black text-slate-900 truncate">{title}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onDownloadCsv && (
              <button
                type="button"
                onClick={onDownloadCsv}
                className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{csvLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shadow-sm"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corporate Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-indigo-600">
              HINDUSTAN PROJECTS GROUP · {ventureName}
            </p>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{title}</h1>
            {subtitle && <p className="text-xs text-slate-600 mt-0.5">{subtitle}</p>}
            <p className="text-[10px] text-slate-500 mt-1">
              Head Office: Bhilwara, Rajasthan · www.hindustanprojects.in
            </p>
          </div>
          <div className="sm:text-right text-[11px] text-slate-600 space-y-0.5 shrink-0">
            <p className="font-bold text-slate-800">Generated: {generatedStamp} IST</p>
            {generatedBy && <p>Prepared By: {generatedBy}</p>}
          </div>
        </div>

        {/* Active Filter Pills */}
        {filtersSummary.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {filtersSummary.map((f, i) => (
              <span
                key={`${f.label}-${i}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200"
              >
                <span className="text-slate-500">{f.label}:</span>
                <span className="text-slate-900 font-bold">{f.value}</span>
              </span>
            ))}
          </div>
        )}

        {/* KPI Cards */}
        {kpis.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {kpis.map((k, idx) => (
              <div
                key={`${k.label}-${idx}`}
                className={`p-3 rounded-xl border ${KPI_TONE_CLASSES[k.tone || "slate"] || KPI_TONE_CLASSES.slate}`}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">{k.label}</p>
                <p className="text-base sm:text-lg font-black mt-0.5">{k.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Report Sections */}
        <div className="space-y-6">
          {effectiveSections.map((sec, sIdx) => (
            <div key={`${sec.title}-${sIdx}`} className="space-y-2">
              {(effectiveSections.length > 1 || sec.title !== title) && (
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <h2 className="text-xs font-black uppercase tracking-wider text-slate-800">{sec.title}</h2>
                  <span className="text-[10px] font-mono text-slate-500">{sec.rows.length} rows</span>
                </div>
              )}

              {sec.rows.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500 font-medium">
                  {sec.emptyText || "No records available."}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-900 text-white">
                      <tr>
                        {sec.columns.map((col) => (
                          <th
                            key={col.key}
                            className={`px-3 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                              col.align === "right"
                                ? "text-right"
                                : col.align === "center"
                                ? "text-center"
                                : "text-left"
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {sec.rows.map((r, rIdx) => (
                        <tr key={rIdx} className={rIdx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                          {sec.columns.map((col) => (
                            <td
                              key={col.key}
                              className={`px-3 py-2 text-[11px] text-slate-800 align-top ${
                                col.align === "right"
                                  ? "text-right font-mono"
                                  : col.align === "center"
                                  ? "text-center"
                                  : "text-left"
                              }`}
                            >
                              {r[col.key] !== undefined && r[col.key] !== null && r[col.key] !== ""
                                ? String(r[col.key])
                                : "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
          <span>System-generated confidential HR & Operations document · Hindustan Projects HQ</span>
          <span>WorkSphere ERP</span>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
