"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Settings,
  Download,
  Loader2,
  Phone,
  Mail,
  MapPin,
  ListTodo,
  Plus,
  Trash2,
  Save,
  UserCheck,
  CheckCircle2,
  Eye,
  Printer,
} from "lucide-react";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv, formatTime12h } from "@/lib/exportUtils";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

interface AttendanceDay {
  date: string;
  day: number;
  dayOfWeek: number;
  status: "PRESENT" | "LATE" | "HALF_DAY" | "ABSENT" | "WEEKLY_OFF" | "HOLIDAY" | "ON_LEAVE" | "UPCOMING" | "NOT_JOINED";
  isJoiningDate?: boolean;
  holidayName?: string | null;
  firstCheckIn?: string | null;
  lastCheckOut?: string | null;
  workingHours: number;
  lateMinutes: number;
  address: string;
  accuracy?: number | null;
  checkInsCount: number;
}

interface AttendanceConfig {
  shiftStart: string;
  shiftEnd: string;
  lunchStart?: string;
  lunchEnd?: string;
  graceMinutes: number;
  halfDayHours: number;
  fullDayHours: number;
  weeklyOffDays: number[];
  holidays: Array<{ date: string; name: string }>;
  minLeaveNoticeDays?: number;
  allowEmergencyLeave?: boolean;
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

export default function AdminWorkAttendancePage() {
  const istNowStr = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const [month, setMonth] = useState(() => istNowStr.slice(0, 7));
  const [staffList, setStaffList] = useState<Array<{ id: string; name: string; department?: string; designation?: string }>>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [quickMarkingMode, setQuickMarkingMode] = useState<string | null>(null);
  const [threeSixtyTarget, setThreeSixtyTarget] = useState<{ employeeId: string; date?: string } | null>(null);
  const [showManualMark, setShowManualMark] = useState(false);
  const [markingAttendance, setMarkingAttendance] = useState(false);
  const [manualMarkForm, setManualMarkForm] = useState({
    employeeId: "",
    fromDate: istNowStr,
    toDate: istNowStr,
    mode: "PRESENT" as "PRESENT" | "HALF_DAY" | "ABSENT" | "CLEAR",
    inTime: "09:30",
    outTime: "18:30",
    skipSundays: true,
    note: "",
  });
  const [data, setData] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState<AttendanceDay | null>(null);
  const selectedDayDateRef = useRef<string | null>(null);

  // Office timing settings editor
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState<AttendanceConfig>({
    shiftStart: "09:30",
    shiftEnd: "18:30",
    lunchStart: "13:30",
    lunchEnd: "14:15",
    graceMinutes: 15,
    halfDayHours: 4.5,
    fullDayHours: 8,
    weeklyOffDays: [0],
    holidays: [],
    minLeaveNoticeDays: 1,
    allowEmergencyLeave: true,
  });
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [newHolidayName, setNewHolidayName] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingSunday, setTogglingSunday] = useState(false);
  const [togglingLeave, setTogglingLeave] = useState(false);
  const [togglingFlexible, setTogglingFlexible] = useState(false);
  const [showEmpShiftEdit, setShowEmpShiftEdit] = useState(false);
  const [empShiftForm, setEmpShiftForm] = useState({
    shiftStart: "09:30",
    shiftEnd: "18:30",
    lunchStart: "13:30",
    lunchEnd: "14:15",
    graceMinutes: 15,
  });
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showPrintRegister, setShowPrintRegister] = useState(false);

  useEffect(() => {
    const sp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const urlEmpId = sp?.get("employeeId") || "";
    const urlDate = sp?.get("date") || "";
    if (urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate)) {
      selectedDayDateRef.current = urlDate;
      setMonth(urlDate.slice(0, 7));
    }
    fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.staff) && json.staff.length > 0) {
          setStaffList(json.staff);
          setEmployeeId((prev) => urlEmpId || prev || json.staff[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    selectedDayDateRef.current = selectedDay?.date || null;
  }, [selectedDay]);

  const loadCalendar = useCallback(async (opts?: { silent?: boolean }) => {
    if (!employeeId) return;
    if (!opts?.silent) setLoading(true);
    try {
      const params = new URLSearchParams({ month, employeeId });
      const [res, lvRes] = await Promise.all([
        fetch(`/api/work/attendance/calendar?${params.toString()}`, {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/work/leaves", {
          credentials: "include",
          cache: "no-store",
        }),
      ]);
      const json = await res.json();
      const lvJson = await lvRes.json();
      if (json?.success) {
        setData(json);
        if (json.config) setConfig(json.config);
        if (json.effectiveShift) {
          setEmpShiftForm({
            shiftStart: json.effectiveShift.shiftStart || "09:30",
            shiftEnd: json.effectiveShift.shiftEnd || "18:30",
            lunchStart: json.effectiveShift.lunchStart || "13:30",
            lunchEnd: json.effectiveShift.lunchEnd || "14:15",
            graceMinutes: json.effectiveShift.graceMinutes ?? 15,
          });
        }
        const todayStr = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
        const daysList: AttendanceDay[] = json.days || [];
        const keepDate = selectedDayDateRef.current;
        const matchKept = keepDate ? daysList.find((d) => d.date === keepDate) : null;
        const matchToday = daysList.find((d) => d.date === todayStr);
        setSelectedDay(matchKept || matchToday || daysList[0] || null);
      }
      if (lvJson?.success) {
        setLeaveRequests(lvJson.leaves || []);
      }
    } catch (err) {
      console.error("Failed to load attendance calendar:", err);
    } finally {
      setLoading(false);
    }
  }, [month, employeeId]);

  const openManualMarkModal = (dateOverride?: string) => {
    const d = dateOverride || selectedDay?.date || new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
    setManualMarkForm({
      employeeId: employeeId || "",
      fromDate: d,
      toDate: d,
      mode: "PRESENT",
      inTime: data?.effectiveShift?.shiftStart || config.shiftStart || "09:30",
      outTime: data?.effectiveShift?.shiftEnd || config.shiftEnd || "18:30",
      skipSundays: true,
      note: "",
    });
    setShowManualMark(true);
  };

  const handleQuickDayMark = async (
    dateStr: string,
    mode: "PRESENT" | "HALF_DAY" | "ABSENT" | "CLEAR",
  ) => {
    if (!employeeId || !dateStr) return;
    setQuickMarkingMode(mode);
    setToast(null);
    try {
      const inTime = data?.effectiveShift?.shiftStart || config.shiftStart || "09:30";
      const outTime =
        mode === "HALF_DAY"
          ? "14:00"
          : data?.effectiveShift?.shiftEnd || config.shiftEnd || "18:30";
      const res = await fetch("/api/work/attendance/manual-mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          employeeId,
          fromDate: dateStr,
          toDate: dateStr,
          mode,
          inTime,
          outTime,
          skipSundays: false,
          note: `Admin quick mark (${mode}) on ${dateStr}`,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast(json.message);
        await loadCalendar({ silent: true });
      } else {
        setToast(json?.error || "Failed to update day attendance");
      }
    } finally {
      setQuickMarkingMode(null);
    }
  };

  const handleManualMarkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMarkingAttendance(true);
    try {
      const res = await fetch("/api/work/attendance/manual-mark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(manualMarkForm),
      });
      const json = await res.json();
      if (json?.success) {
        setToast(json.message);
        setShowManualMark(false);
        loadCalendar();
      } else {
        setToast(json?.error || "Failed to mark attendance");
      }
    } finally {
      setMarkingAttendance(false);
    }
  };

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

  const handleToggleEmployeeSundayOff = async () => {
    if (!employeeId) return;
    setTogglingSunday(true);
    setToast(null);
    try {
      const nextSundayOff = !(data?.sundayOffEnabled ?? true);
      const res = await fetch("/api/work/attendance/employee-off", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ employeeId, sundayOff: nextSundayOff }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message || "Employee Sunday rule updated!");
        loadCalendar();
      }
    } finally {
      setTogglingSunday(false);
    }
  };

  const handleToggleEmployeeLeaveAllowed = async () => {
    if (!employeeId) return;
    setTogglingLeave(true);
    setToast(null);
    try {
      const nextAllowed = !(data?.leaveAllowed ?? true);
      const res = await fetch("/api/work/attendance/employee-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ employeeId, leaveAllowed: nextAllowed }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(nextAllowed ? "Leave applications enabled for this employee." : "Leave applications disabled for this employee.");
        loadCalendar();
      }
    } finally {
      setTogglingLeave(false);
    }
  };

  const handleSaveEmployeeShift = async (reset = false) => {
    if (!employeeId) return;
    setSavingSettings(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/attendance/employee-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(reset ? { employeeId, resetShift: true } : { employeeId, ...empShiftForm }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(reset ? "Reset to company default shift & lunch timing." : "Custom shift & lunch timing saved for employee!");
        setShowEmpShiftEdit(false);
        loadCalendar();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleEmployeeFlexible = async () => {
    if (!employeeId || !data) return;
    setTogglingFlexible(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/attendance/employee-flexible", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ employeeId, flexibleMode: !data.flexibleMode }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message);
        loadCalendar();
      }
    } finally {
      setTogglingFlexible(false);
    }
  };

  const handleReviewLeave = async (leaveId: string, status: "APPROVED" | "REJECTED") => {
    const adminRemark = window.prompt(`Optional remark for ${status.toLowerCase()} leave:`, "") ?? "";
    setReviewingId(leaveId);
    setToast(null);
    try {
      const res = await fetch(`/api/work/leaves/${leaveId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status, adminRemark }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message || `Leave ${status.toLowerCase()}`);
        loadCalendar();
      }
    } finally {
      setReviewingId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/attendance/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(config),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message || "Office timing saved!");
        setShowSettings(false);
        loadCalendar();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleWeeklyOff = (dayIndex: number) => {
    setConfig((prev) => ({
      ...prev,
      weeklyOffDays: prev.weeklyOffDays.includes(dayIndex)
        ? prev.weeklyOffDays.filter((d) => d !== dayIndex)
        : [...prev.weeklyOffDays, dayIndex].sort(),
    }));
  };

  const addHoliday = () => {
    if (!newHolidayDate || !newHolidayName.trim()) return;
    setConfig((prev) => ({
      ...prev,
      holidays: [...prev.holidays.filter((h) => h.date !== newHolidayDate), { date: newHolidayDate, name: newHolidayName.trim() }].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setNewHolidayDate("");
    setNewHolidayName("");
  };

  const handleExportCsv = () => {
    if (!data?.days) return;
    const emp = data.employee;
    const headers = ["Emp No.", "Employee", "Date", "Status", "First Check-In", "Last Check-Out", "Hours", "Late (mins)", "Location"];
    const rows = (data.days as AttendanceDay[]).map((d) => [
      emp?.employeeCode || "",
      emp?.name || "",
      d.date,
      d.status,
      d.firstCheckIn ? new Date(d.firstCheckIn).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "",
      d.lastCheckOut ? new Date(d.lastCheckOut).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "",
      String(d.workingHours),
      String(d.lateMinutes),
      d.address || "",
    ]);
    downloadExcelCsv(`attendance-${emp?.employeeCode || emp?.name || "staff"}-${month}.csv`, headers, rows);
  };

  const firstDayOffset = data?.days?.[0]?.dayOfWeek ?? 0;
  const emp = data?.employee;

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Attendance &amp; Shift Timing</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Shift: <strong>{formatTime12h(config.shiftStart)} – {formatTime12h(config.shiftEnd)}</strong> · Grace: <strong>{config.graceMinutes}m</strong>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => openManualMarkModal()}
            className="col-span-2 sm:col-span-1 h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Mark Attendance (Any Date)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Shift Timing</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data?.days}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintRegister(true)}
            disabled={!data?.days}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Print / PDF</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-emerald-100 cursor-pointer shrink-0">✕</button>
        </div>
      )}

      {/* Office Timing & Holidays Configuration */}
      {showSettings && (
        <form onSubmit={handleSaveSettings} className="rounded-3xl bg-white border border-slate-200 shadow-md p-4 sm:p-6 space-y-5 text-xs">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider font-mono">
            Configure Company Office Timing &amp; Holidays
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Shift Start</label>
              <input type="time" value={config.shiftStart} onChange={(e) => setConfig({ ...config, shiftStart: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Shift End</label>
              <input type="time" value={config.shiftEnd} onChange={(e) => setConfig({ ...config, shiftEnd: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Lunch Start</label>
              <input type="time" value={config.lunchStart || "13:30"} onChange={(e) => setConfig({ ...config, lunchStart: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Lunch End</label>
              <input type="time" value={config.lunchEnd || "14:15"} onChange={(e) => setConfig({ ...config, lunchEnd: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Grace (Mins)</label>
              <input type="number" min={0} max={120} value={config.graceMinutes} onChange={(e) => setConfig({ ...config, graceMinutes: Number(e.target.value) })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Half-Day (&lt; Hrs)</label>
              <input type="number" step="0.5" min={1} max={12} value={config.halfDayHours} onChange={(e) => setConfig({ ...config, halfDayHours: Number(e.target.value) })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Full-Day Hrs</label>
              <input type="number" step="0.5" min={1} max={16} value={config.fullDayHours} onChange={(e) => setConfig({ ...config, fullDayHours: Number(e.target.value) })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Leave Notice (Days)</label>
              <input type="number" min={0} max={30} value={config.minLeaveNoticeDays ?? 1} onChange={(e) => setConfig({ ...config, minLeaveNoticeDays: Number(e.target.value) })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={config.allowEmergencyLeave !== false}
              onChange={(e) => setConfig({ ...config, allowEmergencyLeave: e.target.checked })}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>Allow same-day Emergency / Sick Leave requests</span>
          </label>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Weekly Off Days</label>
            <div className="flex flex-wrap gap-2">
              {DAY_NAMES.map((dn, idx) => (
                <button
                  key={dn}
                  type="button"
                  onClick={() => toggleWeeklyOff(idx)}
                  className={`h-9 px-3 rounded-xl font-bold border cursor-pointer ${
                    config.weeklyOffDays.includes(idx)
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {dn}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500">Company Holidays</label>
            <div className="flex flex-wrap gap-2">
              <input type="date" value={newHolidayDate} onChange={(e) => setNewHolidayDate(e.target.value)} className="w-full sm:w-auto min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
              <input type="text" value={newHolidayName} onChange={(e) => setNewHolidayName(e.target.value)} placeholder="Holiday name (e.g. Holi / Republic Day)" className="flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px] min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
              <button type="button" onClick={addHoliday} className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" /> Add Holiday
              </button>
            </div>
            {config.holidays.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {config.holidays.map((h) => (
                  <span key={h.date} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px]">
                    {h.date}: {h.name}
                    <button type="button" onClick={() => setConfig({ ...config, holidays: config.holidays.filter((x) => x.date !== h.date) })} className="text-blue-600 hover:text-red-600 cursor-pointer">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowSettings(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
            <button type="submit" disabled={savingSettings} className="h-10 inline-flex items-center gap-1.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer whitespace-nowrap">
              <Save className="w-3.5 h-3.5" />
              <span>{savingSettings ? "Saving..." : "Save Office Timing"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Employee + Month Selector */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Select Employee</label>
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-bold text-base sm:text-xs text-slate-900"
          >
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.designation || "Staff"} · {s.department || "General"})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Select Month</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-mono font-bold text-base sm:text-xs text-slate-900"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : (
        <>
          {/* Employee Card & Structured App Controls */}
          {emp && (
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4">
              {/* Top Row: Avatar + Identity Header + Primary CTA */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-3 min-w-0 flex-1">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-lg uppercase overflow-hidden border border-slate-200 ring-2 ring-slate-100 shrink-0">
                      {emp.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={emp.photoUrl} alt={emp.name} className="w-full h-full object-cover" />
                      ) : (
                        emp.name?.charAt(0) || "U"
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight truncate">
                          {emp.name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black font-mono shrink-0">
                          {emp.employeeCode || "HP-EMP"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold truncate max-w-full">
                          {emp.designation || "Staff"}{emp.department ? ` · ${emp.department}` : ""}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold font-mono shrink-0">
                          Tasks: {emp.tasksOpen} Open / {emp.tasksDone} Done
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Full-width Contact & Shift Meta Strip (never squeezed beside avatar) */}
                  <div className="rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-x-4 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 font-mono min-w-0">
                      {emp.email && <span className="truncate max-w-full">{emp.email}</span>}
                      {emp.phone && (
                        <span className="font-semibold text-slate-800 whitespace-nowrap shrink-0">
                          {emp.phone}
                        </span>
                      )}
                    </div>
                    <div className="text-indigo-700 font-mono font-bold flex items-center gap-1.5 flex-wrap">
                      <Clock className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                      <span>
                        Shift: {data?.effectiveShift?.shiftStart}–{data?.effectiveShift?.shiftEnd} · Lunch: {data?.effectiveShift?.lunchStart}–{data?.effectiveShift?.lunchEnd}
                        {data?.effectiveShift?.isCustom ? " (Custom)" : " (Default)"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Primary Actions: Clean 2-col grid on mobile */}
                <div className="grid grid-cols-2 lg:flex lg:flex-col gap-2 shrink-0 lg:min-w-[190px]">
                  <button
                    type="button"
                    onClick={() => setThreeSixtyTarget({ employeeId: emp.id, date: selectedDay?.date })}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border bg-slate-900 text-white border-slate-900 hover:bg-slate-800 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>360° Record</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmpShiftEdit(!showEmpShiftEdit)}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Set Shift Time</span>
                  </button>
                </div>
              </div>

              {/* Grouped Policy Toggles & Quick Shortcuts Bar */}
              <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-2.5 text-xs">
                {/* 3 Policy Toggles in balanced 3-col strip */}
                <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={togglingSunday}
                    onClick={handleToggleEmployeeSundayOff}
                    title="Toggle whether Sunday is Weekly Off or Working Day for this employee"
                    className={`min-h-[40px] sm:min-h-[36px] flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl font-bold border cursor-pointer disabled:opacity-50 leading-tight ${
                      data?.sundayOffEnabled !== false
                        ? "bg-violet-50 text-violet-900 border-violet-200 hover:bg-violet-100"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    <span className="text-[10px] sm:text-xs font-semibold opacity-80">Sunday Off</span>
                    <span className="text-[11px] sm:text-xs font-black">
                      {data?.sundayOffEnabled !== false ? "ON" : "OFF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={togglingLeave}
                    onClick={handleToggleEmployeeLeaveAllowed}
                    title="Allow or restrict leave applications for this employee"
                    className={`min-h-[40px] sm:min-h-[36px] flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl font-bold border cursor-pointer disabled:opacity-50 leading-tight ${
                      data?.leaveAllowed !== false
                        ? "bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100"
                        : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                    }`}
                  >
                    <span className="text-[10px] sm:text-xs font-semibold opacity-80">Leaves</span>
                    <span className="text-[11px] sm:text-xs font-black">
                      {data?.leaveAllowed !== false ? "Allowed" : "Disabled"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={togglingFlexible}
                    onClick={handleToggleEmployeeFlexible}
                    title="For Content Creators / Part-Time staff: no Late or Absent marks, exact multi-visit hours"
                    className={`min-h-[40px] sm:min-h-[36px] flex flex-col sm:flex-row items-center justify-center sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl font-bold border cursor-pointer disabled:opacity-50 leading-tight ${
                      data?.flexibleMode
                        ? "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    <span className="text-[10px] sm:text-xs font-semibold opacity-80">Flexible</span>
                    <span className="text-[11px] sm:text-xs font-black">
                      {data?.flexibleMode ? "ON" : "OFF"}
                    </span>
                  </button>
                </div>

                {/* Quick Actions in balanced single bar */}
                <div className={`grid ${emp.phone ? "grid-cols-4" : "grid-cols-3"} sm:flex sm:flex-wrap gap-2`}>
                  {emp.phone && (
                    <a
                      href={`tel:${emp.phone}`}
                      className="min-h-[40px] sm:min-h-[36px] inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px] sm:text-xs"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>Call</span>
                    </a>
                  )}
                  <a
                    href={`mailto:${emp.email}`}
                    className="min-h-[40px] sm:min-h-[36px] inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[10px] sm:text-xs"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span>Email</span>
                  </a>
                  <Link
                    href="/admin/work/tasks"
                    className="min-h-[40px] sm:min-h-[36px] inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[10px] sm:text-xs"
                  >
                    <ListTodo className="w-3.5 h-3.5 shrink-0" />
                    <span>Tasks</span>
                  </Link>
                  <Link
                    href="/admin/work/field"
                    className="min-h-[40px] sm:min-h-[36px] inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] sm:text-xs whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>Map</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Custom Per-Employee Shift & Lunch Editor */}
          {showEmpShiftEdit && emp && (
            <div className="rounded-3xl bg-indigo-50/70 border border-indigo-200 p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-black text-indigo-950 uppercase tracking-wider font-mono text-xs sm:text-sm">
                  Custom Shift &amp; Lunch Timing · {emp.name}
                </h3>
                <button type="button" onClick={() => handleSaveEmployeeShift(true)} className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer">
                  Reset to Company Default
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Shift Start</label>
                  <input type="time" value={empShiftForm.shiftStart} onChange={(e) => setEmpShiftForm({ ...empShiftForm, shiftStart: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-white border border-indigo-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Shift End</label>
                  <input type="time" value={empShiftForm.shiftEnd} onChange={(e) => setEmpShiftForm({ ...empShiftForm, shiftEnd: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-white border border-indigo-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Lunch Start</label>
                  <input type="time" value={empShiftForm.lunchStart} onChange={(e) => setEmpShiftForm({ ...empShiftForm, lunchStart: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-white border border-indigo-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Lunch End</label>
                  <input type="time" value={empShiftForm.lunchEnd} onChange={(e) => setEmpShiftForm({ ...empShiftForm, lunchEnd: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-white border border-indigo-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Grace (Mins)</label>
                  <input type="number" min={0} max={120} value={empShiftForm.graceMinutes} onChange={(e) => setEmpShiftForm({ ...empShiftForm, graceMinutes: Number(e.target.value) })} className="w-full min-h-[44px] sm:min-h-0 bg-white border border-indigo-200 rounded-xl px-2.5 py-2 font-mono font-bold text-base sm:text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
                <button type="button" onClick={() => setShowEmpShiftEdit(false)} className="min-h-[42px] sm:min-h-0 px-4 py-2 rounded-xl bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer">Cancel</button>
                <button type="button" onClick={() => handleSaveEmployeeShift(false)} className="min-h-[42px] sm:min-h-0 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">Save Timing</button>
              </div>
            </div>
          )}

          {/* Monthly Summary KPIs */}
          {data?.summary && (
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono truncate">Present</p>
                <p className="text-xl sm:text-2xl font-black text-emerald-900 mt-0.5 sm:mt-1">{data.summary.present}</p>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-amber-700 font-mono truncate">Late</p>
                <p className="text-xl sm:text-2xl font-black text-amber-900 mt-0.5 sm:mt-1">{data.summary.late}</p>
              </div>
              <div className="rounded-2xl bg-orange-50 border border-orange-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-orange-700 font-mono truncate">Half-Day</p>
                <p className="text-xl sm:text-2xl font-black text-orange-900 mt-0.5 sm:mt-1">{data.summary.halfDay}</p>
              </div>
              <div className="rounded-2xl bg-red-50 border border-red-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-red-700 font-mono truncate">Absent</p>
                <p className="text-xl sm:text-2xl font-black text-red-800 mt-0.5 sm:mt-1">{data.summary.absent}</p>
              </div>
              <div className="rounded-2xl bg-teal-50 border border-teal-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-teal-700 font-mono truncate">On Leave</p>
                <p className="text-xl sm:text-2xl font-black text-teal-900 mt-0.5 sm:mt-1">{data.summary.onLeave ?? 0}</p>
              </div>
              <div className="rounded-2xl bg-blue-50 border border-blue-200 p-3 sm:p-4">
                <p className="text-[10px] font-bold uppercase text-blue-700 font-mono truncate">Off / Hol</p>
                <p className="text-xl sm:text-2xl font-black text-blue-900 mt-0.5 sm:mt-1">{data.summary.weeklyOff + data.summary.holiday}</p>
              </div>
              <div className="col-span-3 sm:col-span-2 lg:col-span-1 rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-2.5 sm:p-4 flex sm:block items-center justify-between">
                <p className="text-[10px] font-bold uppercase text-indigo-700 font-mono">Total Hours</p>
                <p className="text-lg sm:text-2xl font-black text-indigo-900 sm:mt-1">{data.summary.totalHours}h</p>
              </div>
            </div>
          )}

          {/* Monthly Calendar + Selected Day Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
            <div className="lg:col-span-2 rounded-3xl bg-white border border-slate-200 p-3.5 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold pb-2 border-b border-slate-100">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-900"><span className="w-2 h-2 rounded-full bg-emerald-600" /> Present</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900"><span className="w-2 h-2 rounded-full bg-amber-500" /> Late</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-100 text-cyan-900"><span className="w-2 h-2 rounded-full bg-cyan-600" /> Half-Day</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 text-red-900"><span className="w-2 h-2 rounded-full bg-red-600" /> Absent</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-100 text-violet-900"><span className="w-2 h-2 rounded-full bg-violet-600" /> Sunday / Off</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-900"><span className="w-2 h-2 rounded-full bg-blue-600" /> Holiday</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-100 text-teal-900"><span className="w-2 h-2 rounded-full bg-teal-600" /> On Leave</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-fuchsia-100 text-fuchsia-900 border border-fuchsia-300"><span className="w-2 h-2 rounded-full bg-fuchsia-600" /> ★ Joining Date</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-500 border border-dashed border-slate-300">Pre-Joining</span>
              </div>
              <div className="grid grid-cols-7 gap-2 text-center text-[10px] font-black uppercase font-mono">
                {DAY_NAMES.map((d, idx) => (
                  <div
                    key={d}
                    className={
                      (data?.effectiveWeeklyOffDays || config.weeklyOffDays).includes(idx)
                        ? "text-violet-700 bg-violet-100/80 rounded-lg py-1"
                        : "text-slate-400 py-1"
                    }
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {Array.from({ length: firstDayOffset }).map((_, i) => (
                  <div key={`pad-${i}`} className="h-14 sm:h-20 rounded-xl bg-slate-50/40" />
                ))}
                {(data?.days || []).map((d: AttendanceDay) => {
                  const isSelected = selectedDay?.date === d.date;
                  const shortStatus =
                    d.status === "PRESENT" ? "P" :
                    d.status === "LATE" ? "L" :
                    d.status === "HALF_DAY" ? "HD" :
                    d.status === "ABSENT" ? "A" :
                    d.status === "WEEKLY_OFF" ? "WO" :
                    d.status === "HOLIDAY" ? "H" :
                    d.status === "ON_LEAVE" ? "LV" :
                    d.status === "NOT_JOINED" ? "PRE" : "—";
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setSelectedDay(d)}
                      className={`h-14 sm:h-20 rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                        STATUS_STYLES[d.status] || STATUS_STYLES.UPCOMING
                      } ${d.isJoiningDate ? "ring-2 ring-fuchsia-500 border-fuchsia-400" : ""} ${isSelected ? "ring-2 ring-indigo-600 shadow-sm" : ""}`}
                    >
                      <div className="flex items-center justify-between w-full gap-0.5">
                        <span className="text-[11px] sm:text-xs font-black font-mono">{d.day}</span>
                        {d.isJoiningDate ? (
                          <span className="px-1 py-0.5 rounded bg-fuchsia-600 text-white text-[8px] font-black leading-none">
                            ★
                          </span>
                        ) : (
                          d.workingHours > 0 && (
                            <span className="hidden sm:inline text-[9px] font-bold font-mono">{d.workingHours}h</span>
                          )
                        )}
                      </div>
                      <span className="sm:hidden text-[10px] font-black font-mono uppercase leading-none">
                        {shortStatus}
                      </span>
                      <span className="hidden sm:block text-[9px] font-black uppercase tracking-tight truncate w-full">
                        {d.status === "NOT_JOINED" ? "Pre-Join" : d.holidayName || d.status.replace("_", " ")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <UserCheck className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                  Day Record Detail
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
                  {selectedDay.holidayName && (
                    <p className="text-blue-700 font-bold bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                      Holiday: {selectedDay.holidayName}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">First Check-In</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">
                        {selectedDay.firstCheckIn
                          ? new Date(selectedDay.firstCheckIn).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Last Check-Out</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">
                        {selectedDay.lastCheckOut
                          ? new Date(selectedDay.lastCheckOut).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Working Hours</p>
                      <p className="font-mono font-bold text-slate-900 mt-0.5">{selectedDay.workingHours} hrs</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Late By</p>
                      <p className="font-mono font-bold text-amber-700 mt-0.5">
                        {selectedDay.lateMinutes > 0 ? `${selectedDay.lateMinutes} mins` : "On Time"}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> GPS Location
                    </p>
                    <p className="text-slate-700 font-medium mt-1">
                      {selectedDay.address || "No GPS check-in logged for this day"}
                    </p>
                    {selectedDay.accuracy != null && (
                      <p className="text-[10px] font-mono text-slate-400 mt-1">
                        Accuracy: ±{Math.round(selectedDay.accuracy)}m · Total Punches: {selectedDay.checkInsCount}
                      </p>
                    )}
                  </div>

                  {/* Quick 1-Tap Admin Attendance Controls for Selected Date */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">
                      Quick Admin Override ({selectedDay.date})
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(quickMarkingMode)}
                        onClick={() => handleQuickDayMark(selectedDay.date, "PRESENT")}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {quickMarkingMode === "PRESENT" ? "Saving..." : "Mark Present"}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(quickMarkingMode)}
                        onClick={() => handleQuickDayMark(selectedDay.date, "ABSENT")}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {quickMarkingMode === "ABSENT" ? "Saving..." : "Mark Absent"}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(quickMarkingMode)}
                        onClick={() => handleQuickDayMark(selectedDay.date, "HALF_DAY")}
                        className="px-3 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {quickMarkingMode === "HALF_DAY" ? "Saving..." : "Half-Day"}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(quickMarkingMode)}
                        onClick={() => handleQuickDayMark(selectedDay.date, "CLEAR")}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {quickMarkingMode === "CLEAR" ? "Resetting..." : "Reset Auto"}
                      </button>
                    </div>
                    {employeeId && (
                      <button
                        type="button"
                        onClick={() => setThreeSixtyTarget({ employeeId, date: selectedDay.date })}
                        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Inspect Photos, Visits, SOP &amp; Tasks ({selectedDay.date})
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Select any date on the calendar to inspect records.</p>
              )}
            </div>
          </div>

          {/* Employee Leave Requests Approval Queue */}
          <div id="leave-requests-section" className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Leave Requests &amp; Approvals ({leaveRequests.filter((l) => l.status === "PENDING").length} Pending)
              </h3>
            </div>
            {leaveRequests.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">No employee leave requests submitted yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {leaveRequests.map((lv) => (
                  <div key={lv.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-900">{lv.employee?.name || "Staff"}</span>
                        {lv.employee?.employeeCode && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                            {lv.employee.employeeCode}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                          {lv.leaveType}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                          lv.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : lv.status === "REJECTED"
                            ? "bg-red-50 text-red-700 border-red-200"
                            : "bg-amber-50 text-amber-800 border-amber-200"
                        }`}>
                          {lv.status}
                        </span>
                      </div>
                      <p className="font-mono text-slate-700 font-bold">
                        {lv.fromDate} → {lv.toDate}
                      </p>
                      <p className="text-slate-600">{lv.reason}</p>
                      {lv.adminRemark && <p className="text-[11px] text-slate-400 italic">Remark: {lv.adminRemark}</p>}
                    </div>
                    {lv.status === "PENDING" && (
                      <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
                        <button
                          type="button"
                          disabled={reviewingId === lv.id}
                          onClick={() => handleReviewLeave(lv.id, "APPROVED")}
                          className="min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === lv.id}
                          onClick={() => handleReviewLeave(lv.id, "REJECTED")}
                          className="min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {showManualMark && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleManualMarkSubmit} className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900">Admin Manual Attendance</h3>
                <p className="text-[11px] text-slate-500">Mark Present, Half-Day, Absent, or Reset for any date or range (past, today, or upcoming).</p>
              </div>
              <button type="button" onClick={() => setShowManualMark(false)} aria-label="Close manual attendance modal" className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer shrink-0">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Employee *</label>
                <select
                  required
                  value={manualMarkForm.employeeId}
                  onChange={(e) => setManualMarkForm({ ...manualMarkForm, employeeId: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                >
                  <option value="">Select Employee...</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.department || "General"})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">From Date *</label>
                  <input
                    type="date"
                    required
                    value={manualMarkForm.fromDate}
                    onChange={(e) => setManualMarkForm({ ...manualMarkForm, fromDate: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">To Date *</label>
                  <input
                    type="date"
                    required
                    value={manualMarkForm.toDate}
                    onChange={(e) => setManualMarkForm({ ...manualMarkForm, toDate: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Mark As *</label>
                <select
                  value={manualMarkForm.mode}
                  onChange={(e) => {
                    const nextMode = e.target.value as "PRESENT" | "HALF_DAY" | "ABSENT" | "CLEAR";
                    setManualMarkForm((prev) => ({
                      ...prev,
                      mode: nextMode,
                      outTime:
                        nextMode === "HALF_DAY"
                          ? "14:00"
                          : nextMode === "PRESENT"
                          ? data?.effectiveShift?.shiftEnd || config.shiftEnd || "18:30"
                          : prev.outTime,
                    }));
                  }}
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                >
                  <option value="PRESENT">PRESENT (Full Shift)</option>
                  <option value="HALF_DAY">HALF_DAY (Half Shift)</option>
                  <option value="ABSENT">ABSENT (Force Absent / Unpaid)</option>
                  <option value="CLEAR">CLEAR / RESET to Auto Rule</option>
                </select>
              </div>

              {(manualMarkForm.mode === "PRESENT" || manualMarkForm.mode === "HALF_DAY") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Check-In Time (Start) *</label>
                    <input
                      type="time"
                      required
                      value={manualMarkForm.inTime}
                      onChange={(e) => setManualMarkForm({ ...manualMarkForm, inTime: e.target.value })}
                      className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-base sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Check-Out Time (End) *</label>
                    <input
                      type="time"
                      required
                      value={manualMarkForm.outTime}
                      onChange={(e) => setManualMarkForm({ ...manualMarkForm, outTime: e.target.value })}
                      className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-base sm:text-xs"
                    />
                  </div>
                </div>
              )}

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualMarkForm.skipSundays}
                  onChange={(e) => setManualMarkForm({ ...manualMarkForm, skipSundays: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span>Skip Sundays automatically in date range</span>
              </label>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Reason / Note (Optional)</label>
                <input
                  type="text"
                  value={manualMarkForm.note}
                  onChange={(e) => setManualMarkForm({ ...manualMarkForm, note: e.target.value })}
                  placeholder="e.g. Forgot check-in / Approved correction"
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowManualMark(false)} className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={markingAttendance} className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50">
                {markingAttendance ? "Saving..." : "Save Attendance"}
              </button>
            </div>
          </form>
        </div>
      )}

      {threeSixtyTarget && (
        <Employee360Modal
          employeeId={threeSixtyTarget.employeeId}
          initialDate={threeSixtyTarget.date}
          onClose={() => setThreeSixtyTarget(null)}
          onDataUpdated={() => void loadCalendar({ silent: true })}
        />
      )}

      {data && showPrintRegister && (
        <PrintableReportSheet
          isOpen={showPrintRegister}
          onClose={() => setShowPrintRegister(false)}
          title={`Monthly Attendance Register — ${emp?.name || "Employee"}`}
          subtitle={`${emp?.employeeCode || ""} · ${emp?.designation || ""} · ${emp?.department || ""}`}
          ventureName="Attendance & HR Register"
          filtersSummary={[
            { label: "Month", value: month },
            { label: "Shift", value: `${formatTime12h(config.shiftStart)} – ${formatTime12h(config.shiftEnd)}` },
          ]}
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
            { key: "late", label: "Late", align: "right" },
            { key: "location", label: "Location / Remark" },
          ]}
          rows={(data.days as AttendanceDay[])
            .filter((d) => d.status !== "UPCOMING" && d.status !== "NOT_JOINED")
            .map((d) => ({
              date: d.date,
              status: d.status,
              in: d.firstCheckIn ? new Date(d.firstCheckIn).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "—",
              out: d.lastCheckOut ? new Date(d.lastCheckOut).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true }) : "—",
              hours: `${d.workingHours || 0}h`,
              late: d.lateMinutes > 0 ? `${d.lateMinutes}m` : "0",
              location: d.address || d.holidayName || "—",
            }))}
          onDownloadCsv={handleExportCsv}
        />
      )}
    </div>
  );
}
