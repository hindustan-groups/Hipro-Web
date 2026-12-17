"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { invalidateFastCache } from "@/lib/fastCache";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import {
  FolderKanban,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  Calendar,
  User,
  Pencil,
  Trash2,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";

interface WorkProject {
  id: string;
  title: string;
  description: string;
  portal: string;
  status: string;
  startDate: string;
  deadline: string;
  managerId: string;
  manager?: { id: string; name: string; designation?: string; department?: string };
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  progressPercentage: number;
}

interface StaffOption {
  id: string;
  name: string;
  designation?: string;
  department?: string;
}

const STATUS_BADGE: Record<string, string> = {
  PLANNING: "bg-slate-100 text-slate-700 border-slate-200",
  ACTIVE: "bg-blue-50 text-blue-700 border-blue-200",
  ON_HOLD: "bg-amber-50 text-amber-800 border-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function WorkProjectsPage() {
  const [projects, setProjects] = useState<WorkProject[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [ventures, setVentures] = useState<Array<{ id: string; name: string }>>([
    { id: "general", name: "Holding HQ / General" },
    { id: "hipro", name: "HiPRO Civil" },
    { id: "hbs", name: "Hind Building (HBS)" },
    { id: "vendor", name: "Vendor Procurement" },
    { id: "snaptech", name: "SnapTech" },
    { id: "freshinbasket", name: "Fresh In Basket" },
  ]);
  const [isManager, setIsManager] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [portalFilter, setPortalFilter] = useState("all");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    portal: "general",
    status: "ACTIVE",
    startDate: new Date().toISOString().split("T")[0],
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
    managerId: "",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (portalFilter !== "all") params.set("portal", portalFilter);

      const [projRes, dashRes, staffRes, orgRes] = await Promise.all([
        fetch(`/api/work/projects?${params.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store" }),
      ]);

      const projJson = await projRes.json();
      const dashJson = await dashRes.json();
      const staffJson = await staffRes.json();
      const orgJson = await orgRes.json();

      if (projJson?.success) setProjects(projJson.projects || []);
      if (dashJson?.success) setIsManager(Boolean(dashJson.isManager));
      if (orgJson?.success && Array.isArray(orgJson.ventures) && orgJson.ventures.length > 0) {
        setVentures(orgJson.ventures.filter((v: any) => v.enabled !== false));
      }
      if (staffJson?.success) {
        const list = staffJson.staff || [];
        setStaff(list);
        setForm((prev) => ({ ...prev, managerId: prev.managerId || list[0]?.id || "" }));
      }
    } catch {
      setToast({ message: "Failed to load projects", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, portalFilter]);

  useEffect(() => {
    const t = setTimeout(loadProjects, 180);
    return () => clearTimeout(t);
  }, [loadProjects]);

  useEffect(() => {
    const syncHighlight = (href?: string) => {
      const pId = getSearchParamsFromHrefOrWindow(href).get("projectId");
      if (pId) setHighlightedId(pId);
    };
    syncHighlight();
    const onNotifNav = (e: Event) => {
      syncHighlight((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, []);

  useEffect(() => {
    if (!loading && highlightedId) {
      document.getElementById(`project-${highlightedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, highlightedId, projects.length]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      portal: "general",
      status: "ACTIVE",
      startDate: new Date().toISOString().split("T")[0],
      deadline: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      managerId: staff[0]?.id || "",
    });
    setShowForm(true);
  };

  const openEdit = (p: WorkProject) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      description: p.description,
      portal: p.portal || "general",
      status: p.status,
      startDate: new Date(p.startDate).toISOString().split("T")[0],
      deadline: new Date(p.deadline).toISOString().split("T")[0],
      managerId: p.managerId,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const url = editingId ? `/api/work/projects/${editingId}` : "/api/work/projects";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setShowForm(false);
        setEditingId(null);
        setToast({ message: editingId ? "Project updated!" : "Project created!", type: "success" });
        invalidateFastCache("/api/work/projects");
        loadProjects();
      } else {
        setToast({ message: json.error || "Failed to save project", type: "error" });
      }
    } catch {
      setToast({ message: "Network error", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete project "${title}" and all its tasks?`)) return;
    const res = await fetch(`/api/work/projects/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) {
      setToast({ message: `Deleted "${title}".`, type: "success" });
      invalidateFastCache("/api/work/projects");
      loadProjects();
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Internal Work Projects</h1>
              <p className="text-xs text-slate-500 mt-0.5">Auto-calculated progress from completed tasks across HiPRO, HBS &amp; Vendor Ops.</p>
            </div>
          </div>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openCreate())}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0 shadow-xs"
          >
            {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>New Project</span></>}
          </button>
        )}
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {showForm && isManager && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">{editingId ? "Edit Project" : "Create New Project"}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer">✕</button>
            </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Project Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
                placeholder="e.g. Bhilwara Commercial Waterproofing Execution"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Portal / Division</label>
              <select
                value={form.portal}
                onChange={(e) => setForm({ ...form, portal: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {ventures.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Project Manager *</label>
              <select
                required
                value={form.managerId}
                onChange={(e) => setForm({ ...form, managerId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.department || "General"})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                <option value="PLANNING">PLANNING</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="ON_HOLD">ON_HOLD</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Start Date *</label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Deadline *</label>
              <input
                required
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-base sm:text-xs"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium text-base sm:text-xs"
                placeholder="Project scope, milestones, and deliverables..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
            <button disabled={submitting} type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">
              {submitting ? "Saving..." : editingId ? "Update Project" : "Create Project"}
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3.5 sm:top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or manager..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Statuses</option>
          <option value="PLANNING">PLANNING</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="ON_HOLD">ON_HOLD</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
        <select value={portalFilter} onChange={(e) => setPortalFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="all">All Companies / Divisions</option>
          {ventures.map((v) => (
            <option key={`f-${v.id}`} value={v.id}>{v.name}</option>
          ))}
        </select>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="py-14 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
      ) : projects.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
          No projects found. {isManager ? 'Click "New Project" to create one.' : ""}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {projects.map((p) => (
            <div
              key={p.id}
              id={`project-${p.id}`}
              className={`rounded-3xl bg-white border shadow-sm p-4 sm:p-6 flex flex-col justify-between space-y-4 transition-all ${
                highlightedId === p.id ? "border-indigo-500 ring-2 ring-indigo-300 shadow-md" : "border-slate-200/90"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono ${STATUS_BADGE[p.status] || STATUS_BADGE.PLANNING}`}>
                    {p.status}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase font-mono">
                    {p.portal}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">{p.title}</h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-600">Progress ({p.completedTasks}/{p.totalTasks} tasks)</span>
                    <span className="text-indigo-700 font-mono">{p.progressPercentage}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                      style={{ width: `${p.progressPercentage}%` }}
                    />
                  </div>
                  {p.overdueTasks > 0 && (
                    <p className="text-[10px] font-bold text-red-600 inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {p.overdueTasks} overdue task(s)
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-3 text-[11px] text-slate-500">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <User className="w-3.5 h-3.5 text-slate-400" /> {p.manager?.name || "Manager"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" /> {new Date(p.deadline).toLocaleDateString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <Link href={`/admin/work/tasks?projectId=${p.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline">
                    <span>View Tasks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  {isManager && (
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => openEdit(p)} aria-label="Edit project" className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl cursor-pointer">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => handleDelete(p.id, p.title)} aria-label="Delete project" className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
