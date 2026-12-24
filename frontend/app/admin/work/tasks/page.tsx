"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import {
  ListTodo,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  Calendar,
  AlertTriangle,
  MessageSquare,
  CheckSquare,
  Square,
  Trash2,
  Send,
  X,
  Pencil,
  LayoutGrid,
  List,
  Download,
  Building2,
  Clock,
} from "lucide-react";

interface WorkTask {
  id: string;
  title: string;
  description: string;
  projectId: string;
  assignedToId: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  deadline: string;
  isOverdue: boolean;
  ventureKey?: string;
  delegationType?: string;
  verifiedByCreatorAt?: string | null;
  project?: { id: string; title: string; portal?: string };
  assignedTo?: { id: string; name: string; designation?: string; department?: string };
  createdBy?: { id: string; name: string };
  subtasks?: Array<{ id: string; title: string; isCompleted: boolean }>;
  comments?: Array<{ id: string; text: string; createdAt: string; user?: { name: string; designation?: string } }>;
  _count?: { comments: number };
}

const PRIORITY_STYLE: Record<string, string> = {
  LOW: "bg-slate-100 text-slate-700",
  MEDIUM: "bg-blue-50 text-blue-700",
  HIGH: "bg-orange-50 text-orange-700",
  URGENT: "bg-red-100 text-red-800",
};

export default function WorkTasksPage() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "ALL";
  const initialTaskId = searchParams.get("taskId");

  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; title: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [isManager, setIsManager] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState(initialProjectId);
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");
  const [scopeFilter, setScopeFilter] = useState<"all" | "mine">("all");
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [delegationFilter, setDelegationFilter] = useState<"ALL" | "ADMIN" | "STAFF_HANDOFF">("ALL");
  const [dueWindowFilter, setDueWindowFilter] = useState<"ALL" | "TODAY" | "WEEK">("ALL");
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkPriority, setBulkPriority] = useState("");
  const [bulkAssignee, setBulkAssignee] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);

  // Detail Drawer
  const [selectedTask, setSelectedTask] = useState<WorkTask | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newCommentText, setNewCommentText] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: initialProjectId !== "ALL" ? initialProjectId : "",
    assignedToId: "",
    priority: "MEDIUM",
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
  });

  const hasLoadedRef = useRef(false);
  const loadTasks = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (priorityFilter !== "ALL") params.set("priority", priorityFilter);
      if (projectFilter !== "ALL") params.set("projectId", projectFilter);
      if (assigneeFilter !== "ALL") params.set("assignedToId", assigneeFilter);
      if (ventureFilter !== "ALL") params.set("venture", ventureFilter);
      if (delegationFilter !== "ALL") params.set("delegationType", delegationFilter);
      if (dueWindowFilter !== "ALL") params.set("dueWindow", dueWindowFilter);
      if (scopeFilter === "mine") params.set("scope", "mine");

      const [tJson, pJson, sJson, dJson, oJson] = await Promise.all([
        fetch(`/api/work/tasks?${params.toString()}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetchCachedJson("/api/work/projects", { ttlMs: 60000 }),
        fetchCachedJson("/api/work/staff-options", { ttlMs: 60000 }),
        fetchCachedJson("/api/work/dashboard", { ttlMs: 30000 }),
        fetchCachedJson("/api/work/org-config", { ttlMs: 60000 }),
      ]);

      if (tJson?.success) {
        setTasks(tJson.tasks || []);
        setSelectedIds([]);
      }
      if (pJson?.success) {
        const pList = pJson.projects || [];
        setProjects(pList);
        setForm((prev) => ({ ...prev, projectId: prev.projectId || pList[0]?.id || "" }));
      }
      if (sJson?.success) {
        const sList = sJson.staff || [];
        setStaff(sList);
        setForm((prev) => ({ ...prev, assignedToId: prev.assignedToId || sList[0]?.id || "" }));
      }
      if (dJson?.success) setIsManager(Boolean(dJson.isManager));
      if (oJson?.success && Array.isArray(oJson.ventures)) {
        setVentures(
          oJson.ventures
            .filter((v: { enabled?: boolean }) => v.enabled !== false)
            .map((v: { code?: string; id: string; name: string }) => ({
              key: (v.code || v.id).toUpperCase(),
              name: v.name,
            }))
        );
      }
      hasLoadedRef.current = true;
    } catch {
      setToast({ message: "Failed to load tasks", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, projectFilter, assigneeFilter, ventureFilter, delegationFilter, dueWindowFilter, scopeFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadTasks();
    }, 180);
    return () => clearTimeout(t);
  }, [loadTasks]);

  const silentRefresh = useCallback(() => loadTasks({ silent: true }), [loadTasks]);
  useAutoRefresh(silentRefresh, 30000, !showForm && !selectedTask && selectedIds.length === 0);

  const openTaskDetail = useCallback(async (taskId: string) => {
    try {
      const res = await fetch(`/api/work/tasks/${taskId}`, { credentials: "include", cache: "no-store" });
      const json = await res.json();
      if (json?.success && json.task) {
        setSelectedTask(json.task);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (initialTaskId) {
      openTaskDetail(initialTaskId);
    }
  }, [initialTaskId, openTaskDetail]);

  useEffect(() => {
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href;
      const sp = getSearchParamsFromHrefOrWindow(href);
      const tId = sp.get("taskId");
      const pId = sp.get("projectId");
      if (pId) setProjectFilter(pId);
      if (tId) void openTaskDetail(tId);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, [openTaskDetail]);

  const openEditTask = (t: WorkTask) => {
    setEditingTaskId(t.id);
    setForm({
      title: t.title,
      description: t.description,
      projectId: t.projectId,
      assignedToId: t.assignedToId,
      priority: t.priority,
      deadline: new Date(t.deadline).toISOString().split("T")[0],
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const url = editingTaskId ? `/api/work/tasks/${editingTaskId}` : "/api/work/tasks";
      const method = editingTaskId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setShowForm(false);
        setEditingTaskId(null);
        setForm((prev) => ({ ...prev, title: "", description: "" }));
        setToast({ message: editingTaskId ? "Task updated!" : "Task assigned successfully!", type: "success" });
        loadTasks();
      } else {
        setToast({ message: json.error || "Failed to save task", type: "error" });
      }
    } catch {
      setToast({ message: "Network error", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    if (!selectedTask) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks/${subtaskId}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleStatusChange = async (taskId: string, status: string) => {
    const res = await fetch(`/api/work/tasks/${taskId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadTasks();
      if (selectedTask?.id === taskId) openTaskDetail(taskId);
    }
  };

  const handleAddSubtask = async () => {
    if (!selectedTask || !newSubtaskTitle.trim()) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ title: newSubtaskTitle.trim() }),
    });
    if (res.ok) {
      setNewSubtaskTitle("");
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleToggleSubtask = async (subtaskId: string) => {
    if (!selectedTask) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks/${subtaskId}`, {
      method: "PATCH",
      credentials: "include",
    });
    if (res.ok) {
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleAddComment = async () => {
    if (!selectedTask || !newCommentText.trim()) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ text: newCommentText.trim() }),
    });
    if (res.ok) {
      setNewCommentText("");
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm("Delete this task permanently?")) return;
    const res = await fetch(`/api/work/tasks/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) {
      if (selectedTask?.id === id) setSelectedTask(null);
      loadTasks();
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === tasks.length && tasks.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(tasks.map((t) => t.id));
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    if (!bulkStatus && !bulkPriority && !bulkAssignee) {
      setToast({ message: "Select at least one field (Status, Priority, or Staff) to bulk update", type: "error" });
      return;
    }
    setBulkLoading(true);
    try {
      const res = await fetch("/api/work/tasks/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ids: selectedIds,
          ...(bulkStatus ? { status: bulkStatus } : {}),
          ...(bulkPriority ? { priority: bulkPriority } : {}),
          ...(bulkAssignee ? { assignedToId: bulkAssignee } : {}),
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message || `Updated ${selectedIds.length} tasks`, type: "success" });
        setSelectedIds([]);
        setBulkStatus("");
        setBulkPriority("");
        setBulkAssignee("");
        loadTasks();
      } else {
        setToast({ message: json?.message || "Bulk update failed", type: "error" });
      }
    } catch {
      setToast({ message: "Bulk update error", type: "error" });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Title", "Project", "Company/Venture", "Assignee", "Department", "Priority", "Status", "Deadline", "Overdue"];
    const rows = tasks.map((t) => [
      esc(t.title),
      esc(t.project?.title || ""),
      esc((t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal || "HOLDING").toUpperCase()),
      esc(t.assignedTo?.name || "Unassigned"),
      esc(t.assignedTo?.department || "General"),
      esc(t.priority),
      esc(t.status),
      esc(new Date(t.deadline).toLocaleDateString("en-IN")),
      esc(t.isOverdue ? "YES" : "NO"),
    ].join(","));
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `worksphere-tasks-${new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpiPending = tasks.filter((t) => t.status === "PENDING").length;
  const kpiInProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const kpiCompleted = tasks.filter((t) => t.status === "COMPLETED").length;
  const kpiOverdue = tasks.filter((t) => t.isOverdue).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ListTodo className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Task Management &amp; Execution Board</h1>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">Filter by status, overdue, priority, project, or staff member.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tasks.length === 0}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          {isManager && (
            <>
              <button
                type="button"
                onClick={() => setScopeFilter(scopeFilter === "all" ? "mine" : "all")}
                className={`h-9 px-3 rounded-xl text-xs font-bold border cursor-pointer truncate ${
                  scopeFilter === "mine" ? "bg-indigo-50 border-indigo-300 text-indigo-800" : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                {scopeFilter === "mine" ? "My Tasks" : "All Team"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (showForm) {
                    setShowForm(false);
                    setEditingTaskId(null);
                  } else {
                    setEditingTaskId(null);
                    setForm((prev) => ({ ...prev, title: "", description: "" }));
                    setShowForm(true);
                  }
                }}
                className="col-span-2 sm:col-span-1 h-10 sm:h-9 inline-flex items-center justify-center gap-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs"
              >
                {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>Assign Task</span></>}
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* Clickable KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total Shown", count: tasks.length, target: "ALL", tone: "bg-white border-slate-200 text-slate-900" },
          { label: "Pending", count: kpiPending, target: "PENDING", tone: "bg-amber-50/70 border-amber-200 text-amber-900" },
          { label: "In Progress", count: kpiInProgress, target: "IN_PROGRESS", tone: "bg-blue-50/70 border-blue-200 text-blue-900" },
          { label: "Completed", count: kpiCompleted, target: "COMPLETED", tone: "bg-emerald-50/70 border-emerald-200 text-emerald-900" },
          { label: "Overdue", count: kpiOverdue, target: "OVERDUE", tone: "bg-red-50/70 border-red-200 text-red-900" },
        ].map((k) => {
          const active = statusFilter === k.target;
          return (
            <button
              key={k.target}
              type="button"
              onClick={() => {
                if (k.target === "ALL") {
                  setStatusFilter("ALL");
                  setDueWindowFilter("ALL");
                  setVentureFilter("ALL");
                } else {
                  setStatusFilter(statusFilter === k.target ? "ALL" : k.target);
                }
              }}
              className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${k.tone} ${
                active ? "ring-2 ring-indigo-500 shadow-sm" : "hover:shadow-xs"
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{k.label}</p>
              <p className="text-xl font-black mt-0.5">{k.count}</p>
            </button>
          );
        })}
      </div>

      {showForm && isManager && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateTask} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">{editingTaskId ? "Edit Task" : "Assign New Task"}</h3>
              <button type="button" onClick={() => { setShowForm(false); setEditingTaskId(null); }} className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer">✕</button>
            </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Task Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
                placeholder="e.g. Complete terrace waterproofing inspection"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Project *</label>
              <select
                required
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Assign To Staff *</label>
              <select
                required
                value={form.assignedToId}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.department || "General"})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Deadline *</label>
              <input
                required
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Instructions / Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium"
                placeholder="Clear task instructions and acceptance criteria..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingTaskId(null); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button disabled={submitting} type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
              {submitting ? "Saving..." : editingTaskId ? "Update Task" : "Create & Assign Task"}
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Super Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none"
          />
        </div>
        <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Companies / Ventures</option>
          {ventures.map((v) => (
            <option key={v.key} value={v.key}>{v.name}</option>
          ))}
        </select>
        <select value={delegationFilter} onChange={(e) => setDelegationFilter(e.target.value as any)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Sources (Admin + Staff)</option>
          <option value="STAFF_HANDOFF">Staff-to-Staff Handoffs Only</option>
          <option value="ADMIN">Admin Assigned Only</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="OVERDUE">OVERDUE ONLY</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Priorities</option>
          <option value="URGENT">URGENT</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        {isManager && (
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="ALL">All Staff</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* View Mode & Quick Chips */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs overflow-x-auto no-scrollbar max-w-full pb-1 [&_button]:shrink-0 [&_button]:whitespace-nowrap">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`h-9 px-3 rounded-xl font-bold border cursor-pointer ${
              statusFilter === "ALL" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            All ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "OVERDUE" ? "ALL" : "OVERDUE")}
            className={`h-9 inline-flex items-center gap-1 px-3 rounded-xl font-bold border cursor-pointer ${
              statusFilter === "OVERDUE" ? "bg-red-600 text-white border-red-600" : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Overdue Only</span>
          </button>
          <button
            type="button"
            onClick={() => setDueWindowFilter(dueWindowFilter === "TODAY" ? "ALL" : "TODAY")}
            className={`h-9 inline-flex items-center gap-1 px-3 rounded-xl font-bold border cursor-pointer ${
              dueWindowFilter === "TODAY" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Due Today</span>
          </button>
          <button
            type="button"
            onClick={() => setDueWindowFilter(dueWindowFilter === "WEEK" ? "ALL" : "WEEK")}
            className={`h-9 inline-flex items-center gap-1 px-3 rounded-xl font-bold border cursor-pointer ${
              dueWindowFilter === "WEEK" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>This Week</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex items-center rounded-2xl bg-white border border-slate-200 p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              viewMode === "list" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("board")}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              viewMode === "board" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {isManager && selectedIds.length > 0 && (
        <div className="rounded-2xl bg-indigo-950 text-white p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-md">
          <div className="flex items-center gap-2 font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600">{selectedIds.length} Selected</span>
            <span className="text-indigo-200 hidden sm:inline">Bulk update selected tasks:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="h-9 bg-white/10 border border-white/20 rounded-xl px-2.5 text-base sm:text-xs text-white font-semibold [&>option]:text-slate-900"
            >
              <option value="">Set Status...</option>
              <option value="PENDING">PENDING</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
            <select
              value={bulkPriority}
              onChange={(e) => setBulkPriority(e.target.value)}
              className="h-9 bg-white/10 border border-white/20 rounded-xl px-2.5 text-base sm:text-xs text-white font-semibold [&>option]:text-slate-900"
            >
              <option value="">Set Priority...</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
            <select
              value={bulkAssignee}
              onChange={(e) => setBulkAssignee(e.target.value)}
              className="h-9 bg-white/10 border border-white/20 rounded-xl px-2.5 text-base sm:text-xs text-white font-semibold [&>option]:text-slate-900"
            >
              <option value="">Reassign Staff...</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={handleBulkUpdate}
              className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {bulkLoading ? "Applying..." : "Apply"}
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Tasks Table or Kanban Board */}
      {viewMode === "board" ? (
        loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(["PENDING", "IN_PROGRESS", "COMPLETED"] as const).map((col) => {
              const colTasks = tasks.filter((t) => t.status === col);
              const colLabel = col === "PENDING" ? "Pending" : col === "IN_PROGRESS" ? "In Progress" : "Completed";
              const colAccent =
                col === "COMPLETED"
                  ? "border-t-emerald-500"
                  : col === "IN_PROGRESS"
                  ? "border-t-blue-500"
                  : "border-t-amber-500";
              return (
                <div key={col} className={`rounded-3xl bg-slate-50/90 border border-slate-200 border-t-4 ${colAccent} p-4 space-y-3`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">{colLabel}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold font-mono text-slate-700">
                      {colTasks.length}
                    </span>
                  </div>
                  {colTasks.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-8">No tasks in {colLabel}</p>
                  ) : (
                    <div className="space-y-3">
                      {colTasks.map((t) => (
                        <div key={t.id} className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${PRIORITY_STYLE[t.priority] || PRIORITY_STYLE.MEDIUM}`}>
                              {t.priority}
                            </span>
                            {t.isOverdue && (
                              <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px] font-bold font-mono">
                                OVERDUE
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openTaskDetail(t.id)}
                            className="text-left font-bold text-slate-900 hover:text-indigo-700 block w-full cursor-pointer break-words"
                          >
                            {t.title}
                          </button>
                          {t.description && (
                            <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed whitespace-pre-wrap break-words">
                              {t.description}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500 truncate">{t.project?.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {t.project?.portal && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                                <Building2 className="w-2.5 h-2.5" /> {t.project.portal}
                              </span>
                            )}
                            {(t.subtasks || []).length > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9px] font-bold font-mono">
                                <CheckSquare className="w-2.5 h-2.5" /> {(t.subtasks || []).filter((s) => s.isCompleted).length}/{(t.subtasks || []).length}
                              </span>
                            )}
                            {(t._count?.comments ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold font-mono">
                                <MessageSquare className="w-2.5 h-2.5" /> {t._count?.comments}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                            <span className="font-semibold text-slate-700 truncate">{t.assignedTo?.name || "Unassigned"}</span>
                            <span className="font-mono shrink-0">{new Date(t.deadline).toLocaleDateString("en-IN")}</span>
                          </div>
                          <select
                            value={t.status}
                            onChange={(e) => handleStatusChange(t.id, e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold font-mono"
                          >
                            <option value="PENDING">Move to PENDING</option>
                            <option value="IN_PROGRESS">Move to IN_PROGRESS</option>
                            <option value="COMPLETED">Move to COMPLETED</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tasks.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No tasks match your filters.</div>
        ) : (
          <>
            {/* Mobile App-Style Task Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {tasks.map((t) => (
                <div key={t.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-black text-slate-900 text-sm leading-snug cursor-pointer min-w-0 flex-1">
                      {t.title}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {t.isOverdue && (
                        <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px] font-bold font-mono">OVERDUE</span>
                      )}
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${PRIORITY_STYLE[t.priority]}`}>
                        {t.priority}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {t.project?.title} · <strong>{t.assignedTo?.name}</strong>
                    {t.deadline ? ` · Due ${new Date(t.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <select
                      value={t.status}
                      onChange={(e) => handleStatusChange(t.id, e.target.value)}
                      className="h-10 px-3 rounded-xl text-base sm:text-xs font-bold font-mono border bg-slate-50 border-slate-200 cursor-pointer"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => openTaskDetail(t.id)} className="h-10 px-4 rounded-xl bg-indigo-600 text-white font-bold text-xs cursor-pointer whitespace-nowrap">
                        Open
                      </button>
                      {isManager && (
                        <button type="button" onClick={() => openEditTask(t)} aria-label="Edit task" className="h-10 w-10 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase font-mono">
                  {isManager && (
                    <th className="pl-5 pr-2 py-3.5 w-8">
                      <input
                        type="checkbox"
                        checked={tasks.length > 0 && selectedIds.length === tasks.length}
                        onChange={toggleSelectAll}
                        aria-label="Select all tasks"
                        className="rounded border-slate-300 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="px-5 py-3.5 font-bold">Task &amp; Project</th>
                  <th className="px-5 py-3.5 font-bold">Assignee</th>
                  <th className="px-5 py-3.5 font-bold">Priority</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold">Deadline</th>
                  <th className="px-5 py-3.5 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const doneSubs = (t.subtasks || []).filter((s) => s.isCompleted).length;
                  const totalSubs = (t.subtasks || []).length;
                  return (
                    <tr key={t.id} className={`hover:bg-slate-50/60 ${selectedIds.includes(t.id) ? "bg-indigo-50/40" : ""}`}>
                      {isManager && (
                        <td className="pl-5 pr-2 py-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(t.id)}
                            onChange={() => toggleSelect(t.id)}
                            aria-label={`Select ${t.title}`}
                            className="rounded border-slate-300 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-5 py-4">
                        <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-bold text-slate-900 hover:text-indigo-600 cursor-pointer">
                          {t.title}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p className="text-[11px] text-slate-500">{t.project?.title}</p>
                          {(t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal) && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                              <Building2 className="w-2.5 h-2.5" /> {t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal}
                            </span>
                          )}
                          {t.delegationType === "STAFF_HANDOFF" && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                              Staff Handoff · By {t.createdBy?.name || "Staff"}
                            </span>
                          )}
                          {t.verifiedByCreatorAt && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                              ✓ Verified
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-400 font-mono">
                          {totalSubs > 0 && <span>Subtasks: {doneSubs}/{totalSubs}</span>}
                          <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {t._count?.comments ?? 0}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{t.assignedTo?.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{t.assignedTo?.department || "General"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${PRIORITY_STYLE[t.priority]}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border cursor-pointer ${
                            t.status === "COMPLETED"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : t.status === "IN_PROGRESS"
                              ? "bg-blue-50 border-blue-200 text-blue-800"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      </td>
                      <td className="px-5 py-4 font-mono text-[11px]">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Calendar className="w-3 h-3" /> {new Date(t.deadline).toLocaleDateString("en-IN")}
                        </span>
                        {t.isOverdue && (
                          <span className="block text-[10px] text-red-600 font-bold mt-0.5 inline-flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> OVERDUE
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right space-x-1">
                        <button type="button" onClick={() => openTaskDetail(t.id)} className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold text-[11px] cursor-pointer">
                          Open
                        </button>
                        {isManager && (
                          <>
                            <button type="button" onClick={() => openEditTask(t)} title="Edit task" className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleDeleteTask(t.id)} title="Delete task" className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer">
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
          </>
        )}
      </div>
      )}

      {/* Task Detail Modal (Subtasks + Comments) */}
      {selectedTask && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedTask(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-6 md:p-8 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 sm:gap-4 border-b border-slate-100 pb-4">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${PRIORITY_STYLE[selectedTask.priority]}`}>
                    {selectedTask.priority}
                  </span>
                  {selectedTask.isOverdue && (
                    <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold font-mono">
                      OVERDUE
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-black text-slate-900 leading-snug break-words">{selectedTask.title}</h2>
                <p className="text-xs text-slate-500">
                  {selectedTask.project?.title} · Assigned to <strong>{selectedTask.assignedTo?.name}</strong>
                  {selectedTask.deadline ? ` · Due ${new Date(selectedTask.deadline).toLocaleDateString("en-IN")}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTask(null)} aria-label="Close task detail" className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase text-slate-500">Status:</span>
                <select
                  value={selectedTask.status}
                  onChange={(e) => void handleStatusChange(selectedTask.id, e.target.value)}
                  className="h-9 bg-white border border-slate-200 rounded-xl px-2.5 text-xs font-bold font-mono cursor-pointer"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              {isManager && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const t = selectedTask;
                      setSelectedTask(null);
                      openEditTask(t);
                    }}
                    className="h-9 px-3 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTask(selectedTask.id)}
                    className="h-9 px-3 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
              {selectedTask.description}
            </div>

            {/* Subtasks */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Subtasks Checklist ({(selectedTask.subtasks || []).filter((s) => s.isCompleted).length}/{(selectedTask.subtasks || []).length})
              </h3>
              <div className="space-y-1.5">
                {(selectedTask.subtasks || []).map((sub) => (
                  <div
                    key={sub.id}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSubtask(sub.id)}
                      className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                    >
                      {sub.isCompleted ? <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                      <span className={sub.isCompleted ? "line-through text-slate-400" : "text-slate-800 font-semibold"}>{sub.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(sub.id)}
                      title="Delete subtask"
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleAddSubtask(); } }}
                  placeholder="Add subtask..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none"
                />
                <button type="button" onClick={handleAddSubtask} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                  Add
                </button>
              </div>
            </div>

            {/* Comments */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Team Updates &amp; Comments ({(selectedTask.comments || []).length})
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedTask.comments || []).map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                      <span className="font-bold text-slate-800">{c.user?.name || "Team Member"}</span>
                      <span className="font-mono">{new Date(c.createdAt).toLocaleString("en-IN")}</span>
                    </div>
                    <p className="text-slate-700">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleAddComment(); } }}
                  placeholder="Write a progress comment..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none"
                />
                <button type="button" onClick={handleAddComment} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
