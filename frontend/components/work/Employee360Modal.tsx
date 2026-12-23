"use client";

import { useCallback, useEffect, useState } from "react";
import {
  X,
  Calendar,
  MapPin,
  Camera,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ListTodo,
  ClipboardCheck,
  FileText,
  Wallet,
  IndianRupee,
  FileCheck2,
  Phone,
  Mail,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  UserCheck,
  ShieldCheck,
  Umbrella,
  Navigation,
  Download,
  Printer,
} from "lucide-react";
import { downloadExcelCsv } from "@/lib/exportUtils";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";

interface Employee360ModalProps {
  employeeId: string;
  initialDate?: string;
  initialMonth?: string;
  portal?: "admin" | "staff";
  onClose: () => void;
  onDataUpdated?: () => void;
}

const STATUS_STYLE: Record<string, { label: string; badge: string; cell: string }> = {
  PRESENT: {
    label: "Present",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    cell: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  LATE: {
    label: "Late",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    cell: "bg-amber-50 text-amber-800 border-amber-200",
  },
  HALF_DAY: {
    label: "Half-Day",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
    cell: "bg-orange-50 text-orange-800 border-orange-200",
  },
  ABSENT: {
    label: "Absent",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    cell: "bg-rose-50 text-rose-800 border-rose-200",
  },
  WEEKLY_OFF: {
    label: "Weekly Off",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    cell: "bg-slate-100 text-slate-500 border-slate-200",
  },
  HOLIDAY: {
    label: "Holiday",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    cell: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  ON_LEAVE: {
    label: "On Leave",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    cell: "bg-sky-50 text-sky-700 border-sky-200",
  },
  UPCOMING: {
    label: "Upcoming",
    badge: "bg-slate-50 text-slate-500 border-slate-200",
    cell: "bg-white text-slate-400 border-slate-200",
  },
  NOT_JOINED: {
    label: "Pre-Joining",
    badge: "bg-slate-50 text-slate-400 border-slate-200",
    cell: "bg-slate-50 text-slate-300 border-slate-100",
  },
};

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function fmtTime(val?: string | null) {
  if (!val) return "--:--";
  return new Date(val).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtDate(val?: string | null) {
  if (!val) return "-";
  return new Date(val).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Employee360Modal({
  employeeId,
  initialDate,
  initialMonth,
  portal = "admin",
  onClose,
  onDataUpdated,
}: Employee360ModalProps) {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [focusDate, setFocusDate] = useState<string>(initialDate || istNow);
  const [month, setMonth] = useState<string>(
    initialMonth || (initialDate ? initialDate.slice(0, 7) : istNow.slice(0, 7))
  );
  const [tab, setTab] = useState<"day" | "calendar" | "tasks" | "sop" | "finance" | "docs">("day");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingMode, setMarkingMode] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState("");
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [showPrintDossier, setShowPrintDossier] = useState(false);

  const load360 = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ month, date: focusDate });
      const res = await fetch(`/api/work/employees/${encodeURIComponent(employeeId)}/360?${params}`, {
        credentials: "include",
        headers: portal === "staff" ? { "x-work-portal": "staff" } : undefined,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Failed to load unified employee record");
      } else {
        setData(json);
      }
    } catch {
      setError("Network error while loading employee record");
    } finally {
      setLoading(false);
    }
  }, [employeeId, month, focusDate, portal]);

  useEffect(() => {
    void load360();
  }, [load360]);

  const handleQuickAttendanceMark = async (mode: "PRESENT" | "HALF_DAY" | "ABSENT" | "CLEAR") => {
    if (portal === "staff") return;
    setMarkingMode(mode);
    setActionMsg("");
    try {
      const res = await fetch("/api/work/attendance/manual-mark", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          fromDate: focusDate,
          toDate: focusDate,
          mode,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionMsg(json.error || "Failed to update attendance");
      } else {
        setActionMsg(json.message || `Updated ${focusDate}`);
        await load360();
        onDataUpdated?.();
      }
    } catch {
      setActionMsg("Network error updating attendance");
    } finally {
      setMarkingMode(null);
    }
  };

  const emp = data?.employee;
  const summary = data?.attendance?.summary;
  const dayRecord = data?.dayRecord;
  const dayAtt = dayRecord?.attendance;
  const dayStatusMeta = STATUS_STYLE[dayAtt?.status || "UPCOMING"] || STATUS_STYLE.UPCOMING;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-slate-50 w-full max-w-5xl h-[94dvh] sm:h-auto sm:max-h-[90dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-lg uppercase shrink-0 overflow-hidden border border-slate-200">
              {emp?.photoUrl ? (
                <img src={emp.photoUrl} alt={emp?.name || "Employee"} className="w-full h-full object-cover" />
              ) : (
                emp?.name?.charAt(0) || "E"
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {emp?.name || "Loading Employee..."}
                </h2>
                {emp?.employeeCode && (
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono font-bold">
                    {emp.employeeCode}
                  </span>
                )}
                {data?.flexibleMode && (
                  <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-[10px] font-bold">
                    Flexible Mode
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 font-semibold truncate mt-0.5">
                {emp?.designation || "Team Member"} · {emp?.department || "General"} ·{" "}
                <span className="text-indigo-600">{emp?.officeName || "HQ"}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                {emp?.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {emp.phone}
                  </span>
                )}
                {emp?.email && (
                  <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                    <Mail className="w-3 h-3 shrink-0" /> {emp.email}
                  </span>
                )}
                {emp?.joiningDate && (
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Joined {fmtDate(emp.joiningDate)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {data && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const empRow = data.employee || {};
                    const headers = ["Section", "Date", "Title / Status", "Detail", "Metric / Amount", "Extra"];
                    const rows: unknown[][] = [];
                    (data.calendar?.days || []).forEach((d: any) => {
                      rows.push([
                        "Attendance",
                        d.date,
                        d.status,
                        d.address || "",
                        `${d.workingHours || 0} hrs (Late ${d.lateMinutes || 0}m)`,
                        d.holidayName || d.leaveType || "",
                      ]);
                    });
                    (data.records?.tasks || []).forEach((t: any) => {
                      rows.push([
                        "Task",
                        t.deadline ? String(t.deadline).slice(0, 10) : "",
                        `${t.title} [${t.status}]`,
                        t.project?.title || t.ventureKey || "",
                        t.priority || "",
                        "",
                      ]);
                    });
                    (data.records?.siteVisits || []).forEach((sv: any) => {
                      rows.push([
                        "Site Visit",
                        sv.visitedAt ? String(sv.visitedAt).slice(0, 10) : "",
                        sv.destinationName || sv.purpose || "",
                        sv.workDone || sv.address || "",
                        sv.contactPerson || "",
                        sv.contactPhone || "",
                      ]);
                    });
                    (data.records?.workReports || []).forEach((wr: any) => {
                      rows.push([
                        "Daily Report",
                        wr.date,
                        `${wr.primaryVenture || wr.ventureKey} · ${wr.workMode || "OFFICE"} (${wr.status})`,
                        wr.workSummary || "",
                        `${wr.hoursWorked || 0} hrs`,
                        wr.tomorrowPlan || "",
                      ]);
                    });
                    (data.records?.leaves || []).forEach((lv: any) => {
                      rows.push([
                        "Leave",
                        `${lv.fromDate} to ${lv.toDate}`,
                        `${lv.leaveType} [${lv.status}]`,
                        lv.reason || "",
                        "",
                        lv.adminRemark || "",
                      ]);
                    });
                    if (data.permissions?.canViewPayroll !== false) {
                      (data.records?.expenses || []).forEach((ex: any) => {
                        rows.push([
                          "Expense",
                          ex.expenseDate ? String(ex.expenseDate).slice(0, 10) : "",
                          `${ex.title} [${ex.status}]`,
                          ex.expenseCode || "",
                          `₹${Number(ex.amount || 0).toLocaleString("en-IN")}`,
                          "",
                        ]);
                      });
                      (data.records?.payslips || []).forEach((ps: any) => {
                        rows.push([
                          "Payslip",
                          ps.month,
                          `${ps.slipNumber} [${ps.status}]`,
                          `Present ${ps.presentDays || 0}d`,
                          `₹${Number(ps.netPay || 0).toLocaleString("en-IN")}`,
                          "",
                        ]);
                      });
                    }
                    downloadExcelCsv(
                      `employee-360-${empRow.employeeCode || empRow.name || employeeId}-${month}.csv`,
                      headers,
                      rows
                    );
                  }}
                  title="Export Complete 360° Record CSV"
                  className="h-10 px-2.5 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-bold cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintDossier(true)}
                  title="Print / Save Complete HR Dossier PDF"
                  className="h-10 px-2.5 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void load360()}
              disabled={loading}
              aria-label="Refresh 360 record"
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Month & Single Date Picker + Month Summary Bar */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-0.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const prev = shiftMonth(month, -1);
                  setMonth(prev);
                  setFocusDate(`${prev}-01`);
                }}
                aria-label="Previous month"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-slate-600 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  const m = e.target.value;
                  if (m) {
                    setMonth(m);
                    if (!focusDate.startsWith(m)) setFocusDate(`${m}-01`);
                  }
                }}
                className="flex-1 sm:flex-none bg-transparent text-base sm:text-xs font-black text-slate-800 px-2 py-1 outline-none text-center"
              />
              <button
                type="button"
                onClick={() => {
                  const next = shiftMonth(month, 1);
                  setMonth(next);
                  setFocusDate(`${next}-01`);
                }}
                aria-label="Next month"
                className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white text-slate-600 cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <label className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 min-h-[40px] sm:min-h-0 py-1.5 text-xs font-bold text-indigo-800">
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>Single Date:</span>
              </span>
              <input
                type="date"
                value={focusDate}
                onChange={(e) => {
                  const d = e.target.value;
                  if (d) {
                    setFocusDate(d);
                    setMonth(d.slice(0, 7));
                    setTab("day");
                  }
                }}
                className="bg-transparent font-mono font-bold text-base sm:text-xs outline-none"
              />
            </label>
          </div>

          {summary && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                P: {summary.present}
              </span>
              <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                Late: {summary.late}
              </span>
              <span className="px-2 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200">
                Half: {summary.halfDay}
              </span>
              <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                Abs: {summary.absent}
              </span>
              <span className="px-2 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
                Leave: {summary.onLeave || 0}
              </span>
              <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                {summary.totalHours}h logged
              </span>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: "day", label: `Day Record (${focusDate})`, icon: Camera },
            { id: "calendar", label: "Calendar & Punches", icon: Calendar },
            { id: "tasks", label: `Tasks (${data?.records?.tasks?.length ?? 0})`, icon: ListTodo },
            { id: "sop", label: `SOP & Work Reports (${data?.records?.workReports?.length ?? 0})`, icon: ClipboardCheck },
            { id: "finance", label: "Leaves & Expenses", icon: Wallet },
            ...(data?.permissions?.canViewPayroll === false && data?.permissions?.canViewDocs === false
              ? []
              : [
                  {
                    id: "docs",
                    label: data?.permissions?.canViewPayroll === false ? "KYC Documents" : "Payslips & KYC Docs",
                    icon: FileCheck2,
                  },
                ]),
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          {loading && !data ? (
            <div className="py-16 text-center text-xs font-bold text-slate-500">
              Loading full 360° employee record...
            </div>
          ) : (
            <>
              {tab === "day" && (
                <div className="space-y-4">
                  {/* Single Date Status Banner + 1-Tap Admin Attendance Override */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-slate-900">
                          {fmtDate(focusDate)} ({focusDate})
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${dayStatusMeta.badge}`}
                        >
                          {dayStatusMeta.label}
                        </span>
                        {dayAtt?.holidayName && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {dayAtt.holidayName}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" /> In:{" "}
                          <strong className="text-slate-900">{fmtTime(dayAtt?.firstCheckIn)}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="w-3.5 h-3.5 text-rose-500" /> Out:{" "}
                          <strong className="text-slate-900">{fmtTime(dayAtt?.lastCheckOut)}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          Hours: <strong className="text-indigo-700">{dayAtt?.workingHours || 0}h</strong>
                        </span>
                        {dayAtt?.lateMinutes > 0 && (
                          <span className="text-amber-700 font-bold">Late by {dayAtt.lateMinutes} min</span>
                        )}
                      </div>
                    </div>

                    {portal !== "staff" && (
                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(markingMode)}
                          onClick={() => void handleQuickAttendanceMark("PRESENT")}
                          className="h-9 sm:h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          {markingMode === "PRESENT" ? "Saving..." : "Mark Present"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(markingMode)}
                          onClick={() => void handleQuickAttendanceMark("HALF_DAY")}
                          className="h-9 sm:h-8 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          {markingMode === "HALF_DAY" ? "Saving..." : "Half-Day"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(markingMode)}
                          onClick={() => void handleQuickAttendanceMark("ABSENT")}
                          className="h-9 sm:h-8 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          {markingMode === "ABSENT" ? "Saving..." : "Mark Absent"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(markingMode)}
                          onClick={() => void handleQuickAttendanceMark("CLEAR")}
                          className="h-9 sm:h-8 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          Reset Auto
                        </button>
                      </div>
                    )}
                  </div>

                  {actionMsg && (
                    <div className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold">
                      {actionMsg}
                    </div>
                  )}

                  {/* GPS Check-Ins & Selfie Photos */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-indigo-600" /> Check-In / Check-Out & Live Selfies (
                        {dayRecord?.checkIns?.length || 0})
                      </h3>
                    </div>
                    {!dayRecord?.checkIns?.length ? (
                      <p className="text-xs text-slate-500">No check-in or checkout logs recorded on {focusDate}.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {dayRecord.checkIns.map((ci: any) => (
                          <div
                            key={ci.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3"
                          >
                            {ci.photo ? (
                              <button
                                type="button"
                                onClick={() => setLightboxImg(ci.photo)}
                                className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-white"
                              >
                                <img src={ci.photo} alt={ci.type} className="w-full h-full object-cover" />
                              </button>
                            ) : (
                              <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0 text-center px-1">
                                Manual Entry
                              </div>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    ci.type === "CHECK_IN"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-indigo-100 text-indigo-800"
                                  }`}
                                >
                                  {ci.type === "CHECK_IN" ? "CHECK IN" : "CHECK OUT"}
                                </span>
                                <span className="text-xs font-mono font-bold text-slate-800">
                                  {fmtTime(ci.timestamp)} IST
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 font-medium line-clamp-2">
                                <MapPin className="w-3 h-3 inline mr-1 text-indigo-500" />
                                {ci.address || `${ci.city || ""} ${ci.state || ""}`.trim() || "GPS Logged"}
                              </p>
                              {ci.notes && <p className="text-[11px] text-slate-500 line-clamp-2">{ci.notes}</p>}
                              {ci.latitude !== 0 && ci.longitude !== 0 && (
                                <a
                                  href={`https://maps.google.com/?q=${ci.latitude},${ci.longitude}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:underline"
                                >
                                  <Navigation className="w-3 h-3" /> Open Map ({ci.latitude.toFixed(4)},{" "}
                                  {ci.longitude.toFixed(4)})
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Site Visits on Selected Date */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-rose-600" /> Field Site Visits & Client Stops (
                      {dayRecord?.siteVisits?.length || 0})
                    </h3>
                    {!dayRecord?.siteVisits?.length ? (
                      <p className="text-xs text-slate-500">No field site visits logged on {focusDate}.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {dayRecord.siteVisits.map((sv: any) => (
                          <div
                            key={sv.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3"
                          >
                            {sv.photo && (
                              <button
                                type="button"
                                onClick={() => setLightboxImg(sv.photo)}
                                className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0"
                              >
                                <img src={sv.photo} alt={sv.destinationName} className="w-full h-full object-cover" />
                              </button>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-slate-900 truncate">
                                  Stop #{sv.stopNumber}: {sv.destinationName}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                                  {fmtTime(sv.timestamp)}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700">{sv.workDone}</p>
                              {(sv.contactPerson || sv.contactPhone) && (
                                <p className="text-[10px] text-slate-500">
                                  Contact: {sv.contactPerson} {sv.contactPhone}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Daily SOP & Work Report on Selected Date */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <ClipboardCheck className="w-4 h-4 text-emerald-600" /> Daily SOP Checklists (
                        {dayRecord?.sopSubmissions?.length || 0})
                      </h3>
                      {!dayRecord?.sopSubmissions?.length ? (
                        <p className="text-xs text-slate-500">No SOP checklists submitted for {focusDate}.</p>
                      ) : (
                        <div className="space-y-2">
                          {dayRecord.sopSubmissions.map((s: any) => (
                            <div key={s.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">{s.templateTitle}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {s.status} ({(s.completedItems || []).filter(Boolean).length}/
                                  {s.items?.length || 0})
                                </span>
                              </div>
                              {s.remarks && <p className="text-[11px] text-slate-600">Remarks: {s.remarks}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-indigo-600" /> End-of-Day Work Report
                      </h3>
                      {!dayRecord?.workReport ? (
                        <p className="text-xs text-slate-500">No daily work report submitted on {focusDate}.</p>
                      ) : (
                        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-indigo-700">
                              {dayRecord.workReport.hoursWorked}h logged · {dayRecord.workReport.ventureKey}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold">
                              {dayRecord.workReport.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-800 whitespace-pre-wrap">
                            {dayRecord.workReport.workSummary}
                          </p>
                          {dayRecord.workReport.tasksCompleted && (
                            <p className="text-[11px] text-emerald-700 font-medium">
                              Done: {dayRecord.workReport.tasksCompleted}
                            </p>
                          )}
                          {dayRecord.workReport.blockers && (
                            <p className="text-[11px] text-rose-600">Blockers: {dayRecord.workReport.blockers}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tasks, Leaves, Expenses on Selected Date */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h4 className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                        <ListTodo className="w-4 h-4 text-indigo-600" /> Tasks On Date ({dayRecord?.tasks?.length || 0})
                      </h4>
                      {!dayRecord?.tasks?.length ? (
                        <p className="text-xs text-slate-400">No tasks touched/due on {focusDate}.</p>
                      ) : (
                        dayRecord.tasks.map((t: any) => (
                          <div key={t.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                            <p className="font-bold text-slate-900">{t.title}</p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {t.status} · {t.priority} · {t.project?.title || "Task"}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h4 className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                        <Umbrella className="w-4 h-4 text-sky-600" /> Leaves ({dayRecord?.leaves?.length || 0})
                      </h4>
                      {!dayRecord?.leaves?.length ? (
                        <p className="text-xs text-slate-400">No leave requests covering {focusDate}.</p>
                      ) : (
                        dayRecord.leaves.map((lv: any) => (
                          <div key={lv.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                            <p className="font-bold text-slate-900">
                              {lv.leaveType} ({lv.status})
                            </p>
                            <p className="text-[10px] text-slate-600 mt-0.5">{lv.reason}</p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h4 className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                        <Wallet className="w-4 h-4 text-amber-600" /> Expenses ({dayRecord?.expenses?.length || 0})
                      </h4>
                      {!dayRecord?.expenses?.length ? (
                        <p className="text-xs text-slate-400">No expenses dated {focusDate}.</p>
                      ) : (
                        dayRecord.expenses.map((ex: any) => (
                          <div key={ex.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                            <div className="flex justify-between font-bold text-slate-900">
                              <span>{ex.title}</span>
                              <span>₹{Number(ex.amount).toLocaleString("en-IN")}</span>
                            </div>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              {ex.category} · {ex.status}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {tab === "calendar" && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                        Click Any Date to Inspect Photos, Visits & SOPs ({month})
                      </h3>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-black text-slate-400">
                      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                        <div key={d} className="py-1">
                          {d}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {(() => {
                        const firstDow = data?.attendance?.days?.[0]?.dayOfWeek || 0;
                        const blanks = Array.from({ length: firstDow }, (_, i) => (
                          <div key={`b-${i}`} className="h-14" />
                        ));
                        const cells = (data?.attendance?.days || []).map((d: any) => {
                          const meta = STATUS_STYLE[d.status] || STATUS_STYLE.UPCOMING;
                          const selected = d.date === focusDate;
                          return (
                            <button
                              key={d.date}
                              type="button"
                              onClick={() => {
                                setFocusDate(d.date);
                                setTab("day");
                              }}
                              className={`h-14 rounded-xl border p-1.5 flex flex-col items-start justify-between text-left transition-all ${
                                meta.cell
                              } ${selected ? "ring-2 ring-indigo-600 shadow-sm" : "hover:brightness-95"}`}
                            >
                              <div className="w-full flex items-center justify-between">
                                <span className="text-[11px] font-black">{d.day}</span>
                                {d.hasPhoto && <Camera className="w-2.5 h-2.5 text-indigo-600" />}
                              </div>
                              <span className="text-[9px] font-bold truncate w-full">
                                {d.workingHours > 0 ? `${d.workingHours}h` : meta.label}
                              </span>
                            </button>
                          );
                        });
                        return [...blanks, ...cells];
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {tab === "tasks" && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                    All Tasks Assigned / Created ({data?.records?.tasks?.length || 0})
                  </h3>
                  {!data?.records?.tasks?.length ? (
                    <p className="text-xs text-slate-500">No tasks found.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.records.tasks.map((t: any) => (
                        <div
                          key={t.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-black text-slate-900">{t.title}</p>
                            <p className="text-[11px] text-slate-600">
                              {t.project?.title || "General"} · Priority: {t.priority} · Due:{" "}
                              {fmtDate(t.deadline)}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold w-fit ${
                              t.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : t.status === "IN_PROGRESS"
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === "sop" && (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Recent Daily Work Reports ({data?.records?.workReports?.length || 0})
                    </h3>
                    {!data?.records?.workReports?.length ? (
                      <p className="text-xs text-slate-500">No daily work reports submitted yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.records.workReports.map((r: any) => (
                          <div
                            key={r.id}
                            onClick={() => {
                              setFocusDate(r.date);
                              setTab("day");
                            }}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50/40 cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-slate-900">{r.date}</span>
                              <span className="text-indigo-700">{r.hoursWorked}h · {r.status}</span>
                            </div>
                            <p className="text-xs text-slate-700 whitespace-pre-wrap">{r.workSummary}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === "finance" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Leave History ({data?.records?.leaves?.length || 0})
                    </h3>
                    {!data?.records?.leaves?.length ? (
                      <p className="text-xs text-slate-500">No leave requests found.</p>
                    ) : (
                      data.records.leaves.map((lv: any) => (
                        <div key={lv.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                          <div className="flex justify-between font-bold text-slate-900">
                            <span>
                              {lv.leaveType} ({lv.fromDate} → {lv.toDate})
                            </span>
                            <span className="text-indigo-700">{lv.status}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1">{lv.reason}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Expense Claims ({data?.records?.expenses?.length || 0})
                    </h3>
                    {!data?.records?.expenses?.length ? (
                      <p className="text-xs text-slate-500">No expenses logged.</p>
                    ) : (
                      data.records.expenses.map((ex: any) => (
                        <div key={ex.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                          <div className="flex justify-between font-bold text-slate-900">
                            <span>{ex.title}</span>
                            <span>₹{Number(ex.amount).toLocaleString("en-IN")}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {ex.expenseCode} · {fmtDate(ex.expenseDate)} · {ex.status}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "docs" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {data?.permissions?.canViewPayroll !== false && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <IndianRupee className="w-4 h-4 text-emerald-600" /> Payslips & Salary Profile
                      </h3>
                      {data?.salaryProfile && (
                        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
                          <p className="font-black text-emerald-900">
                            Gross CTC: ₹
                            {(
                              (data.salaryProfile.baseSalary || 0) +
                              (data.salaryProfile.hra || 0) +
                              (data.salaryProfile.allowances || 0)
                            ).toLocaleString("en-IN")}
                            /mo
                          </p>
                          <p className="text-[11px] text-emerald-800">
                            Base ₹{data.salaryProfile.baseSalary} · HRA ₹{data.salaryProfile.hra} · Allowances ₹
                            {data.salaryProfile.allowances}
                          </p>
                        </div>
                      )}
                      {!data?.records?.payslips?.length ? (
                        <p className="text-xs text-slate-500">No payslips generated yet.</p>
                      ) : (
                        data.records.payslips.map((ps: any) => (
                          <div key={ps.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                            <div className="flex justify-between font-bold text-slate-900">
                              <span>
                                {ps.month} ({ps.slipNumber})
                              </span>
                              <span className="text-emerald-700">₹{Number(ps.netPay).toLocaleString("en-IN")}</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Present {ps.presentDays}d · Status: {ps.status}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {data?.permissions?.canViewDocs !== false && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-indigo-600" /> KYC & Onboarding Documents (
                        {data?.records?.documents?.length || 0})
                      </h3>
                      {!data?.records?.documents?.length ? (
                        <p className="text-xs text-slate-500">No KYC documents uploaded yet.</p>
                      ) : (
                        data.records.documents.map((doc: any) => (
                          <div
                            key={doc.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {doc.docType} {doc.docNumber ? `(${doc.docNumber})` : ""}
                              </p>
                              <p className="text-[10px] text-slate-500">Status: {doc.status}</p>
                            </div>
                            {doc.fileUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxImg(doc.fileUrl)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] shrink-0"
                              >
                                View
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Image / Document Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-60 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setLightboxImg(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-2xl p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-900 shadow-lg flex items-center justify-center font-bold"
            >
              <X className="w-4 h-4" />
            </button>
            {lightboxImg.startsWith("data:application/pdf") || lightboxImg.endsWith(".pdf") ? (
              <iframe src={lightboxImg} className="w-full h-[75vh] rounded-xl" title="Document preview" />
            ) : (
              <img src={lightboxImg} alt="Preview" className="w-full max-h-[80vh] object-contain rounded-xl" />
            )}
          </div>
        </div>
      )}

      {data && showPrintDossier && (
        <PrintableReportSheet
          isOpen={showPrintDossier}
          onClose={() => setShowPrintDossier(false)}
          title={`Employee 360° Dossier — ${emp?.name || ""}`}
          subtitle={`${emp?.employeeCode || ""} · ${emp?.designation || "Staff"} · ${emp?.department || "General"} · Email: ${emp?.email || "-"} · Phone: ${emp?.phone || "-"}`}
          ventureName="Employee 360° HR File"
          filtersSummary={[
            { label: "Month", value: month },
            { label: "Focus Date", value: focusDate },
            ...(emp?.joiningDate ? [{ label: "Joined", value: fmtDate(emp.joiningDate) }] : []),
          ]}
          kpis={[
            { label: "Present", value: summary?.present ?? 0, tone: "emerald" },
            { label: "Late / Half", value: `${summary?.late ?? 0} / ${summary?.halfDay ?? 0}`, tone: "amber" },
            { label: "Absent", value: summary?.absent ?? 0, tone: "rose" },
            { label: "Total Hours", value: `${summary?.totalHours ?? 0}h`, tone: "indigo" },
          ]}
          sections={[
            {
              title: `Monthly Attendance Log (${month})`,
              columns: [
                { key: "date", label: "Date" },
                { key: "status", label: "Status" },
                { key: "inOut", label: "In / Out" },
                { key: "hours", label: "Hours", align: "right" },
                { key: "location", label: "Location" },
              ],
              rows: (data.calendar?.days || [])
                .filter((d: any) => d.status !== "UPCOMING" && d.status !== "NOT_JOINED")
                .map((d: any) => ({
                  date: d.date,
                  status: d.status,
                  inOut: `${fmtTime(d.firstCheckIn)} – ${fmtTime(d.lastCheckOut)}`,
                  hours: `${d.workingHours || 0}h`,
                  location: d.address || d.holidayName || d.leaveType || "-",
                })),
            },
            {
              title: `Tasks & Site Visits (${month})`,
              columns: [
                { key: "type", label: "Type" },
                { key: "title", label: "Title / Destination" },
                { key: "status", label: "Status" },
                { key: "detail", label: "Detail" },
              ],
              rows: [
                ...(data.records?.tasks || []).map((t: any) => ({
                  type: "TASK",
                  title: t.title,
                  status: t.status,
                  detail: t.project?.title || t.ventureKey || "-",
                })),
                ...(data.records?.siteVisits || []).map((sv: any) => ({
                  type: "SITE VISIT",
                  title: sv.destinationName || sv.purpose || "Visit",
                  status: sv.visitedAt ? fmtDate(sv.visitedAt) : "-",
                  detail: sv.workDone || sv.address || "-",
                })),
              ],
            },
            {
              title: `Daily Work Reports (${month})`,
              columns: [
                { key: "date", label: "Date" },
                { key: "mode", label: "Company & Mode" },
                { key: "hours", label: "Hours", align: "right" },
                { key: "summary", label: "Work Summary" },
                { key: "status", label: "Review" },
              ],
              rows: (data.records?.workReports || []).map((wr: any) => ({
                date: wr.date,
                mode: `${wr.primaryVenture || wr.ventureKey} · ${wr.workMode || "OFFICE"}`,
                hours: `${wr.hoursWorked || 0}h`,
                summary: wr.workSummary || "-",
                status: wr.status,
              })),
            },
            ...(data.permissions?.canViewPayroll !== false
              ? [
                  {
                    title: "Payslips & Expense Claims",
                    columns: [
                      { key: "item", label: "Item" },
                      { key: "period", label: "Month / Date" },
                      { key: "amount", label: "Amount", align: "right" as const },
                      { key: "status", label: "Status" },
                    ],
                    rows: [
                      ...(data.records?.payslips || []).map((ps: any) => ({
                        item: `Payslip ${ps.slipNumber}`,
                        period: ps.month,
                        amount: `₹${Number(ps.netPay || 0).toLocaleString("en-IN")}`,
                        status: ps.status,
                      })),
                      ...(data.records?.expenses || []).map((ex: any) => ({
                        item: `Expense · ${ex.title}`,
                        period: fmtDate(ex.expenseDate),
                        amount: `₹${Number(ex.amount || 0).toLocaleString("en-IN")}`,
                        status: ex.status,
                      })),
                    ],
                  },
                ]
              : []),
            ...(data.permissions?.canViewDocs !== false
              ? [
                  {
                    title: "KYC & Verification Documents",
                    columns: [
                      { key: "docType", label: "Document Type" },
                      { key: "docNumber", label: "Number" },
                      { key: "status", label: "Verification" },
                    ],
                    rows: (data.records?.documents || []).map((doc: any) => ({
                      docType: doc.docType,
                      docNumber: doc.docNumber || "-",
                      status: doc.status,
                    })),
                  },
                ]
              : []),
          ]}
        />
      )}
    </div>
  );
}
