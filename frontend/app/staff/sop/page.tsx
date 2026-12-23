"use client";

import { useEffect, useState, useCallback } from "react";
import { fetchCachedJson } from "@/lib/fastCache";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import { formatTime12h } from "@/lib/exportUtils";
import {
  ClipboardCheck,
  Clock,
  CheckSquare,
  Square,
  Loader2,
  Send,
  FileText,
  CheckCircle2,
  Lock,
  Unlock,
  LogIn,
  LogOut,
} from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

const WORK_MODES = [
  { key: "OFFICE", label: "Office" },
  { key: "FIELD", label: "Field / Site" },
  { key: "HYBRID", label: "Hybrid" },
  { key: "WFH", label: "WFH" },
];

export default function StaffSopPage() {
  const [loading, setLoading] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [sops, setSops] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState("");
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean[]>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [punchModalOpen, setPunchModalOpen] = useState(false);
  const [punchInitialType, setPunchInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");

  // Employee Daily Work Report & Shift Window
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [todayReport, setTodayReport] = useState<any | null>(null);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [windowInfo, setWindowInfo] = useState<{
    date: string;
    currentTimeIst: string;
    currentTimeLabel?: string;
    shiftStart: string;
    shiftStartLabel?: string;
    shiftEnd: string;
    shiftEndLabel?: string;
    unlockTime: string;
    unlockTimeLabel?: string;
    hardCloseTime: string;
    hardCloseLabel?: string;
    windowState: "BEFORE_CHECK_IN" | "BEFORE_CHECK_OUT" | "BEFORE_SHIFT_END" | "OPEN" | "CLOSED_AFTER_CUTOFF" | "CLOSED_AFTER_10PM";
    canSubmit: boolean;
    lockReason: string;
    autoHoursWorked: number;
    hasCheckedInToday: boolean;
    hasCheckedOutToday: boolean;
    isCheckedInNow?: boolean;
    firstCheckInIst: string | null;
    firstCheckInLabel?: string | null;
    lastCheckOutIst: string | null;
    lastCheckOutLabel?: string | null;
  } | null>(null);
  const [reportForm, setReportForm] = useState({
    primaryVenture: "HOLDING",
    ventureKey: "HOLDING",
    workMode: "OFFICE",
    hoursWorked: "0",
    workSummary: "",
    tasksCompleted: "",
    tomorrowPlan: "",
    blockers: "",
    metrics: { calls: 0, visits: 0, tasksClosed: 0, followUps: 0 },
  });
  const [savingReport, setSavingReport] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const loadSops = useCallback(async () => {
    setLoading(true);
    try {
      const [json, repJson, orgJson] = await Promise.all([
        fetch("/api/work/sop/daily", {
          credentials: "include",
          cache: "no-store",
          headers: STAFF_HEADERS,
        }).then((r) => r.json()),
        fetch("/api/work/sop/work-reports", {
          credentials: "include",
          cache: "no-store",
          headers: STAFF_HEADERS,
        }).then((r) => r.json()),
        fetchCachedJson("/api/work/org-config", { headers: STAFF_HEADERS, ttlMs: 60000 }),
      ]);
      if (json?.success) {
        setDisabled(Boolean(json.disabled));
        setCurrentTime(json.currentTimeIst || "");
        const list = json.sops || [];
        setSops(list);
        const nextChecked: Record<string, boolean[]> = {};
        const nextRemarks: Record<string, string> = {};
        for (const s of list) {
          nextChecked[s.templateId] = s.submission?.completedItems?.length
            ? s.submission.completedItems
            : (s.items || []).map(() => false);
          nextRemarks[s.templateId] = s.submission?.remarks || "";
        }
        setCheckedMap(nextChecked);
        setRemarksMap(nextRemarks);
      }
      const activeWin = repJson?.windowInfo || json?.windowInfo || null;
      if (activeWin) {
        setWindowInfo(activeWin);
      }
      if (repJson?.success) {
        setRecentReports(repJson.reports || []);
        setTodayReport(repJson.todayReport || null);
        const autoHrs = activeWin?.autoHoursWorked ?? 0;
        if (repJson.todayReport) {
          let parsedMetrics = { calls: 0, visits: 0, tasksClosed: 0, followUps: 0 };
          try {
            const rawM = JSON.parse(repJson.todayReport.metricsJson || "{}");
            parsedMetrics = {
              calls: Number(rawM.calls) || 0,
              visits: Number(rawM.visits) || 0,
              tasksClosed: Number(rawM.tasksClosed) || 0,
              followUps: Number(rawM.followUps) || 0,
            };
          } catch {
            // Keep zero defaults
          }
          setReportForm({
            primaryVenture: repJson.todayReport.primaryVenture || repJson.todayReport.ventureKey || "HOLDING",
            ventureKey: repJson.todayReport.ventureKey || "HOLDING",
            workMode: repJson.todayReport.workMode || "OFFICE",
            hoursWorked: String(autoHrs > 0 ? autoHrs : repJson.todayReport.hoursWorked ?? 0),
            workSummary: repJson.todayReport.workSummary || "",
            tasksCompleted: repJson.todayReport.tasksCompleted || "",
            tomorrowPlan: repJson.todayReport.tomorrowPlan || "",
            blockers: repJson.todayReport.blockers || "",
            metrics: parsedMetrics,
          });
        } else if (activeWin) {
          setReportForm((prev) => ({
            ...prev,
            hoursWorked: String(autoHrs),
          }));
        }
      }
      if (orgJson?.success && Array.isArray(orgJson.ventures)) {
        setVentures(
          orgJson.ventures
            .filter((v: { enabled?: boolean }) => v.enabled !== false)
            .map((v: { code?: string; id: string; name: string }) => ({ key: (v.code || v.id).toUpperCase(), name: v.name }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSops();
  }, [loadSops]);

  const toggleItem = (templateId: string, idx: number) => {
    setCheckedMap((prev) => {
      const arr = [...(prev[templateId] || [])];
      arr[idx] = !arr[idx];
      return { ...prev, [templateId]: arr };
    });
  };

  const handleSubmit = async (templateId: string) => {
    setSubmittingId(templateId);
    setToast(null);
    try {
      const res = await fetch("/api/work/sop/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({
          templateId,
          completedItems: checkedMap[templateId] || [],
          remarks: remarksMap[templateId] || "",
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(json.message || "Daily SOP submitted!");
        void loadSops();
      } else {
        setToast(json?.message || json?.error || "Failed to submit Daily SOP");
      }
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSubmitWorkReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReport(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/sop/work-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({
          ventureKey: reportForm.primaryVenture,
          primaryVenture: reportForm.primaryVenture,
          workMode: reportForm.workMode,
          workSummary: reportForm.workSummary,
          tasksCompleted: reportForm.tasksCompleted,
          tomorrowPlan: reportForm.tomorrowPlan,
          metrics: reportForm.metrics,
          blockers: reportForm.blockers,
          hoursWorked:
            windowInfo && windowInfo.autoHoursWorked > 0
              ? windowInfo.autoHoursWorked
              : Number(reportForm.hoursWorked) || 0,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setToast(json.message || "Daily Work Report submitted!");
        setShowReportModal(false);
        void loadSops();
      } else {
        setToast(json?.message || json?.error || "Failed to submit Daily Work Report");
      }
    } finally {
      setSavingReport(false);
    }
  };

  const lockedLabel = (windowState?: string) => {
    if (windowState === "BEFORE_CHECK_IN") return "Check-In First";
    if (windowState === "BEFORE_CHECK_OUT") return "Check-Out to Unlock";
    if (windowState === "CLOSED_AFTER_CUTOFF" || windowState === "CLOSED_AFTER_10PM") return "Window Closed";
    return "Locked Until Check-Out";
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Daily SOP &amp; Work Report</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
              Check-Out ke baad automatic unlock · {currentTime ? `Time: ${formatTime12h(currentTime)} IST` : ""}
            </p>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between ${
            /fail|error|unable|blocked|locked/i.test(toast)
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {/* Check-Out Driven Unlock Banner */}
      {windowInfo && !loading && !disabled && (
        <div
          className={`rounded-3xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 text-xs ${
            windowInfo.canSubmit
              ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
              : windowInfo.windowState === "CLOSED_AFTER_CUTOFF" || windowInfo.windowState === "CLOSED_AFTER_10PM"
              ? "bg-red-50/80 border-red-200 text-red-950"
              : "bg-amber-50/80 border-amber-200 text-amber-950"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                windowInfo.canSubmit
                  ? "bg-emerald-600 text-white"
                  : windowInfo.windowState === "CLOSED_AFTER_CUTOFF" || windowInfo.windowState === "CLOSED_AFTER_10PM"
                  ? "bg-red-600 text-white"
                  : "bg-amber-500 text-white"
              }`}
            >
              {windowInfo.canSubmit ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </div>
            <div className="space-y-1">
              <p className="font-black text-sm">
                {windowInfo.canSubmit
                  ? `SOP Unlocked (Open till ${windowInfo.hardCloseLabel || formatTime12h(windowInfo.hardCloseTime)} IST)`
                  : !windowInfo.hasCheckedInToday
                  ? "Step 1: Mark Check-In First"
                  : !windowInfo.hasCheckedOutToday
                  ? "Step 2: Mark Check-Out to Unlock SOP"
                  : `Today's Window Closed (${windowInfo.hardCloseLabel || formatTime12h(windowInfo.hardCloseTime)} IST)`}
              </p>
              <p className="opacity-85">
                {windowInfo.canSubmit
                  ? `Check-In: ${windowInfo.firstCheckInLabel || formatTime12h(windowInfo.firstCheckInIst)} · Check-Out: ${windowInfo.lastCheckOutLabel || formatTime12h(windowInfo.lastCheckOutIst)} · Total: ${windowInfo.autoHoursWorked}h`
                  : windowInfo.lockReason}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="px-2.5 py-1 rounded-xl bg-white/80 border border-black/10 font-mono text-[11px] font-bold">
              Hours: {windowInfo.autoHoursWorked}h
            </span>
            {!windowInfo.canSubmit && !windowInfo.hasCheckedInToday && (
              <button
                type="button"
                onClick={() => {
                  setPunchInitialType("CHECK_IN");
                  setPunchModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Check-In Now</span>
              </button>
            )}
            {!windowInfo.canSubmit && windowInfo.hasCheckedInToday && !windowInfo.hasCheckedOutToday && (
              <button
                type="button"
                onClick={() => {
                  setPunchInitialType("CHECK_OUT");
                  setPunchModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Check-Out to Unlock SOP</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Employee Self Daily Work Report Card */}
      {!loading && !disabled && (
        <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {windowInfo && !windowInfo.canSubmit ? (
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900">Today&apos;s Daily Work Report</h2>
                <p className="text-[11px] text-slate-500">
                  {windowInfo && !windowInfo.canSubmit
                    ? "Check-Out complete hone par structured Work Report yahaan submit karein."
                    : "Structured company, mode, summary & tomorrow's priority plan."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              {todayReport && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                    todayReport.status === "REVIEWED"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : todayReport.status === "NEEDS_REVISION"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-indigo-50 text-indigo-700 border-indigo-200"
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> <span>{todayReport.status}</span>
                </span>
              )}
              {(!windowInfo || windowInfo.canSubmit) && (
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{todayReport ? "Edit Today's Report" : "Fill Daily Work Report"}</span>
                </button>
              )}
            </div>
          </div>

          {todayReport?.adminRemark && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <strong>Manager Remark:</strong> {todayReport.adminRemark}
            </div>
          )}

          {todayReport ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono font-bold text-[10px]">
                  {todayReport.primaryVenture || todayReport.ventureKey}
                </span>
                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono font-bold text-[10px] text-slate-700">
                  {todayReport.workMode || "OFFICE"} · {todayReport.hoursWorked}h
                </span>
              </div>
              <p className="text-slate-800 font-medium">{todayReport.workSummary}</p>
              {todayReport.tomorrowPlan && (
                <p className="text-[11px] text-slate-600">
                  <strong>Tomorrow Plan:</strong> {todayReport.tomorrowPlan}
                </p>
              )}
            </div>
          ) : null}

          {recentReports.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Recent Work Reports</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {recentReports.map((r) => (
                  <div key={r.id} className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-xs flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-[10px] text-indigo-700">
                        {r.date} · {r.primaryVenture || r.ventureKey} · {r.workMode || "OFFICE"} · {r.hoursWorked}h
                      </p>
                      <p className="text-slate-700 line-clamp-2">{r.workSummary}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold shrink-0">{r.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Structured Daily Work Report Modal Popup */}
      {!loading && !disabled && showReportModal && (!windowInfo || windowInfo.canSubmit) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSubmitWorkReport} className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 sm:mt-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-slate-900">Structured Daily Work Report</h2>
                  <p className="text-[11px] text-slate-500">Clean corporate format — Company, Work Mode, Metrics &amp; Tomorrow&apos;s Plan.</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowReportModal(false)} aria-label="Close modal" className="h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>

            {todayReport?.adminRemark && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                <strong>Manager Remark:</strong> {todayReport.adminRemark}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Primary Company *</label>
                <select
                  value={reportForm.primaryVenture}
                  onChange={(e) => setReportForm({ ...reportForm, primaryVenture: e.target.value, ventureKey: e.target.value })}
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-bold text-slate-800"
                >
                  {(ventures.length === 0 ? [{ key: "HOLDING", name: "Holding HQ" }] : ventures).map((v) => (
                    <option key={v.key} value={v.key}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Work Mode *</label>
                <div className="grid grid-cols-2 gap-1">
                  {WORK_MODES.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setReportForm({ ...reportForm, workMode: m.key })}
                      className={`h-10 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        reportForm.workMode === m.key
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">
                  Hours Worked {windowInfo && windowInfo.autoHoursWorked > 0 ? "(Auto)" : ""}
                </label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  step="0.1"
                  readOnly={Boolean(windowInfo && windowInfo.autoHoursWorked > 0)}
                  value={reportForm.hoursWorked}
                  onChange={(e) => setReportForm({ ...reportForm, hoursWorked: e.target.value })}
                  className={`w-full h-10 border rounded-xl px-3 font-mono font-bold ${
                    windowInfo && windowInfo.autoHoursWorked > 0
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                      : "bg-slate-50 border-slate-200"
                  }`}
                />
              </div>
            </div>

            {/* Quick Numeric Metrics */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
              <p className="font-bold text-slate-600 uppercase text-[10px]">Daily Key Counts (Quick Metrics)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: "calls", label: "Calls Made" },
                  { key: "visits", label: "Site Visits" },
                  { key: "tasksClosed", label: "Tasks Closed" },
                  { key: "followUps", label: "Follow-Ups" },
                ].map((metric) => (
                  <div key={metric.key} className="bg-white border border-slate-200 rounded-xl p-2">
                    <label className="block text-[10px] text-slate-500 font-bold mb-1">{metric.label}</label>
                    <input
                      type="number"
                      min="0"
                      value={(reportForm.metrics as any)[metric.key] ?? 0}
                      onChange={(e) =>
                        setReportForm({
                          ...reportForm,
                          metrics: {
                            ...reportForm.metrics,
                            [metric.key]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-full h-8 bg-slate-50 border border-slate-200 rounded-lg px-2 font-mono font-bold text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">1. Work Summary Today *</label>
                <textarea
                  required
                  rows={3}
                  value={reportForm.workSummary}
                  onChange={(e) => setReportForm({ ...reportForm, workSummary: e.target.value })}
                  placeholder="Aaj aapne kya-kya main kaam complete kiya..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">2. Tomorrow&apos;s Priority Plan</label>
                  <input
                    value={reportForm.tomorrowPlan}
                    onChange={(e) => setReportForm({ ...reportForm, tomorrowPlan: e.target.value })}
                    placeholder="Kal sabse pehle kya karna hai..."
                    className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">3. Blockers / Support Needed</label>
                  <input
                    value={reportForm.blockers}
                    onChange={(e) => setReportForm({ ...reportForm, blockers: e.target.value })}
                    placeholder="Koi dikkat ya approval pending ho..."
                    className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Key Deliverables Note (Optional)</label>
                <input
                  value={reportForm.tasksCompleted}
                  onChange={(e) => setReportForm({ ...reportForm, tasksCompleted: e.target.value })}
                  placeholder="Quotation / BOQ / Dispatch reference..."
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowReportModal(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingReport || (windowInfo ? !windowInfo.canSubmit : false)}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {windowInfo && !windowInfo.canSubmit ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Send className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  {savingReport
                    ? "Submitting..."
                    : windowInfo && !windowInfo.canSubmit
                    ? lockedLabel(windowInfo.windowState)
                    : todayReport
                    ? "Update Today's Report"
                    : "Submit Daily Work Report"}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="py-14 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : disabled ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
          Daily SOP module is currently turned OFF by Master Admin.
        </div>
      ) : sops.length === 0 ? (
        <div className="rounded-2xl bg-slate-100/80 border border-slate-200 px-5 py-4 text-center text-xs text-slate-600">
          No extra SOP checklist templates are assigned to your role today — submitting your <strong>Today&apos;s Daily Work Report</strong> above completes your daily reporting.
        </div>
      ) : (
        <div className="space-y-4">
          {sops.map((s) => {
            const checked = checkedMap[s.templateId] || [];
            const doneCount = checked.filter(Boolean).length;
            return (
              <div key={s.templateId} className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-black text-slate-900">{s.title}</h2>
                    {s.description && <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-mono font-bold">
                      <Clock className="w-3.5 h-3.5 shrink-0" /> Cutoff: {s.cutoffTimeLabel || formatTime12h(s.cutoffTime)}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                        s.status === "ON_TIME"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : s.status === "LATE"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : s.status === "MISSED"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {(s.items || []).map((item: string, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleItem(s.templateId, idx)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-left text-xs cursor-pointer"
                    >
                      {checked[idx] ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span className={checked[idx] ? "line-through text-slate-400 font-medium" : "text-slate-800 font-bold"}>
                        {item}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <input
                    value={remarksMap[s.templateId] || ""}
                    onChange={(e) => setRemarksMap((prev) => ({ ...prev, [s.templateId]: e.target.value }))}
                    placeholder="Daily summary / remarks (optional)..."
                    className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs outline-none"
                  />
                  <button
                    type="button"
                    disabled={submittingId === s.templateId || (windowInfo ? !windowInfo.canSubmit : false)}
                    onClick={() => void handleSubmit(s.templateId)}
                    className="h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                  >
                    {windowInfo && !windowInfo.canSubmit ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Send className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {submittingId === s.templateId
                        ? "Submitting..."
                        : windowInfo && !windowInfo.canSubmit
                        ? lockedLabel(windowInfo.windowState)
                        : s.submission
                        ? `Update SOP (${doneCount}/${(s.items || []).length})`
                        : `Submit Daily SOP (${doneCount}/${(s.items || []).length})`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <GPSMapCameraModal
        isOpen={punchModalOpen}
        onClose={() => setPunchModalOpen(false)}
        onSuccess={() => void loadSops()}
        mode="ATTENDANCE"
        initialType={punchInitialType}
        todayStatus={windowInfo ? { isCheckedInNow: Boolean(windowInfo.hasCheckedInToday && !windowInfo.hasCheckedOutToday) } : null}
        portal="staff"
      />
    </div>
  );
}
