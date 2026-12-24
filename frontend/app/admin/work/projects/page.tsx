"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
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
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  X,
  Eye,
  ListTodo,
  Building2,
  RefreshCw,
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

interface ProjectTask {
  id: string;
  title: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  deadline: string;
  isOverdue: boolean;
  assignedTo?: { id: string; name: string };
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

const STATUS_ACCENT: Record<string, string> = {
  PLANNING: "border-t-slate-400",
  ACTIVE: "border-t-indigo-600",
  ON_HOLD: "border-t-amber-500",
  COMPLETED: "border-t-emerald-500",
};

const PRIORITY_STYLE: Record<string, string> = {
  LOW: "bg-slate-100 text-slate-600",
  MEDIUM: "bg-blue-50 text-blue-700",
  HIGH: "bg-orange-50 text-orange-700",
  URGENT: "bg-red-100 text-red-700",
};

function getDeadlineMeta(deadlineStr: string, status: string) {
  if (status === "COMPLETED") return { label: "Completed", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const due = new Date(deadlineStr);
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const diffDays = Math.round((dueDay - today) / 86400000);
  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, cls: "text-red-700 bg-red-50 border-red-200" };
  if (diffDays === 0) return { label: "Due today", cls: "text-amber-800 bg-amber-50 border-amber-200" };
  if (diffDays <= 5) return { label: `${diffDays}d left`, cls: "text-amber-700 bg-amber-50 border-amber-200" };
  return { label: `${diffDays}d left`, cls: "text-slate-600 bg-slate-50 border-slate-200" };
}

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

  // Filters & view
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [portalFilter, setPortalFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // Detail Modal
  const [selectedProject, setSelectedProject] = useState<WorkProject | null>(null);
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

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

  const openProjectDetail = useCallback(async (p: WorkProject) => {
    setSelectedProject(p);
    setLoadingTasks(true);
    try {
      const res = await fetch(`/api/work/tasks?projectId=${encodeURIComponent(p.id)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.success) setProjectTasks(json.tasks || []);
      else setProjectTasks([]);
    } catch {
      setProjectTasks([]);
    } finally {
      setLoadingTasks(false);
    }
  }, []);

  const handleQuickTaskStatus = async (taskId: string, status: string) => {
    try {
      const res = await fetch(`/api/work/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (res.ok && selectedProject) {
        await openProjectDetail(selectedProject);
        void loadProjects();
      }
    } catch {
      setToast({ message: "Failed to update task status", type: "error" });
    }
  };

  const handleQuickProjectStatus = async (p: WorkProject, status: string) => {
    try {
      const res = await fetch(`/api/work/projects/${p.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: p.title,
          description: p.description,
          portal: p.portal,
          status,
          startDate: new Date(p.startDate).toISOString().split("T")[0],
          deadline: new Date(p.deadline).toISOString().split("T")[0],
          managerId: p.managerId,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast({ message: `Project moved to ${status}`, type: "success" });
        setSelectedProject({ ...p, status });
        invalidateFastCache("/api/work/projects");
        void loadProjects();
      } else {
        setToast({ message: json?.error || "Failed to update status", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating status", type: "error" });
    }
  };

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
    setSelectedProject(null);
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
    try {
      const res = await fetch(`/api/work/projects/${id}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        setToast({ message: `Deleted "${title}".`, type: "success" });
        setSelectedProject(null);
        invalidateFastCache("/api/work/projects");
        loadProjects();
      } else {
        setToast({ message: "Failed to delete project", type: "error" });
      }
    } catch {
      setToast({ message: "Network error deleting project", type: "error" });
    }
  };

  const stats = useMemo(() => {
    const active = projects.filter((p) => p.status === "ACTIVE").length;
    const completed = projects.filter((p) => p.status === "COMPLETED").length;
    const overdueTasks = projects.reduce((s, p) => s + (p.overdueTasks || 0), 0);
    const totalTasks = projects.reduce((s, p) => s + (p.totalTasks || 0), 0);
    const doneTasks = projects.reduce((s, p) => s + (p.completedTasks || 0), 0);
    const avgProgress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    return { total: projects.length, active, completed, overdueTasks, totalTasks, doneTasks, avgProgress };
  }, [projects]);

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-20 px-0 sm:px-2">
      {/* Hero Header */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Internal Work Projects</h1>
              <p className="text-xs text-slate-500 mt-0.5">Click any project card to view full scope, tasks, team &amp; live progress.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadProjects()}
            aria-label="Refresh projects"
            className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          </button>
          {isManager && (
            <button
              type="button"
              onClick={() => (showForm ? setShowForm(false) : openCreate())}
              className="flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-2 px-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
            >
              {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>New Project</span></>}
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className="rounded-2xl bg-white border border-slate-200/90 p-4 text-left hover:shadow-xs transition cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Projects</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{stats.doneTasks}/{stats.totalTasks} tasks done</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "ACTIVE" ? "ALL" : "ACTIVE")}
          className="rounded-2xl bg-indigo-50/70 border border-indigo-200/90 p-4 text-left hover:shadow-xs transition cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Active Now</p>
          <p className="text-2xl font-black text-indigo-900 mt-1">{stats.active}</p>
          <p className="text-[11px] text-indigo-700/80 mt-0.5">{stats.avgProgress}% avg progress</p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "COMPLETED" ? "ALL" : "COMPLETED")}
          className="rounded-2xl bg-emerald-50/70 border border-emerald-200/90 p-4 text-left hover:shadow-xs transition cursor-pointer"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Completed</p>
          <p className="text-2xl font-black text-emerald-900 mt-1">{stats.completed}</p>
          <p className="text-[11px] text-emerald-700/80 mt-0.5 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Delivered
          </p>
        </button>
        <div className="rounded-2xl bg-red-50/70 border border-red-200/90 p-4 text-left">
          <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">Overdue Tasks</p>
          <p className="text-2xl font-black text-red-900 mt-1">{stats.overdueTasks}</p>
          <p className="text-[11px] text-red-700/80 mt-0.5 inline-flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Need attention
          </p>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer font-bold px-1">✕</button>
        </div>
      )}

      {/* Filter Bar + View Toggle */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-col lg:flex-row lg:items-center gap-3 text-xs">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3.5 sm:top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, scope or manager..."
            className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[42px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="ALL">All Statuses</option>
            <option value="PLANNING">PLANNING</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_HOLD">ON_HOLD</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <select value={portalFilter} onChange={(e) => setPortalFilter(e.target.value)} className="min-h-[42px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="all">All Divisions</option>
            {ventures.map((v) => (
              <option key={`f-${v.id}`} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 sm:inline-flex items-center rounded-xl bg-slate-100 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`h-8 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 font-bold cursor-pointer ${viewMode === "grid" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-8 px-3 rounded-lg inline-flex items-center justify-center gap-1.5 font-bold cursor-pointer ${viewMode === "list" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}`}
          >
            <List className="w-3.5 h-3.5" /> Table
          </button>
        </div>
      </div>

      {/* Projects Grid / Table */}
      {loading ? (
        <div className="py-16 text-center bg-white rounded-3xl border border-slate-200">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
          No projects found. {isManager ? 'Click "New Project" to create one.' : ""}
        </div>
      ) : viewMode === "list" ? (
        <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Project &amp; Full Scope</th>
                  <th className="px-4 py-3.5 font-bold">Manager</th>
                  <th className="px-4 py-3.5 font-bold">Progress</th>
                  <th className="px-4 py-3.5 font-bold">Deadline</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => {
                  const dueMeta = getDeadlineMeta(p.deadline, p.status);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4 max-w-md">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border font-mono ${STATUS_BADGE[p.status] || STATUS_BADGE.PLANNING}`}>
                            {p.status}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase font-mono">
                            {p.portal}
                          </span>
                        </div>
                        <button type="button" onClick={() => void openProjectDetail(p)} className="text-left font-black text-slate-900 hover:text-indigo-700 cursor-pointer">
                          {p.title}
                        </button>
                        <p className="text-[11px] text-slate-500 mt-0.5 whitespace-pre-wrap break-words">{p.description}</p>
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-700 whitespace-nowrap">
                        {p.manager?.name || "Manager"}
                      </td>
                      <td className="px-4 py-4 min-w-[140px]">
                        <div className="flex justify-between text-[10px] font-bold mb-1">
                          <span>{p.completedTasks}/{p.totalTasks}</span>
                          <span className="font-mono text-indigo-700">{p.progressPercentage}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500" style={{ width: `${p.progressPercentage}%` }} />
                        </div>
                        {p.overdueTasks > 0 && <p className="text-[10px] font-bold text-red-600 mt-1">{p.overdueTasks} overdue</p>}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <p className="font-mono text-slate-700">{new Date(p.deadline).toLocaleDateString("en-IN")}</p>
                        <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${dueMeta.cls}`}>
                          {dueMeta.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap space-x-1">
                        <button type="button" onClick={() => void openProjectDetail(p)} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
                          Details
                        </button>
                        {isManager && (
                          <>
                            <button type="button" onClick={() => openEdit(p)} className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-blue-600 cursor-pointer" title="Edit">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleDelete(p.id, p.title)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {projects.map((p) => {
            const dueMeta = getDeadlineMeta(p.deadline, p.status);
            return (
              <div
                key={p.id}
                id={`project-${p.id}`}
                className={`rounded-3xl bg-white border border-t-4 ${STATUS_ACCENT[p.status] || STATUS_ACCENT.PLANNING} shadow-sm hover:shadow-md p-5 flex flex-col justify-between space-y-4 transition-all ${
                  highlightedId === p.id ? "border-indigo-500 ring-2 ring-indigo-300 shadow-md" : "border-slate-200/90"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono ${STATUS_BADGE[p.status] || STATUS_BADGE.PLANNING}`}>
                        {p.status}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${dueMeta.cls}`}>
                        {dueMeta.label}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase font-mono shrink-0">
                      <Building2 className="w-2.5 h-2.5" /> {p.portal}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => void openProjectDetail(p)}
                    className="text-left block w-full group cursor-pointer"
                  >
                    <h3 className="text-base font-black text-slate-900 group-hover:text-indigo-700 leading-snug break-words">
                      {p.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed whitespace-pre-wrap break-words line-clamp-4">
                      {p.description}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 mt-1.5 group-hover:underline">
                      <Eye className="w-3 h-3" /> Read full details &amp; tasks
                    </span>
                  </button>

                  {/* Progress Bar */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600">Progress ({p.completedTasks}/{p.totalTasks} tasks)</span>
                      <span className="text-indigo-700 font-mono">{p.progressPercentage}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                        style={{ width: `${p.progressPercentage}%` }}
                      />
                    </div>
                    {p.overdueTasks > 0 && (
                      <p className="text-[10px] font-bold text-red-600 inline-flex items-center gap-1 pt-0.5">
                        <AlertTriangle className="w-3 h-3" /> {p.overdueTasks} overdue task(s)
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3 text-[11px] text-slate-500">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 min-w-0">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{p.manager?.name || "Manager"}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" /> {new Date(p.deadline).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void openProjectDetail(p)}
                        className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Open
                      </button>
                      <Link
                        href={`/admin/work/tasks?projectId=${p.id}`}
                        className="h-9 inline-flex items-center gap-1 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        <span>Tasks</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                    {isManager && (
                      <div className="flex items-center gap-1">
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
            );
          })}
        </div>
      )}

      {/* Full Project Detail Modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedProject(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-7 space-y-5 text-xs"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono ${STATUS_BADGE[selectedProject.status] || STATUS_BADGE.PLANNING}`}>
                    {selectedProject.status}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase font-mono">
                    {selectedProject.portal}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getDeadlineMeta(selectedProject.deadline, selectedProject.status).cls}`}>
                    {getDeadlineMeta(selectedProject.deadline, selectedProject.status).label}
                  </span>
                </div>
                <h2 className="text-xl font-black text-slate-900 leading-snug break-words">{selectedProject.title}</h2>
                <p className="text-slate-500">
                  Manager: <strong className="text-slate-800">{selectedProject.manager?.name || "Manager"}</strong>
                  {selectedProject.manager?.department ? ` (${selectedProject.manager.department})` : ""}
                  {" · "}
                  <span className="font-mono">
                    {new Date(selectedProject.startDate).toLocaleDateString("en-IN")} → {new Date(selectedProject.deadline).toLocaleDateString("en-IN")}
                  </span>
                </p>
              </div>
              <button type="button" onClick={() => setSelectedProject(null)} aria-label="Close project detail" className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Full Description */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Full Project Scope &amp; Description</p>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                {selectedProject.description || "No description provided."}
              </p>
            </div>

            {/* Quick Status & Progress */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex justify-between font-bold">
                  <span className="text-slate-600">Completion Progress</span>
                  <span className="text-indigo-700 font-mono">{selectedProject.progressPercentage}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500" style={{ width: `${selectedProject.progressPercentage}%` }} />
                </div>
                <p className="text-[11px] text-slate-500">
                  {selectedProject.completedTasks} of {selectedProject.totalTasks} tasks completed
                  {selectedProject.overdueTasks > 0 ? ` · ${selectedProject.overdueTasks} overdue` : ""}
                </p>
              </div>
              {isManager && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">Quick Status Update</label>
                  <select
                    value={selectedProject.status}
                    onChange={(e) => void handleQuickProjectStatus(selectedProject, e.target.value)}
                    className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-bold text-xs cursor-pointer"
                  >
                    <option value="PLANNING">PLANNING</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="ON_HOLD">ON_HOLD</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
              )}
            </div>

            {/* Linked Tasks */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 inline-flex items-center gap-1.5">
                  <ListTodo className="w-4 h-4 text-indigo-600" /> Project Tasks ({projectTasks.length})
                </h3>
                <Link
                  href={`/admin/work/tasks?projectId=${selectedProject.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                >
                  Open Task Board <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {loadingTasks ? (
                <div className="py-8 text-center"><Loader2 className="w-5 h-5 animate-spin text-indigo-600 mx-auto" /></div>
              ) : projectTasks.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-center text-slate-500">
                  No tasks created under this project yet.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {projectTasks.map((t) => (
                    <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono ${PRIORITY_STYLE[t.priority] || PRIORITY_STYLE.MEDIUM}`}>
                            {t.priority}
                          </span>
                          {t.isOverdue && (
                            <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px] font-bold">
                              OVERDUE
                            </span>
                          )}
                        </div>
                        <Link href={`/admin/work/tasks?projectId=${selectedProject.id}&taskId=${t.id}`} className="font-bold text-slate-900 hover:text-indigo-700 break-words">
                          {t.title}
                        </Link>
                        <p className="text-[11px] text-slate-500 inline-flex items-center gap-2 ml-0 sm:ml-2">
                          <span>{t.assignedTo?.name || "Unassigned"}</span>
                          <span className="inline-flex items-center gap-0.5 font-mono">
                            <Clock className="w-3 h-3" /> {new Date(t.deadline).toLocaleDateString("en-IN")}
                          </span>
                        </p>
                      </div>
                      <select
                        value={t.status}
                        onChange={(e) => void handleQuickTaskStatus(t.id, e.target.value)}
                        className="h-9 bg-slate-50 border border-slate-200 rounded-xl px-2.5 text-[11px] font-bold font-mono shrink-0 cursor-pointer"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isManager && (
              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEdit(selectedProject)}
                  className="h-10 px-4 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit Project
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedProject.id, selectedProject.title)}
                  className="h-10 px-4 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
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
                  rows={4}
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
    </div>
  );
}
