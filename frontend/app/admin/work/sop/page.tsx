"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Employee360Modal from "@/components/work/Employee360Modal";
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
} from "lucide-react";

export default function AdminWorkSopPage() {
  const [date, setDate] = useState(() => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10));
  const [sopTab, setSopTab] = useState<"reports" | "checklists">("reports");
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<any[]>([]);
  const [compliance, setCompliance] = useState<{ summary?: any; rows: any[] }>({ rows: [] });
  const [workReports, setWorkReports] = useState<any[]>([]);
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});
  const [ventures, setVentures] = useState<Array<{ id: string; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [departments, setDepartments] = useState<string[]>(["General", "Engineering", "Operations", "Sales & Leads", "Marketing & CMS", "IT & Digital", "HR & Admin"]);

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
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
      const [tJson, dJson, oJson, sJson, depJson, rJson] = await Promise.all([
        fetch("/api/work/sop/templates", { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/work/sop/daily?date=${encodeURIComponent(date)}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetchCachedJson("/api/work/org-config", { ttlMs: 60000 }),
        fetchCachedJson("/api/work/staff-options", { ttlMs: 60000 }),
        fetchCachedJson("/api/admin-users/departments", { ttlMs: 60000 }),
        fetch(`/api/work/sop/work-reports?date=${encodeURIComponent(date)}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
      ]);

      if (tJson?.success) setTemplates(tJson.templates || []);
      if (dJson?.success) setCompliance({ summary: dJson.summary, rows: dJson.rows || [] });
      if (rJson?.success) setWorkReports(rJson.reports || []);
      if (oJson?.success) {
        setVentures(oJson.ventures || []);
        setBranches(oJson.officeBranches || []);
      }
      if (sJson?.success) setStaff(sJson.staff || []);
      if (depJson?.success && Array.isArray(depJson.departments)) setDepartments(depJson.departments);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
        setToast(json.message || "Daily SOP template created!");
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
        loadData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleTemplate = async (id: string, currentActive: boolean) => {
    await fetch(`/api/work/sop/templates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !currentActive }),
    });
    loadData();
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!window.confirm("Delete this Daily SOP template?")) return;
    await fetch(`/api/work/sop/templates/${id}`, { method: "DELETE", credentials: "include" });
    loadData();
  };

  const handleReviewReport = async (id: string, status: "REVIEWED" | "NEEDS_REVISION") => {
    const res = await fetch(`/api/work/sop/work-reports/${id}/review`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status, adminRemark: remarkDrafts[id] || "" }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast(json.message);
      loadData();
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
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
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Daily SOP &amp; Work Cut-Offs</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Daily checklists per company, office, dept or employee.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="flex-1 sm:flex-initial h-11 sm:h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs font-mono font-bold"
          />
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="flex-1 sm:flex-initial h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{showForm ? "Close Builder" : "New Daily SOP"}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-emerald-100 cursor-pointer shrink-0">✕</button>
        </div>
      )}

      {/* Clear 2-Tab Navigation: Daily Work Reports vs Checklist Templates */}
      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-slate-200/80 p-1 rounded-2xl text-xs">
        <button
          type="button"
          onClick={() => setSopTab("reports")}
          className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${
            sopTab === "reports"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Work Reports ({workReports.length})
        </button>
        <button
          type="button"
          onClick={() => setSopTab("checklists")}
          className={`px-4 py-2 rounded-xl font-bold border transition cursor-pointer ${
            sopTab === "checklists"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          SOP Checklists &amp; Compliance ({templates.length})
        </button>
      </div>

      {/* Tab 1: Employee Daily Work Reports Review + Missing List */}
      {sopTab === "reports" && !loading && (
        <div className="space-y-4">
          {(() => {
            const submittedIds = new Set(workReports.map((r) => r.employeeId));
            const missingStaff = staff.filter((s) => !submittedIds.has(s.id));
            return missingStaff.length > 0 ? (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs">
                <p className="font-bold text-amber-900">
                  Not Submitted Yet ({date}) — {missingStaff.length} Staff:
                </p>
                <p className="text-amber-800 mt-0.5">
                  {missingStaff.map((s) => s.name).join(", ")}
                </p>
              </div>
            ) : null;
          })()}

          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-3">
              Employee Daily Work Reports ({date}) — {workReports.length} Submitted
            </h2>
            {workReports.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No employee work reports submitted for {date} yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {workReports.map((rep) => (
                  <div key={rep.id} className="py-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => rep.employee?.id && setThreeSixtyTarget({ id: rep.employee.id, date })}
                          className="font-black text-slate-900 hover:text-indigo-700 hover:underline cursor-pointer"
                        >
                          {rep.employee?.name}
                        </button>{" "}
                        <span className="text-[10px] font-mono text-indigo-600 font-bold">({rep.ventureKey} · {rep.hoursWorked}h)</span>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        rep.status === "REVIEWED" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : rep.status === "NEEDS_REVISION" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-indigo-50 text-indigo-700 border-indigo-200"
                      }`}>
                        {rep.status}
                      </span>
                    </div>
                    <p className="text-slate-800 whitespace-pre-line">{rep.workSummary}</p>
                    {rep.tasksCompleted && <p className="text-[11px] text-slate-600"><strong>Deliverables:</strong> {rep.tasksCompleted}</p>}
                    {rep.blockers && <p className="text-[11px] text-red-600"><strong>Blockers:</strong> {rep.blockers}</p>}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        value={remarkDrafts[rep.id] ?? rep.adminRemark ?? ""}
                        onChange={(e) => setRemarkDrafts((p) => ({ ...p, [rep.id]: e.target.value }))}
                        placeholder="Review remark for employee (optional)..."
                        className="flex-1 min-w-[200px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5"
                      />
                      <button type="button" onClick={() => handleReviewReport(rep.id, "REVIEWED")} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                        Mark Reviewed
                      </button>
                      <button type="button" onClick={() => handleReviewReport(rep.id, "NEEDS_REVISION")} className="px-3 py-1.5 rounded-xl bg-amber-500 text-white font-bold cursor-pointer">
                        Needs Revision
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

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
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fixed Last Submission Time *</label>
              <input required type="time" value={form.cutoffTime} onChange={(e) => setForm({ ...form, cutoffTime: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold text-base sm:text-xs" />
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
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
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
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 col-span-2 sm:col-span-1">
            <p className="text-[10px] font-bold uppercase text-red-700 font-mono">Missed</p>
            <p className="text-2xl font-black text-red-800 mt-1">{compliance.summary.missed}</p>
          </div>
        </div>
      )}

      {sopTab === "checklists" && (loading ? (
        <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Daily Compliance List */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-3">
              Daily Compliance ({date})
            </h2>
            {compliance.rows.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No SOPs assigned for today.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {compliance.rows.map((r, i) => (
                  <div key={`${r.templateId}-${r.employee.id}-${i}`} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => setThreeSixtyTarget({ id: r.employee.id, date })}
                        className="font-black text-slate-900 hover:text-indigo-700 hover:underline text-left cursor-pointer"
                      >
                        {r.employee.name} <span className="font-mono text-[10px] text-slate-400">({r.employee.employeeCode || "Staff"})</span>
                      </button>
                      <p className="text-slate-700 font-semibold">{r.templateTitle}</p>
                      <p className="text-[10px] font-mono text-slate-500">
                        Cutoff: {r.cutoffTime} · Checked: {r.completedCount}/{r.totalItems}
                        {r.submittedAt ? ` · At ${new Date(r.submittedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : ""}
                      </p>
                      {r.remarks && <p className="text-[11px] text-slate-500 italic">&ldquo;{r.remarks}&rdquo;</p>}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                      r.status === "ON_TIME"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : r.status === "LATE"
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : r.status === "MISSED"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}>
                      {r.status}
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
                {templates.map((t) => (
                  <div key={t.id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-slate-900">{t.title}</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                          <Clock className="w-3 h-3" /> {t.cutoffTime}
                        </span>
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
                        onClick={() => handleToggleTemplate(t.id, t.isActive)}
                        className={`px-2.5 py-1 rounded-xl font-bold font-mono text-[10px] cursor-pointer ${
                          t.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {t.isActive ? "ON" : "OFF"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(t.id)}
                        aria-label="Delete SOP template"
                        className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}

      <div className="hidden">
        <CheckCircle2 />
        <AlertTriangle />
      </div>

      {threeSixtyTarget && (
        <Employee360Modal
          employeeId={threeSixtyTarget.id}
          initialDate={threeSixtyTarget.date}
          onClose={() => setThreeSixtyTarget(null)}
          onDataUpdated={loadData}
        />
      )}
    </div>
  );
}
