"use client";

import { useRef, useState } from "react";
import { FileSpreadsheet, Upload, Download, Loader2 } from "lucide-react";

interface ExcelToolbarProps {
  module:
    | "leads"
    | "clients"
    | "quotations"
    | "office-entries"
    | "inventory"
    | "assets"
    | "vendors"
    | "purchase-orders"
    | "expenses"
    | "invoices"
    | "payslips"
    | "cashbook";
  canImport?: boolean;
  portalMode?: "admin" | "staff";
  onImported?: () => void;
  onNotify?: (msg: string, type: "success" | "error") => void;
  compact?: boolean;
}

export default function ExcelToolbar({
  module,
  canImport = false,
  portalMode = "admin",
  onImported,
  onNotify,
  compact = false,
}: ExcelToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "template" | "import" | null>(null);
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};

  const downloadFile = async (kind: "export" | "template") => {
    setBusy(kind);
    try {
      const res = await fetch(`/api/excel/${module}/${kind}`, {
        credentials: "include",
        headers,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        onNotify?.(json?.message || `Failed to download Excel ${kind}`, "error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        kind === "template"
          ? `${module}-import-template.xlsx`
          : `${module}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify?.(
        kind === "template"
          ? `Downloaded Excel sample template (.xlsx)`
          : `Exported formatted Excel workbook (.xlsx)`,
        "success"
      );
    } catch {
      onNotify?.("Network error downloading Excel file", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/excel/${module}/import`, {
        method: "POST",
        credentials: "include",
        headers,
        body: fd,
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onNotify?.(json.message || `Imported ${json.imported} row(s)`, "success");
        onImported?.();
      } else {
        onNotify?.(json?.message || "Excel import failed", "error");
      }
    } catch {
      onNotify?.("Network error importing file", "error");
    } finally {
      setBusy(null);
    }
  };

  const btnCls = compact
    ? "h-9 px-2.5 text-[11px]"
    : "h-10 px-3 text-xs";

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => void downloadFile("export")}
        title={`Export formatted Excel (.xlsx) for ${module}`}
        className={`${btnCls} inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap`}
      >
        {busy === "export" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>Excel</span>
      </button>

      {canImport && (
        <>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void downloadFile("template")}
            title="Download formatted sample Excel template (.xlsx)"
            className={`${btnCls} inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap`}
          >
            {busy === "template" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">Sample</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => inputRef.current?.click()}
            title="Import from Excel (.xlsx) or CSV (.csv)"
            className={`${btnCls} inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap`}
          >
            {busy === "import" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Import XLSX</span>
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </>
      )}
    </div>
  );
}
