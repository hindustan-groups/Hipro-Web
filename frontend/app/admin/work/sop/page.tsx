"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv, formatTime12h } from "@/lib/exportUtils";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  ArrowLeft,
  ClipboardCheck,
  Plus,
  Trash2,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Download,
  Printer,
  Search,
  Filter,
  LayoutGrid,
  List,
  Eye,
  X,
  FileText,
  Calendar,
  MessageSquare,
} from "lucide-react";

const STATUS_LABELS: Record<string, string> = {
  SUBMITTED: "Pending Review",
  REVIEWED: "Reviewed",
  NEEDS_REVISION: "Needs Revision",
  ON_TIME: "On Time",
  LATE: "Late",
  PENDING: "Pending",
  MISSED: "Missed",
  ON_LEAVE: "On Leave",
  WEEKLY_OFF: "Weekly Off",
};

const formatStatusLabel = (status?: string) =>
  (status && STATUS_LABELS[status]) || status || "Pending";

const getInitials = (name?: string) =>
  (name || "ST")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "ST";

const reportBadgeClasses = (status?: string) =>
  status === "REVIEWED"
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : status === "NEEDS_REVISION"
    ? "bg-amber-50 text-amber-800 border-amber-200"
    : "bg-indigo-50 text-indigo-700 border-indigo-200";

const reportAccentBar = (status?: string) =>
  status === "REVIEWED"
    ? "bg-emerald-500"
    : status === "NEEDS_REVISION"
    ? "bg-amber-500"
    : "bg-indigo-500";

const EVENING_CUTOFF_PRESETS = [
  { val: "18:00", label: "6:00 PM" },
  { val: "18:30", label: "6:30 PM" },
  { val: "19:00", label: "7:00 PM" },
  { val: "19:30", label: "7:30 PM" },
  { val: "20:00", label: "8:00 PM" },
  { val: "21:00", label: "9:00 PM" },
];

const istOffsetStr = (daysOffset = 0) =>
  new Date(Date.now() + 5.5 * 3600000 + daysOffset * 86400000).toISOString().slice(0, 10);

export default function AdminWorkSopPage() {
  const [fromDate, setFromDate] = useState(() => istOffsetStr(0));
  const [toDate, setToDate] = useState(() => istOffsetStr(0));
  const [filterEmployeeId, setFilterEmployeeId] = useState("ALL");
  const [filterDepartment, setFilterDepartment] = useState("ALL");
  const [filterVenture, setFilterVenture] = useState("ALL");
  const [filterWorkMode, setFilterWorkMode] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [sopTab, setSopTab] = useState<"reports" | "checklists">("reports");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<any[]>([]);
  const [compliance, setCompliance] = useState<{ summary?: any; rows: any[] }>({ rows: [] });
  const [workReports, setWorkReports] = useState<any[]>([]);
  const [missingStaff, setMissingStaff] = useState<any[]>([]);
  const [reportSummary, setReportSummary] = useState<any>(null);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [ventures, setVentures] = useState<Array<{ id: string; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [departments, setDepartments] = useState<string[]>([
    "General",
    "Engineering",
    "Operations",
    "Sales & Leads",
    "Marketing & CMS",
    "IT & Digital",
    "HR & Admin",
  ]);

  const [showForm, setShowForm] = useState(false);
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [threeSixtyTarget, setThreeSixtyTarget] = useState<{ id: string; date?: string } | null>(null);
  const [newItemText, setNewItemText] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    ventureCode: "ALL",
    officeId: "ALL",
    department: "ALL",
    assignedToId: "",
    cutoffTime: "19:00",
    items: ["Review assigned tasks & update status", "Log field/client/store updates"],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const reportParams = new URLSearchParams({
        fromDate,
        toDate,
      });
      if (filterEmployeeId !== "ALL") reportParams.set("employeeId", filterEmployeeId);
      if (filterDepartment !== "ALL") reportParams.set("department", filterDepartment);
      if (filterVenture !== "ALL") reportParams.set("ventureKey", filterVenture);
      if (filterWorkMode !== "ALL") reportParams.set("workMode", filterWorkMode);
      if (filterStatus !== "ALL" && ["SUBMITTED", "REVIEWED", "NEEDS_REVISION"].includes(filterStatus)) {
        reportParams.set("status", filterStatus);
      }
      if (searchQuery.trim()) reportParams.set("search", searchQuery.trim());

      const dailyParams = new URLSearchParams({ date: toDate });
      if (filterEmployeeId !== "ALL") dailyParams.set("employeeId", filterEmployeeId);
      if (filterDepartment !== "ALL") dailyParams.set("department", filterDepartment);
      if (filterVenture !== "ALL") dailyParams.set("ventureCode", filterVenture);
      if (filterStatus !== "ALL" && ["ON_TIME", "LATE", "PENDING", "MISSED", "ON_LEAVE", "WEEKLY_OFF"].includes(filterStatus)) {
        dailyParams.set("status", filterStatus);
      }
      if (searchQuery.trim()) dailyParams.set("search", searchQuery.trim());

      const [tJson, dJson, oJson, sJson, depJson, rJson] = await Promise.all([
        fetch("/api/work/sop/templates", { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/work/sop/daily?${dailyParams}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetchCachedJson("/api/work/org-config", { ttlMs: 60000 }),
        fetchCachedJson("/api/work/staff-options", { ttlMs: 60000 }),
        fetchCachedJson("/api/admin-users/departments", { ttlMs: 60000 }),
        fetch(`/api/work/sop/work-reports?${reportParams}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
      ]);

      if (tJson?.success) setTemplates(tJson.templates || []);
      if (dJson?.success) setCompliance({ summary: dJson.summary, rows: dJson.rows || [] });
      if (rJson?.success) {
        setWorkReports(rJson.reports || []);
        setMissingStaff(rJson.missingStaff || []);
        setReportSummary(rJson.summary || null);
      }
      if (oJson?.success) {
        setVentures(oJson.ventures || []);
        setBranches(oJson.officeBranches || []);
      }
      if (sJson?.success) setStaff(sJson.staff || []);
      if (depJson?.success && Array.isArray(depJson.departments)) setDepartments(depJson.departments);
      if (tJson && !tJson.success && dJson && !dJson.success && rJson && !rJson.success) {
        setToast({ message: rJson.message || "Could not load Daily SOP reports. Please try again.", type: "error" });
      }
    } catch {
      setToast({ message: "Network error loading Daily SOP & Work Reports. Please retry.", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, filterEmployeeId, filterDepartment, filterVenture, filterWorkMode, filterStatus, searchQuery]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const applyPresetRange = (preset: "today" | "yesterday" | "7d") => {
    if (preset === "today") {
      const t = istOffsetStr(0);
      setFromDate(t);
      setToDate(t);
    } else if (preset === "yesterday") {
      const y = istOffsetStr(-1);
      setFromDate(y);
      setToDate(y);
    } else {
      setFromDate(istOffsetStr(-6));
      setToDate(istOffsetStr(0));
    }
  };

  const resetFilters = () => {
    const today = istOffsetStr(0);
    setFromDate(today);
    setToDate(today);
    setFilterEmployeeId("ALL");
    setFilterDepartment("ALL");
    setFilterVenture("ALL");
    setFilterWorkMode("ALL");
    setFilterStatus("ALL");
    setSearchQuery("");
  };

  const handleAddChecklistItem = () => {
    if (!newItemText.trim()) return;
    setForm((prev) => ({ ...prev, items: [...prev.items, newItemText.trim()] }));
    setNewItemText("");
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.items.length === 0) return;
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/sop/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast({ message: json.message || "Daily SOP template created!", type: "success" });
        setShowForm(false);
        setForm({
          title: "",
          description: "",
          ventureCode: "ALL",
          officeId: "ALL",
          department: "ALL",
          assignedToId: "",
          cutoffTime: "19:00",
          items: ["Review assigned tasks & update status"],
        });
        void loadData();
      } else {
        setToast({ message: json?.message || "Failed to save SOP template.", type: "error" });
      }
    } catch {
      setToast({ message: "Network error saving SOP template.", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFixMorningCutoff = async (id: string) => {
    try {
      const res = await fetch(`/api/work/sop/templates/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ cutoffTime: "19:00" }),
      });
      if (res.ok) {
        setToast({ message: "Cutoff updated to 7:00 PM (19:00 IST)", type: "success" });
        void loadData();
      } else {
        setToast({ message: "Failed to update cutoff time.", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating cutoff time.", type: "error" });
    }
  };

  const handleToggleTemplate = async (id: string, currentActive: boolean) => {
    try {
      const res = await fetch(`/api/work/sop/templates/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !currentActive }),
      });
      if (!res.ok) {
        setToast({ message: "Could not update SOP template status.", type: "error" });
        return;
      }
      void loadData();
    } catch {
      setToast({ message: "Network error updating SOP template.", type: "error" });
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!window.confirm("Delete this Daily SOP template?")) return;
    try {
      const res = await fetch(`/api/work/sop/templates/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) {
        setToast({ message: "Could not delete SOP template.", type: "error" });
        return;
      }
      setToast({ message: "SOP template deleted.", type: "success" });
      void loadData();
    } catch {
      setToast({ message: "Network error deleting SOP template.", type: "error" });
    }
  };

  const handleReviewReport = async (id: string, status: "REVIEWED" | "NEEDS_REVISION") => {
    setReviewingId(id);
    try {
      const adminRemark = remarkDrafts[id] ?? "";
      const res = await fetch(`/api/work/sop/work-reports/${id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status, adminRemark }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setToast({ message: json.message || `Report marked as ${formatStatusLabel(status)}.`, type: "success" });
        setSelectedReport((prev: any) =>
          prev && prev.id === id ? { ...prev, status, adminRemark: adminRemark || prev.adminRemark } : prev
        );
        void loadData();
      } else {
        setToast({ message: json?.message || "Could not update report status.", type: "error" });
      }
    } catch {
      setToast({ message: "Network error saving review remark.", type: "error" });
    } finally {
      setReviewingId(null);
    }
  };

  const handleExportCurrentCsv = () => {
    if (sopTab === "reports") {
      downloadExcelCsv(
        `daily-work-reports-${fromDate}-to-${toDate}.csv`,
        ["Date", "Emp Code", "Employee", "Department", "Company", "Work Mode", "Hours", "Metrics", "Work Summary", "Tomorrow Plan", "Blockers", "Status", "Admin Remark"],
        workReports.map((rep) => [
          rep.date,
          rep.employee?.employeeCode || "",
          rep.employee?.name || "",
          rep.employee?.department || "",
          rep.primaryVenture || rep.ventureKey || "HOLDING",
          rep.workMode || "OFFICE",
          String(rep.hoursWorked || 0),
          rep.metricsJson || "{}",
          rep.workSummary || "",
          rep.tomorrowPlan || "",
          rep.blockers || "",
          rep.status,
          rep.adminRemark || "",
        ])
      );
    } else {
      downloadExcelCsv(
        `sop-checklist-compliance-${toDate}.csv`,
        ["Date", "Emp Code", "Employee", "Department", "SOP Checklist", "Company", "Cutoff", "Done/Total", "Status", "Remarks"],
        compliance.rows.map((r) => [
          toDate,
          r.employee?.employeeCode || "",
          r.employee?.name || "",
          r.employee?.department || "",
          r.templateTitle,
          r.ventureCode,
          r.cutoffTimeLabel || formatTime12h(r.cutoffTime),
          `${r.completedCount}/${r.totalItems}`,
          r.status,
          r.remarks || "",
        ])
      );
    }
  };

  const parseMetricsSummary = (raw?: string) => {
    try {
      const m = JSON.parse(raw || "{}");
      const chips: string[] = [];
      if (m.calls) chips.push(`${m.calls} Calls`);
      if (m.visits) chips.push(`${m.visits} Visits`);
      if (m.tasksClosed) chips.push(`${m.tasksClosed} Tasks`);
      if (m.followUps) chips.push(`${m.followUps} Follow-Ups`);
      return chips;
    } catch {
      return [];
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Daily SOP &amp; Work Reports</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Unlocks after staff Check-Out · Filter by date, dept, company, mode &amp; export CSV/PDF.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={handleExportCurrentCsv}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintReport(true)}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{showForm ? "Close Builder" : "New Daily SOP"}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2 border ${
            toast.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.type === "error" ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className={`w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer shrink-0 ${
              toast.type === "error" ? "hover:bg-red-100" : "hover:bg-emerald-100"
            }`}
          >
            ✕
          </button>
        </div>
      )}

      {/* Rich Admin Filter Toolbar */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 space-y-3 text-xs shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-500 mr-1">
              <Filter className="w-3.5 h-3.5" /> Quick Dates:
            </span>
            <button type="button" onClick={() => applyPresetRange("today")} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
              Today
            </button>
            <button type="button" onClick={() => applyPresetRange("yesterday")} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
              Yesterday
            </button>
            <button type="button" onClick={() => applyPresetRange("7d")} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
              Last 7 Days
            </button>
          </div>
          <button type="button" onClick={resetFilters} className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer">
            Reset Filters
          </button>
        </div>

        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2 ${sopTab === "reports" ? "lg:grid-cols-7" : "lg:grid-cols-6"}`}>
          {sopTab === "reports" && (
            <div>
              <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  if (e.target.value > toDate) setToDate(e.target.value);
                }}
                className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-mono font-bold text-base sm:text-[11px]"
              />
            </div>
          )}
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">
              {sopTab === "reports" ? "To Date" : "Date"}
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                if (e.target.value < fromDate) setFromDate(e.target.value);
              }}
              className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-mono font-bold text-base sm:text-[11px]"
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Employee</label>
            <select value={filterEmployeeId} onChange={(e) => setFilterEmployeeId(e.target.value)} className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-bold text-base sm:text-[11px]">
              <option value="ALL">All Staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Department</label>
            <select value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)} className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-bold text-base sm:text-[11px]">
              <option value="ALL">All Depts</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Company</label>
            <select value={filterVenture} onChange={(e) => setFilterVenture(e.target.value)} className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-bold text-base sm:text-[11px]">
              <option value="ALL">All Companies</option>
              {ventures.map((v) => (
                <option key={v.id} value={v.id.toUpperCase()}>{v.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Work Mode</label>
            <select value={filterWorkMode} onChange={(e) => setFilterWorkMode(e.target.value)} className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-bold text-base sm:text-[11px]">
              <option value="ALL">All Modes</option>
              <option value="OFFICE">Office</option>
              <option value="FIELD">Field</option>
              <option value="HYBRID">Hybrid</option>
              <option value="WFH">WFH</option>
            </select>
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Status</label>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl px-2 font-bold text-base sm:text-[11px]">
              <option value="ALL">All Statuses</option>
              {sopTab === "reports" ? (
                <>
                  <option value="SUBMITTED">Pending Review</option>
                  <option value="REVIEWED">Reviewed</option>
                  <option value="NEEDS_REVISION">Needs Revision</option>
                </>
              ) : (
                <>
                  <option value="ON_TIME">On Time</option>
                  <option value="LATE">Late</option>
                  <option value="PENDING">Pending</option>
                  <option value="MISSED">Missed</option>
                  <option value="ON_LEAVE">On Leave</option>
                  <option value="WEEKLY_OFF">Weekly Off</option>
                </>
              )}
            </select>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 sm:top-2.5" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search summary, deliverables, tomorrow plan, blockers or employee name..."
            className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 text-base sm:text-xs outline-none focus:bg-white focus:border-indigo-400"
          />
        </div>
      </div>

      {/* 2-Tab Navigation */}
      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-slate-200/80 p-1 rounded-2xl text-xs">
        <button
          type="button"
          onClick={() => setSopTab("reports")}
          className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${
            sopTab === "reports" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Work Reports ({workReports.length})
        </button>
        <button
          type="button"
          onClick={() => setSopTab("checklists")}
          className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${
            sopTab === "checklists" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          SOP Checklists &amp; Compliance ({templates.length})
        </button>
      </div>

      {/* Tab 1: Daily Work Reports Review */}
      {sopTab === "reports" &&
        (loading ? (
          <div className="rounded-3xl bg-white border border-slate-200 py-14 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
            <p className="text-xs text-slate-500 font-semibold mt-2">Loading daily work reports...</p>
          </div>
        ) : (
        <div className="space-y-4">
          {reportSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5">
                <p className="text-[10px] font-bold uppercase text-slate-400 font-mono">Reports</p>
                <p className="text-xl font-black text-slate-900 mt-0.5">{reportSummary.totalReports}</p>
              </div>
              <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-3.5">
                <p className="text-[10px] font-bold uppercase text-indigo-700 font-mono">Pending Review</p>
                <p className="text-xl font-black text-indigo-900 mt-0.5">{reportSummary.submittedCount}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono">Reviewed</p>
                <p className="text-xl font-black text-emerald-900 mt-0.5">{reportSummary.reviewedCount}</p>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
                <p className="text-[10px] font-bold uppercase text-amber-700 font-mono">Missing (Working)</p>
                <p className="text-xl font-black text-amber-900 mt-0.5">{reportSummary.missingCount}</p>
              </div>
              <div className="rounded-2xl bg-slate-900 text-white p-3.5 col-span-2 sm:col-span-1">
                <p className="text-[10px] font-bold uppercase text-slate-400 font-mono">Logged Hours</p>
                <p className="text-xl font-black mt-0.5">{reportSummary.totalHours}h</p>
              </div>
            </div>
          )}

          {fromDate === toDate && missingStaff.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs space-y-2">
              <p className="font-bold text-amber-900">
                Not Submitted Yet ({toDate}) — {missingStaff.length} Working Staff (Leave/Off excluded):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingStaff.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => setThreeSixtyTarget({ id: ms.id, date: toDate })}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-950 font-bold hover:border-indigo-400 cursor-pointer"
                  >
                    <span>{ms.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                        ms.punchStatus === "CHECKED_OUT"
                          ? "bg-rose-100 text-rose-700"
                          : ms.punchStatus === "CHECKED_IN"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {ms.punchStatus === "CHECKED_OUT"
                        ? "Out · No Report"
                        : ms.punchStatus === "CHECKED_IN"
                        ? "On Duty"
                        : "No Punch"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reports Header + Cards / Table View Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                Employee Daily Work Reports
              </h2>
              <p className="text-[11px] text-slate-500">
                {fromDate === toDate ? toDate : `${fromDate} → ${toDate}`} · {workReports.length} report{workReports.length === 1 ? "" : "s"} found
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/80 p-1 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 font-bold cursor-pointer transition ${
                  viewMode === "cards" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`h-8 px-3 rounded-lg inline-flex items-center gap-1.5 font-bold cursor-pointer transition ${
                  viewMode === "table" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>

          {workReports.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200 px-6 py-14 text-center space-y-2">
              <FileText className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No work reports found</p>
              <p className="text-xs text-slate-400">Try widening the date range or clicking Reset Filters above.</p>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {workReports.map((rep) => {
                const metricChips = parseMetricsSummary(rep.metricsJson);
                const isBusy = reviewingId === rep.id;
                return (
                  <article
                    key={rep.id}
                    className="rounded-3xl bg-white border border-slate-200 shadow-2xs hover:shadow-sm transition overflow-hidden flex flex-col"
                  >
                    <div className={`h-1 w-full ${reportAccentBar(rep.status)}`} />
                    <div className="p-4 sm:p-5 flex flex-col gap-3.5 flex-1">
                      {/* Card Top: Employee + Status */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-2xl bg-slate-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                            {getInitials(rep.employee?.name)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => rep.employee?.id && setThreeSixtyTarget({ id: rep.employee.id, date: rep.date })}
                              className="text-sm font-black text-slate-900 hover:text-indigo-700 hover:underline truncate block text-left cursor-pointer max-w-full"
                            >
                              {rep.employee?.name || "Unknown Staff"}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-600">
                                <Calendar className="w-3 h-3" /> {rep.date}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-slate-600">{rep.employee?.department || "General"}</span>
                            </div>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border whitespace-nowrap shrink-0 ${reportBadgeClasses(rep.status)}`}>
                          {formatStatusLabel(rep.status)}
                        </span>
                      </div>

                      {/* Metadata Chips */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          {rep.primaryVenture || rep.ventureKey || "HOLDING"}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
                          {rep.workMode || "OFFICE"}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {rep.hoursWorked || 0}h
                        </span>
                        {metricChips.map((chip) => (
                          <span key={chip} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                            {chip}
                          </span>
                        ))}
                      </div>

                      {/* Work Done Summary */}
                      <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Work Done</p>
                        <p className="text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre-line line-clamp-4">
                          {rep.workSummary || "No summary provided."}
                        </p>
                      </div>

                      {/* Tomorrow's Plan / Deliverables / Blockers */}
                      {(rep.tomorrowPlan || rep.tasksCompleted || rep.blockers) && (
                        <div className="space-y-2 text-xs">
                          {rep.tomorrowPlan && (
                            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2">
                              <span className="text-[10px] font-black uppercase text-indigo-600 block mb-0.5">Tomorrow&apos;s Plan</span>
                              <p className="text-indigo-950 line-clamp-2 leading-snug">{rep.tomorrowPlan}</p>
                            </div>
                          )}
                          {rep.tasksCompleted && (
                            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2">
                              <span className="text-[10px] font-black uppercase text-emerald-700 block mb-0.5">Deliverables</span>
                              <p className="text-emerald-950 line-clamp-2 leading-snug">{rep.tasksCompleted}</p>
                            </div>
                          )}
                          {rep.blockers && (
                            <div className="rounded-xl bg-rose-50/80 border border-rose-200 px-3 py-2">
                              <span className="text-[10px] font-black uppercase text-rose-700 block mb-0.5">Blockers / Help Needed</span>
                              <p className="text-rose-900 line-clamp-2 leading-snug">{rep.blockers}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Footer Review Bar */}
                      <div className="mt-auto pt-3 border-t border-slate-100 space-y-2">
                        <div className="relative">
                          <MessageSquare className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3 sm:top-2.5" />
                          <input
                            value={remarkDrafts[rep.id] ?? rep.adminRemark ?? ""}
                            onChange={(e) => setRemarkDrafts((p) => ({ ...p, [rep.id]: e.target.value }))}
                            placeholder="Write review remark for employee (optional)..."
                            className="w-full h-10 sm:h-9 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 text-base sm:text-xs outline-none focus:bg-white focus:border-indigo-400"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(rep)}
                            className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Full</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReviewReport(rep.id, "REVIEWED")}
                            className="flex-1 h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            {isBusy ? "Saving..." : "Mark Reviewed"}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleReviewReport(rep.id, "NEEDS_REVISION")}
                            className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Needs Revision
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[780px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-3">Date</th>
                      <th className="py-3 px-3">Company / Mode</th>
                      <th className="py-3 px-3 text-right">Hours</th>
                      <th className="py-3 px-3">Work Summary</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {workReports.map((rep) => (
                      <tr key={rep.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => rep.employee?.id && setThreeSixtyTarget({ id: rep.employee.id, date: rep.date })}
                            className="font-bold text-slate-900 hover:text-indigo-700 hover:underline cursor-pointer text-left"
                          >
                            {rep.employee?.name || "Unknown"}
                          </button>
                          <p className="text-[10px] text-slate-500">{rep.employee?.department || "General"}</p>
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-slate-700 whitespace-nowrap">{rep.date}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {rep.primaryVenture || rep.ventureKey || "HOLDING"} · {rep.workMode || "OFFICE"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">{rep.hoursWorked || 0}h</td>
                        <td className="py-3 px-3 max-w-xs">
                          <p className="text-slate-700 line-clamp-2">{rep.workSummary || "—"}</p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${reportBadgeClasses(rep.status)}`}>
                            {formatStatusLabel(rep.status)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(rep)}
                            className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        ))}

      {/* New Daily SOP Template Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleCreateTemplate} className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">Create Daily SOP Template</h2>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close SOP builder" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">SOP Title *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Fresh In Basket Store Closing SOP / Civil Site Daily Report" className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Evening Cutoff ({formatTime12h(form.cutoffTime)}) *
                </label>
                <input required type="time" value={form.cutoffTime} onChange={(e) => setForm({ ...form, cutoffTime: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-base sm:text-xs" />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {EVENING_CUTOFF_PRESETS.map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => setForm({ ...form, cutoffTime: p.val })}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        form.cutoffTime === p.val ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {form.cutoffTime < "12:00" && (
                  <p className="text-[10px] text-amber-700 font-bold mt-1">
                    ⚠️ {formatTime12h(form.cutoffTime)} is morning time.{" "}
                    <button type="button" onClick={() => setForm({ ...form, cutoffTime: "19:00" })} className="underline text-indigo-700 cursor-pointer">
                      Use 7:00 PM
                    </button>
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Company / Venture</label>
                <select value={form.ventureCode} onChange={(e) => setForm({ ...form, ventureCode: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="ALL">All Companies</option>
                  {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Office Branch</label>
                <select value={form.officeId} onChange={(e) => setForm({ ...form, officeId: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="ALL">All Offices</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Department</label>
                <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="ALL">All Departments</option>
                  {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Specific Employee (Optional)</label>
                <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="">-- Match Company/Dept/Office --</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.department || "Staff"})</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Instructions / Notes</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief SOP guidelines..." className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium text-base sm:text-xs" />
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <label className="block text-[10px] font-bold uppercase text-slate-500">Checklist Steps ({form.items.length})</label>
              <div className="space-y-1.5">
                {form.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <span className="font-semibold text-slate-800">{idx + 1}. {it}</span>
                    <button type="button" onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })} className="text-slate-400 hover:text-red-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={newItemText} onChange={(e) => setNewItemText(e.target.value)} placeholder="Add checklist item..." className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
                <button type="button" onClick={handleAddChecklistItem} className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">Add Step</button>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                {submitting ? "Saving..." : "Save Daily SOP"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Daily Compliance Summary */}
      {sopTab === "checklists" && compliance.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500 font-mono">Expected</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{compliance.summary.totalExpected}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono">On Time</p>
            <p className="text-2xl font-black text-emerald-900 mt-1">{compliance.summary.onTime}</p>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
            <p className="text-[10px] font-bold uppercase text-amber-700 font-mono">Late</p>
            <p className="text-2xl font-black text-amber-900 mt-1">{compliance.summary.late}</p>
          </div>
          <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4">
            <p className="text-[10px] font-bold uppercase text-blue-700 font-mono">Pending</p>
            <p className="text-2xl font-black text-blue-900 mt-1">{compliance.summary.pending}</p>
          </div>
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4">
            <p className="text-[10px] font-bold uppercase text-red-700 font-mono">Missed</p>
            <p className="text-2xl font-black text-red-800 mt-1">{compliance.summary.missed}</p>
          </div>
          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4">
            <p className="text-[10px] font-bold uppercase text-sky-700 font-mono">Leave / Off</p>
            <p className="text-2xl font-black text-sky-800 mt-1">{compliance.summary.exempt ?? 0}</p>
          </div>
        </div>
      )}

      {sopTab === "checklists" &&
        (loading ? (
          <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Daily Compliance List */}
            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-3">
                Daily Compliance ({toDate})
              </h2>
              {compliance.rows.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">No SOPs match current filters for {toDate}.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {compliance.rows.map((r, i) => (
                    <div key={`${r.templateId}-${r.employee.id}-${i}`} className="py-3 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => setThreeSixtyTarget({ id: r.employee.id, date: toDate })}
                          className="font-black text-slate-900 hover:text-indigo-700 hover:underline text-left cursor-pointer"
                        >
                          {r.employee.name} <span className="font-mono text-[10px] text-slate-400">({r.employee.employeeCode || "Staff"})</span>
                        </button>
                        <p className="text-slate-700 font-semibold">{r.templateTitle}</p>
                        <p className="text-[10px] font-mono text-slate-500">
                          Cutoff: {r.cutoffTimeLabel || formatTime12h(r.cutoffTime)} · Checked: {r.completedCount}/{r.totalItems}
                          {r.submittedAt ? ` · At ${new Date(r.submittedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })}` : ""}
                        </p>
                        {r.remarks && <p className="text-[11px] text-slate-500 italic">&ldquo;{r.remarks}&rdquo;</p>}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                          r.status === "ON_TIME"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.status === "LATE"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : r.status === "MISSED"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : r.status === "ON_LEAVE" || r.status === "WEEKLY_OFF"
                            ? "bg-sky-50 text-sky-700 border-sky-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}
                      >
                        {formatStatusLabel(r.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active SOP Templates */}
            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-3">
                Configured SOP Templates ({templates.length})
              </h2>
              {templates.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Create your first Daily SOP template above.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {templates.map((t) => {
                    const isMorningCutoff = typeof t.cutoffTime === "string" && t.cutoffTime < "12:00";
                    return (
                      <div key={t.id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900">{t.title}</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                              <Clock className="w-3 h-3" /> {t.cutoffTimeLabel || formatTime12h(t.cutoffTime)}
                            </span>
                            {isMorningCutoff && (
                              <button
                                type="button"
                                onClick={() => void handleFixMorningCutoff(t.id)}
                                className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold cursor-pointer hover:bg-amber-200"
                              >
                                ⚠️ Change Morning AM → 7:00 PM
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-slate-500">
                            Company: {t.ventureCode} · Office: {t.officeId} · Dept: {t.department}
                            {t.assignedTo ? ` · Only: ${t.assignedTo.name}` : ""}
                          </p>
                          <p className="text-[11px] text-slate-600">{(t.items || []).length} checklist steps</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleTemplate(t.id, t.isActive)}
                            className={`px-2.5 py-1 rounded-xl font-bold font-mono text-[10px] cursor-pointer ${
                              t.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {t.isActive ? "ON" : "OFF"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTemplate(t.id)}
                            aria-label="Delete SOP template"
                            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ))}

      {/* Full Work Report Detail Modal */}
      {selectedReport && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-x-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`h-1.5 w-full ${reportAccentBar(selectedReport.status)}`} />
            <div className="p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white text-sm font-black flex items-center justify-center shrink-0">
                    {getInitials(selectedReport.employee?.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-slate-900">
                        {selectedReport.employee?.name || "Unknown Staff"}
                      </h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${reportBadgeClasses(selectedReport.status)}`}>
                        {formatStatusLabel(selectedReport.status)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedReport.employee?.department || "General"} · {selectedReport.date} · {selectedReport.hoursWorked || 0}h logged
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  aria-label="Close report detail"
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  Company: {selectedReport.primaryVenture || selectedReport.ventureKey || "HOLDING"}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700">
                  Mode: {selectedReport.workMode || "OFFICE"}
                </span>
                {parseMetricsSummary(selectedReport.metricsJson).map((chip) => (
                  <span key={chip} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono">
                    {chip}
                  </span>
                ))}
                {selectedReport.employee?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = selectedReport.employee.id;
                      const targetDate = selectedReport.date;
                      setSelectedReport(null);
                      setThreeSixtyTarget({ id: targetId, date: targetDate });
                    }}
                    className="ml-auto px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                  >
                    Open Employee 360° →
                  </button>
                )}
              </div>

              <div className="space-y-3 text-sm">
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Work Done Today</p>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-line">{selectedReport.workSummary || "No summary provided."}</p>
                </div>

                {selectedReport.tomorrowPlan && (
                  <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Tomorrow&apos;s Plan</p>
                    <p className="text-indigo-950 leading-relaxed whitespace-pre-line">{selectedReport.tomorrowPlan}</p>
                  </div>
                )}

                {selectedReport.tasksCompleted && (
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Key Deliverables</p>
                    <p className="text-emerald-950 leading-relaxed whitespace-pre-line">{selectedReport.tasksCompleted}</p>
                  </div>
                )}

                {selectedReport.blockers && (
                  <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-wider text-rose-700">Blockers / Support Needed</p>
                    <p className="text-rose-900 leading-relaxed whitespace-pre-line">{selectedReport.blockers}</p>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-100">
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Admin Review Remark
                </label>
                <textarea
                  rows={2}
                  value={remarkDrafts[selectedReport.id] ?? selectedReport.adminRemark ?? ""}
                  onChange={(e) => setRemarkDrafts((p) => ({ ...p, [selectedReport.id]: e.target.value }))}
                  placeholder="Write feedback or approval note for the employee..."
                  className="w-full rounded-2xl bg-slate-50 border border-slate-200 p-3 text-base sm:text-xs outline-none focus:bg-white focus:border-indigo-400"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={reviewingId === selectedReport.id}
                    onClick={() => void handleReviewReport(selectedReport.id, "NEEDS_REVISION")}
                    className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    Needs Revision
                  </button>
                  <button
                    type="button"
                    disabled={reviewingId === selectedReport.id}
                    onClick={() => void handleReviewReport(selectedReport.id, "REVIEWED")}
                    className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {reviewingId === selectedReport.id ? "Saving..." : "Mark Reviewed"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {threeSixtyTarget && (
        <Employee360Modal
          employeeId={threeSixtyTarget.id}
          initialDate={threeSixtyTarget.date}
          onClose={() => setThreeSixtyTarget(null)}
          onDataUpdated={loadData}
        />
      )}

      <PrintableReportSheet
        isOpen={showPrintReport}
        onClose={() => setShowPrintReport(false)}
        title={sopTab === "reports" ? "Daily Work Reports & Productivity Register" : `Daily SOP Checklist Compliance (${toDate})`}
        subtitle="Filtered Team Accountability, Work Mode & Review Status"
        ventureName="Daily SOP & Work Compliance"
        filtersSummary={[
          { label: "Range", value: fromDate === toDate ? toDate : `${fromDate} → ${toDate}` },
          ...(filterDepartment !== "ALL" ? [{ label: "Department", value: filterDepartment }] : []),
          ...(filterVenture !== "ALL" ? [{ label: "Company", value: filterVenture }] : []),
          ...(filterWorkMode !== "ALL" ? [{ label: "Mode", value: filterWorkMode }] : []),
        ]}
        kpis={
          sopTab === "reports" && reportSummary
            ? [
                { label: "Submitted", value: reportSummary.totalReports, tone: "indigo" },
                { label: "Reviewed", value: reportSummary.reviewedCount, tone: "emerald" },
                { label: "Missing", value: reportSummary.missingCount, tone: "amber" },
                { label: "Total Hours", value: `${reportSummary.totalHours}h`, tone: "slate" },
              ]
            : compliance.summary
            ? [
                { label: "Expected", value: compliance.summary.totalExpected, tone: "slate" },
                { label: "On Time", value: compliance.summary.onTime, tone: "emerald" },
                { label: "Late", value: compliance.summary.late, tone: "amber" },
                { label: "Missed", value: compliance.summary.missed, tone: "rose" },
              ]
            : []
        }
        columns={
          sopTab === "reports"
            ? [
                { key: "date", label: "Date" },
                { key: "emp", label: "Employee" },
                { key: "venture", label: "Company / Mode" },
                { key: "hours", label: "Hours", align: "right" },
                { key: "summary", label: "Summary & Tomorrow Plan" },
                { key: "status", label: "Status" },
              ]
            : [
                { key: "emp", label: "Employee" },
                { key: "dept", label: "Dept" },
                { key: "sop", label: "SOP Checklist" },
                { key: "cutoff", label: "Cutoff" },
                { key: "done", label: "Steps", align: "right" },
                { key: "status", label: "Status" },
              ]
        }
        rows={
          sopTab === "reports"
            ? workReports.map((rep) => ({
                date: rep.date,
                emp: `${rep.employee?.name || "-"} (${rep.employee?.department || ""})`,
                venture: `${rep.primaryVenture || rep.ventureKey} · ${rep.workMode || "OFFICE"}`,
                hours: `${rep.hoursWorked || 0}h`,
                summary: rep.tomorrowPlan ? `${rep.workSummary} | Next: ${rep.tomorrowPlan}` : rep.workSummary,
                status: rep.status,
              }))
            : compliance.rows.map((r) => ({
                emp: `${r.employee?.name || "-"} (${r.employee?.employeeCode || ""})`,
                dept: r.employee?.department || "-",
                sop: r.templateTitle,
                cutoff: r.cutoffTimeLabel || formatTime12h(r.cutoffTime),
                done: `${r.completedCount}/${r.totalItems}`,
                status: r.status,
              }))
        }
        onDownloadCsv={handleExportCurrentCsv}
      />
    </div>
  );
}
