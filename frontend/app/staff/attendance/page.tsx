"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  Loader2,
  MapPin,
  Mail,
  ListTodo,
  CheckCircle2,
  List,
  Download,
  Printer,
} from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv, formatTime12h } from "@/lib/exportUtils";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

const STAFF_HEADERS = { "x-work-portal": "staff" };

interface AttendanceDay {
  date: string;
  day: number;
  dayOfWeek: number;
  status: "PRESENT" | "LATE" | "HALF_DAY" | "ABSENT" | "WEEKLY_OFF" | "HOLIDAY" | "ON_LEAVE" | "UPCOMING" | "NOT_JOINED";
  isJoiningDate?: boolean;
  holidayName?: string | null;
  leaveType?: string | null;
  firstCheckIn?: string | null;
  lastCheckOut?: string | null;
  workingHours: number;
  lateMinutes: number;
  address: string;
}

const STATUS_STYLES: Record<string, string> = {
  PRESENT: "bg-emerald-100/80 border-emerald-300 text-emerald-900",
  LATE: "bg-amber-100/80 border-amber-300 text-amber-900",
  HALF_DAY: "bg-cyan-100/80 border-cyan-300 text-cyan-900",
  ABSENT: "bg-red-100/80 border-red-300 text-red-900",
  WEEKLY_OFF: "bg-violet-100/80 border-violet-300 text-violet-900",
  HOLIDAY: "bg-blue-100/80 border-blue-300 text-blue-900",
  ON_LEAVE: "bg-teal-100/80 border-teal-300 text-teal-900",
  NOT_JOINED: "bg-slate-100/70 border-slate-200/80 border-dashed text-slate-400",
  UPCOMING: "bg-white border-slate-200 text-slate-400",
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function StaffAttendancePage() {
  const istToday = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const [month, setMonth] = useState(() => istToday.slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState<AttendanceDay | null>(null);
  const [inspectDateModal, setInspectDateModal] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"calendar" | "agenda">("calendar");
  const [myLeaves, setMyLeaves] = useState<any[]>([]);
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    fromDate: new Date(Date.now() + 5.5 * 3600000 + 86400000).toISOString().slice(0, 10),
    toDate: new Date(Date.now() + 5.5 * 3600000 + 86400000).toISOString().slice(0, 10),
    leaveType: "CASUAL",
    reason: "",
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveMsg, setLeaveMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [todayStatus, setTodayStatus] = useState<any>(null);
  const [showPrintMyAtt, setShowPrintMyAtt] = useState(false);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const [res, lvRes, statusRes] = await Promise.all([
        fetch(`/api/work/attendance/calendar?month=${encodeURIComponent(month)}`, {
          credentials: "include",
          cache: "no-store",
          headers: STAFF_HEADERS,
        }),
        fetch("/api/work/leaves", {
          credentials: "include",
          cache: "no-store",
          headers: STAFF_HEADERS,
        }),
        fetch("/api/work/attendance/today-status", {
          credentials: "include",
          cache: "no-store",
          headers: STAFF_HEADERS,
        }),
      ]);
      const json = await res.json();
      const lvJson = await lvRes.json();
      const statusJson = await statusRes.json().catch(() => null);
      if (statusJson?.success) {
        setTodayStatus(statusJson);
      }
      if (json?.success) {
        setData(json);
        const todayStr = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
        setSelectedDay((prev) => {
          const daysList: AttendanceDay[] = json.days || [];
          const keep = prev ? daysList.find((d) => d.date === prev.date) : null;
          return keep || daysList.find((d) => d.date === todayStr) || daysList[0] || null;
        });
      }
      if (lvJson?.success) {
        setMyLeaves(lvJson.leaves || []);
      }
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("agenda");
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  useEffect(() => {
    const scrollToLeaves = (href?: string) => {
      if (getSearchParamsFromHrefOrWindow(href).get("section") === "leaves") {
        setTimeout(() => {
          document.getElementById("leave-requests-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 120);
      }
    };
    if (!loading) scrollToLeaves();
    const onNotifNav = (e: Event) => {
      scrollToLeaves((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, [loading]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingLeave(true);
    setLeaveMsg(null);
    try {
      const res = await fetch("/api/work/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify(leaveForm),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setLeaveMsg({ text: json.message || "Leave request submitted!", type: "success" });
        setShowLeaveForm(false);
        setLeaveForm({ ...leaveForm, reason: "" });
        loadCalendar();
      } else {
        setLeaveMsg({ text: json.error || "Could not submit leave request", type: "error" });
      }
    } catch {
      setLeaveMsg({ text: "Network error while submitting leave request", type: "error" });
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleExportMyCsv = () => {
    if (!data?.days) return;
    const headers = ["Date", "Status", "Check-In", "Check-Out", "Hours", "Late (mins)", "Location"];
    const rows = (data.days as AttendanceDay[]).map((d) => [
      d.date,
      d.status,
      d.firstCheckIn ? new Date(d.firstCheckIn).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "",
      d.lastCheckOut ? new Date(d.lastCheckOut).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "",
      String(d.workingHours || 0),
      String(d.lateMinutes || 0),
      d.address || d.holidayName || "",
    ]);
    downloadExcelCsv(`my-attendance-${month}.csv`, headers, rows);
  };

  const firstDayOffset = data?.days?.[0]?.dayOfWeek ?? 0;
  const emp = data?.employee;
  const cfg = data?.config;
  const shift = data?.effectiveShift;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">My Attendance &amp; Shift</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
              Shift: <strong>{formatTime12h(shift?.shiftStart || cfg?.shiftStart || "09:30")} – {formatTime12h(shift?.shiftEnd || cfg?.shiftEnd || "18:30")}</strong> · Grace: <strong>{shift?.graceMinutes ?? cfg?.graceMinutes ?? 15}m</strong>
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="col-span-2 sm:col-span-1 sm:w-36 h-11 sm:h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs font-mono font-bold text-slate-900"
          />
          <button
            type="button"
            onClick={handleExportMyCsv}
            disabled={!data?.days}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintMyAtt(true)}
            disabled={!data?.days}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>PDF</span>
          </button>
          {data?.leaveAllowed !== false && (
            <button
              type="button"
              onClick={() => setShowLeaveForm(true)}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <span>Apply Leave</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCheckInModalOpen(true)}
            className={`${data?.leaveAllowed !== false ? "col-span-1" : "col-span-2"} sm:w-auto h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>{todayStatus?.isCheckedInNow ? "Check-Out / Visit" : "Check-In"}</span>
          </button>
        </div>
      </div>

      {leaveMsg && (
        <div className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between border ${
          leaveMsg.type === "success"
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-red-50 border-red-200 text-red-700"
        }`}>
          <span>{leaveMsg.text}</span>
          <button type="button" onClick={() => setLeaveMsg(null)} aria-label="Dismiss notification" className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer shrink-0">✕</button>
        </div>
      )}

      {showLeaveForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowLeaveForm(false)}>
          <form
            onSubmit={handleApplyLeave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900">Apply for Leave</h2>
                <span className="text-[11px] font-mono text-teal-700 font-bold">
                  Planned rule: min {cfg?.minLeaveNoticeDays ?? 1} day(s) prior notice
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaveForm(false)}
                aria-label="Close leave modal"
                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">From Date *</label>
                <input type="date" required value={leaveForm.fromDate} onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value, toDate: e.target.value > leaveForm.toDate ? e.target.value : leaveForm.toDate })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">To Date *</label>
                <input type="date" required value={leaveForm.toDate} onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Leave Type *</label>
                <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="CASUAL">Casual Leave (Advance Notice)</option>
                  <option value="HALF_DAY">Half-Day Leave</option>
                  <option value="SICK">Sick Leave</option>
                  <option value="EMERGENCY">Emergency Leave</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Reason *</label>
              <textarea required rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Explain your reason clearly..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-base sm:text-xs" />
            </div>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowLeaveForm(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" disabled={submittingLeave} className="h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap">
                {submittingLeave ? "Submitting..." : "Submit Leave Request"}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : (
        <>
          {/* Staff ID Card & HR Communication Bar */}
          {emp && (
            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-base uppercase overflow-hidden shrink-0">
                  {emp.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={emp.photoUrl} alt={emp.name} className="w-full h-full object-cover" />
                  ) : (
                    emp.name?.charAt(0) || "S"
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black font-mono shrink-0">
                      {emp.employeeCode || "HP-EMP"}
                    </span>
                    <p className="text-sm font-black text-slate-900 truncate">{emp.name}</p>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {emp.designation} · {emp.department}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 text-xs">
                <Link href="/staff/tasks" className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold">
                  <ListTodo className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Tasks ({emp.tasksOpen})</span>
                </Link>
                <a
                  href="mailto:admin@hindustanprojects.in?subject=Attendance%20%2F%20Shift%20Support"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Contact HR</span>
                </a>
              </div>
            </div>
          )}

          {/* Monthly Summary */}
          {data?.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono">Present</p>
                <p className="text-2xl font-black text-emerald-900 mt-1">{data.summary.present}</p>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                <p className="text-[10px] font-bold uppercase text-amber-700 font-mono">Late</p>
                <p className="text-2xl font-black text-amber-900 mt-1">{data.summary.late}</p>
              </div>
              <div className="rounded-2xl bg-orange-50 border border-orange-200 p-4">
                <p className="text-[10px] font-bold uppercase text-orange-700 font-mono">Half-Day</p>
                <p className="text-2xl font-black text-orange-900 mt-1">{data.summary.halfDay}</p>
              </div>
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4">
                <p className="text-[10px] font-bold uppercase text-red-700 font-mono">Absent</p>
                <p className="text-2xl font-black text-red-800 mt-1">{data.summary.absent}</p>
              </div>
              <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4">
                <p className="text-[10px] font-bold uppercase text-teal-700 font-mono">On Leave</p>
                <p className="text-2xl font-black text-teal-900 mt-1">{data.summary.onLeave ?? 0}</p>
              </div>
              <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4">
                <p className="text-[10px] font-bold uppercase text-blue-700 font-mono">Off / Holidays</p>
                <p className="text-2xl font-black text-blue-900 mt-1">{data.summary.weeklyOff + data.summary.holiday}</p>
              </div>
              <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4">
                <p className="text-[10px] font-bold uppercase text-indigo-700 font-mono">Total Hours</p>
                <p className="text-2xl font-black text-indigo-900 mt-1">{data.summary.totalHours}h</p>
              </div>
            </div>
          )}

          {/* Monthly Calendar + Day Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
            <div className="order-2 lg:order-1 lg:col-span-2 rounded-3xl bg-white border border-slate-200 p-3.5 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                  Monthly View
                </span>
                <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 text-[11px] shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode("calendar")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                      viewMode === "calendar" ? "bg-indigo-600 text-white" : "text-slate-600"
                    }`}
                  >
                    <CalendarDays className="w-3 h-3 shrink-0" /> Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("agenda")}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                      viewMode === "agenda" ? "bg-indigo-600 text-white" : "text-slate-600"
                    }`}
                  >
                    <List className="w-3 h-3 shrink-0" /> Agenda
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-900"><span className="w-2 h-2 rounded-full bg-emerald-600" /> Present</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900"><span className="w-2 h-2 rounded-full bg-amber-500" /> Late</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-100 text-cyan-900"><span className="w-2 h-2 rounded-full bg-cyan-600" /> Half-Day</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 text-red-900"><span className="w-2 h-2 rounded-full bg-red-600" /> Absent</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-100 text-violet-900"><span className="w-2 h-2 rounded-full bg-violet-600" /> Sun / Off</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-900"><span className="w-2 h-2 rounded-full bg-blue-600" /> Holiday</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-100 text-teal-900"><span className="w-2 h-2 rounded-full bg-teal-600" /> Leave</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-100 text-fuchsia-900 border border-fuchsia-300"><span className="w-2 h-2 rounded-full bg-fuchsia-600" /> ★ Joining Date</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-dashed border-slate-300">Pre-Joining</span>
              </div>
              {viewMode === "agenda" ? (
                <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                  {(data?.days || []).map((d: AttendanceDay) => (
                    <button
                      key={`ag-${d.date}`}
                      type="button"
                      onClick={() => setSelectedDay(d)}
                      className={`w-full py-3 px-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-xl cursor-pointer ${
                        selectedDay?.date === d.date ? "bg-indigo-50/70" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 font-mono flex items-center gap-1.5">
                          <span>{d.date} ({DAY_NAMES[d.dayOfWeek]})</span>
                          {d.isJoiningDate && (
                            <span className="px-1.5 py-0.5 rounded bg-fuchsia-600 text-white text-[9px] font-black">★ JOINED</span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {d.firstCheckIn
                            ? `In: ${new Date(d.firstCheckIn).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}${
                                d.lastCheckOut
                                  ? ` · Out: ${new Date(d.lastCheckOut).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                                  : ""
                              } · ${d.workingHours}h`
                            : d.holidayName || "No check-in logged"}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${STATUS_STYLES[d.status]}`}>
                        {d.status.replace("_", " ")}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] font-black uppercase font-mono">
                    {DAY_NAMES.map((d, idx) => (
                      <div
                        key={d}
                        className={
                          (data?.effectiveWeeklyOffDays || cfg?.weeklyOffDays || [0]).includes(idx)
                            ? "text-violet-700 bg-violet-100/80 rounded-lg py-1"
                            : "text-slate-400 py-1"
                        }
                      >
                        <span className="sm:hidden">{d.slice(0, 1)}</span>
                        <span className="hidden sm:inline">{d}</span>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {Array.from({ length: firstDayOffset }).map((_, i) => (
                      <div key={`pad-${i}`} className="h-14 sm:h-20 rounded-xl bg-slate-50/40" />
                    ))}
                    {(data?.days || []).map((d: AttendanceDay) => {
                      const isSelected = selectedDay?.date === d.date;
                      const shortCode =
                        d.status === "NOT_JOINED"
                          ? "·"
                          : d.status === "WEEKLY_OFF"
                          ? "WO"
                          : d.status === "HALF_DAY"
                          ? "HD"
                          : d.status === "HOLIDAY"
                          ? "H"
                          : d.status.slice(0, 1);
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => setSelectedDay(d)}
                          className={`h-14 sm:h-20 rounded-xl border p-1 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                            STATUS_STYLES[d.status] || STATUS_STYLES.UPCOMING
                          } ${d.isJoiningDate ? "ring-2 ring-fuchsia-500 border-fuchsia-400" : ""} ${isSelected ? "ring-2 ring-indigo-600 shadow-sm" : ""}`}
                        >
                          <div className="flex items-center justify-between w-full gap-0.5">
                            <span className="text-[11px] sm:text-xs font-black font-mono">{d.day}</span>
                            {d.isJoiningDate && (
                              <span className="px-1 py-0.5 rounded bg-fuchsia-600 text-white text-[7px] sm:text-[8px] font-black leading-none shrink-0">
                                <span className="sm:hidden">★</span>
                                <span className="hidden sm:inline">★ JOIN</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[9px] font-black uppercase tracking-tight truncate w-full text-center sm:text-left">
                            <span className="sm:hidden">{shortCode}</span>
                            <span className="hidden sm:inline">
                              {d.status === "NOT_JOINED" ? "Pre-Join" : d.holidayName || d.status.replace("_", " ")}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="order-1 lg:order-2 self-start rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 font-mono">
                  Selected Day Summary
                </h3>
              </div>
              {selectedDay ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-700">{selectedDay.date}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${STATUS_STYLES[selectedDay.status]}`}>
                      {selectedDay.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Check-In</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">
                        {selectedDay.firstCheckIn
                          ? new Date(selectedDay.firstCheckIn).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Check-Out</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">
                        {selectedDay.lastCheckOut
                          ? new Date(selectedDay.lastCheckOut).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Working Hours: <strong className="text-slate-900">{selectedDay.workingHours} hrs</strong>
                    </p>
                    <p className="text-[11px] text-slate-600">{selectedDay.address || "No GPS check-in logged"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectDateModal(selectedDay.date)}
                    className="w-full h-10 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Open Full Day Record
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Tap any date to view attendance details.</p>
              )}
            </div>
          </div>

          {/* My Leave Requests Status List */}
          <div id="leave-requests-section" className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3 scroll-mt-20">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-2.5">
              My Leave Requests ({myLeaves.length})
            </h3>
            {myLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No leave requests applied yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myLeaves.map((lv) => (
                  <div key={lv.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-mono font-bold text-slate-900">
                        {lv.fromDate} → {lv.toDate} · <span className="text-indigo-700">{lv.leaveType}</span>
                      </p>
                      <p className="text-slate-600">{lv.reason}</p>
                      {lv.adminRemark && <p className="text-[11px] text-slate-400 italic">Admin: {lv.adminRemark}</p>}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                      lv.status === "APPROVED"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : lv.status === "REJECTED"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}>
                      {lv.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <GPSMapCameraModal
        isOpen={checkInModalOpen}
        onClose={() => setCheckInModalOpen(false)}
        onSuccess={loadCalendar}
        mode="ATTENDANCE"
        initialType={todayStatus?.isCheckedInNow ? "CHECK_OUT" : "CHECK_IN"}
        todayStatus={todayStatus}
        portal="staff"
      />

      {data && showPrintMyAtt && (
        <PrintableReportSheet
          isOpen={showPrintMyAtt}
          onClose={() => setShowPrintMyAtt(false)}
          title={`My Attendance Register — ${emp?.name || ""}`}
          subtitle={`${emp?.employeeCode || ""} · ${emp?.designation || ""} · ${emp?.department || ""}`}
          ventureName="Employee Self-Service"
          filtersSummary={[{ label: "Month", value: month }]}
          kpis={[
            { label: "Present", value: data.summary?.present ?? 0, tone: "emerald" },
            { label: "Late / Half", value: `${data.summary?.late ?? 0} / ${data.summary?.halfDay ?? 0}`, tone: "amber" },
            { label: "Absent", value: data.summary?.absent ?? 0, tone: "rose" },
            { label: "Total Hours", value: `${data.summary?.totalHours ?? 0}h`, tone: "indigo" },
          ]}
          columns={[
            { key: "date", label: "Date" },
            { key: "status", label: "Status" },
            { key: "in", label: "Check-In" },
            { key: "out", label: "Check-Out" },
            { key: "hours", label: "Hours", align: "right" },
            { key: "location", label: "Location" },
          ]}
          rows={(data.days as AttendanceDay[])
            .filter((d) => d.status !== "UPCOMING" && d.status !== "NOT_JOINED")
            .map((d) => ({
              date: d.date,
              status: d.status,
              in: d.firstCheckIn ? new Date(d.firstCheckIn).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "—",
              out: d.lastCheckOut ? new Date(d.lastCheckOut).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "—",
              hours: `${d.workingHours || 0}h`,
              location: d.address || d.holidayName || "—",
            }))}
          onDownloadCsv={handleExportMyCsv}
        />
      )}

      {inspectDateModal && data?.employee?.id && (
        <Employee360Modal
          employeeId={data.employee.id}
          initialDate={inspectDateModal}
          portal="staff"
          onClose={() => setInspectDateModal(null)}
        />
      )}
    </div>
  );
}
