"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownUp,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Users,
  Printer,
  Loader2,
  Building2,
} from "lucide-react";
import PrintableReportSheet, { type ReportColumn } from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv, downloadJsonFile, parseCsvText } from "@/lib/exportUtils";

type ExportFormat = "csv" | "json" | "pdf";
type ImportTarget = "staff" | "crm_leads" | "sop_templates";

interface CollectionSpec {
  id: string;
  group: "HR_WORKSPHERE" | "CRM_ERP" | "HOLDING";
  label: string;
  subtitle: string;
  headers: string[];
  fetchRows: () => Promise<{ raw: any[]; tableRows: unknown[][] }>;
}

const istToday = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
const istDaysAgo = (days: number) => new Date(Date.now() + 5.5 * 3600000 - days * 86400000).toISOString().slice(0, 10);
const istMonth = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 7);

const COLLECTIONS: CollectionSpec[] = [
  {
    id: "hr_staff",
    group: "HR_WORKSPHERE",
    label: "Staff Directory & RBAC",
    subtitle: "Employees, roles, phones & codes",
    headers: ["Emp Code", "Name", "Email", "Phone", "Designation", "Department", "Role", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/admin-users", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.users || json?.data || [];
      return {
        raw,
        tableRows: raw.map((u: any) => [
          u.employeeCode || "-",
          u.name || "-",
          u.email || "-",
          u.phone || "-",
          u.designation || "Staff Officer",
          u.department || "General",
          u.role || "employee",
          u.status || "ACTIVE",
        ]),
      };
    },
  },
  {
    id: "hr_field_gps",
    group: "HR_WORKSPHERE",
    label: "Field GPS Check-Ins & Outs",
    subtitle: "Live punches, coordinates & accuracy",
    headers: ["Employee", "Type", "Purpose", "Address", "Latitude", "Longitude", "Accuracy (m)", "Timestamp IST"],
    fetchRows: async () => {
      const res = await fetch("/api/work/field-checkins", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.checkIns || [];
      return {
        raw,
        tableRows: raw.map((c: any) => [
          c.employee?.name || "-",
          c.type || "-",
          c.purpose || "-",
          c.address || "-",
          c.latitude ?? "-",
          c.longitude ?? "-",
          Math.round(Number(c.accuracy) || 0),
          c.timestamp ? new Date(c.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "-",
        ]),
      };
    },
  },
  {
    id: "hr_work_reports",
    group: "HR_WORKSPHERE",
    label: "Daily Work Reports (Last 30d)",
    subtitle: "Venture, mode, hours & review status",
    headers: ["Date", "Employee", "Company", "Mode", "Hours", "Status", "Work Summary", "Tomorrow Plan"],
    fetchRows: async () => {
      const res = await fetch(
        `/api/work/sop/work-reports?fromDate=${istDaysAgo(30)}&toDate=${istToday()}`,
        { credentials: "include", cache: "no-store" }
      );
      const json = await res.json();
      const raw = json?.reports || [];
      return {
        raw,
        tableRows: raw.map((r: any) => [
          r.date || "-",
          r.employee?.name || "-",
          r.primaryVenture || r.ventureKey || "HOLDING",
          r.workMode || "OFFICE",
          `${r.hoursWorked || 0}h`,
          r.status || "SUBMITTED",
          r.workSummary || "-",
          r.tomorrowPlan || "-",
        ]),
      };
    },
  },
  {
    id: "hr_leaves",
    group: "HR_WORKSPHERE",
    label: "Staff Leave Requests",
    subtitle: "Applied, approved & rejected leaves",
    headers: ["Employee", "Type", "From Date", "To Date", "Status", "Reason", "Admin Remark"],
    fetchRows: async () => {
      const res = await fetch("/api/work/leaves", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.leaves || [];
      return {
        raw,
        tableRows: raw.map((lv: any) => [
          lv.employee?.name || "-",
          lv.leaveType || "-",
          lv.fromDate || "-",
          lv.toDate || "-",
          lv.status || "-",
          lv.reason || "-",
          lv.adminRemark || "-",
        ]),
      };
    },
  },
  {
    id: "hr_payroll",
    group: "HR_WORKSPHERE",
    label: `ERM Payroll (${istMonth()})`,
    subtitle: "Salary slips, gross & net payouts",
    headers: ["Slip #", "Month", "Employee", "Present Days", "Gross", "Reimbursements", "Deductions", "Net Pay", "Status"],
    fetchRows: async () => {
      const res = await fetch(`/api/erm/payslips?month=${encodeURIComponent(istMonth())}`, {
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      const raw = json?.slips || [];
      return {
        raw,
        tableRows: raw.map((s: any) => [
          s.slipNumber || "-",
          s.month || "-",
          s.employee?.name || "-",
          s.presentDays ?? 0,
          `₹${Number(s.grossSalary || 0).toLocaleString("en-IN")}`,
          `₹${Number(s.reimbursements || 0).toLocaleString("en-IN")}`,
          `₹${Number(s.deductions || 0).toLocaleString("en-IN")}`,
          `₹${Number(s.netPay || 0).toLocaleString("en-IN")}`,
          s.status || "-",
        ]),
      };
    },
  },
  {
    id: "crm_leads",
    group: "CRM_ERP",
    label: "Unified CRM Leads",
    subtitle: "Multi-venture sales pipeline",
    headers: ["Code", "Name", "Company", "Phone", "Venture", "Stage", "Est. Value", "Assignee"],
    fetchRows: async () => {
      const res = await fetch("/api/crm/leads", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.leads || [];
      return {
        raw,
        tableRows: raw.map((l: any) => [
          l.leadCode || "-",
          l.name || "-",
          l.companyName || "-",
          l.phone || "-",
          l.ventureKey || "-",
          l.stage || "-",
          `₹${Number(l.estimatedValue || 0).toLocaleString("en-IN")}`,
          l.assignedTo?.name || "Unassigned",
        ]),
      };
    },
  },
  {
    id: "erp_inventory",
    group: "CRM_ERP",
    label: "ERP Stock & Inventory",
    subtitle: "SKUs, current stock & unit cost",
    headers: ["SKU", "Item Name", "Category", "Venture", "Stock", "Unit", "Unit Cost", "Supplier"],
    fetchRows: async () => {
      const res = await fetch("/api/erp/inventory", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.items || [];
      return {
        raw,
        tableRows: raw.map((i: any) => [
          i.sku || "-",
          i.name || "-",
          i.category || "-",
          i.ventureKey || "-",
          i.currentStock ?? 0,
          i.unit || "-",
          `₹${Number(i.unitCost || 0).toLocaleString("en-IN")}`,
          i.supplierName || "-",
        ]),
      };
    },
  },
  {
    id: "erp_expenses",
    group: "CRM_ERP",
    label: "Staff Expense Claims",
    subtitle: "Field bills & approval status",
    headers: ["Code", "Staff", "Title", "Category", "Venture", "Amount", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/erp/expenses", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.expenses || [];
      return {
        raw,
        tableRows: raw.map((e: any) => [
          e.expenseCode || "-",
          e.employee?.name || "-",
          e.title || "-",
          e.category || "-",
          e.ventureKey || "-",
          `₹${Number(e.amount || 0).toLocaleString("en-IN")}`,
          e.status || "-",
        ]),
      };
    },
  },
  {
    id: "erp_invoices",
    group: "CRM_ERP",
    label: "Client GST Invoices",
    subtitle: "Billing, payments & dues",
    headers: ["Invoice #", "Client", "Venture", "Grand Total", "Paid", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/erp/invoices", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.invoices || [];
      return {
        raw,
        tableRows: raw.map((i: any) => [
          i.invoiceNumber || "-",
          i.clientName || "-",
          i.ventureKey || "-",
          `₹${Number(i.grandTotal || 0).toLocaleString("en-IN")}`,
          `₹${Number(i.paidAmount || 0).toLocaleString("en-IN")}`,
          i.status || "-",
        ]),
      };
    },
  },
  {
    id: "hipro_quotes",
    group: "HOLDING",
    label: "HiPRO Quotes Pipeline",
    subtitle: "Civil engineering inquiries",
    headers: ["Name", "Email", "Phone", "Project Type", "Location", "Budget", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/quote", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.success && Array.isArray(json.data) ? json.data : [];
      return {
        raw,
        tableRows: raw.map((q: any) => [
          q.name || "-",
          q.email || "-",
          q.phone || "-",
          q.projectType || "-",
          q.location || "-",
          q.budget || "-",
          q.status || "-",
        ]),
      };
    },
  },
  {
    id: "hbs_leads",
    group: "HOLDING",
    label: "Hind Building (HBS) Leads",
    subtitle: "Waterproofing customer inquiries",
    headers: ["Name", "Phone", "Service", "Estimated Area", "City", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/hbs/leads", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.success && Array.isArray(json.data) ? json.data : [];
      return {
        raw,
        tableRows: raw.map((l: any) => [
          l.name || "-",
          l.phone || "-",
          l.serviceNeeded || "-",
          l.estimatedArea || "-",
          l.city || "-",
          l.status || "-",
        ]),
      };
    },
  },
  {
    id: "vendor_kyc",
    group: "HOLDING",
    label: "Vendor Partner KYC",
    subtitle: "Contractor empanelment records",
    headers: ["Company Name", "Contact", "Email", "Phone", "Category", "Grade", "Status"],
    fetchRows: async () => {
      const res = await fetch("/api/empanelment/admin/applications", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      const raw = json?.success && Array.isArray(json.applications) ? json.applications : [];
      return {
        raw,
        tableRows: raw.map((a: any) => [
          a.companyName || "-",
          a.contactPerson || "-",
          a.email || "-",
          a.phone || "-",
          a.category || "-",
          a.grade || "-",
          a.status || "-",
        ]),
      };
    },
  },
];

export default function DataToolsPage() {
  const [exporting, setExporting] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [printPreview, setPrintPreview] = useState<{
    title: string;
    subtitle: string;
    columns: ReportColumn[];
    rows: Array<Record<string, any>>;
    csvHeaders: string[];
    csvRows: unknown[][];
    filename: string;
  } | null>(null);

  const [importTarget, setImportTarget] = useState<ImportTarget>("staff");
  const [importRawText, setImportRawText] = useState("");
  const [importDefaultPwd, setImportDefaultPwd] = useState("Hipro@1234");
  const [importing, setImporting] = useState(false);

  const handleExport = async (spec: CollectionSpec, format: ExportFormat) => {
    setExporting(`${spec.id}:${format}`);
    setStatusBanner(null);
    try {
      const { raw, tableRows } = await spec.fetchRows();
      if (!raw.length) {
        setStatusBanner({
          type: "error",
          text: `No records currently exist in "${spec.label}" (0 rows returned).`,
        });
        return;
      }
      const dateStr = istToday();
      const baseName = `hp_${spec.id}_${dateStr}`;

      if (format === "csv") {
        downloadExcelCsv(`${baseName}.csv`, spec.headers, tableRows);
        setStatusBanner({ type: "success", text: `Downloaded ${raw.length} rows as Excel CSV (${baseName}.csv).` });
      } else if (format === "json") {
        downloadJsonFile(`${baseName}.json`, {
          metadata: {
            holding: "Hindustan Projects Group Master HQ",
            collection: spec.id,
            exportedAt: new Date().toISOString(),
            totalRows: raw.length,
          },
          data: raw,
        });
        setStatusBanner({ type: "success", text: `Downloaded ${raw.length} records as JSON (${baseName}.json).` });
      } else {
        const columns: ReportColumn[] = spec.headers.map((h, i) => ({ key: `c${i}`, label: h }));
        const mappedRows = tableRows.map((row) => {
          const obj: Record<string, any> = {};
          row.forEach((cell, i) => {
            obj[`c${i}`] = cell;
          });
          return obj;
        });
        setPrintPreview({
          title: spec.label,
          subtitle: spec.subtitle,
          columns,
          rows: mappedRows,
          csvHeaders: spec.headers,
          csvRows: tableRows,
          filename: `${baseName}.csv`,
        });
      }
    } catch {
      setStatusBanner({ type: "error", text: `Failed to fetch "${spec.label}". Verify your permission & connection.` });
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadImportSample = () => {
    if (importTarget === "staff") {
      downloadExcelCsv(
        "sample-staff-import.csv",
        ["name", "email", "phone", "designation", "department", "employeeCode", "password", "permissions"],
        [["Amit Kumar", "amit.kumar@hindustanprojects.in", "9876543210", "Site Engineer", "Engineering", "", "Hipro@1234", "staff-tasks|staff-sop"]]
      );
    } else if (importTarget === "crm_leads") {
      downloadExcelCsv(
        "sample-crm-leads.csv",
        ["name", "phone", "email", "companyName", "city", "ventureKey", "estimatedValue", "requirements"],
        [["Ramesh Verma", "9829012345", "ramesh@example.com", "Verma Builders", "Bhilwara", "HIPRO", "250000", "Waterproofing work"]]
      );
    } else {
      downloadExcelCsv(
        "sample-sop-templates.csv",
        ["title", "description", "ventureCode", "department", "cutoffTime", "items"],
        [["Evening Site & CRM Wrap-Up", "Daily closing checklist", "ALL", "ALL", "19:00", "Update CRM follow-ups | Upload site photos | Submit daily work summary"]]
      );
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportRawText(text);
    setStatusBanner({ type: "success", text: `Loaded "${file.name}". Review preview count & click Import Now.` });
  };

  const parsedPreviewCount = (() => {
    const t = importRawText.trim();
    if (!t) return 0;
    if (t.startsWith("[") || t.startsWith("{")) {
      try {
        const parsed = JSON.parse(t);
        return Array.isArray(parsed) ? parsed.length : Array.isArray(parsed?.data) ? parsed.data.length : 0;
      } catch {
        return 0;
      }
    }
    return parseCsvText(t).length;
  })();

  const handleExecuteImport = async () => {
    if (!importRawText.trim()) {
      setStatusBanner({ type: "error", text: "Please upload or paste a CSV / JSON file first." });
      return;
    }
    setImporting(true);
    setStatusBanner(null);
    try {
      let rows: Array<Record<string, any>> = [];
      const trimmed = importRawText.trim();
      if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
        const parsed = JSON.parse(trimmed);
        rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : [];
      } else {
        rows = parseCsvText(trimmed);
      }

      if (rows.length === 0) {
        setStatusBanner({ type: "error", text: "No valid rows could be parsed from your CSV/JSON input." });
        return;
      }

      if (importTarget === "staff") {
        const res = await fetch("/api/admin-users/import-csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ rows, defaultPassword: importDefaultPwd.trim() || "Hipro@1234" }),
        });
        const json = await res.json();
        if (!res.ok) {
          setStatusBanner({ type: "error", text: json?.error || "Staff import failed" });
        } else {
          setStatusBanner({
            type: json.importedCount > 0 ? "success" : "error",
            text: `Staff Import Done: ${json.importedCount || 0} created, ${json.skippedCount || 0} skipped.${json.errors?.[0] ? ` (${json.errors[0].reason})` : ""}`,
          });
        }
      } else if (importTarget === "crm_leads") {
        const res = await fetch("/api/crm/leads/import-csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ rows }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setStatusBanner({ type: "error", text: json?.message || "CRM leads import failed" });
        } else {
          setStatusBanner({ type: "success", text: json.message || `Imported ${json.importedCount} leads.` });
        }
      } else {
        let createdCount = 0;
        for (const r of rows.slice(0, 50)) {
          const title = String(r.title || r.Title || "").trim();
          const rawItems = Array.isArray(r.items)
            ? r.items
            : String(r.items || r.Items || "")
                .split(/[|;]/)
                .map((s) => s.trim())
                .filter(Boolean);
          if (!title || rawItems.length === 0) continue;
          const res = await fetch("/api/work/sop/templates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              title,
              description: String(r.description || ""),
              ventureCode: String(r.ventureCode || "ALL"),
              department: String(r.department || "ALL"),
              cutoffTime: /^\d{2}:\d{2}$/.test(String(r.cutoffTime || "")) ? r.cutoffTime : "19:00",
              items: rawItems,
            }),
          });
          if (res.ok) createdCount += 1;
        }
        setStatusBanner({
          type: createdCount > 0 ? "success" : "error",
          text: `Imported ${createdCount} SOP checklist template(s).`,
        });
      }
    } catch {
      setStatusBanner({ type: "error", text: "Import failed — check JSON/CSV syntax and try again." });
    } finally {
      setImporting(false);
    }
  };

  const renderGroup = (groupKey: CollectionSpec["group"], title: string, accent: string, icon: React.ReactNode) => {
    const items = COLLECTIONS.filter((c) => c.group === groupKey);
    return (
      <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${accent}`}>
        <div className="flex items-center gap-2">
          {icon}
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">{title}</h3>
        </div>
        <div className="space-y-2 text-xs">
          {items.map((spec) => (
            <div
              key={spec.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200/80"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">{spec.label}</p>
                <p className="text-[10px] text-slate-500 truncate">{spec.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {(["csv", "json", "pdf"] as ExportFormat[]).map((fmt) => {
                  const busy = exporting === `${spec.id}:${fmt}`;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      disabled={exporting !== null}
                      onClick={() => void handleExport(spec, fmt)}
                      className={`h-8 px-2.5 rounded-lg text-[10px] font-bold uppercase cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 ${
                        fmt === "pdf"
                          ? "bg-slate-900 hover:bg-slate-800 text-white"
                          : fmt === "json"
                          ? "bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      }`}
                    >
                      {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : fmt === "pdf" ? <Printer className="w-3 h-3" /> : null}
                      <span>{fmt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      {/* Top Header Banner */}
      <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 shadow-sm p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Master Cockpit</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <ArrowDownUp className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                Universal HR, WorkSphere &amp; Portal Export / Import Center
              </h1>
              <p className="text-xs md:text-sm text-slate-500 mt-0.5">
                Live Excel CSV (UTF-8 ₹ BOM), structured JSON, multi-page PDF reports &amp; verified batch CSV/JSON import.
              </p>
            </div>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2.5 ${
            statusBanner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {statusBanner.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Section 1: Export & PDF Center */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/80 p-4 sm:p-6 shadow-sm space-y-5">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider font-mono flex items-center gap-2">
            <Download className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Live Data Export (CSV · JSON · PDF)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every CSV includes Excel UTF-8 BOM so ₹ symbols &amp; Indian formatting stay intact. Click PDF for clean multi-page A4 print preview.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {renderGroup(
            "HR_WORKSPHERE",
            "HR, Attendance, GPS & Payroll",
            "bg-indigo-50/40 border-indigo-100",
            <Users className="w-4 h-4 text-indigo-600 shrink-0" />
          )}
          {renderGroup(
            "CRM_ERP",
            "CRM, Inventory & Finance",
            "bg-emerald-50/40 border-emerald-100",
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          {renderGroup(
            "HOLDING",
            "HiPRO, HBS & Vendor Hub",
            "bg-amber-50/40 border-amber-100",
            <Building2 className="w-4 h-4 text-amber-600 shrink-0" />
          )}
        </div>
      </div>

      {/* Section 2: Real Batch Data Import */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/80 p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider font-mono flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Real Batch Data Import (CSV / JSON)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload or paste CSV/JSON to create staff accounts, import CRM leads, or load SOP checklist templates.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadImportSample}
            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Import Target Module</label>
            <select
              value={importTarget}
              onChange={(e) => setImportTarget(e.target.value as ImportTarget)}
              className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-bold text-slate-800"
            >
              <option value="staff">Staff Directory (Employees)</option>
              <option value="crm_leads">CRM Pipeline Leads</option>
              <option value="sop_templates">Daily SOP Checklist Templates</option>
            </select>
          </div>
          {importTarget === "staff" && (
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Default Temp Password</label>
              <input
                type="text"
                value={importDefaultPwd}
                onChange={(e) => setImportDefaultPwd(e.target.value)}
                className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-mono font-bold"
              />
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Upload CSV / JSON File</label>
            <input
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileSelect}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs file:mr-2 file:px-2.5 file:py-1 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
            CSV / JSON Content ({parsedPreviewCount} rows detected)
          </label>
          <textarea
            rows={5}
            value={importRawText}
            onChange={(e) => setImportRawText(e.target.value)}
            placeholder="Select a CSV/JSON file above or paste CSV rows directly here..."
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 font-mono text-[11px]"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={importing || parsedPreviewCount === 0}
            onClick={() => void handleExecuteImport()}
            className="h-10 inline-flex items-center gap-2 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{importing ? "Importing..." : `Import ${parsedPreviewCount} Row(s)`}</span>
          </button>
        </div>
      </div>

      {printPreview && (
        <PrintableReportSheet
          isOpen={true}
          onClose={() => setPrintPreview(null)}
          title={printPreview.title}
          subtitle={printPreview.subtitle}
          ventureName="Master HQ Data Export"
          columns={printPreview.columns}
          rows={printPreview.rows}
          onDownloadCsv={() => downloadExcelCsv(printPreview.filename, printPreview.csvHeaders, printPreview.csvRows)}
        />
      )}
    </div>
  );
}
