"use client";

import { useEffect, useState, useCallback } from "react";
import { fetchCachedJson } from "@/lib/fastCache";
import { ClipboardCheck, Clock, CheckSquare, Square, Loader2, Send, FileText, CheckCircle2, Lock, Unlock } from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffSopPage() {
  const [loading, setLoading] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [sops, setSops] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState("");
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean[]>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Employee Daily Work Report & Shift Window
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [todayReport, setTodayReport] = useState<any | null>(null);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [windowInfo, setWindowInfo] = useState<{
    date: string;
    currentTimeIst: string;
    shiftStart: string;
    shiftEnd: string;
    unlockTime: string;
    hardCloseTime: string;
    windowState: "BEFORE_SHIFT_END" | "OPEN" | "CLOSED_AFTER_10PM";
    canSubmit: boolean;
    lockReason: string;
    autoHoursWorked: number;
    hasCheckedInToday: boolean;
    hasCheckedOutToday: boolean;
    firstCheckInIst: string | null;
    lastCheckOutIst: string | null;
  } | null>(null);
  const [reportForm, setReportForm] = useState({
    ventureKey: "HOLDING",
    hoursWorked: "0",
    workSummary: "",
    tasksCompleted: "",
    blockers: "",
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
          setReportForm({
            ventureKey: repJson.todayReport.ventureKey || "HOLDING",
            hoursWorked: String(autoHrs > 0 ? autoHrs : repJson.todayReport.hoursWorked ?? 0),
            workSummary: repJson.todayReport.workSummary || "",
            tasksCompleted: repJson.todayReport.tasksCompleted || "",
            blockers: repJson.todayReport.blockers || "",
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
    loadSops();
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
        loadSops();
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
          ...reportForm,
          hoursWorked: windowInfo && windowInfo.autoHoursWorked > 0 ? windowInfo.autoHoursWorked : Number(reportForm.hoursWorked) || 0,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setToast(json.message || "Daily Work Report submitted!");
        setShowReportModal(false);
        loadSops();
      } else {
        setToast(json?.message || json?.error || "Failed to submit Daily Work Report");
      }
    } finally {
      setSavingReport(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">My Daily SOP Checklists</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete &amp; submit your daily SOP before the fixed cut-off time. {currentTime ? `Current IST: ${currentTime}` : ""}
            </p>
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {windowInfo && !loading && !disabled && (
        <div
          className={`rounded-3xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            windowInfo.canSubmit
              ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
              : windowInfo.windowState === "CLOSED_AFTER_10PM"
              ? "bg-red-50/80 border-red-200 text-red-950"
              : "bg-amber-50/80 border-amber-200 text-amber-950"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                windowInfo.canSubmit
                  ? "bg-emerald-600 text-white"
                  : windowInfo.windowState === "CLOSED_AFTER_10PM"
                  ? "bg-red-600 text-white"
                  : "bg-amber-500 text-white"
              }`}
            >
              {windowInfo.canSubmit ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            </div>
            <div className="space-y-0.5">
              <p className="font-black text-sm">
                {windowInfo.canSubmit
                  ? `Submission Window OPEN (${windowInfo.unlockTime} – ${windowInfo.hardCloseTime} IST)`
                  : windowInfo.windowState === "CLOSED_AFTER_10PM"
                  ? "Today's Window Closed (10:00 PM IST Cutoff Passed)"
                  : `Locked Until Shift End (${windowInfo.unlockTime} IST)`}
              </p>
              <p className="opacity-85">
                {windowInfo.canSubmit
                  ? `Aapki shift (${windowInfo.shiftStart} – ${windowInfo.shiftEnd}) poori ho chuki hai. 10:00 PM IST se pehle report submit karein.`
                  : windowInfo.lockReason}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 font-mono text-[11px]">
            <span className="px-2.5 py-1 rounded-xl bg-white/80 border border-black/10 font-bold">
              Auto Hours: {windowInfo.autoHoursWorked}h
            </span>
            {windowInfo.firstCheckInIst && (
              <span className="px-2.5 py-1 rounded-xl bg-white/80 border border-black/10 font-bold">
                In: {windowInfo.firstCheckInIst}
                {windowInfo.lastCheckOutIst ? ` · Out: ${windowInfo.lastCheckOutIst}` : " · Active"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Employee Self Daily Work Report Card + Modal Popup */}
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
                    ? windowInfo.windowState === "CLOSED_AFTER_10PM"
                      ? "Window Closed (10:00 PM IST Passed)"
                      : `Locked until shift end (${windowInfo.unlockTime} IST)`
                    : "Aaj aapne kya kaam kiya — popup me report submit karein."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
              {todayReport && (
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black border ${
                  todayReport.status === "REVIEWED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : todayReport.status === "NEEDS_REVISION"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                }`}>
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> <span>{todayReport.status}</span>
                </span>
              )}
              {(!windowInfo || windowInfo.canSubmit) && (
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{todayReport ? "Edit Today's Report" : "Submit Daily Work Report"}</span>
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
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-1">
              <p className="font-mono font-bold text-[10px] text-indigo-700">{todayReport.ventureKey} · {todayReport.hoursWorked}h</p>
              <p className="text-slate-700">{todayReport.workSummary}</p>
            </div>
          ) : windowInfo && !windowInfo.canSubmit ? (
            <p className="text-slate-500">
              {windowInfo.windowState === "CLOSED_AFTER_10PM"
                ? "Aaj 10:00 PM IST ka cutoff pass ho chuka hai. Kal apni shift complete hone ke baad report submit kar payenge."
                : `Shift (${windowInfo.shiftStart} – ${windowInfo.shiftEnd}) complete hone ke baad (${windowInfo.unlockTime} IST par) report submit button unlock ho jayega.`}
            </p>
          ) : null}

          {recentReports.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Recent Work Reports</p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {recentReports.map((r) => (
                  <div key={r.id} className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-xs flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-[10px] text-indigo-700">{r.date} · {r.ventureKey} · {r.hoursWorked}h</p>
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

      {/* Daily Work Report Modal Popup */}
      {!loading && !disabled && showReportModal && (!windowInfo || windowInfo.canSubmit) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <form onSubmit={handleSubmitWorkReport} className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
                <FileText className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 sm:mt-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-slate-900">Today&apos;s Daily Work Report</h2>
                  <p className="text-[11px] text-slate-500">Aaj aapne kya kaam kiya, kitne ghante kaam hua — Manager review ke liye submit karein.</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowReportModal(false)} aria-label="Close modal" className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>

          {todayReport?.adminRemark && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <strong>Manager Remark:</strong> {todayReport.adminRemark}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1.5">
                Companies / Ventures Worked On Today (Multi-Select)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(ventures.length === 0 ? [{ key: "HOLDING", name: "Holding HQ" }] : ventures).map((v) => {
                  const selectedList = reportForm.ventureKey
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  const active = selectedList.includes(v.key);
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? selectedList.filter((x) => x !== v.key)
                          : [...selectedList, v.key];
                        setReportForm({
                          ...reportForm,
                          ventureKey: next.length > 0 ? next.join(", ") : v.key,
                        });
                      }}
                      className={`px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                        active
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {active ? `✓ ${v.name}` : v.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1.5">
                Hours Worked Today {windowInfo && windowInfo.autoHoursWorked > 0 ? "(Auto-Calculated)" : ""}
              </label>
              <input
                type="number"
                min="0"
                max="24"
                step="0.1"
                readOnly={Boolean(windowInfo && windowInfo.autoHoursWorked > 0)}
                value={reportForm.hoursWorked}
                onChange={(e) => setReportForm({ ...reportForm, hoursWorked: e.target.value })}
                className={`w-full border rounded-xl px-3 py-2 font-mono font-bold ${
                  windowInfo && windowInfo.autoHoursWorked > 0
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                    : "bg-slate-50 border-slate-200"
                }`}
              />
              {windowInfo && (
                <p className="text-[10px] text-slate-500 mt-1">
                  {windowInfo.autoHoursWorked > 0
                    ? `Check-In se auto count: ${windowInfo.autoHoursWorked}h`
                    : "Aaj ka Check-In record nahi mila — manual hours allowed"}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Work Done Today (Summary) *</label>
              <textarea
                required
                rows={3}
                value={reportForm.workSummary}
                onChange={(e) => setReportForm({ ...reportForm, workSummary: e.target.value })}
                placeholder="Aaj aapne kya-kya kaam complete kiya (calls, client visits, coding, site supervision, dispatch...)..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Key Deliverables / Counts (Optional)</label>
                <input
                  value={reportForm.tasksCompleted}
                  onChange={(e) => setReportForm({ ...reportForm, tasksCompleted: e.target.value })}
                  placeholder="e.g. 15 follow-up calls, 2 quotes sent"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 uppercase text-[10px] mb-1">Blockers / Support Needed (Optional)</label>
                <input
                  value={reportForm.blockers}
                  onChange={(e) => setReportForm({ ...reportForm, blockers: e.target.value })}
                  placeholder="Koi dikkat ya approval pending ho to likhein..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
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
                  : windowInfo && windowInfo.windowState === "BEFORE_SHIFT_END"
                  ? `Unlocks at ${windowInfo.unlockTime} IST`
                  : windowInfo && windowInfo.windowState === "CLOSED_AFTER_10PM"
                  ? "Closed (10:00 PM Passed)"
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
                      <Clock className="w-3.5 h-3.5 shrink-0" /> Last Time: {s.cutoffTime}
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                      s.status === "ON_TIME"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : s.status === "LATE"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : s.status === "MISSED"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}>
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
                    onClick={() => handleSubmit(s.templateId)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {windowInfo && !windowInfo.canSubmit ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Send className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {submittingId === s.templateId
                        ? "Submitting..."
                        : windowInfo && windowInfo.windowState === "BEFORE_SHIFT_END"
                        ? `Unlocks at ${windowInfo.unlockTime} IST`
                        : windowInfo && windowInfo.windowState === "CLOSED_AFTER_10PM"
                        ? "Closed (10:00 PM Passed)"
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
    </div>
  );
}
